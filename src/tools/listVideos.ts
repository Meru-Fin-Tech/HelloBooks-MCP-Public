import { z } from 'zod';
import { CHANNEL_IDS, YOUTUBE_CHANNEL, YOUTUBE_CHANNELS, channelLink } from '../data/videos.js';
import type { Video, VideoCategory, ChannelId } from '../data/videos.js';
import { getVideos, getVideosMeta } from '../youtubeFeed.js';

export const listVideosSchema = {
  category: z.enum(['demo', 'features', 'overview']).optional()
    .describe('Filter to one video category (demo, features, overview).'),
  featuredOnly: z.boolean().optional()
    .describe('If true, only return videos flagged as featured on the marketing site.'),
  query: z.string().min(2).max(120).optional()
    .describe('Optional substring match against video title, description, topic label and tags (e.g. "GST filing", "payroll").'),
  limit: z.number().int().min(1).max(200).optional()
    .describe('Maximum videos to return (default 25). `total` in the response is the full match count; raise limit or narrow with query to see more.'),
  channel: z.enum(CHANNEL_IDS).optional()
    .describe('Filter to videos from one HelloBooks YouTube channel.'),
};

export interface ListVideosArgs {
  category?: VideoCategory;
  featuredOnly?: boolean;
  query?: string;
  limit?: number;
  channel?: ChannelId;
}

function matchesQuery(v: Video, q: string): boolean {
  const needle = q.toLowerCase();
  return (
    v.title.toLowerCase().includes(needle) ||
    v.description.toLowerCase().includes(needle) ||
    (v.topic?.toLowerCase().includes(needle) ?? false) ||
    (v.tags?.some((t) => t.toLowerCase().includes(needle)) ?? false)
  );
}

const DEFAULT_LIMIT = 25;

function liveNote(channel?: ChannelId): string {
  return (
    'Live index of the public uploads on the configured HelloBooks YouTube channels ' +
    '(YouTube Data API v3), each with its real publish date, duration and tags. ' +
    'Videos that also appear on the marketing site additionally carry a ' +
    'hellobooks.ai/videos/<slug> watch page. Results are capped by `limit` ' +
    `(default 25) — \`total\` is the full match count. See ${channelLink(channel)}.`
  );
}

function bakedNote(channel?: ChannelId): string {
  return (
    'These are the videos curated on the HelloBooks marketing site (homepage plus the per-page registry), ' +
    'each with a real upload date, duration and a hellobooks.ai/videos/<slug> watch page where available. ' +
    'Results are capped by `limit` (default 25) — `total` is the full match count. This is not a live mirror of the YouTube channels. For every upload, ' +
    `see ${channelLink(channel)}.`
  );
}

export function listVideos(args: ListVideosArgs) {
  let results: Video[] = getVideos();
  if (args.channel)     results = results.filter((v) => v.channel === args.channel);
  if (args.category)    results = results.filter((v) => v.category === args.category);
  if (args.featuredOnly) results = results.filter((v) => v.featured);
  if (args.query)       results = results.filter((v) => matchesQuery(v, args.query!));

  const total = results.length;
  const shown = results.slice(0, args.limit ?? DEFAULT_LIMIT);
  const meta = getVideosMeta();

  return {
    videos: shown,
    count: shown.length,
    total,
    channel: YOUTUBE_CHANNEL,
    channels: YOUTUBE_CHANNELS,
    // Provenance so a caller can act on freshness, mirroring the pricing/article
    // feeds: 'youtube-live' once the channel index is warm, else 'static-fallback'.
    dataSource: meta.dataSource,
    lastFetchedAt: meta.lastFetchedAt,
    note: meta.dataSource === 'youtube-live' ? liveNote(args.channel) : bakedNote(args.channel),
    source: 'https://hellobooks.ai',
  };
}
