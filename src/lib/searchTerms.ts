/** Word-level matching shared by search_hsn and search_docs. */

/** Words that carry no topic in a natural-language question. */
const STOP_WORDS = new Set((
  'a an and any are as at be by can could do does for from get give has have how i if in into is it its ' +
  'me my need of on or our please should show some tell than that the their them there this to use using ' +
  'want was we what when where which who why will with would you your'
).split(' '));

/** Crude singular: enough to pair "laptops" with "laptop" and "categories" with "category". */
function singular(word: string): string {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.length > 4 && /(ch|sh|ss|x|z)es$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

/** Pair "reconcile" with "reconciliation" and "invoicing" with "invoice". Short stems are left alone. */
function stem(word: string): string {
  const base = singular(word);
  const cut = base.replace(/(iation|ation|ing|ed|e)$/, '');
  return cut.length >= 5 ? cut : base;
}

/** Lower-cased, stemmed words. "T-shirts" and "tshirt" both become "tshirt". */
export function toWords(text: string): string[] {
  return text
    .toLowerCase()
    .replaceAll(/\bt[- ]shirt/g, 'tshirt')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map(stem);
}

/** Distinct topic words of a query, minus stop words and any `extraStops`. */
export function queryTerms(query: string, extraStops: ReadonlySet<string> = new Set()): string[] {
  const words = toWords(query).filter((w) => !STOP_WORDS.has(w) && !extraStops.has(w));
  return [...new Set(words)];
}

/**
 * Does `term` name one of these words? Whole words only, so "ice" does not match
 * "rice"; terms of 4+ letters may also match a longer word they start.
 */
export function matchesWord(words: ReadonlySet<string>, term: string): boolean {
  if (words.has(term)) return true;
  if (term.length < 4) return false;
  for (const w of words) if (w.startsWith(term)) return true;
  return false;
}
