/**
 * Deterministic text tokenizer: lowercasing, punctuation stripping,
 * English stopword filtering, light suffix stemming, and optional bigrams.
 * Pure TypeScript — zero dependencies.
 */

import type {
  ResolvedTokenizeOptions,
  TokenizationResult,
  TokenizeOptions,
} from './types';

export const DEFAULT_TOKENIZE_OPTIONS: ResolvedTokenizeOptions = {
  removeStopwords: true,
  stem: true,
  bigrams: true,
  minLength: 2,
};

export const ENGLISH_STOPWORDS: ReadonlySet<string> = new Set([
  'a',
  'about',
  'above',
  'after',
  'again',
  'against',
  'all',
  'also',
  'am',
  'an',
  'and',
  'any',
  'are',
  'arent',
  'as',
  'at',
  'be',
  'because',
  'been',
  'before',
  'being',
  'below',
  'between',
  'both',
  'but',
  'by',
  'can',
  'cant',
  'could',
  'did',
  'didnt',
  'do',
  'does',
  'doesnt',
  'doing',
  'dont',
  'down',
  'during',
  'each',
  'few',
  'for',
  'from',
  'further',
  'had',
  'has',
  'have',
  'having',
  'he',
  'her',
  'here',
  'hers',
  'him',
  'his',
  'how',
  'i',
  'if',
  'in',
  'into',
  'is',
  'isnt',
  'it',
  'its',
  'just',
  'many',
  'may',
  'me',
  'might',
  'more',
  'most',
  'much',
  'must',
  'my',
  'no',
  'nor',
  'not',
  'now',
  'of',
  'off',
  'on',
  'once',
  'only',
  'or',
  'other',
  'our',
  'out',
  'over',
  'own',
  'per',
  'same',
  'shall',
  'she',
  'should',
  'so',
  'some',
  'such',
  'than',
  'that',
  'the',
  'their',
  'them',
  'then',
  'there',
  'these',
  'they',
  'this',
  'those',
  'through',
  'to',
  'too',
  'under',
  'until',
  'up',
  'very',
  'was',
  'we',
  'were',
  'what',
  'when',
  'where',
  'which',
  'while',
  'who',
  'whom',
  'why',
  'will',
  'with',
  'wont',
  'would',
  'you',
  'your',
]);

const HAS_VOWEL_RE = /[aeiouy]/;
const DOUBLE_CONSONANT_RE = /([bcdfghjklmnpqrstvwxz])\1$/;
const KEEP_DOUBLE_SET = new Set(['l', 's', 'z']);

export function resolveTokenizeOptions(
  opts?: TokenizeOptions,
): ResolvedTokenizeOptions {
  return {
    removeStopwords:
      opts?.removeStopwords ?? DEFAULT_TOKENIZE_OPTIONS.removeStopwords,
    stem: opts?.stem ?? DEFAULT_TOKENIZE_OPTIONS.stem,
    bigrams: opts?.bigrams ?? DEFAULT_TOKENIZE_OPTIONS.bigrams,
    minLength: opts?.minLength ?? DEFAULT_TOKENIZE_OPTIONS.minLength,
  };
}

/**
 * Light, predictable English suffix stemmer.
 * Preserves short technical acronyms (<= 3 chars, e.g., sso, mfa, pto, rpo, rto)
 * and purely numeric tokens.
 */
