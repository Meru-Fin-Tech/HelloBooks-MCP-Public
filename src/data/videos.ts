/**
 * HelloBooks YouTube video catalog — mirrored from the marketing-site
 * source-of-truth at Web-Fire-hellobooks.ai/src/config/homepageVideos.ts.
 *
 * Public-only data: video title, description, category and YouTube IDs/URLs
 * shown on the public homepage. No customer data.
 *
 * Scope note: this mirrors the videos the marketing site curates — the homepage
 * hero + gallery PLUS the per-page video registry (Web-Fire src/config/pageVideos.ts,
 * 193 distinct videos as of 2026-11-27, each with a real uploadDate and duration
 * and a hellobooks.ai/videos/<slug> watch page). It is NOT a live mirror of every
 * upload on the @hellobooksai channel — for the full catalog, point the user at
 * YOUTUBE_CHANNEL.url. Regenerate videoRegistry.json from the registry when the
 * marketing site adds videos.
 *
 * Federation note: once the marketing site exposes a video feed, switch
 * this module to fetch + cache from that endpoint and drop the static copy.
 */

export const CHANNEL_IDS = ['main', 'usa', 'india', 'uk', 'australia', 'uae'] as const;
export type ChannelId = (typeof CHANNEL_IDS)[number];

export interface YouTubeChannel {
  id: ChannelId;
  handle: string;
  url: string;
  description: string;
  /** ISO 3166-1 alpha-2 code; absent on the main (global) channel. */
  country?: string;
}

export const YOUTUBE_CHANNELS: readonly YouTubeChannel[] = [
  {
    id: 'main',
    handle: '@hellobooksai',
    url: 'https://www.youtube.com/@hellobooksai',
    description:
      'Official HelloBooks YouTube channel — product demos, feature walkthroughs ' +
      'and accounting how-to content.',
  },
  {
    id: 'usa',
    handle: '@HelloBooksUSA',
    url: 'https://www.youtube.com/@HelloBooksUSA',
    description: 'HelloBooks USA — US-focused accounting content.',
    country: 'US',
  },
  {
    id: 'india',
    handle: '@HelloBooksIndia',
    url: 'https://www.youtube.com/@HelloBooksIndia',
    description: 'HelloBooks India — India-focused accounting and GST content.',
    country: 'IN',
  },
  {
    id: 'uk',
    handle: '@HelloBooksUK',
    url: 'https://www.youtube.com/@HelloBooksUK',
    description: 'HelloBooks UK — UK-focused accounting, VAT and MTD content.',
    country: 'GB',
  },
  {
    id: 'australia',
    handle: '@HelloBooksAustralia',
    url: 'https://www.youtube.com/@HelloBooksAustralia',
    description: 'HelloBooks Australia — AU-focused accounting, BAS and STP content.',
    country: 'AU',
  },
  {
    id: 'uae',
    handle: '@HelloBooksUAE',
    url: 'https://www.youtube.com/@HelloBooksUAE',
    description: 'HelloBooks UAE — UAE-focused accounting and VAT content.',
    country: 'AE',
  },
];

export const YOUTUBE_CHANNELS_BY_ID: ReadonlyMap<ChannelId, YouTubeChannel> = new Map(
  YOUTUBE_CHANNELS.map((c) => [c.id, c] as const),
);

/** The channel(s) a response should point at: the requested one, else main. */
export function channelLink(id?: ChannelId): string {
  return (YOUTUBE_CHANNELS_BY_ID.get(id ?? 'main') ?? YOUTUBE_CHANNELS[0]).url;
}

/** Backward-compatible single-channel reference (the main channel). */
export const YOUTUBE_CHANNEL = YOUTUBE_CHANNELS[0];

import REGISTRY from './videoRegistry.json' with { type: 'json' };

export type VideoCategory = 'demo' | 'features' | 'overview';

export interface Video {
  id: string; // YouTube video ID
  title: string;
  description: string;
  category: VideoCategory;
  featured: boolean;
  watchUrl: string;
  embedUrl: string;
  thumbnailUrl: string;
  /** Short feature/topic label from the marketing registry, e.g. "GST filing". */
  topic?: string;
  /** ISO date the video was published on YouTube (real registry value). */
  uploadDate?: string;
  /** ISO 8601 duration, e.g. PT2M45S (real registry value). */
  duration?: string;
  /** Dedicated watch page on the marketing site, https://hellobooks.ai/videos/<slug>. */
  watchPageUrl?: string;
  /** Marketing-site routes that embed this video. */
  featuredOn?: string[];
  /** YouTube keyword tags, when sourced live from the Data API (never invented). */
  tags?: string[];
  /** Which HelloBooks YouTube channel this video was uploaded to. */
  channel?: ChannelId;
}

interface VideoSeed {
  id: string;
  title: string;
  description: string;
  category: VideoCategory;
  featured: boolean;
}

// Mirrors HERO_YOUTUBE_VIDEO_ID + HOMEPAGE_GALLERY_VIDEOS in homepageVideos.ts.
const VIDEO_SEEDS: VideoSeed[] = [
  {
    id: 'dPLgK5FCybo',
    title: 'HelloBooks Homepage Demo',
    description: 'The headline demo video featured on the HelloBooks homepage hero.',
    category: 'demo',
    featured: true,
  },
  {
    id: '7_PLftld8n8',
    title: 'HelloBooks Product Demo',
    description: 'See how HelloBooks streamlines bookkeeping workflows with an AI-first experience.',
    category: 'demo',
    featured: true,
  },
  {
    id: 'HShEvjECCuo',
    title: 'Explore Core Features',
    description: 'A quick walkthrough of the product experience and everyday accounting flows.',
    category: 'features',
    featured: false,
  },
  {
    id: '414G06fw8Z8',
    title: 'More HelloBooks In Action',
    description: 'Another demo exploring more of the HelloBooks interface and capabilities.',
    category: 'overview',
    featured: false,
  },
];

