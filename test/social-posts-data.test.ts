import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOCIAL_POSTS, CURATED_SOCIAL_POSTS } from '../src/data/socialPosts.js';
import { parseSocialFeed } from '../src/socialFeed.js';

test('every shipped social post is a real, linkable post', () => {
  assert.ok(SOCIAL_POSTS.length >= CURATED_SOCIAL_POSTS.length);
  const parsed = parseSocialFeed({ posts: SOCIAL_POSTS });
  assert.equal(parsed?.rejected, 0, 'shipped posts must pass the feed validation');
  for (const p of SOCIAL_POSTS) {
    assert.doesNotMatch(p.id, /0{8}/, 'placeholder id');
    assert.match(p.id, /^\d{5,}$/); // LinkedIn activity id
    assert.ok(p.linkedinUrl.startsWith('https://www.linkedin.com/'));
    assert.equal(p.platform, 'linkedin');
    assert.equal(p.author, 'hellobooksai');
    assert.ok(p.title.length > 0);
    assert.ok(p.excerpt.length >= 20); // list invariant, like articles
    assert.ok(p.topic.length > 0);
    assert.ok(Array.isArray(p.tags));
    assert.ok(['image', 'document', 'text'].includes(p.mediaType));
    assert.match(p.publishedAt, /^\d{4}-\d{2}-\d{2}/);
    if (p.hellobooksUrl) assert.ok(p.hellobooksUrl.startsWith('https://hellobooks.ai'));
  }
});

test('curated entries win over a same-id discovered entry (no duplicate ids)', () => {
  const ids = SOCIAL_POSTS.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
});
