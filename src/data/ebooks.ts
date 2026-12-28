/**
 * Free e-books published on hellobooks.ai.
 *
 * Public-only: title, contents, headline figures and download links for books
 * that are live on the marketing site. Every figure here is quoted from the
 * book, which names its source and year; keep the two in step when a new
 * edition changes the numbers.
 */

export interface EbookFigure {
  value: string;
  label: string;
  source: string;
}

export interface EbookPart {
  title: string;
  chapters: string[];
}

export interface Ebook {
  id: string;
  title: string;
  subtitle: string;
  author: string;
  authorBio: string;
  publishedAt: string;          // YYYY-MM-DD, first live on hellobooks.ai
  evidenceCurrentTo: string;    // YYYY-MM-DD
  pages: number;
  price: 'free';
  landingUrl: string;
  downloads: { pdf: string; epub: string };
  coverUrl: string;
  summary: string;
  audience: string;
  headlineFigures: EbookFigure[];
  parts: EbookPart[];
  backMatter: string[];
  disclosure: string;
  notAdvice: string;
}

const SITE_ROOT = 'https://hellobooks.ai';

export const EBOOKS: Ebook[] = [
  {
    id: 'the-intelligent-ledger',
    title: 'The Intelligent Ledger',
    subtitle: 'How AI Is Rewiring Fintech',
    author: 'Harnish Shah',
    authorBio:
      'Harnish Shah is a Chartered Accountant based in India, the founder of HelloBooks and the former founder of Meru Accounting.',
    publishedAt: '2026-12-01',
    evidenceCurrentTo: '2026-11-02',
    pages: 77,
    price: 'free',
    landingUrl: `${SITE_ROOT}/ebooks/ai-in-fintech`,
    downloads: {
      pdf: `${SITE_ROOT}/ebooks/the-intelligent-ledger.pdf`,
      epub: `${SITE_ROOT}/ebooks/the-intelligent-ledger.epub`,
    },
    coverUrl: `${SITE_ROOT}/ebooks/the-intelligent-ledger-cover.png`,
    summary:
      'How AI is changing payments, lending, fraud, insurance, accounting and compliance; what fintech and AI-in-fintech are worth; and where value is expected to move next, with a close look at India and Australia. Every figure names its source and year; where sources disagree, the book shows the range.',
    audience:
      'Founders and product teams building AI into financial products; accountants and finance leaders deciding what to adopt; investors and executives reading a fast-moving market.',
    headlineFigures: [
      {
        value: '$504–650bn',
        label: 'Global fintech revenue in 2025; the two figures differ because the firms define fintech differently.',
        source: 'BCG and FT Partners (June 2026); McKinsey and QED Investors (April 2026)',
      },
      {
        value: '$17.7–31.1bn',
        label: 'Spending on AI products sold into fintech in 2025, across research-firm estimates.',
        source: 'The Business Research Company (Feb 2026); IMARC (Oct 2026); Mordor Intelligence (Sep 2026); Straits Research',
      },
      {
        value: '3 in 4',
        label: 'UK financial firms already using AI.',
        source: 'Bank of England and FCA (2024)',
      },
      {
        value: '$1.5–2tn',
        label: 'Fintech revenue forecast for 2030, an upper scenario that assumes growth above 20% a year.',
        source: 'BCG and QED Investors (2023); McKinsey and QED Investors (2026)',
      },
    ],
    parts: [
      {
        title: 'Part I — The landscape',
        chapters: [
          'The quiet rewiring: how AI arrived in finance',
          'A map of the change: AI across nine fintech functions',
          'Sizing the prize: what fintech and AI-in-fintech are worth',
        ],
      },
      {
        title: 'Part II — Deep dives',
        chapters: [
          'Payments and agentic commerce',
          'Credit and lending',
          'Fraud, AML and financial crime',
          'Wealth and robo-advice',
          'Insurance',
          'Accounting, bookkeeping and the finance function',
          'Banking operations and customer service',
          'RegTech and SupTech',
        ],
      },
      {
        title: 'Part III — How value shifts',
        chapters: [
          'Where value moves next',
          'Incumbents versus AI-native challengers',
          'The risks that could reprice the sector',
          'India and Australia: two markets, two rulebooks',
          "A builder's playbook",
          'Case study: HelloBooks',
        ],
      },
    ],
    backMatter: [
      'Conclusion: what to remember, what to watch',
      'Methodology note: how this book handles numbers',
      'Glossary',
      'Sources',
      'Next steps',
      'About the author',
    ],
    disclosure:
      'The author co-founded HelloBooks, the subject of the Chapter 17 case study. Its figures are company-reported and labelled as such.',
    notAdvice:
      'For general information only; not financial, investment, tax or legal advice. Market-research estimates are directional, not audited.',
  },
];

export function ebookById(id: string): Ebook | undefined {
  return EBOOKS.find((b) => b.id === id);
}

/** The e-book whose landing page is `url`, if any (articles link to books by URL). */
export function ebookByUrl(url: string): Ebook | undefined {
  return EBOOKS.find((b) => b.landingUrl === url);
}

export function ebookUri(b: Ebook): string {
  return `hellobooks://ebook/${b.id}`;
}

export function ebookResourceName(b: Ebook): string {
  return `E-book: ${b.title}: ${b.subtitle}`;
}

export function renderEbook(b: Ebook): string {
  let n = 0;
  const parts = b.parts
    .map((p) => `### ${p.title}\n\n${p.chapters.map((c) => `${(n += 1)}. ${c}`).join('\n')}`)
    .join('\n\n');
  const figures = b.headlineFigures
    .map((f) => `- **${f.value}**: ${f.label} _Source: ${f.source}._`)
    .join('\n');

  return `# ${b.title}: ${b.subtitle}

By ${b.author}. Free e-book, ${b.pages} pages. Evidence current to ${b.evidenceCurrentTo}.

${b.summary}

**Who it is for:** ${b.audience}

## Read or download (free, no sign-up)

- Book page: ${b.landingUrl}
- PDF: ${b.downloads.pdf}
- EPUB: ${b.downloads.epub}

## Headline figures

${figures}

## Contents

${parts}

Also: ${b.backMatter.join('; ')}.

## About the author

${b.authorBio}

---

_Disclosure: ${b.disclosure}_
_${b.notAdvice}_
`;
}
