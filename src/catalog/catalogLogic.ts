// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: none (only this project's own modules).
// Catalog rules shared by the app and the account server. A leaf module (no imports).

/** What the catalog holds: films and TV series (same table, told apart by kind). */
export const CATALOG_KINDS = ['film', 'series'] as const;
export type CatalogKind = (typeof CATALOG_KINDS)[number];
export const DEFAULT_CATALOG_KIND: CatalogKind = 'film';

export function isCatalogKind(v: unknown): v is CatalogKind {
  return typeof v === 'string' && (CATALOG_KINDS as readonly string[]).includes(v);
}

/** TMDB keeps films and TV shows in separate id spaces: movie 603 and TV show 603 are different titles. */
export function tmdbMedia(kind: CatalogKind): 'movie' | 'tv' {
  return kind === 'series' ? 'tv' : 'movie';
}

const BOTH = ['film', 'series'] as const;
export const CATALOG_SORTS = [
  { id: 'popular', label: 'Most popular', kinds: BOTH },
  { id: 'title', label: 'Title A–Z', kinds: BOTH },
  { id: 'title_desc', label: 'Title Z–A', kinds: BOTH },
  { id: 'year_desc', label: 'Newest first', kinds: BOTH },
  { id: 'year_asc', label: 'Oldest first', kinds: BOTH },
  { id: 'runtime_desc', label: 'Longest first', kinds: ['film'] },
  { id: 'runtime_asc', label: 'Shortest first', kinds: ['film'] },
  { id: 'seasons_desc', label: 'Most seasons', kinds: ['series'] },
] as const;
export type CatalogSort = (typeof CATALOG_SORTS)[number]['id'];
export const DEFAULT_CATALOG_SORT: CatalogSort = 'popular';

/** The sort orders that make sense for one kind (no "most seasons" for films, no runtime for series). */
export function sortsFor(kind: CatalogKind) {
  return CATALOG_SORTS.filter(s => (s.kinds as readonly string[]).includes(kind));
}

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
  kind: CatalogKind;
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
  const kindParam = params.get('kind');
  const kind = isCatalogKind(kindParam) ? kindParam : DEFAULT_CATALOG_KIND;
  return {
    kind,
    q: (params.get('q') ?? '').slice(0, MAX_QUERY_LENGTH),
    genre: genre && genres.includes(genre) ? genre : null,
    sort: isCatalogSort(sort) && sortsFor(kind).some(s => s.id === sort) ? sort : DEFAULT_CATALOG_SORT,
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
export const TMDB_ATTRIBUTION = 'Posters and details from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.';
export const WIKIDATA_ATTRIBUTION = 'Film and TV catalog from Wikidata (CC0).';

/** The series-only fields of a title, read defensively from whatever the server sent. */
export interface SeriesFields {
  kind: CatalogKind;
  endYear: number | null;
  seasons: number;
  episodes: number;
  network: string;
  seriesStatus: 'ended' | 'ongoing' | '';
}

export function readSeriesFields(r: Record<string, unknown>): SeriesFields {
  const count = (v: unknown) => (Number.isInteger(v) && (v as number) > 0 && (v as number) < 100_000 ? (v as number) : 0);
  if (r.kind !== 'series') return { kind: 'film', endYear: null, seasons: 0, episodes: 0, network: '', seriesStatus: '' };
  return {
    kind: 'series',
    endYear: Number.isInteger(r.endYear) && (r.endYear as number) > 1900 ? (r.endYear as number) : null,
    seasons: count(r.seasons),
    episodes: count(r.episodes),
    network: typeof r.network === 'string' ? r.network.slice(0, 120) : '',
    seriesStatus: r.seriesStatus === 'ended' || r.seriesStatus === 'ongoing' ? r.seriesStatus : '',
  };
}

/**
 * Has a series ended, and when? Wikidata and TMDB disagree in two common ways: Wikidata keeps the
 * end date of a show that was cancelled and later revived (Family Guy "ended" in 2002), and TMDB
 * keeps calling a quietly finished show "Returning Series". So TMDB's "still running" only counts
 * when TMDB has seen an episode after Wikidata's end year. The year an ended show finished comes
 * from Wikidata first, then from TMDB's last air date. `tmdbLastAired` is 0 when unknown.
 */
export function seriesRun(t: { wikidataEnd: number | null; tmdbStatus: string; tmdbLastAired: number }): {
  endYear: number | null;
  seriesStatus: 'ended' | 'ongoing' | '';
} {
  const { wikidataEnd, tmdbStatus, tmdbLastAired } = t;
  if (tmdbStatus === 'ongoing' && (!wikidataEnd || tmdbLastAired > wikidataEnd)) return { endYear: null, seriesStatus: 'ongoing' };
  if (wikidataEnd) return { endYear: wikidataEnd, seriesStatus: 'ended' };
  if (tmdbStatus === 'ended') return { endYear: tmdbLastAired > 0 ? tmdbLastAired : null, seriesStatus: 'ended' };
  return { endYear: null, seriesStatus: '' };
}

/** 1 → "1 season", 5 → "5 seasons", 1200 → "1,200 episodes". */
export function plural(n: number, word: string): string {
  return `${formatCount(n)} ${word}${n === 1 ? '' : 's'}`;
}

/** "5 seasons · 62 episodes" (whichever is known), or '' for a film or when neither is known. */
export function seriesSize(t: { kind?: CatalogKind; seasons?: number; episodes?: number }): string {
  if (t.kind !== 'series') return '';
  return [t.seasons ? plural(t.seasons, 'season') : '', t.episodes ? plural(t.episodes, 'episode') : ''].filter(Boolean).join(' · ');
}

/**
 * Years for a title: "2010" for a film; for a series "2008–2013" when it ended, "2019–" while it runs,
 * "2008" if it began and ended the same year.
 */
export function titleYears(t: { year: number; kind?: CatalogKind; endYear?: number | null; seriesStatus?: string }): string {
  if (t.kind !== 'series' || !t.year) return t.year ? String(t.year) : '';
  if (t.endYear && t.endYear > t.year) return `${t.year}–${t.endYear}`;
  if (t.endYear === t.year || t.seriesStatus === 'ended') return String(t.year);
  return `${t.year}–`;
}

/** 30000 → "30,000" (no Intl dependency). */
export function formatCount(n: number): string {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
