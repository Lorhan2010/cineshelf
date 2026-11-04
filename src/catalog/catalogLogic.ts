// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: none (only this project's own modules).
// Catalog rules shared by the app and the account server. A leaf module (no imports).

export const CATALOG_SORTS = [
  { id: 'popular', label: 'Most popular' },
  { id: 'title', label: 'Title A–Z' },
  { id: 'title_desc', label: 'Title Z–A' },
  { id: 'year_desc', label: 'Newest first' },
  { id: 'year_asc', label: 'Oldest first' },
  { id: 'runtime_desc', label: 'Longest first' },
  { id: 'runtime_asc', label: 'Shortest first' },
] as const;
export type CatalogSort = (typeof CATALOG_SORTS)[number]['id'];
export const DEFAULT_CATALOG_SORT: CatalogSort = 'popular';

export const CATALOG_PAGE_SIZE = 40;
export const CATALOG_MAX_PAGE_SIZE = 100;
export const MAX_QUERY_LENGTH = 100;

export function isCatalogSort(v: unknown): v is CatalogSort {
  return typeof v === 'string' && CATALOG_SORTS.some(s => s.id === v);
}

/** Lower-case, strip accents and punctuation, collapse spaces: "Amélie!" → "amelie". */
export function foldText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const LEADING_ARTICLE = /^(the|a|an) (?=\S)/;

/** Key for alphabetical order: ignores case, accents and a leading "The/A/An" ("The Matrix" sorts under M). */
export function sortTitle(title: string): string {
  // Titles made only of symbols ("$", "?") keep their raw text instead of an empty key.
  return foldText(title).replace(LEADING_ARTICLE, '') || title.trim().toLowerCase();
}

/** Text searched by the catalog: title + director, folded. */
export function searchText(title: string, director: string): string {
  return `${foldText(title)} ${foldText(director)}`.trim();
}

/** Splits a search box value into folded words (max 6, so a pasted paragraph can't make a huge query). */
export function searchTerms(query: string): string[] {
  return foldText(query.slice(0, MAX_QUERY_LENGTH)).split(' ').filter(Boolean).slice(0, 6);
}

/** Escapes LIKE wildcards so a search for "100%" means the literal text. Use with ESCAPE '\'. */
export function likeContains(term: string): string {
  return `%${term.replace(/[\\%_]/g, c => `\\${c}`)}%`;
}

/** Key that matches the same film across sources (built-in list, your own, server catalog). */
export function filmMatchKey(title: string, year: number): string {
  return `${sortTitle(title)}|${year}`;
}

export interface CatalogQuery {
  q: string;
  genre: string | null;
  sort: CatalogSort;
  offset: number;
  limit: number;
}

/** Reads and clamps /films query parameters; anything odd falls back to a safe default. */
export function parseCatalogQuery(params: URLSearchParams, genres: readonly string[]): CatalogQuery {
  const int = (v: string | null, def: number, min: number, max: number) => {
    const n = Number.parseInt(v ?? '', 10);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
  };
  const sort = params.get('sort');
  const genre = params.get('genre');
  return {
    q: (params.get('q') ?? '').slice(0, MAX_QUERY_LENGTH),
    genre: genre && genres.includes(genre) ? genre : null,
    sort: isCatalogSort(sort) ? sort : DEFAULT_CATALOG_SORT,
    offset: int(params.get('offset'), 0, 0, 1_000_000),
    limit: int(params.get('limit'), CATALOG_PAGE_SIZE, 1, CATALOG_MAX_PAGE_SIZE),
  };
}

/** TMDB image CDN. Sizes: w92/w154/w185/w342/w500/w780/original. */
export const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';

export function tmdbImage(path: string | null | undefined, size: 'w154' | 'w185' | 'w342' | 'w500'): string | null {
  return path && /^\/[A-Za-z0-9._-]+$/.test(path) ? `${TMDB_IMAGE_BASE}/${size}${path}` : null;
}

/** TMDB's required credit, shown wherever their images or data appear. */
export const TMDB_ATTRIBUTION = 'Film images and details from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.';
export const WIKIDATA_ATTRIBUTION = 'Film catalog from Wikidata (CC0).';

/** 30000 → "30,000" (no Intl dependency). */
export function formatCount(n: number): string {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
