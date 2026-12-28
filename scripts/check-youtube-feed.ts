/**
 * YouTube live-feed verification (manual, network + credential dependent).
 *
 * Confirms the YouTube Data API v3 integration works end-to-end against the
 * real @hellobooksai channel WITHOUT submitting anything or touching the
 * channel — it exercises the same read-only path the MCP server uses
 * (src/youtubeFeed.ts: channels.list -> playlistItems.list -> videos.list).
 *
 * Run it after setting the credentials, exactly as production will:
 *   YOUTUBE_API_KEY=... YOUTUBE_CHANNEL_ID=UC... npm run check:youtube
 *
 * It reports how many public uploads were indexed and prints a small sample,
 * then exits 0 on success and non-zero if the feed did not come up live (so a
 * human can tell a credential/quota problem from a healthy "not configured"
 * state). It is intentionally NOT part of the blocking build — the offline
 * tests cover the parsing/caching/fallback logic without a live key.
 */
import {
  isYouTubeConfigured,
  ensureVideosWarm,
  getVideos,
  getVideosMeta,
} from '../src/youtubeFeed.js';

async function main(): Promise<void> {
  const hasKey = Boolean(process.env.YOUTUBE_API_KEY?.trim());
  const hasChannel = Boolean(process.env.YOUTUBE_CHANNEL_ID?.trim() || process.env.YOUTUBE_CHANNEL_IDS?.trim());

  console.log('YouTube live-feed check');
  console.log(`  YOUTUBE_API_KEY set:    ${hasKey ? 'yes' : 'NO'}`);
  console.log(`  channel id(s) set:      ${hasChannel ? 'yes' : 'NO'}`);

  if (!isYouTubeConfigured()) {
    console.log(
      '\nNot configured — the server will serve the baked video catalog ' +
      '(dataSource: static-fallback). Set BOTH env vars to enable the live feed.',
    );
    process.exit(1);
  }

  console.log('\nFetching the channel index (this issues read-only GET calls)…');
  await ensureVideosWarm();

  const meta = getVideosMeta();
  const videos = getVideos();

  console.log(`\n  dataSource:    ${meta.dataSource}`);
  console.log(`  videos served: ${videos.length}`);
  console.log(`  liveCount:     ${meta.liveCount}`);
  console.log(`  lastFetchedAt: ${meta.lastFetchedAt ?? '(never)'}`);

  if (meta.dataSource !== 'youtube-live') {
    console.error(
      '\nFAIL: credentials are set but the live index did not load — the server ' +
      'is still serving baked data. Re-run with HELLOBOOKS_MCP_DEBUG=1 to see the ' +
      'API error (quota, key restriction, or wrong channel id).',
    );
    process.exit(2);
  }

  const perChannel = new Map<string, number>();
  for (const v of videos) perChannel.set(v.channel ?? '?', (perChannel.get(v.channel ?? '?') ?? 0) + 1);
  console.log(`  per channel:   ${[...perChannel].map(([k, n]) => `${k}=${n}`).join(', ')}`);

  const sample = videos.slice(0, 5);
  console.log('\nNewest indexed uploads:');
  for (const v of sample) {
    console.log(`  - [${v.uploadDate ?? '????-??-??'}] ${v.title}  (${v.id}, ${v.duration ?? 'n/a'})`);
  }
  console.log('\nOK: live YouTube feed is healthy.');
}

main().catch((err) => {
  console.error('check:youtube crashed:', err);
  process.exit(3);
});
