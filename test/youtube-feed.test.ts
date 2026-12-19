/**
 * YouTube live-feed + video tools.
 *
 * Covers the two things that matter for this integration: (1) the feed degrades
 * to the baked catalog with no credentials / on API failure and never leaks the
 * key, and (2) a successful index indexes public uploads only, de-duplicates,
 * enriches from the registry, and sorts newest-first — all without a real key,
 * by stubbing global fetch against the YouTube Data API v3 response shapes.
 */
import { test, afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  getVideos,
  getVideosMeta,
  isYouTubeConfigured,
  refreshVideosFromYouTube,
  ensureVideosWarm,
  __resetVideosCacheForTests,
} from '../src/youtubeFeed.js';
import { listVideos } from '../src/tools/listVideos.js';
import { searchVideos } from '../src/tools/searchVideos.js';
import { getVideoDetails } from '../src/tools/getVideoDetails.js';
import { getLatestVideos } from '../src/tools/getLatestVideos.js';

const FAKE_KEY = 'fake-test-key-should-never-appear';
const realFetch = globalThis.fetch;

function setCreds(): void {
  process.env.YOUTUBE_API_KEY = FAKE_KEY;
  process.env.YOUTUBE_CHANNEL_ID = 'UCtestchannel';
  process.env.HELLOBOOKS_MCP_YOUTUBE_API_BASE = 'https://youtube.test/v3';
  delete process.env.HELLOBOOKS_MCP_DISABLE_YOUTUBE_FEED;
}

function clearCreds(): void {
  delete process.env.YOUTUBE_API_KEY;
  delete process.env.YOUTUBE_CHANNEL_ID;
  delete process.env.HELLOBOOKS_MCP_YOUTUBE_API_BASE;
  delete process.env.HELLOBOOKS_MCP_DISABLE_YOUTUBE_FEED;
}

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

/**
 * Stub the three read endpoints. '414G06fw8Z8' is in the baked registry (so we
 * can assert enrichment); 'LIVEonly111' is a new live-only upload; 'PRIV0000000'
 * is private and must be dropped; the playlist lists 414 twice to exercise dedup.
 */
function installHappyFetch(): void {
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.includes('/channels')) {
      return json({ items: [{ contentDetails: { relatedPlaylists: { uploads: 'UUtestuploads' } } }] });
    }
    if (url.includes('/playlistItems')) {
      if (url.includes('pageToken=page2')) {
        return json({ items: [{ contentDetails: { videoId: 'PRIV0000000' } }] });
      }
      return json({
        nextPageToken: 'page2',
        items: [
          { contentDetails: { videoId: '414G06fw8Z8' } },
          { contentDetails: { videoId: 'LIVEonly111' } },
          { contentDetails: { videoId: '414G06fw8Z8' } }, // duplicate
        ],
      });
    }
    if (url.includes('/videos')) {
      return json({
        items: [
          {
            id: '414G06fw8Z8',
            snippet: {
              title: 'Live Title For Registry Video',
              description: 'Fresh description from YouTube.',
              publishedAt: '2026-05-01T10:00:00Z',
              tags: ['bookkeeping', 'smb'],
              thumbnails: { maxres: { url: 'https://i.ytimg.com/vi/414G06fw8Z8/maxresdefault.jpg' } },
            },
            contentDetails: { duration: 'PT3M30S' },
            status: { privacyStatus: 'public' },
          },
          {
            id: 'LIVEonly111',
            snippet: {
              title: 'How to import bank statements',
              description: 'A walkthrough of bank statement import.',
              publishedAt: '2026-12-01T10:00:00Z',
              tags: ['bank feeds'],
            },
            contentDetails: { duration: 'PT1M0S' },
            status: { privacyStatus: 'public' },
          },
          {
            id: 'PRIV0000000',
            snippet: {
              title: 'Private draft',
              description: 'should be dropped',
              publishedAt: '2026-12-10T10:00:00Z',
            },
            contentDetails: { duration: 'PT1M' },
            status: { privacyStatus: 'private' },
          },
        ],
      });
    }
    throw new Error(`unexpected fetch ${url}`);
  }) as typeof fetch;
}

beforeEach(() => { __resetVideosCacheForTests(); });
afterEach(() => {
  globalThis.fetch = realFetch;
  clearCreds();
  __resetVideosCacheForTests();
});

test('no credentials → feed is inert, baked catalog serves', async () => {
  clearCreds();
  assert.equal(isYouTubeConfigured(), false);
  await refreshVideosFromYouTube(); // must be a no-op, never throw
  assert.equal(getVideosMeta().dataSource, 'static-fallback');
  assert.ok(getVideos().length >= 190, 'baked catalog still served');
});

