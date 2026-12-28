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

test('mergeFeedPosts: curated beats feed, and feed beats an older baked copy', () => {
  const post = (title: string) => ({ ...sample('7100000000000000001', '2026-01-01'), title });
  assert.deepEqual(mergeFeedPosts([post('feed')], [post('curated')], [post('baked')]).map((p) => p.title), ['curated']);
  assert.deepEqual(mergeFeedPosts([post('feed')], [], [post('baked')]).map((p) => p.title), ['feed']);
  assert.deepEqual(mergeFeedPosts([], [], [post('baked')]).map((p) => p.title), ['baked']);
});

test('parseSocialFeed rejects a malformed body', () => {
  assert.equal(parseSocialFeed({ version: 1, posts: [{ id: 5 }] }), null);
  assert.equal(parseSocialFeed('not json'), null);
  assert.deepEqual(parseSocialFeed({ posts: [] })?.posts, [], 'an empty feed is valid');
});

test('parseSocialFeed drops bad rows and keeps the good ones', () => {
  const good = sample('7100000000000000002', '2026-01-01');
  const bad = [
    { ...good, linkedinUrl: 'javascript:alert(1)' },
    { ...good, linkedinUrl: 'https://evil.example/feed/update/urn:li:activity:1/' },
    { ...good, linkedinUrl: 'https://www.linkedin.com/company/hellobooksai/posts/' },
    { ...good, hellobooksUrl: 'https://hellobooks.ai.evil.example/' },
    { ...good, publishedAt: 'soon' },
    { ...good, title: '' },
  ];
  const parsed = parseSocialFeed({ posts: [good, ...bad] });
  assert.deepEqual(parsed?.posts.map((p) => p.id), [good.id]);
  assert.equal(parsed?.rejected, bad.length);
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
