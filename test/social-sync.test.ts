import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDiscoveredModule } from '../scripts/sync-social-posts.js';
import type { SocialPost } from '../src/data/socialPosts.js';

test('buildDiscoveredModule emits valid TS and drops curated ids', () => {
  const curatedId = '7100000000000000001';
  const posts: SocialPost[] = [
    {
      id: curatedId,
      linkedinUrl: 'https://www.linkedin.com/x',
      platform: 'linkedin',
      author: 'hellobooksai',
      title: 'dup',
      excerpt: 'should be dropped because id is curated',
      topic: 'gst',
      tags: ['gst'],
      mediaType: 'image',
      publishedAt: '2026-01-01',
    },
    {
      id: '7000000000000000099',
      linkedinUrl: 'https://www.linkedin.com/y',
      platform: 'linkedin',
      author: 'hellobooksai',
      title: 'keep',
      excerpt: 'a sufficiently long excerpt to keep',
      topic: 'invoicing',
      tags: ['invoicing', 'discovered'],
      mediaType: 'image',
      publishedAt: '2026-02-02',
    },
  ];
  const src = buildDiscoveredModule(posts, [posts[0]!]);
  assert.ok(src.includes('7000000000000000099'));
  assert.ok(!src.includes(`"id":"${curatedId}"`));
  assert.ok(src.includes('export const DISCOVERED_SOCIAL_POSTS'));
  assert.ok(src.trim().endsWith('];'));
});

test('buildDiscoveredModule handles an empty post list', () => {
  const src = buildDiscoveredModule([]);
  assert.ok(src.includes('export const DISCOVERED_SOCIAL_POSTS: SocialPost[] = ['));
  assert.ok(src.trim().endsWith('];'));
});
