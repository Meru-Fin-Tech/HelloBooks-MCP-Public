import { z } from 'zod';
import { YOUTUBE_CHANNELS } from '../data/videos.js';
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
  channel: z.enum(['main', 'usa', 'india', 'uk', 'australia', 'uae']).optional()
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

function liveNote(): string {
  return (
    'Live index of the public uploads across all HelloBooks YouTube channels ' +
    '(YouTube Data API v3), each with its real publish date, duration and tags. ' +
    'Videos that also appear on the marketing site additionally carry a ' +
    'hellobooks.ai/videos/<slug> watch page. Results are capped by `limit` ' +
    '(default 25) — `total` is the full match count.'
  );
}

function bakedNote(): string {
  return (
    'These are the videos curated on the HelloBooks marketing site (homepage plus the per-page registry), ' +
    'each with a real upload date, duration and a hellobooks.ai/videos/<slug> watch page where available. ' +
    'Results are capped by `limit` (default 25) — `total` is the full match count. This is not a live mirror of the full YouTube channels.'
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
    channels: YOUTUBE_CHANNELS,
    dataSource: meta.dataSource,
    lastFetchedAt: meta.lastFetchedAt,
    note: meta.dataSource === 'youtube-live' ? liveNote() : bakedNote(),
    source: 'https://hellobooks.ai',
  };
}
