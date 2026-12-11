import type { APIRoute } from 'astro';
import { getLatestTrack } from '../../lib/listenbrainz';
import { getCoverArtUrl } from '../../lib/musicbrainz';
import { ttlCached } from '../../lib/ttl-cache';

export const prerender = false;

/**
 * Latest ListenBrainz track, returned in the Last.fm recenttracks shape
 * that the client-side pollers already read.
 */
export const GET: APIRoute = async () => {
  try {
    const latest = await getLatestTrack();
    // Album art doesn't change, so look each album up once an hour.
    // A miss throws so it isn't cached and gets retried next poll.
    let cover = '';
    if (latest?.album) {
      try {
        cover = await ttlCached(
          `cover:${latest.artist}|||${latest.album}`,
          60 * 60 * 1000,
          async () => {
            const url = await getCoverArtUrl({
              releaseMbid: latest.releaseMbid,
              artist: latest.artist,
              album: latest.album,
            });
            if (!url) throw new Error('no cover art');
            return url;
          },
        );
      } catch {
        cover = '';
      }
    }
    const track = latest
      ? [
          {
            name: latest.name,
            artist: { '#text': latest.artist },
            album: { '#text': latest.album, mbid: latest.releaseMbid },
            image: cover ? [{ size: 'extralarge', '#text': cover }] : [],
            date: latest.listenedAt ? { uts: String(latest.listenedAt) } : undefined,
            '@attr': latest.isPlaying ? { nowplaying: 'true' } : undefined,
          },
        ]
      : [];

    return new Response(JSON.stringify({ recenttracks: { track } }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'private, no-store, max-age=0'
      }
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: 'Failed to fetch recent tracks' }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json'
      }
    });
  }
};
