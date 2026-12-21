import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOCIAL_POSTS as BAKED, type SocialPost } from '../src/data/socialPosts.js';
import {
  mergeFeedPosts,
  parseSocialFeed,
  getSocialPosts,
  getSocialPostsMeta,
  refreshSocialFromFeed,
  __resetSocialCacheForTests,
} from '../src/socialFeed.js';

const sample = (id: string, publishedAt: string): SocialPost => ({
  id,
  linkedinUrl: `https://www.linkedin.com/feed/update/urn:li:activity:${id}/`,
  platform: 'linkedin',
  author: 'hellobooksai',
  title: `t-${id}`,
  excerpt: 'a sufficiently long excerpt for the invariant',
  topic: 'gst',
  tags: ['gst', 'discovered'],
  mediaType: 'image',
  publishedAt,
});

test('mergeFeedPosts appends a new id and sorts newest-first', () => {
  const merged = mergeFeedPosts([sample('9999999999999999999', '2099-01-01')]);
  assert.equal(merged.length, BAKED.length + 1);
  assert.equal(merged[0]!.id, '9999999999999999999');
});

test('mergeFeedPosts never overwrites a baked/curated entry', () => {
  const bakedId = BAKED[0]!.id;
  const bakedTitle = BAKED[0]!.title;
  const merged = mergeFeedPosts([{ ...sample(bakedId, '2099-12-31'), title: 'HIJACK' }]);
  assert.equal(merged.length, BAKED.length);
  assert.equal(merged.find((p) => p.id === bakedId)!.title, bakedTitle);
});

test('parseSocialFeed rejects a malformed body', () => {
  assert.equal(parseSocialFeed({ version: 1, posts: [{ id: 5 }] }).success, false);
  assert.equal(parseSocialFeed('not json').success, false);
});

test('getSocialPosts returns baked when the feed is disabled', () => {
  process.env.HELLOBOOKS_MCP_DISABLE_SOCIAL_FEED = '1';
  __resetSocialCacheForTests();
  assert.equal(getSocialPosts().length, BAKED.length);
  assert.equal(getSocialPostsMeta().dataSource, 'static-fallback');
  delete process.env.HELLOBOOKS_MCP_DISABLE_SOCIAL_FEED;
  __resetSocialCacheForTests();
});

test('refreshSocialFromFeed keeps baked snapshot on a hard fetch failure', async () => {
  process.env.HELLOBOOKS_MCP_SOCIAL_FEED_URL = 'http://127.0.0.1:1/social.json';
  __resetSocialCacheForTests();
  await refreshSocialFromFeed();
  assert.equal(getSocialPostsMeta().dataSource, 'static-fallback');
  assert.equal(getSocialPosts().length, BAKED.length);
  delete process.env.HELLOBOOKS_MCP_SOCIAL_FEED_URL;
  __resetSocialCacheForTests();
});

test('refreshSocialFromFeed merges a well-formed live feed', async () => {
  const realFetch = globalThis.fetch;
  const body = JSON.stringify({
    version: 1,
    generatedAt: '2027-01-01T00:00:00Z',
    posts: [sample('8888888888888888888', '2027-01-01')],
  });
  globalThis.fetch = (async () => new Response(body, { status: 200 })) as typeof fetch;
  process.env.HELLOBOOKS_MCP_SOCIAL_FEED_URL = 'https://x.test/social.json';
  __resetSocialCacheForTests();
  try {
    await refreshSocialFromFeed();
    assert.equal(getSocialPostsMeta().dataSource, 'live-feed');
    assert.ok(getSocialPosts().some((p) => p.id === '8888888888888888888'));
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.HELLOBOOKS_MCP_SOCIAL_FEED_URL;
    __resetSocialCacheForTests();
  }
});

test('refreshSocialFromFeed keeps baked snapshot on a malformed live feed', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () => new Response('{"posts":[{"id":5}]}', { status: 200 })) as typeof fetch;
  process.env.HELLOBOOKS_MCP_SOCIAL_FEED_URL = 'https://x.test/social.json';
  __resetSocialCacheForTests();
  try {
    await refreshSocialFromFeed();
    assert.equal(getSocialPostsMeta().dataSource, 'static-fallback');
    assert.equal(getSocialPosts().length, BAKED.length);
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.HELLOBOOKS_MCP_SOCIAL_FEED_URL;
    __resetSocialCacheForTests();
  }
});
