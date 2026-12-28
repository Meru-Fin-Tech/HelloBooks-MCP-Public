import { z } from 'zod';
import { CHANNEL_IDS, YOUTUBE_CHANNEL, YOUTUBE_CHANNELS, channelLink } from '../data/videos.js';
import type { Video, VideoCategory, ChannelId } from '../data/videos.js';
import { getVideos, getVideosMeta } from '../youtubeFeed.js';

export const searchVideosSchema = {
  query: z.string().min(2).max(120)
    .describe('Keyword or topic to search for across video titles, descriptions, topic labels and tags (e.g. "import bank statements", "GST filing", "invoicing tutorial").'),
  category: z.enum(['demo', 'features', 'overview']).optional()
    .describe('Optionally restrict to one category (demo, features, overview).'),
  limit: z.number().int().min(1).max(50).optional()
    .describe('Maximum videos to return, best match first (default 10).'),
  channel: z.enum(CHANNEL_IDS).optional()
    .describe('Filter to videos from one HelloBooks YouTube channel.'),
};

export interface SearchVideosArgs {
  query: string;
  category?: VideoCategory;
  limit?: number;
  channel?: ChannelId;
}

const DEFAULT_LIMIT = 10;

/**
 * Relevance score for a query against one video. Weighted so a title/topic hit
 * ranks above a description or tag hit. Returns 0 when nothing matches. This is
 * a literal substring/word match over the video's own metadata — it never
 * infers that a video teaches a feature its title/description/tags do not name.
 */
function score(v: Video, needle: string): number {
  const q = needle.toLowerCase();
  const words = q.split(/\s+/).filter((w) => w.length > 1);
  const title = v.title.toLowerCase();
  const topic = v.topic?.toLowerCase() ?? '';
  const desc = v.description.toLowerCase();
  const tags = (v.tags ?? []).map((t) => t.toLowerCase());

  let s = 0;
  if (title.includes(q)) s += 10;
  if (topic && topic.includes(q)) s += 8;
  if (desc.includes(q)) s += 4;
  if (tags.some((t) => t.includes(q))) s += 4;
  // Per-word partial credit so a multi-word query still ranks near-misses.
  for (const w of words) {
    if (title.includes(w)) s += 3;
    if (topic.includes(w)) s += 2;
    if (desc.includes(w)) s += 1;
    if (tags.some((t) => t.includes(w))) s += 1;
  }
  return s;
}

export function searchVideos(args: SearchVideosArgs) {
  let pool: Video[] = getVideos();
  if (args.channel) pool = pool.filter((v) => v.channel === args.channel);
  if (args.category) pool = pool.filter((v) => v.category === args.category);

  const ranked = pool
    .map((v) => ({ v, s: score(v, args.query) }))
    .filter((r) => r.s > 0)
    .sort((a, b) => b.s - a.s || (b.v.uploadDate ?? '').localeCompare(a.v.uploadDate ?? ''));

  const total = ranked.length;
  const shown = ranked.slice(0, args.limit ?? DEFAULT_LIMIT)
    .map((r) => ({ ...r.v, relevance: r.s }));
  const meta = getVideosMeta();

  return {
    query: args.query,
    videos: shown,
    count: shown.length,
    total,
    channel: YOUTUBE_CHANNEL,
    channels: YOUTUBE_CHANNELS,
    dataSource: meta.dataSource,
    lastFetchedAt: meta.lastFetchedAt,
    note:
      total === 0
        ? `No HelloBooks video matched "${args.query}". Browse every upload at ${channelLink(args.channel)}.`
        : 'Videos ranked by how well their own title, topic, description and tags match the query. ' +
          'Relevance is a literal metadata match, not a claim about what each video covers.',
    source: 'https://hellobooks.ai',
  };
}
