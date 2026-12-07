import { readFile } from "node:fs/promises";
import { createClient } from "@sanity/client";

const LAST_FM_USER = "zerosandones217";
const LISTENBRAINZ_USER = "zerosandones217";
const projectId = process.env.SANITY_PROJECT_ID?.trim();
const dataset = process.env.SANITY_DATASET?.trim();
const token = process.env.SANITY_API_TOKEN?.trim();
const apiKey = process.env.LAST_FM_API_KEY?.trim();
const fanartApiKey = process.env.FANART_API_KEY?.trim();
const dryRun = process.argv.includes("--dry-run");

if (!projectId && !dryRun) {
  console.error("Missing SANITY_PROJECT_ID");
  process.exit(1);
}
if (!apiKey) {
  console.error("Missing LAST_FM_API_KEY");
  process.exit(1);
}
if (!fanartApiKey && !dryRun) {
  console.error("Missing FANART_API_KEY");
  process.exit(1);
}

const client = dryRun
  ? null
  : createClient({
      projectId,
      dataset,
      apiVersion: "2024-01-01",
      token,
      useCdn: false,
    });

// An album counts as listened to once half its tracks were played that week
const ALBUM_COMPLETION_THRESHOLD = 0.5;
// Skips singles and short EPs, where one play would already be a full listen
const ALBUM_MIN_TRACKS = 4;
const WEEK_SECONDS = 7 * 24 * 60 * 60;

const normalise = (value) =>
  (value ?? "")
    .toLowerCase()
    .replace(/\s*[([].*?[)\]]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const albumKey = (artist, album) => `${normalise(artist)}::${normalise(album)}`;

// Last.fm gates user.getRecentTracks behind Pro, so read the week from
// ListenBrainz and reshape each listen like a Last.fm scrobble
async function getWeekScrobbles() {
  const from = Math.floor(Date.now() / 1000) - WEEK_SECONDS;
  const scrobbles = [];
  let maxTs = Math.floor(Date.now() / 1000) + 60;
  for (;;) {
    const url = `https://api.listenbrainz.org/1/user/${LISTENBRAINZ_USER}/listens?min_ts=${from}&max_ts=${maxTs}&count=1000`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`ListenBrainz listens: HTTP ${res.status}`);
    const listens = (await res.json())?.payload?.listens ?? [];
    for (const l of listens) {
      const meta = l.track_metadata ?? {};
      const mapping = meta.mbid_mapping ?? {};
      const art =
        mapping.caa_release_mbid && mapping.caa_id
          ? `https://coverartarchive.org/release/${mapping.caa_release_mbid}/${mapping.caa_id}-500.jpg`
          : "";
      scrobbles.push({
        name: meta.track_name,
        artist: { "#text": meta.artist_name },
        artistMbid:
          meta.additional_info?.artist_mbids?.[0] ?? mapping.artist_mbids?.[0] ?? "",
        album: { "#text": meta.release_name ?? "" },
        image: art ? [{ "#text": art }] : [],
      });
    }
    if (listens.length < 1000) break;
    maxTs = listens[listens.length - 1].listened_at;
  }
  return scrobbles;
}

