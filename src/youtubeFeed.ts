/**
 * Live YouTube federation for the official @hellobooksai channel.
 *
 * Indexes every PUBLIC upload on the channel via the YouTube Data API v3 and
 * serves it through `list_videos`, `search_videos`, `get_video_details` and
 * `get_latest_videos` — so a new upload appears to MCP clients WITHOUT a
 * rebuild, commit, or deploy.
 *
 * Direction of truth — same opportunistic-refresh design as pricingFeed.ts /
 * articlesFeed.ts:
 *   - The baked catalog in src/data/videos.ts (curated homepage videos + the
 *     193-entry marketing registry) is the AVAILABILITY GUARANTEE. It always
 *     serves: on cold start, when no credentials are configured, and whenever a
 *     YouTube call fails. No new failure mode is introduced.
 *   - YouTube is the FRESHNESS OVERLAY. Once a background refresh lands, the
 *     live public uploads replace the snapshot, each enriched from the registry
 *     where the id matches (the hellobooks.ai/videos/<slug> watch page, the
 *     routes it is featured on, its topic label and curated category/featured
 *     flags are kept; title, description, publish date, duration and tags come
 *     live from the channel).
 *   - getVideos() is SYNCHRONOUS and never blocks on the network. It returns the
 *     current snapshot and kicks a throttled background refresh if stale.
 *   - YouTube is NOT called on every MCP request: a successful index is served
 *     for TTL_MS (6h) and a refresh is attempted at most once per
 *     MIN_REFETCH_GAP_MS (30min). A full channel index of ~200 videos costs
 *     ~1 (channels) + ~4 (playlistItems) + ~4 (videos) ≈ 9 quota units, well
 *     inside the default 10,000/day.
 *
 * Credentials are read ONLY from server-side env and never appear in any MCP
 * response:
 *   YOUTUBE_API_KEY      YouTube Data API v3 key (required to enable the feed)
 *   YOUTUBE_CHANNEL_ID   the main channel's UC… id (required to enable the feed)
 *   YOUTUBE_CHANNEL_IDS  comma-separated channelId:label pairs for multi-channel
 *                        (e.g. "UCxxx:main,UCyyy:usa,UCzzz:india"); when set,
 *                        YOUTUBE_CHANNEL_ID is ignored.
 *
 * With either unset — the default — the feed is inert: no outbound calls, baked
 * data serves, and getVideosMeta().dataSource stays 'static-fallback'.
 *
 * Other env (all optional):
 *   HELLOBOOKS_MCP_DISABLE_YOUTUBE_FEED=1  pin to baked data, never fetch
 *   HELLOBOOKS_MCP_YOUTUBE_API_BASE=<url>  override the API base (tests/proxy)
 *   HELLOBOOKS_MCP_DEBUG=1                 log refresh failures to stderr
 *
 * Scope: public, read-only. This module only ever issues GET requests to the
 * three read endpoints below — it never writes, uploads, or deletes anything.
 */

import { z } from 'zod';
import {
  VIDEOS as BAKED_VIDEOS,
  buildVideo,
  registryEnrichment,
  classifyLiveCategory,
  VIDEOS_BY_ID,
} from './data/videos.js';
import type { Video, VideoCategory, ChannelId } from './data/videos.js';

const DEFAULT_API_BASE = 'https://www.googleapis.com/youtube/v3';
const FETCH_TIMEOUT_MS = 8000;
const TTL_MS = 6 * 60 * 60 * 1000;         // serve a successful index for 6 hours
const MIN_REFETCH_GAP_MS = 30 * 60 * 1000; // attempt a refresh at most every 30 min
const PLAYLIST_PAGE_SIZE = 50;             // API max per page
const VIDEO_DETAIL_BATCH = 50;             // API max ids per videos.list call
const MAX_PLAYLIST_PAGES = 40;             // hard cap: ≤2,000 uploads indexed

