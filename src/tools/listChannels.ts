import { z } from 'zod';
import { YOUTUBE_CHANNELS } from '../data/videos.js';
import type { YouTubeChannel } from '../data/videos.js';
import { getVideos, getVideosMeta } from '../youtubeFeed.js';

export const listChannelsSchema = {
  country: z.string().length(2).optional()
    .describe('2-letter ISO country code (e.g. "US", "IN", "GB"). Returns that country\'s channel, if there is one, plus the main channel.'),
};

export interface ListChannelsArgs {
  country?: string;
}

export function listChannels(args: ListChannelsArgs) {
  let results: readonly YouTubeChannel[] = YOUTUBE_CHANNELS;
  if (args.country) {
    const code = args.country.toUpperCase();
    const upper = code === 'UK' ? 'GB' : code; // common non-ISO alias
    results = results.filter((c) => !c.country || c.country === upper);
  }

  // Counted from the catalog being served, so it never goes stale. It can be
  // lower than the channel's real total when that channel is not indexed live.
  const indexed = new Map<string, number>();
  for (const v of getVideos()) {
    if (v.channel) indexed.set(v.channel, (indexed.get(v.channel) ?? 0) + 1);
  }

  return {
    channels: results.map((c) => ({ ...c, indexedVideos: indexed.get(c.id) ?? 0 })),
    count: results.length,
    dataSource: getVideosMeta().dataSource,
    note:
      'Official HelloBooks YouTube channels. `indexedVideos` is how many videos these tools can return for the ' +
      'channel, not its total uploads — open the channel URL for everything.',
    source: 'https://hellobooks.ai',
  };
}
