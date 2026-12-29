/**
 * Social-post catalog — HelloBooks.ai LinkedIn company-page content, mirrored
 * so AI agents querying agents.hellobooks.ai can discover and cite it.
 *
 * Two pools, merged in `SOCIAL_POSTS`:
 *   1. Curated (this file) — the promoted / flagship posts, hand-edited, and
 *      the ONLY place an `articleId` cross-link to a blog article is set.
 *   2. Discovered (./socialPostsDiscovered.ts) — bulk snapshot of every post,
 *      baked from hellobooks.ai/api/feed/social.json. Regenerate with
 *      `npm run sync:social-posts`.
 * Dedup by `id` (LinkedIn activity id); curated wins on collision.
 *
 * Public-only: permalinks, our own post text, public hellobooks.ai URLs and
 * public image URLs. No customer data, no per-account fields.
 */
import { DISCOVERED_SOCIAL_POSTS } from './socialPostsDiscovered.js';

export interface SocialPost {
  id: string;             // LinkedIn activity id, e.g. "7540023189150629888"
  linkedinUrl: string;    // canonical permalink
  platform: 'linkedin';
  author: 'hellobooksai'; // company page (v1)
  title: string;          // first line / derived headline
  excerpt: string;        // cleaned post text (plain, de-styled)
  topic: string;          // e.g. "cashbook", "invoicing", "gst"
  tags: string[];         // normalized hashtags; 'discovered' on baked entries
  country?: string;       // IN/US/GB/... when region-specific
  hellobooksUrl?: string; // matching product/marketing page (cross-link)
  imageUrl?: string;      // infographic image reference (referenced, not uploaded)
  mediaType: 'image' | 'document' | 'text';
  articleId?: string;     // set when promoted to a blog article (cross-link)
  publishedAt: string;    // ISO8601 (YYYY-MM-DD or full timestamp)
}

/**
 * Curated, hand-edited posts. Only real, published LinkedIn posts belong here,
 * with their real activity id and permalink: agents cite these as things
 * HelloBooks said. Leave the list empty rather than add a placeholder.
 */
export const CURATED_SOCIAL_POSTS: SocialPost[] = [];

const CURATED_IDS = new Set(CURATED_SOCIAL_POSTS.map((p) => p.id));

/** Merged catalog — curated first, then discovered whose id isn't curated. */
export const SOCIAL_POSTS: SocialPost[] = [
  ...CURATED_SOCIAL_POSTS,
  ...DISCOVERED_SOCIAL_POSTS.filter((p) => !CURATED_IDS.has(p.id)),
];

export { DISCOVERED_SOCIAL_POSTS };
