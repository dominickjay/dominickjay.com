import { LISTENBRAINZ_USER } from "../consts";
import { ttlCached } from "./ttl-cache";

const LISTENBRAINZ_API = "https://api.listenbrainz.org/1";

export interface LatestTrack {
  name: string;
  artist: string;
  isPlaying: boolean;
}

interface LbListen {
  track_metadata?: { track_name?: string; artist_name?: string };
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
  return { name: meta.track_name, artist: meta.artist_name ?? "", isPlaying };
}

/** Now playing, falling back to the most recent listen. Shared across callers for 30s. */
export function getLatestTrack(): Promise<LatestTrack | null> {
  return ttlCached("listenbrainz:latest-track", 30_000, async () => {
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
