/**
 * HelloBooks support knowledge base — docs guides + help articles.
 *
 * Baked snapshot of hellobooks.ai/api/feed/knowledge-base.json (articles only —
 * slug/title/category/summary/keywords/url). The live overlay
 * (../knowledgeBaseFeed.ts) adds the full retrieval PASSAGES (per-heading text
 * chunks) when the feed is reachable; none are baked here to keep the module
 * lean, so cold-start / offline search runs over article summaries.
 *
 * Public-only help content. No customer data, no tenant-scoped steps.
 */
import BAKED from './knowledgeBase.json' with { type: 'json' };

export interface KbArticle {
  slug: string;
  title: string;
  category: string;
  summary: string;
  keywords: string[];
  updatedAt?: string;
  /** Absolute hellobooks.ai docs URL. */
  url: string;
}

/** A per-heading retrieval chunk — only present from the live feed. */
export interface KbPassage {
  slug: string;
  title: string;
  heading: string;
  text: string;
  updatedAt?: string;
  id: string;
  /** Absolute hellobooks.ai docs URL, usually with a #heading fragment. */
  url: string;
}

export interface KbInfo {
  revision: string;
  canonicalRoot: string;
  supportEmail: string;
  /** How a caller should answer from this KB (cite URLs, refer the uncertain). */
  answerPolicy: string;
}

interface BakedShape {
  revision: string | number;
  canonicalRoot: string;
  supportEmail: string;
  answerPolicy: string;
  articles: KbArticle[];
}

const RAW = BAKED as BakedShape;

export const KB_INFO: KbInfo = {
  revision: String(RAW.revision),
  canonicalRoot: RAW.canonicalRoot,
  supportEmail: RAW.supportEmail,
  answerPolicy: RAW.answerPolicy,
};

export const KB_ARTICLES: KbArticle[] = RAW.articles;

/** No passages are baked — they are supplied by the live feed only. */
export const KB_PASSAGES: KbPassage[] = [];
