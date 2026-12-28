import { z } from 'zod';
import { YOUTUBE_CHANNEL, YOUTUBE_CHANNELS, YOUTUBE_CHANNELS_BY_ID } from '../data/videos.js';
import type { Video } from '../data/videos.js';
import { getVideos, getVideosMeta } from '../youtubeFeed.js';

export const getVideoDetailsSchema = {
  id: z.string().min(5).max(32).optional()
    .describe('The YouTube video id (e.g. "dPLgK5FCybo"), as returned by list_videos / search_videos.'),
  slug: z.string().min(2).max(200).optional()
    .describe('Alternatively, the marketing watch-page slug — the <slug> in a hellobooks.ai/videos/<slug> URL.'),
};

export interface GetVideoDetailsArgs {
  id?: string;
  slug?: string;
}

function slugOf(v: Video): string | undefined {
  return v.watchPageUrl?.split('/videos/')[1];
}

export function getVideoDetails(args: GetVideoDetailsArgs) {
  const videos = getVideos();
  const meta = getVideosMeta();

  if (!args.id && !args.slug) {
    return {
      found: false,
      error: 'Provide either `id` (YouTube video id) or `slug` (marketing watch-page slug).',
      channel: YOUTUBE_CHANNEL,
      channels: YOUTUBE_CHANNELS,
      dataSource: meta.dataSource,
      source: 'https://hellobooks.ai',
    };
  }

  const match = args.id
    ? videos.find((v) => v.id === args.id)
    : videos.find((v) => slugOf(v) === args.slug);

  if (!match) {
    const needle = (args.id ?? args.slug ?? '').toLowerCase();
    // Offer a few close matches so the caller can recover without re-listing.
    const suggestions = videos
      .filter((v) => v.id.toLowerCase().includes(needle) || v.title.toLowerCase().includes(needle))
      .slice(0, 5)
      .map((v) => ({ id: v.id, title: v.title, watchUrl: v.watchUrl }));
    return {
      found: false,
      error: `No video found for ${args.id ? `id "${args.id}"` : `slug "${args.slug}"`}.`,
      suggestions,
      channel: YOUTUBE_CHANNEL,
      channels: YOUTUBE_CHANNELS,
      dataSource: meta.dataSource,
      note: `Browse every upload at ${YOUTUBE_CHANNEL.url}.`,
      source: 'https://hellobooks.ai',
    };
  }

  return {
    found: true,
    video: match,
    videoChannel: match.channel ? YOUTUBE_CHANNELS_BY_ID.get(match.channel) : undefined,
    channel: YOUTUBE_CHANNEL,
    channels: YOUTUBE_CHANNELS,
    dataSource: meta.dataSource,
    lastFetchedAt: meta.lastFetchedAt,
    source: 'https://hellobooks.ai',
  };
}
