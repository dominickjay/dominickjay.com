import { LISTENBRAINZ_USER } from "../consts";
import { ttlCached } from "./ttl-cache";

const LISTENBRAINZ_API = "https://api.listenbrainz.org/1";

export interface LatestTrack {
  name: string;
  artist: string;
  isPlaying: boolean;
  album: string;
  releaseMbid: string;
  /** Unix seconds; 0 while the track is still playing */
  listenedAt: number;
}

interface LbListen {
  listened_at?: number;
  track_metadata?: {
    track_name?: string;
    artist_name?: string;
    release_name?: string;
    additional_info?: { release_mbid?: string };
    mbid_mapping?: { release_mbid?: string; caa_release_mbid?: string };
  };
}

async function lbGet<T>(path: string): Promise<T | null> {
  const response = await fetch(`${LISTENBRAINZ_API}${path}`);
  // 204 means "no content yet" (e.g. stats not computed)
  if (response.status === 204 || !response.ok) return null;
  return (await response.json()) as T;
}

function toTrack(listen: LbListen | undefined, isPlaying: boolean): LatestTrack | null {
  const meta = listen?.track_metadata;
  if (!meta?.track_name) return null;
  return {
    name: meta.track_name,
    artist: meta.artist_name ?? "",
    isPlaying,
    album: meta.release_name ?? "",
    releaseMbid:
      meta.mbid_mapping?.caa_release_mbid ??
      meta.mbid_mapping?.release_mbid ??
      meta.additional_info?.release_mbid ??
      "",
    listenedAt: isPlaying ? 0 : (listen?.listened_at ?? 0),
  };
}

/** Now playing, falling back to the most recent listen. Shared across callers for 30s. */
export function getLatestTrack(): Promise<LatestTrack | null> {
  return ttlCached("listenbrainz:latest-track", 10_000, async () => {
    try {
      const user = encodeURIComponent(LISTENBRAINZ_USER);
      const playing = await lbGet<{ payload?: { listens?: LbListen[] } }>(
        `/user/${user}/playing-now`,
      );
      const current = toTrack(playing?.payload?.listens?.[0], true);
      if (current) return current;

      const recent = await lbGet<{ payload?: { listens?: LbListen[] } }>(
        `/user/${user}/listens?count=1`,
      );
      return toTrack(recent?.payload?.listens?.[0], false);
    } catch (error) {
      console.error("Error fetching latest track from ListenBrainz:", error);
      return null;
    }
  });
}

export interface TopTrack {
  name: string;
  artist: string;
}

interface LbRecordingStats {
  payload?: { recordings?: { track_name?: string; artist_name?: string }[] };
}

/** Top tracks for the current month, falling back to last month when it is still empty. Cached for an hour. */
export function getTopTracks(limit = 10): Promise<TopTrack[]> {
  return ttlCached(`listenbrainz:top-tracks:${limit}`, 3_600_000, async () => {
    try {
      const user = encodeURIComponent(LISTENBRAINZ_USER);
      for (const range of ["this_month", "month"]) {
        const stats = await lbGet<LbRecordingStats>(
          `/stats/user/${user}/recordings?range=${range}&count=${limit}`,
        );
        const recordings = stats?.payload?.recordings ?? [];
        const tracks = recordings
          .filter((r) => r.track_name)
          .map((r) => ({ name: r.track_name as string, artist: r.artist_name ?? "" }));
        if (tracks.length) return tracks;
      }
      return [];
    } catch (error) {
      console.error("Error fetching top tracks from ListenBrainz:", error);
      return [];
    }
  });
}