// Cover Art Archive front cover for an album by name, via MusicBrainz.
// MusicBrainz allows ~1 request/second, so wait it out when it says so.
async function getCoverArtUrl(artist, album) {
  const mb = async (url) => {
    for (let attempt = 0; attempt < 4; attempt++) {
      const res = await fetch(url, { headers: { "User-Agent": MUSICBRAINZ_UA } });
      if (res.status !== 503) return res;
      await new Promise((r) => setTimeout(r, (Number(res.headers.get("retry-after")) || 1) * 1000 + 250));
    }
    return null;
  };
  // Names as Last.fm and ListenBrainz print them often differ from
  // MusicBrainz: joined artists ("A, B & C") and bracketed subtitles
  // ("The Beatles (The White Album)"), so retry with simpler forms
  const artists = [...new Set([artist, artist.split(/,| & | feat\.? | x /i)[0].trim()])];
  // Release types tacked onto the title ("Cuckoo - EP") are not part of the
  // MusicBrainz name
  const albums = [
    ...new Set([
      album,
      album.replace(/\s*[([].*?[)\]]/g, "").trim(),
      album.replace(/\s+-\s+(EP|Single)$/i, "").trim(),
    ]),
  ];
  try {
    for (const a of artists) {
      for (const al of albums) {
        if (!a || !al) continue;
        const query = `releasegroup:"${al}" AND artist:"${a}"`;
        const res = await mb(
          `https://musicbrainz.org/ws/2/release-group/?query=${encodeURIComponent(query)}&fmt=json&limit=1`,
        );
        const first = res?.ok ? (await res.json())?.["release-groups"]?.[0] : null;
        if (!first || (first.score ?? 0) < 90) continue;
        const url = `https://coverartarchive.org/release-group/${first.id}/front-500`;
        const head = await fetch(url, { method: "HEAD", redirect: "follow" });
        if (head.ok) return url;
      }
    }
    return "";
  } catch (_) {
    return "";
  }
}

async function getLibraryTrackCounts() {
  try {
    const file = new URL("../src/data/albums.json", import.meta.url);
    const albums = JSON.parse(await readFile(file, "utf8"));
    return new Map(albums.map((a) => [albumKey(a.artist, a.album), a.trackCount]));
  } catch (_) {
    return new Map();
  }
}

async function getLastFmTrackCount(artist, album) {
  try {
    const url = `https://ws.audioscrobbler.com/2.0/?method=album.getInfo&artist=${encodeURIComponent(artist)}&album=${encodeURIComponent(album)}&autocorrect=1&api_key=${apiKey}&format=json`;
    const data = await fetch(url).then((r) => r.json());
    const tracks = data?.album?.tracks?.track;
    if (!tracks) return 0;
    return Array.isArray(tracks) ? tracks.length : 1;
  } catch (_) {
    return 0;
  }
}

function rankByPlays(names, limit) {
  const counts = new Map();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts]
    .map(([name, plays]) => ({ name, plays }))
    .sort((a, b) => b.plays - a.plays)
    .slice(0, limit);
}

// What a single artist's week looked like, for the lineup drawer
function getArtistWeek(scrobbles, artistName, limit = 5) {
  const own = scrobbles.filter(
    (t) => normalise(t.artist?.["#text"]) === normalise(artistName),
  );
  return {
    tracks: rankByPlays(own.map((t) => t.name).filter(Boolean), limit),
    albums: rankByPlays(
      own.map((t) => t.album?.["#text"]?.trim()).filter(Boolean),
      limit,
    ),
  };
}

async function getTopAlbums(scrobbles, limit = 10) {
  const grouped = new Map();
  for (const t of scrobbles) {
    const artist = t.artist?.["#text"]?.trim();
    const album = t.album?.["#text"]?.trim();
    if (!artist || !album) continue;
    const key = albumKey(artist, album);
    const entry = grouped.get(key) ?? {
      artist,
      album,
      plays: 0,
      tracks: new Set(),
      image: toImageArray(t.image).at(-1)?.["#text"] ?? "",
    };
    entry.plays++;
    entry.tracks.add(normalise(t.name));
    grouped.set(key, entry);
  }

  const libraryCounts = await getLibraryTrackCounts();
  const albums = [];
  for (const [key, entry] of grouped) {
    // Can't reach half of a 4+ track album with a single distinct track
    if (entry.tracks.size < ALBUM_MIN_TRACKS * ALBUM_COMPLETION_THRESHOLD) continue;
    const trackCount =
      libraryCounts.get(key) || (await getLastFmTrackCount(entry.artist, entry.album));
    if (trackCount < ALBUM_MIN_TRACKS) continue;
    const tracksPlayed = Math.min(entry.tracks.size, trackCount);
    if (tracksPlayed / trackCount < ALBUM_COMPLETION_THRESHOLD) continue;
    albums.push({
      name: entry.album,
      artist: entry.artist,
      image: entry.image,
      plays: entry.plays,
      tracksPlayed,
      trackCount,
      listens: Math.round((entry.plays / trackCount) * 10) / 10,
    });
  }

  const top = albums.sort((a, b) => b.listens - a.listens).slice(0, limit);
  for (const album of top) {
    if (!album.image) album.image = await getCoverArtUrl(album.artist, album.name);
  }
  return top;
}

