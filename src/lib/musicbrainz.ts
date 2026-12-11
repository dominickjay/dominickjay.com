/**
 * MusicBrainz API – resolve artist name to MusicBrainz ID (mbid).
 * Used when Last.fm does not return an mbid. Fanart.tv requires mbid.
 * https://musicbrainz.org/doc/MusicBrainz_API
 * User-Agent is required: https://musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting
 */

const USER_AGENT = "dominickjay.com/1.0 (https://dominickjay.com)";

/** MusicBrainz allows ~1 request/second and answers 503 + Retry-After beyond that. */
async function mbFetch(url: string, retries = 3): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
    if (res.status !== 503 || attempt >= retries) return res;
    const wait = Number(res.headers.get("retry-after")) || 1;
    await new Promise((r) => setTimeout(r, wait * 1000 + 250));
  }
}

export async function getMbidByArtistName(
  artistName: string
): Promise<string | null> {
  const q = artistName?.trim();
  if (!q) return null;
  try {
    const url = `https://musicbrainz.org/ws/2/artist/?query=${encodeURIComponent(q)}&fmt=json&limit=5`;
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT },
    });
    if (!res.ok) {
      console.debug("[musicbrainz] non-ok:", { status: res.status, artist: q });
      return null;
    }
    const data = (await res.json()) as {
      artists?: Array<{ id: string; name: string; score?: number }>;
    };
    const artists = data?.artists;
    const first = Array.isArray(artists) && artists.length > 0 ? artists[0] : null;
    const mbid = first?.id?.trim() ?? null;
    console.debug("[musicbrainz] search:", {
      artist: q,
      found: !!mbid,
      mbid,
      name: first?.name ?? null,
    });
    return mbid;
  } catch (err) {
    console.debug("[musicbrainz] error:", { artist: q, error: err });
    return null;
  }
}

/**
 * fanart.tv indexes album art by release group, while Last.fm hands back
 * release mbids, so resolve one to the other. Falls back to a name search.
 */
export async function getReleaseGroupId({
  releaseMbid,
  artist,
  album,
}: {
  releaseMbid?: string;
  artist?: string;
  album?: string;
}): Promise<string | null> {
  try {
    if (releaseMbid?.trim()) {
      const res = await mbFetch(
        `https://musicbrainz.org/ws/2/release/${encodeURIComponent(releaseMbid.trim())}?inc=release-groups&fmt=json`,
      );
      if (res.ok) {
        const data = (await res.json()) as { "release-group"?: { id: string } };
        const id = data?.["release-group"]?.id;
        if (id) return id;
      }
    }
    if (!artist?.trim() || !album?.trim()) return null;
    // Release types tacked onto the title ("Cuckoo - EP") are not part of the
    // MusicBrainz name
    const titles = [
      ...new Set([
        album.trim(),
        album.replace(/\s+-\s+(EP|Single)$/i, "").trim(),
      ]),
    ];
    for (const title of titles) {
      const query = `releasegroup:"${title}" AND artist:"${artist.trim()}"`;
      const res = await mbFetch(
        `https://musicbrainz.org/ws/2/release-group/?query=${encodeURIComponent(query)}&fmt=json&limit=1`,
      );
      if (!res.ok) continue;
      const data = (await res.json()) as {
        "release-groups"?: Array<{ id: string; score?: number }>;
      };
      const first = data?.["release-groups"]?.[0];
      if (first && (first.score ?? 0) >= 90) return first.id;
    }
    return null;
  } catch (err) {
    console.debug("[musicbrainz] release group error:", err);
    return null;
  }
}

/**
 * Cover Art Archive front cover for a release, or its release group when we
 * only have names. Returns "" when MusicBrainz has no match or no art.
 */
export async function getCoverArtUrl({
  releaseMbid,
  artist,
  album,
}: {
  releaseMbid?: string;
  artist?: string;
  album?: string;
}): Promise<string> {
  try {
    let url = "";
    if (releaseMbid?.trim()) {
      url = `https://coverartarchive.org/release/${encodeURIComponent(releaseMbid.trim())}/front-500`;
    } else {
      const groupId = await getReleaseGroupId({ artist, album });
      if (!groupId) return "";
      url = `https://coverartarchive.org/release-group/${groupId}/front-500`;
    }
    // Not every release has art, so confirm before handing the URL out
    const res = await fetch(url, { method: "HEAD", redirect: "follow" });
    return res.ok ? url : "";
  } catch (err) {
    console.debug("[musicbrainz] cover art error:", err);
    return "";
  }
}