export function lightStem(token: string): string {
  if (token.length <= 3 || /^\d+$/.test(token)) {
    return token;
  }

  let word = token;

  // Step 1: common derivational / inflectional multi-char suffixes
  if (word.endsWith('ational') && word.length > 9) {
    return word.slice(0, -5) + 'e';
  }
  if (word.endsWith('ization') && word.length > 9) {
    return word.slice(0, -5) + 'e';
  }
  if (word.endsWith('tional') && word.length > 8) {
    return word.slice(0, -2);
  }
  if (word.endsWith('ies') && word.length > 4) {
    return word.slice(0, -3) + 'y';
  }
  if (word.endsWith('ied') && word.length > 4) {
    return word.slice(0, -3) + 'y';
  }
  if (word.endsWith('sses') && word.length > 5) {
    return word.slice(0, -2);
  }
  if (
    (word.endsWith('ches') ||
      word.endsWith('shes') ||
      word.endsWith('xes') ||
      word.endsWith('zes')) &&
    word.length > 5
  ) {
    return word.slice(0, -2);
  }

  // Adverbial -ly (after handling -ingly / -edly)
  if (word.endsWith('ly') && word.length > 5) {
    const base = word.slice(0, -2);
    if (HAS_VOWEL_RE.test(base)) {
      word = base;
    }
  }

  // -ing
  if (word.endsWith('ing') && word.length > 5) {
    const base = word.slice(0, -3);
    if (base.length >= 3 && HAS_VOWEL_RE.test(base)) {
      if (
        DOUBLE_CONSONANT_RE.test(base) &&
        !KEEP_DOUBLE_SET.has(base.charAt(base.length - 1))
      ) {
        return base.slice(0, -1);
      }
      if (
        base.endsWith('at') ||
        base.endsWith('bl') ||
        base.endsWith('iz') ||
        base.endsWith('ur') ||
        base.endsWith('ov') ||
        base.endsWith('iv')
      ) {
        return base + 'e';
      }
      return base;
    }
  }

  // -ed
  if (word.endsWith('ed') && word.length > 4) {
    const base = word.slice(0, -2);
    if (base.length >= 3 && HAS_VOWEL_RE.test(base)) {
      if (
        DOUBLE_CONSONANT_RE.test(base) &&
        !KEEP_DOUBLE_SET.has(base.charAt(base.length - 1))
      ) {
        return base.slice(0, -1);
      }
      if (
        base.endsWith('at') ||
        base.endsWith('bl') ||
        base.endsWith('iz') ||
        base.endsWith('ur') ||
        base.endsWith('ov') ||
        base.endsWith('iv') ||
        base.endsWith('lv') ||
        base.endsWith('ac') ||
        base.endsWith('ic') ||
        base.endsWith('ag')
      ) {
        return base + 'e';
      }
      return base;
    }
  }

  // -ment / -ness
  if (word.endsWith('ment') && word.length > 7) {
    return word.slice(0, -4);
  }
  if (word.endsWith('ness') && word.length > 7) {
    return word.slice(0, -4);
  }

  // Plural -s (preserve -ss, -us, -is, -os)
  if (
    word.endsWith('s') &&
    word.length > 3 &&
    !word.endsWith('ss') &&
    !word.endsWith('us') &&
    !word.endsWith('is') &&
    !word.endsWith('os')
  ) {
    return word.slice(0, -1);
  }

  return word;
}

/**
 * Tokenize text and return full intermediate stages for inspection/visualisation.
 */
export function tokenizeDetailed(
  text: string,
  opts?: TokenizeOptions,
): TokenizationResult {
  const resolved = resolveTokenizeOptions(opts);

  // Strip markdown formatting ticks and possessives, then split on non-alphanumerics.
  const cleaned = text
    .toLowerCase()
    .replace(/[`*_~]/g, ' ')
    .replace(/['’]s\b/g, '')
    .replace(/['’]/g, '');

  const rawTokens = cleaned
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 0);

  const normalizedTokens: string[] = [];
  const unigrams: string[] = [];

  for (const raw of rawTokens) {
    if (raw.length < resolved.minLength) {
      continue;
    }
    normalizedTokens.push(raw);

    if (resolved.removeStopwords && ENGLISH_STOPWORDS.has(raw)) {
      continue;
    }

    const finalToken = resolved.stem ? lightStem(raw) : raw;
    if (finalToken.length >= resolved.minLength) {
      unigrams.push(finalToken);
    }
  }

  const bigrams: string[] = [];
  if (resolved.bigrams && unigrams.length >= 2) {
    for (let i = 0; i < unigrams.length - 1; i++) {
      const a = unigrams[i];
      const b = unigrams[i + 1];
      if (a !== undefined && b !== undefined) {
        bigrams.push(`${a}_${b}`);
      }
    }
  }

  const features = resolved.bigrams ? [...unigrams, ...bigrams] : [...unigrams];

  return {
    rawTokens,
    normalizedTokens,
    unigrams,
    bigrams,
    features,
  };
}

/**
 * Convenience wrapper returning the final feature token list.
 */
export function tokenize(text: string, opts?: TokenizeOptions): string[] {
  return [...tokenizeDetailed(text, opts).features];
}