function toImageArray(img) {
  if (!img) return [];
  return Array.isArray(img) ? img : [img];
}

async function getArtistArtFromFanart(mbid) {
  if (!mbid?.trim() || !fanartApiKey) return null;
  try {
    const url = `https://webservice.fanart.tv/v3/music/${encodeURIComponent(mbid.trim())}?api_key=${encodeURIComponent(fanartApiKey)}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const bg = data?.artistthumb?.[0]?.url?.trim();
    if (bg) return [{ "#text": bg, size: "large" }];
  } catch (_) {}
  return null;
}

// Deezer has a photo for most artists, including small ones, and needs no key.
// It matches by name, so only accept a result whose name is the same artist.
const sameName = (a, b) =>
  a.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "") ===
  b.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

async function getArtistArtFromDeezer(artistName) {
  const q = artistName?.trim();
  if (!q) return null;
  try {
    const url = `https://api.deezer.com/search/artist?q=${encodeURIComponent(q)}&limit=5`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const match = (data?.data ?? []).find((a) => sameName(a.name ?? "", q));
    const photo = match?.picture_xl?.trim();
    // Deezer serves an empty-name placeholder when an artist has no photo
    if (!photo || photo.includes("/artist//")) return null;
    return [{ "#text": photo, size: "large" }];
  } catch (_) {
    return null;
  }
}

const MUSICBRAINZ_UA =
  "dominickjay.com-syncMusic/1.0 (https://dominickjay.com)";

async function getMbidByArtistName(artistName) {
  const q = artistName?.trim();
  if (!q) return null;
  try {
    const url = `https://musicbrainz.org/ws/2/artist/?query=${encodeURIComponent(q)}&fmt=json&limit=5`;
    const res = await fetch(url, { headers: { "User-Agent": MUSICBRAINZ_UA } });
    if (!res.ok) return null;
    const data = await res.json();
    const first = data?.artists?.[0];
    return first?.id?.trim() ?? null;
  } catch (_) {
    return null;
  }
}

async function enrichArtistImage(artistName) {
  const url = `https://ws.audioscrobbler.com/2.0/?method=artist.getinfo&artist=${encodeURIComponent(artistName)}&username=${LAST_FM_USER}&api_key=${apiKey}&format=json`;
  const data = await fetch(url).then((r) => r.json());
  if (data.error || !data.artist) return null;
  let mbid = data.artist?.mbid?.trim();
  if (!mbid) {
    mbid = await getMbidByArtistName(artistName);
  }
  if (!mbid) return null;
  return getArtistArtFromFanart(mbid);
}

// Tags people use for their own bookkeeping rather than describing the music
const NON_GENRE_TAGS = new Set([
  "seen live",
  "favorites",
  "favourites",
  "favorite",
  "favourite",
  "albums i own",
  "spotify",
]);

async function getArtistGenre(artistName) {
  try {
    const url = `https://ws.audioscrobbler.com/2.0/?method=artist.getTopTags&artist=${encodeURIComponent(artistName)}&autocorrect=1&api_key=${apiKey}&format=json`;
    const data = await fetch(url).then((r) => r.json());
    const tags = toImageArray(data?.toptags?.tag);
    const tag = tags.find((t) => t?.name && !NON_GENRE_TAGS.has(t.name.toLowerCase()));
    return tag?.name.toLowerCase() ?? null;
  } catch (_) {
    return null;
  }
}