function feedDisabled(): boolean {
  return process.env.HELLOBOOKS_MCP_DISABLE_YOUTUBE_FEED === '1';
}

function apiBase(): string {
  return process.env.HELLOBOOKS_MCP_YOUTUBE_API_BASE ?? DEFAULT_API_BASE;
}

interface ChannelCredential {
  channelId: string;
  label: ChannelId;
}

function credentials(): { apiKey: string; channels: ChannelCredential[] } | null {
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (!apiKey) return null;

  const multiRaw = process.env.YOUTUBE_CHANNEL_IDS?.trim();
  if (multiRaw) {
    const channels = multiRaw.split(',').map((pair) => {
      const [channelId, label] = pair.trim().split(':');
      return { channelId: channelId.trim(), label: (label?.trim() ?? 'main') as ChannelId };
    }).filter((c) => c.channelId.length > 0);
    if (channels.length > 0) return { apiKey, channels };
  }

  const channelId = process.env.YOUTUBE_CHANNEL_ID?.trim();
  if (!channelId) return null;
  return { apiKey, channels: [{ channelId, label: 'main' }] };
}

/** True when the live feed is both enabled and has credentials to run. */
export function isYouTubeConfigured(): boolean {
  return !feedDisabled() && credentials() !== null;
}

// --- YouTube Data API v3 response schemas (only the fields we read) ----------
// Unknown fields pass through; a response that is missing what we need fails
// validation and triggers fallback rather than producing a malformed video.

const channelsSchema = z.object({
  items: z.array(z.object({
    contentDetails: z.object({
      relatedPlaylists: z.object({ uploads: z.string() }),
    }),
  })),
});

const playlistItemsSchema = z.object({
  nextPageToken: z.string().optional(),
  items: z.array(z.object({
    contentDetails: z.object({ videoId: z.string() }),
  })),
});

const thumbSchema = z.object({ url: z.string() }).optional();

const videosSchema = z.object({
  items: z.array(z.object({
    id: z.string(),
    snippet: z.object({
      title: z.string(),
      description: z.string(),
      publishedAt: z.string(),
      tags: z.array(z.string()).optional(),
      thumbnails: z.object({
        maxres: thumbSchema,
        standard: thumbSchema,
        high: thumbSchema,
        medium: thumbSchema,
        default: thumbSchema,
      }).optional(),
    }),
    contentDetails: z.object({ duration: z.string() }),
    status: z.object({ privacyStatus: z.string() }),
  })),
});

// --- Snapshot cache + background refresh -------------------------------------

type DataSource = 'youtube-live' | 'static-fallback';

interface Snapshot {
  videos: Video[];
  source: DataSource;
  fetchedAt: number;
  liveCount: number; // public uploads indexed from the channel (0 when baked)
}

let current: Snapshot = {
  videos: BAKED_VIDEOS,
  source: 'static-fallback',
  fetchedAt: 0,
  liveCount: 0,
};
let refreshing: Promise<void> | null = null;
let nextAllowedFetch = 0;

/** Current video catalog — live channel uploads once warm, baked on cold start. */
export function getVideos(): Video[] {
  maybeRefresh();
  return current.videos;
}

/** Provenance of the data currently being served — surfaced in tool responses. */
export function getVideosMeta() {
  return {
    dataSource: current.source,
    liveCount: current.liveCount,
    lastFetchedAt: current.fetchedAt ? new Date(current.fetchedAt).toISOString() : null,
  };
}

/** Kick off a background refresh if the snapshot is stale and none is in flight. */
function maybeRefresh(): void {
  if (!isYouTubeConfigured() || refreshing) return;
  const now = Date.now();
  if (now < nextAllowedFetch) return;
  if (current.source === 'youtube-live' && now - current.fetchedAt < TTL_MS) return;
  nextAllowedFetch = now + MIN_REFETCH_GAP_MS;
  refreshing = refreshVideosFromYouTube().finally(() => {
    refreshing = null;
  });
}

// --- Fetch helpers -----------------------------------------------------------

