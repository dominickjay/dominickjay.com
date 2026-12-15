import "dotenv/config";
import { format, startOfMonth } from "date-fns";
import fs from "fs";
import { LISTENBRAINZ_USER } from "../src/consts.js";

const today = new Date();
const firstOfMonth = startOfMonth(today);
const formattedFirstOfMonth = format(firstOfMonth, "yyyy-MM-dd");
const formattedToday = format(today, "yyyy-MM-dd");
const monthYear = format(today, "MMMM yyyy");

async function getTopTracks(limit) {
  const user = encodeURIComponent(LISTENBRAINZ_USER);
  // "month" is the previous full calendar month, which suits the 1st-of-month cron
  const response = await fetch(
    `https://api.listenbrainz.org/1/stats/user/${user}/recordings?range=month&count=${limit || 20}`,
  );
  // 204 means stats haven't been computed yet
  if (response.status === 204) return [];
  if (!response.ok) {
    throw new Error(`ListenBrainz API: ${response.status} ${response.statusText}`);
  }
  const data = await response.json();
  const tracks = data?.payload?.recordings;
  if (!Array.isArray(tracks)) {
    throw new Error("ListenBrainz API: unexpected response (no payload.recordings)");
  }
  return tracks;
}

function writePost(tracks) {
  const tracksData = tracks.map(({ track_name, artist_name }) => ({
    title: track_name,
    artist: artist_name,
  }));

  const tracksJson = JSON.stringify(tracksData, null, 2);
  const postContent = fs
    .readFileSync("./scripts/now_template.mdx", "utf8")
    .replace(/{{date}}/g, formattedToday)
    .replace("{{tracks}}", tracksJson);

  if (process.env.DEBUG) {
    return;
  }

  fs.writeFileSync(`./src/content/now/now-${formattedToday}.mdx`, postContent);
}

async function main() {
  try {
    const items = await getTopTracks(10);
    if (!items?.length) {
      process.exit(0);
    }
    writePost(items);
  } catch (error) {
    console.error("Failed to generate links:", error.message);
    process.exit(1);
  }
}

main();
