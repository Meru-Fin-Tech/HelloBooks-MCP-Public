import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { SocialPost } from '../src/data/socialPosts.js';
import { listSocialPosts, searchSocialPosts } from '../src/tools/listSocialPosts.js';
import { __resetSocialCacheForTests, refreshSocialFromFeed } from '../src/socialFeed.js';

const post = (n: number, fields: Partial<SocialPost>): SocialPost => ({
  id: `710000000000000010${n}`,
  linkedinUrl: `https://www.linkedin.com/feed/update/urn:li:activity:710000000000000010${n}/`,
  platform: 'linkedin',
  author: 'hellobooksai',
  title: 'Title',
  excerpt: 'An excerpt long enough to be realistic.',
  topic: 'general',
  tags: [],
  mediaType: 'image',
  publishedAt: `2026-01-0${n}`,
  ...fields,
});

const POSTS = [
  post(1, { title: 'File GST returns on time', topic: 'gst', tags: ['GST', 'India'], country: 'IN' }),
  post(2, { title: 'Smarter books', topic: 'ai-bookkeeping', tags: ['#AI'], excerpt: 'Exceptions go to a human in review.' }),
  post(3, { title: 'Retail stock tips', topic: 'inventory', tags: ['retail'], country: 'GB', excerpt: 'Maintain stock levels.' }),
];

const realFetch = globalThis.fetch;
const ids = (r: { posts: SocialPost[] }) => r.posts.map((p) => Number(p.id.slice(-1)));

before(async () => {
  __resetSocialCacheForTests();
  globalThis.fetch = (async () => new Response(JSON.stringify({ posts: POSTS }))) as typeof fetch;
  await refreshSocialFromFeed();
});
after(() => {
  globalThis.fetch = realFetch;
  __resetSocialCacheForTests();
});

test('list_social_posts returns newest-first with provenance meta', () => {
  const r = listSocialPosts({});
  assert.deepEqual(ids(r), [3, 2, 1]);
  assert.equal(r._meta.dataSource, 'live-feed');
  assert.equal(listSocialPosts({ limit: 1 }).posts.length, 1);
});

test('list_social_posts filters match whole tags, topics and countries', () => {
  assert.deepEqual(ids(listSocialPosts({ tag: 'ai' })), [2], '"ai" must not match "retail"');
  assert.deepEqual(ids(listSocialPosts({ tag: '#gst' })), [1]);
  assert.deepEqual(ids(listSocialPosts({ topic: 'AI bookkeeping' })), [2]);
  assert.deepEqual(ids(listSocialPosts({ country: 'uk' })), [3]);
  assert.deepEqual(ids(listSocialPosts({ query: 'the gst return' })), [1]);
});

test('search_social_posts ignores filler words and partial-word noise', () => {
  assert.deepEqual(ids(searchSocialPosts({ query: 'how to file gst returns' })), [1]);
  assert.deepEqual(ids(searchSocialPosts({ query: 'ai' })), [2]);
  for (const query of ['weather in paris', 'how to', '??']) {
    const r = searchSocialPosts({ query });
    assert.equal(r.total, 0, query);
    assert.match(r.note, /No HelloBooks LinkedIn post matched/);
  }
});

test('an empty catalog says so and links the company page', () => {
  process.env.HELLOBOOKS_MCP_DISABLE_SOCIAL_FEED = '1';
  __resetSocialCacheForTests();
  try {
    if (listSocialPosts({}).catalogSize > 0) return; // baked posts have since been added
    for (const r of [listSocialPosts({}), searchSocialPosts({ query: 'gst' })]) {
      assert.match(r.note, /mirrored here yet.*linkedin\.com\/company\/hellobooksai/);
    }
  } finally {
    delete process.env.HELLOBOOKS_MCP_DISABLE_SOCIAL_FEED;
  }
});