let scrobbles = [];
try {
  scrobbles = await getWeekScrobbles();
} catch (e) {
  console.error("Week scrobbles failed:", e.message || e);
}

// ListenBrainz can take up to two weeks to fold imported listens into its
// stats, so rank the week's listens directly. Same shape Last.fm returned.
const countBy = (items, keyOf) => {
  const groups = new Map();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key) ?? { item, count: 0 };
    group.count++;
    const missingMbid = !group.item.artistMbid && item.artistMbid;
    const missingArt = !group.item.image?.length && item.image?.length;
    if (missingMbid || missingArt) group.item = item;
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.count - a.count);
};

// Cover for a track's album: the one ListenBrainz matched, else a name lookup.
// Tracks on the same album share one lookup.
const albumArt = new Map();
async function getTrackImage(item) {
  const existing = item.image?.[0]?.["#text"];
  if (existing) return existing;
  const album = item.album?.["#text"]?.trim();
  if (!album) return "";
  const key = albumKey(item.artist["#text"], album);
  if (!albumArt.has(key)) {
    albumArt.set(key, await getCoverArtUrl(item.artist["#text"], album));
  }
  return albumArt.get(key);
}

const rankedTracks = countBy(
  scrobbles.filter((t) => t.name && t.artist?.["#text"]),
  (t) => `${normalise(t.artist["#text"])}::${normalise(t.name)}`,
).slice(0, 20);

const topTracksJson = JSON.stringify({
  toptracks: {
    track: await (async () => {
      const tracks = [];
      for (const { item, count } of rankedTracks) {
        const image = await getTrackImage(item);
        tracks.push({
          name: item.name,
          artist: { name: item.artist["#text"] },
          playcount: String(count),
          image: image ? [{ size: "extralarge", "#text": image }] : [],
        });
      }
      return tracks;
    })(),
  },
});

const artists = countBy(
  scrobbles.filter((t) => t.artist?.["#text"]),
  (t) => normalise(t.artist["#text"]),
)
  .slice(0, 20)
  .map(({ item, count }) => ({
    name: item.artist["#text"],
    mbid: item.artistMbid,
    playcount: String(count),
  }));

// Deezer first for consistent square photos, then fanart.tv by MusicBrainz id
async function getArtistImage(artist) {
  const deezer = await getArtistArtFromDeezer(artist.name);
  if (deezer) return deezer;
  const mbid = artist.mbid?.trim() || (await getMbidByArtistName(artist.name));
  return mbid ? getArtistArtFromFanart(mbid) : null;
}

const enrichedArtists = await Promise.all(
  artists.map(async (a) => {
    const [image, genre] = await Promise.all([
      getArtistImage(a),
      getArtistGenre(a.name),
    ]);
    return {
      ...a,
      image: image ?? [],
      genre,
      week: getArtistWeek(scrobbles, a.name),
    };
  }),
);

const recentArtistsJson = JSON.stringify({
  topartists: { artist: enrichedArtists },
});

let topAlbums = [];
try {
  topAlbums = await getTopAlbums(scrobbles);
} catch (e) {
  console.error("Top albums failed:", e.message || e);
}

if (dryRun) {
  console.table(
    topAlbums.map(({ image, ...album }) => album),
  );
  for (const a of enrichedArtists.slice(0, 3)) {
    console.log(a.name, a.genre, JSON.stringify(a.week));
  }
  process.exit(0);
}

try {
  await client.createOrReplace({
    _id: "global-music-cache",
    _type: "musicCache",
    lastUpdated: new Date().toISOString(),
    topTracksJson,
    recentArtistsJson,
    topAlbumsJson: JSON.stringify(topAlbums),
  });
} catch (e) {
  console.error("Sanity write failed:", e.message || e);
  process.exit(1);
}
