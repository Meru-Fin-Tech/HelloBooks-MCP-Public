import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listSocialPosts, searchSocialPosts } from '../src/tools/listSocialPosts.js';
import { __resetSocialCacheForTests } from '../src/socialFeed.js';

test('list_social_posts returns newest-first with provenance meta', () => {
  __resetSocialCacheForTests();
  const r = listSocialPosts({});
  assert.ok(r.posts.length >= 1);
  assert.ok(r.catalogSize >= r.count);
  assert.ok(['live-feed', 'static-fallback'].includes(r._meta.dataSource));
  for (let i = 1; i < r.posts.length; i++) {
    assert.ok(r.posts[i - 1]!.publishedAt >= r.posts[i]!.publishedAt);
  }
});

test('list_social_posts filters by tag and respects limit', () => {
  const byTag = listSocialPosts({ tag: 'ai' });
  assert.ok(byTag.posts.every((p) => p.tags.some((t) => t.toLowerCase().includes('ai'))));
  const limited = listSocialPosts({ limit: 1 });
  assert.ok(limited.posts.length <= 1);
});

test('list_social_posts tolerates posts with no optional cross-links', () => {
  assert.doesNotThrow(() => listSocialPosts({ country: 'IN' }));
});

test('search_social_posts ranks and never returns 0-score noise', () => {
  const r = searchSocialPosts({ query: 'bookkeeping' });
  assert.ok(Array.isArray(r.posts));
  assert.ok(r.posts.every((p) => typeof p.relevance === 'number' && p.relevance > 0));
});