async function apiGet(path: string, params: Record<string, string>, apiKey: string): Promise<unknown> {
  const url = new URL(`${apiBase()}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set('key', apiKey);
  const res = await fetch(url, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { accept: 'application/json' },
  });
  if (!res.ok) {
    // Read a short body for the debug log, but never surface it to callers.
    let detail = '';
    try { detail = (await res.text()).slice(0, 200); } catch { /* ignore */ }
    throw new Error(`YouTube ${path} HTTP ${res.status}${detail ? `: ${detail}` : ''}`);
  }
  return res.json();
}

/** Resolve the channel's "uploads" playlist id (holds every public upload). */
async function resolveUploadsPlaylist(channelId: string, apiKey: string): Promise<string> {
  const raw = await apiGet('channels', { part: 'contentDetails', id: channelId }, apiKey);
  const parsed = channelsSchema.parse(raw);
  const uploads = parsed.items[0]?.contentDetails.relatedPlaylists.uploads;
  if (!uploads) throw new Error(`no uploads playlist for channel ${channelId}`);
  return uploads;
}

/** Page through the uploads playlist, returning every video id (de-duplicated). */
async function collectUploadIds(playlistId: string, apiKey: string): Promise<string[]> {
  const ids: string[] = [];
  const seen = new Set<string>();
  let pageToken: string | undefined;
  for (let page = 0; page < MAX_PLAYLIST_PAGES; page++) {
    const params: Record<string, string> = {
      part: 'contentDetails',
      playlistId,
      maxResults: String(PLAYLIST_PAGE_SIZE),
    };
    if (pageToken) params.pageToken = pageToken;
    const parsed = playlistItemsSchema.parse(await apiGet('playlistItems', params, apiKey));
    for (const item of parsed.items) {
      const id = item.contentDetails.videoId;
      if (!seen.has(id)) { seen.add(id); ids.push(id); }
    }
    if (!parsed.nextPageToken) break;
    pageToken = parsed.nextPageToken;
  }
  return ids;
}

function pickThumbnail(
  thumbs: z.infer<typeof videosSchema>['items'][number]['snippet']['thumbnails'],
  id: string,
): string {
  const best =
    thumbs?.maxres?.url ?? thumbs?.standard?.url ?? thumbs?.high?.url ??
    thumbs?.medium?.url ?? thumbs?.default?.url;
  // Deterministic fallback: hqdefault exists for every public video and matches
  // the baked catalog's thumbnail convention.
  return best ?? `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

/**
 * Fetch full details for the given video ids (batched by 50), keeping only
 * PUBLIC videos, and map each to the Video shape enriched from the registry.
 */
async function fetchVideoDetails(ids: string[], apiKey: string, channelLabel: ChannelId): Promise<Video[]> {
  const out: Video[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < ids.length; i += VIDEO_DETAIL_BATCH) {
    const batch = ids.slice(i, i + VIDEO_DETAIL_BATCH);
    const parsed = videosSchema.parse(
      await apiGet('videos', { part: 'snippet,contentDetails,status', id: batch.join(',') }, apiKey),
    );
    for (const item of parsed.items) {
      if (item.status.privacyStatus !== 'public') continue; // public only
      if (seen.has(item.id)) continue;                      // de-duplicate
      seen.add(item.id);
      out.push(liveItemToVideo(item, channelLabel));
    }
  }
  return out;
}

/** Map one videos.list item to a Video, overlaying registry enrichment. */
function liveItemToVideo(item: z.infer<typeof videosSchema>['items'][number], channelLabel: ChannelId = 'main'): Video {
  const { id, snippet, contentDetails } = item;
  const baked = VIDEOS_BY_ID.get(id);
  const enrichment = registryEnrichment(id);
  const category: VideoCategory =
    baked?.category ?? classifyLiveCategory(snippet.title, snippet.description);
  const video = buildVideo(id, {
    title: snippet.title,
    description: snippet.description,
    category,
    featured: baked?.featured ?? false,
    channel: channelLabel,
    // publishedAt is a full ISO timestamp; keep the YYYY-MM-DD date to match the
    // baked registry's uploadDate shape.
    uploadDate: snippet.publishedAt.slice(0, 10),
    duration: contentDetails.duration,
    ...(snippet.tags && snippet.tags.length > 0 ? { tags: snippet.tags } : {}),
    // Registry-only enrichment: topic label, watch page, featured-on routes.
    ...(enrichment.topic ? { topic: enrichment.topic } : {}),
    ...(enrichment.watchPageUrl ? { watchPageUrl: enrichment.watchPageUrl } : {}),
    ...(enrichment.featuredOn ? { featuredOn: enrichment.featuredOn } : {}),
  });
  // buildVideo derives the deterministic hqdefault thumbnail; prefer YouTube's
  // own higher-resolution thumbnail when the snippet carries one.
  video.thumbnailUrl = pickThumbnail(snippet.thumbnails, id);
  return video;
}

/**
 * Index the channel's public uploads and swap in a fresh snapshot. Never throws
 * — on missing credentials, or any network / HTTP / validation failure, the
 * last-good snapshot (baked, or a previous live index) is kept.
 */
export async function refreshVideosFromYouTube(): Promise<void> {
  if (feedDisabled()) return;
  const creds = credentials();
  if (!creds) return;
  try {
    const allVideos: Video[] = [];
    const seenIds = new Set<string>();
    for (const ch of creds.channels) {
      try {
        const uploads = await resolveUploadsPlaylist(ch.channelId, creds.apiKey);
        const ids = await collectUploadIds(uploads, creds.apiKey);
        const videos = await fetchVideoDetails(ids, creds.apiKey, ch.label);
        for (const v of videos) {
          if (!seenIds.has(v.id)) { seenIds.add(v.id); allVideos.push(v); }
        }
      } catch (chErr) {
        if (process.env.HELLOBOOKS_MCP_DEBUG === '1') {
          process.stderr.write(`[youtubeFeed] channel ${ch.label} failed: ${String(chErr)}\n`);
        }
      }
    }
    if (allVideos.length === 0) throw new Error('all channels returned no public videos');
    allVideos.sort((a, b) => (b.uploadDate ?? '').localeCompare(a.uploadDate ?? ''));
    current = {
      videos: allVideos,
      source: 'youtube-live',
      fetchedAt: Date.now(),
      liveCount: allVideos.length,
    };
  } catch (err) {
    if (process.env.HELLOBOOKS_MCP_DEBUG === '1') {
      process.stderr.write(`[youtubeFeed] refresh failed: ${String(err)}\n`);
    }
  }
}

/**
 * Await a live index before serving (used by the verification script and tests).
 * Unlike getVideos() this may block up to the fetch budget — but only while the
 * snapshot is the baked cold-start copy, and at most once per throttle window.
 */
export async function ensureVideosWarm(): Promise<void> {
  if (!isYouTubeConfigured() || current.source === 'youtube-live') {
    maybeRefresh();
    return;
  }
  if (refreshing) { await refreshing; return; }
  if (Date.now() < nextAllowedFetch) return;
  nextAllowedFetch = Date.now() + MIN_REFETCH_GAP_MS;
  refreshing = refreshVideosFromYouTube().finally(() => { refreshing = null; });
  await refreshing;
}

/** Test-only: reset the snapshot back to baked data. */
export function __resetVideosCacheForTests(): void {
  current = { videos: BAKED_VIDEOS, source: 'static-fallback', fetchedAt: 0, liveCount: 0 };
  refreshing = null;
  nextAllowedFetch = 0;
}

/** Test-only: install a snapshot directly (bypasses the network). */
export function __setVideosSnapshotForTests(videos: Video[]): void {
  current = { videos, source: 'youtube-live', fetchedAt: Date.now(), liveCount: videos.length };
}
