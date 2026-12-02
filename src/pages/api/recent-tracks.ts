import type { APIRoute } from 'astro';
import { getLatestTrack } from '../../lib/listenbrainz';

export const prerender = false;

/**
 * Latest ListenBrainz track, returned in the Last.fm recenttracks shape
 * that the client-side pollers already read.
 */
export const GET: APIRoute = async () => {
  try {
    const latest = await getLatestTrack();
    const track = latest
      ? [
          {
            name: latest.name,
            artist: { '#text': latest.artist },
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