test('a live refresh indexes public uploads only, de-dupes, enriches, newest-first', async () => {
  setCreds();
  installHappyFetch();
  assert.equal(isYouTubeConfigured(), true);
  await refreshVideosFromYouTube();

  const meta = getVideosMeta();
  assert.equal(meta.dataSource, 'youtube-live');
  assert.equal(meta.liveCount, 2, 'private video dropped, duplicate collapsed');

  const videos = getVideos();
  assert.equal(videos.length, 2);
  // Newest first.
  assert.equal(videos[0].id, 'LIVEonly111');
  assert.equal(videos[1].id, '414G06fw8Z8');

  // Private video never surfaces.
  assert.ok(!videos.some((v) => v.id === 'PRIV0000000'));

  // Live metadata wins for freshness.
  const reg = videos.find((v) => v.id === '414G06fw8Z8')!;
  assert.equal(reg.title, 'Live Title For Registry Video');
  assert.equal(reg.uploadDate, '2026-05-01');
  assert.equal(reg.duration, 'PT3M30S');
  assert.deepEqual(reg.tags, ['bookkeeping', 'smb']);
  assert.equal(reg.thumbnailUrl, 'https://i.ytimg.com/vi/414G06fw8Z8/maxresdefault.jpg');
  // Registry enrichment is preserved for a video that is also on the site.
  assert.match(reg.watchPageUrl ?? '', /^https:\/\/hellobooks\.ai\/videos\//);

  // A live-only upload gets a deterministic thumbnail and an inferred category.
  const live = videos.find((v) => v.id === 'LIVEonly111')!;
  assert.equal(live.thumbnailUrl, 'https://i.ytimg.com/vi/LIVEonly111/hqdefault.jpg');
  assert.ok(['demo', 'features', 'overview'].includes(live.category));
});

test('the API key never appears in any served data', async () => {
  setCreds();
  installHappyFetch();
  await refreshVideosFromYouTube();
  const dump = JSON.stringify({
    list: listVideos({ limit: 200 }),
    search: searchVideos({ query: 'bank' }),
    details: getVideoDetails({ id: 'LIVEonly111' }),
    latest: getLatestVideos({ limit: 10 }),
    meta: getVideosMeta(),
  });
  assert.ok(!dump.includes(FAKE_KEY), 'credential must never leak into responses');
});

test('an API failure keeps the last-good snapshot (baked)', async () => {
  setCreds();
  globalThis.fetch = (async () => new Response('nope', { status: 500 })) as typeof fetch;
  await refreshVideosFromYouTube();
  assert.equal(getVideosMeta().dataSource, 'static-fallback', 'failed fetch falls back');
  assert.ok(getVideos().length >= 190);
});

test('ensureVideosWarm loads a live index when configured', async () => {
  setCreds();
  installHappyFetch();
  await ensureVideosWarm();
  assert.equal(getVideosMeta().dataSource, 'youtube-live');
});

test('list_videos reflects the live snapshot and reports dataSource', async () => {
  setCreds();
  installHappyFetch();
  await refreshVideosFromYouTube();
  const r = listVideos({});
  assert.equal(r.dataSource, 'youtube-live');
  assert.equal(r.total, 2);
  assert.ok(r.channels.length >= 6);
  assert.equal(r.channels[0].url, 'https://www.youtube.com/@hellobooksai');
});

test('search_videos ranks a title match above a description-only match', async () => {
  setCreds();
  installHappyFetch();
  await refreshVideosFromYouTube();
  const r = searchVideos({ query: 'import bank statements' });
  assert.ok(r.count >= 1);
  assert.equal(r.videos[0].id, 'LIVEonly111'); // title match wins
  assert.ok((r.videos[0] as { relevance: number }).relevance > 0);
});

test('search_videos over the baked catalog finds a known topic', () => {
  clearCreds();
  const r = searchVideos({ query: 'GST' });
  assert.ok(r.total > 0);
  assert.equal(r.dataSource, 'static-fallback');
});

test('get_video_details resolves by id and by slug, and reports not-found with suggestions', () => {
  clearCreds();
  const all = listVideos({ limit: 200 }).videos;
  const withPage = all.find((v) => v.watchPageUrl);
  assert.ok(withPage, 'expected a registry video with a watch page');

  const byId = getVideoDetails({ id: withPage!.id });
  assert.equal(byId.found, true);
  assert.equal(byId.video!.id, withPage!.id);

  const slug = withPage!.watchPageUrl!.split('/videos/')[1];
  const bySlug = getVideoDetails({ slug });
  assert.equal(bySlug.found, true);
  assert.equal(bySlug.video!.id, withPage!.id);

  const missing = getVideoDetails({ id: 'totally-not-a-real-id' });
  assert.equal(missing.found, false);
  assert.ok(Array.isArray(missing.suggestions));

  const neither = getVideoDetails({});
  assert.equal(neither.found, false);
});

test('get_latest_videos returns newest first and respects limit', () => {
  clearCreds();
  const r = getLatestVideos({ limit: 5 });
  assert.equal(r.count, 5);
  const dates = r.videos.map((v) => v.uploadDate).filter(Boolean) as string[];
  const sorted = [...dates].sort((a, b) => b.localeCompare(a));
  assert.deepEqual(dates, sorted, 'videos must be newest-first');
});