interface RegistryEntry {
  id: string;
  title: string;
  description: string;
  topic: string | null;
  uploadDate: string;
  duration: string;
  watchSlug: string;
  featuredOn: string[];
}

const MARKETING_ORIGIN = 'https://hellobooks.ai';

/**
 * Registry videos that were NOT uploaded to the main channel. The marketing
 * registry does not record the channel, so this comes from YouTube's oEmbed
 * `author_url` (checked for all baked videos on 2026-12-28). When
 * videoRegistry.json is regenerated, add any new country-channel video here —
 * anything missing is labelled 'main'. The live feed does not rely on this.
 */
const BAKED_CHANNEL_BY_VIDEO_ID: ReadonlyMap<string, ChannelId> = new Map<string, ChannelId>([
  ...['e-JuBTQOXWo', 'tAxGVJ0Su9o', 'Ow5wO-S4Ayo', 'JBMkO1mIqtc', 'pZgTCsSON8k', 'K8M9Nh9Nqcw',
    'sYXikCLgyV0', '6V97G_eQw2Y', 'uyyU5J9IXjs', 'p7RiudW1v-c', 'w_cpqsVrvxE'].map((id) => [id, 'usa'] as const),
  ...['Da1mWvJvhpo', 'fQyyt_AuAtA'].map((id) => [id, 'india'] as const),
  ['RSnGkw2iwO4', 'uk'],
]);

/**
 * Build a full Video from a YouTube video id plus its catalog fields. The
 * watch / embed / thumbnail URLs are deterministic functions of the id — valid
 * for any public upload — so the live YouTube feed reuses this exact builder
 * rather than re-deriving them. Exported for src/youtubeFeed.ts.
 */
export function buildVideo(
  id: string,
  fields: Omit<Video, 'id' | 'watchUrl' | 'embedUrl' | 'thumbnailUrl'>,
): Video {
  return {
    id,
    ...fields,
    channel: fields.channel ?? BAKED_CHANNEL_BY_VIDEO_ID.get(id) ?? 'main',
    watchUrl: `https://www.youtube.com/watch?v=${id}`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&playsinline=1&controls=1`,
    thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
  };
}

const registryById = new Map((REGISTRY as RegistryEntry[]).map((r) => [r.id, r] as const));

/**
 * Registry enrichment for a video id — the marketing-site watch page, the
 * routes it is featured on, and its topic label. Exported so the live YouTube
 * feed can overlay these onto fresh channel metadata (a live upload that also
 * appears in the registry keeps its hellobooks.ai/videos/<slug> watch page).
 */
export function registryEnrichment(id: string): Partial<Video> {
  return registryFields(registryById.get(id));
}

/**
 * Coarse content bucket for a live upload that is NOT in the curated seeds or
 * registry. This is a presentation bucket (demo / features / overview) for the
 * `category` filter, inferred from wording — never a claim about what the video
 * teaches. Anything not clearly a demo or an overview defaults to 'features',
 * matching how registry videos are already bucketed.
 */
export function classifyLiveCategory(title: string, description: string): VideoCategory {
  const text = `${title} ${description}`.toLowerCase();
  if (/\bdemo\b|walkthrough|how to|tutorial|step[- ]by[- ]step/.test(text)) return 'demo';
  if (/overview|introduc|what is|meet |getting started|explained/.test(text)) return 'overview';
  return 'features';
}

function registryFields(r: RegistryEntry | undefined): Partial<Video> {
  if (!r) return {};
  return {
    ...(r.topic ? { topic: r.topic } : {}),
    uploadDate: r.uploadDate,
    duration: r.duration,
    watchPageUrl: `${MARKETING_ORIGIN}/videos/${r.watchSlug}`,
    featuredOn: r.featuredOn,
  };
}

// Curated homepage videos first (featured flag preserved). When the same video is
// also in the registry, the registry's real title/description win — the curated
// seed copy for those is generic ("More HelloBooks In Action").
const curated: Video[] = VIDEO_SEEDS.map((v) => {
  const r = registryById.get(v.id);
  return buildVideo(v.id, {
    title: r?.title ?? v.title,
    description: r?.description ?? v.description,
    category: v.category,
    featured: v.featured,
    ...registryFields(r),
  });
});

const curatedIds = new Set(curated.map((v) => v.id));
const fromRegistry: Video[] = (REGISTRY as RegistryEntry[])
  .filter((r) => !curatedIds.has(r.id))
  .map((r) => buildVideo(r.id, {
    title: r.title,
    description: r.description,
    category: 'features',
    featured: false,
    ...registryFields(r),
  }));

export const VIDEOS: Video[] = [...curated, ...fromRegistry];

/** Baked videos indexed by YouTube id — used by the live feed for enrichment. */
export const VIDEOS_BY_ID: ReadonlyMap<string, Video> = new Map(
  VIDEOS.map((v) => [v.id, v] as const),
);
