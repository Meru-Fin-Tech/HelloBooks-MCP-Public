import { z } from 'zod';
import { YOUTUBE_CHANNELS } from '../data/videos.js';
import type { YouTubeChannel } from '../data/videos.js';

export const listChannelsSchema = {
  country: z.string().length(2).optional()
    .describe('Filter by 2-letter ISO country code (e.g. "US", "IN", "GB").'),
};

export interface ListChannelsArgs {
  country?: string;
}

export function listChannels(args: ListChannelsArgs) {
  let results: readonly YouTubeChannel[] = YOUTUBE_CHANNELS;
  if (args.country) {
    const upper = args.country.toUpperCase();
    results = results.filter((c) => !c.country || c.country === upper);
  }

  return {
    channels: results,
    count: results.length,
    note: 'All official HelloBooks YouTube channels. The main channel hosts the majority of content; country channels carry region-specific videos.',
    source: 'https://hellobooks.ai',
  };
}
