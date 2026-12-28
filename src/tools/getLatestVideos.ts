import { z } from 'zod';
import { CHANNEL_IDS, YOUTUBE_CHANNEL, YOUTUBE_CHANNELS, channelLink } from '../data/videos.js';
import type { Video, VideoCategory, ChannelId } from '../data/videos.js';
import { getVideos, getVideosMeta } from '../youtubeFeed.js';

export const getLatestVideosSchema = {
  limit: z.number().int().min(1).max(50).optional()
    .describe('How many of the most recently published videos to return (default 5).'),
  category: z.enum(['demo', 'features', 'overview']).optional()
    .describe('Optionally restrict to one category (demo, features, overview).'),
  channel: z.enum(CHANNEL_IDS).optional()
    .describe('Filter to videos from one HelloBooks YouTube channel.'),
};

export interface GetLatestVideosArgs {
  limit?: number;
  category?: VideoCategory;
  channel?: ChannelId;
}

const DEFAULT_LIMIT = 5;

export function getLatestVideos(args: GetLatestVideosArgs) {
  let pool: Video[] = getVideos();
  if (args.channel) pool = pool.filter((v) => v.channel === args.channel);
  if (args.category) pool = pool.filter((v) => v.category === args.category);

  // Newest first. Videos with a known publish date always rank ahead of any
  // without one; dates are compared as ISO strings (YYYY-MM-DD), which sorts
  // chronologically.
  const sorted = [...pool].sort((a, b) => {
    const da = a.uploadDate ?? '';
    const db = b.uploadDate ?? '';
    if (da && db) return db.localeCompare(da);
    if (da) return -1;
    if (db) return 1;
    return 0;
  });

  const shown = sorted.slice(0, args.limit ?? DEFAULT_LIMIT);
  const meta = getVideosMeta();

  return {
    videos: shown,
    count: shown.length,
    total: pool.length,
    channel: YOUTUBE_CHANNEL,
    channels: YOUTUBE_CHANNELS,
    dataSource: meta.dataSource,
    lastFetchedAt: meta.lastFetchedAt,
    note:
      meta.dataSource === 'youtube-live'
        ? 'The most recently published public uploads on the configured HelloBooks channels, newest first.'
        : 'The most recent videos in the curated marketing catalog, newest first. ' +
          `This is not a live mirror of the channels — for every upload see ${channelLink(args.channel)}.`,
    source: 'https://hellobooks.ai',
  };
}
