// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: vitest (MIT).
import { describe, expect, it } from 'vitest';
import { GENRES } from '../data/types';
import { filmMatchKey, foldText, formatCount, likeContains, parseCatalogQuery, searchTerms, sortTitle, tmdbImage } from './catalogLogic';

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
    expect(parse('')).toEqual({ q: '', genre: null, sort: 'popular', offset: 0, limit: 40 });
  });

  it('accepts valid values and clamps or ignores bad ones', () => {
    expect(parse('q=nolan&genre=Drama&sort=year_desc&offset=80&limit=20')).toEqual({ q: 'nolan', genre: 'Drama', sort: 'year_desc', offset: 80, limit: 20 });
    expect(parse('genre=Nope&sort=DROP TABLE&offset=-5&limit=5000')).toEqual({ q: '', genre: null, sort: 'popular', offset: 0, limit: 100 });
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
