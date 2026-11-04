// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: vitest (MIT).
import { describe, expect, it } from 'vitest';
import { GENRES } from '../data/types';
import {
  filmMatchKey,
  foldText,
  formatCount,
  likeContains,
  parseCatalogQuery,
  plural,
  readSeriesFields,
  searchTerms,
  seriesRun,
  seriesSize,
  sortTitle,
  sortsFor,
  titleYears,
  tmdbImage,
  tmdbMedia,
} from './catalogLogic';

describe('text folding and sort keys', () => {
  it('folds case, accents and punctuation', () => {
    expect(foldText('  Amélie!  ')).toBe('amelie');
    expect(foldText('Spider-Man: No Way Home')).toBe('spider man no way home');
    expect(foldText('千と千尋の神隠し')).toBe('千と千尋の神隠し');
  });

  it('ignores a leading article when sorting by title', () => {
    expect(sortTitle('The Matrix')).toBe('matrix');
    expect(sortTitle('A Quiet Place')).toBe('quiet place');
    expect(sortTitle('An Education')).toBe('education');
    expect(sortTitle('The')).toBe('the'); // a title that IS just the article keeps it
    expect(sortTitle('Thelma & Louise')).toBe('thelma louise');
    const titles = ['The Matrix', 'Amélie', 'Zodiac', 'A Bug’s Life', 'alien'];
    expect([...titles].sort((a, b) => sortTitle(a).localeCompare(sortTitle(b)))).toEqual(['alien', 'Amélie', 'A Bug’s Life', 'The Matrix', 'Zodiac']);
  });

  it('matches the same film across sources by title and year', () => {
    expect(filmMatchKey('The Matrix', 1999)).toBe(filmMatchKey('Matrix', 1999));
    expect(filmMatchKey('Dune', 2021)).not.toBe(filmMatchKey('Dune', 1984));
  });
});

describe('search', () => {
  it('splits into at most six folded words', () => {
    expect(searchTerms('  Christopher   NOLAN ')).toEqual(['christopher', 'nolan']);
    expect(searchTerms('a b c d e f g h')).toHaveLength(6);
    expect(searchTerms('!!!')).toEqual([]);
  });

  it('escapes LIKE wildcards', () => {
    expect(likeContains('100%')).toBe('%100\\%%');
    expect(likeContains('a_b')).toBe('%a\\_b%');
  });
});

describe('parseCatalogQuery', () => {
  const parse = (s: string) => parseCatalogQuery(new URLSearchParams(s), GENRES);

  it('defaults safely', () => {
    expect(parse('')).toEqual({ kind: 'film', q: '', genre: null, sort: 'popular', offset: 0, limit: 40 });
  });

  it('accepts valid values and clamps or ignores bad ones', () => {
    expect(parse('q=nolan&genre=Drama&sort=year_desc&offset=80&limit=20')).toEqual({ kind: 'film', q: 'nolan', genre: 'Drama', sort: 'year_desc', offset: 80, limit: 20 });
    expect(parse('genre=Nope&sort=DROP TABLE&offset=-5&limit=5000')).toEqual({ kind: 'film', q: '', genre: null, sort: 'popular', offset: 0, limit: 100 });
    expect(parse(`q=${'x'.repeat(500)}`).q).toHaveLength(100);
  });
});

describe('tmdbImage', () => {
  it('builds CDN URLs only from safe paths', () => {
    expect(tmdbImage('/abc123.jpg', 'w185')).toBe('https://image.tmdb.org/t/p/w185/abc123.jpg');
    expect(tmdbImage(null, 'w185')).toBeNull();
    expect(tmdbImage('/../../evil', 'w185')).toBeNull();
    expect(tmdbImage('https://evil.example/x.jpg', 'w185')).toBeNull();
  });
});

describe('formatCount', () => {
  it('groups thousands', () => {
    expect(formatCount(30000)).toBe('30,000');
    expect(formatCount(999)).toBe('999');
    expect(formatCount(1234567)).toBe('1,234,567');
  });
});

describe('films and TV series', () => {
  const parse = (s: string) => parseCatalogQuery(new URLSearchParams(s), GENRES);

  it('reads the kind and only allows sorts that fit it', () => {
    expect(parse('kind=series&sort=seasons_desc')).toMatchObject({ kind: 'series', sort: 'seasons_desc' });
    expect(parse('kind=series&sort=runtime_desc').sort).toBe('popular'); // no runtime sort for series
    expect(parse('kind=film&sort=seasons_desc').sort).toBe('popular'); // no seasons for films
    expect(parse('kind=podcast').kind).toBe('film');
    expect(sortsFor('series').map(s => s.id)).toEqual(['popular', 'title', 'title_desc', 'year_desc', 'year_asc', 'seasons_desc']);
    expect(sortsFor('film').map(s => s.id)).not.toContain('seasons_desc');
  });

  it('maps kinds to TMDB id spaces', () => {
    expect(tmdbMedia('film')).toBe('movie');
    expect(tmdbMedia('series')).toBe('tv');
  });

  it('formats a series run', () => {
    expect(titleYears({ year: 2010 })).toBe('2010');
    expect(titleYears({ year: 2008, kind: 'series', endYear: 2013 })).toBe('2008–2013');
    expect(titleYears({ year: 2019, kind: 'series', endYear: null, seriesStatus: 'ongoing' })).toBe('2019–');
    expect(titleYears({ year: 2019, kind: 'series' })).toBe('2019–');
    expect(titleYears({ year: 2008, kind: 'series', endYear: 2008 })).toBe('2008');
    expect(titleYears({ year: 2016, kind: 'series', seriesStatus: 'ended' })).toBe('2016');
  });

  it('reads series fields from the server defensively', () => {
    expect(readSeriesFields({ kind: 'series', endYear: 2013, seasons: 5, episodes: 62, network: 'AMC', seriesStatus: 'ended' })).toEqual({
      kind: 'series',
      endYear: 2013,
      seasons: 5,
      episodes: 62,
      network: 'AMC',
      seriesStatus: 'ended',
    });
    // Junk is dropped, not trusted.
    expect(readSeriesFields({ kind: 'series', endYear: '2013', seasons: -1, episodes: 2.5, network: 7, seriesStatus: 'cancelled!' })).toEqual({
      kind: 'series',
      endYear: null,
      seasons: 0,
      episodes: 0,
      network: '',
      seriesStatus: '',
    });
    // Anything that isn't a series is a film, and carries no series fields.
    expect(readSeriesFields({ seasons: 8 })).toMatchObject({ kind: 'film', seasons: 0 });
    expect(readSeriesFields({ kind: 'podcast' }).kind).toBe('film');
  });

  it('works out whether a series has ended when Wikidata and TMDB disagree', () => {
    const run = (wikidataEnd: number | null, tmdbStatus: string, tmdbLastAired: number) => seriesRun({ wikidataEnd, tmdbStatus, tmdbLastAired });
    // Revived after the end Wikidata recorded (Family Guy: cancelled 2002, back in 2005, still on).
    expect(run(2002, 'ongoing', 2026)).toEqual({ endYear: null, seriesStatus: 'ongoing' });
    // TMDB still says "Returning Series", but nothing has aired since Wikidata's end year.
    expect(run(2023, 'ongoing', 2023)).toEqual({ endYear: 2023, seriesStatus: 'ended' });
    expect(run(2023, 'ongoing', 0)).toEqual({ endYear: 2023, seriesStatus: 'ended' }); // last air date unknown
    // Agreement, and each source filling the other's gap.
    expect(run(null, 'ongoing', 2026)).toEqual({ endYear: null, seriesStatus: 'ongoing' });
    expect(run(2019, 'ended', 2019)).toEqual({ endYear: 2019, seriesStatus: 'ended' });
    expect(run(null, 'ended', 2013)).toEqual({ endYear: 2013, seriesStatus: 'ended' });
    expect(run(null, 'ended', 0)).toEqual({ endYear: null, seriesStatus: 'ended' });
    expect(run(2013, '', 0)).toEqual({ endYear: 2013, seriesStatus: 'ended' }); // TMDB not asked yet
    expect(run(null, '', 0)).toEqual({ endYear: null, seriesStatus: '' }); // nobody knows
  });

  it('describes the size of a series', () => {
    expect(plural(1, 'season')).toBe('1 season');
    expect(plural(5, 'season')).toBe('5 seasons');
    expect(plural(1200, 'episode')).toBe('1,200 episodes');
    expect(seriesSize({ kind: 'series', seasons: 5, episodes: 62 })).toBe('5 seasons · 62 episodes');
    expect(seriesSize({ kind: 'series', seasons: 0, episodes: 1 })).toBe('1 episode');
    expect(seriesSize({ kind: 'series' })).toBe('');
    expect(seriesSize({ seasons: 5 })).toBe(''); // films have no seasons
  });
});
