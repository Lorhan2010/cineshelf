// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: vitest (MIT).
import { describe, expect, it } from 'vitest';
import { mapGenres } from './genreMap.ts';

describe('mapGenres (Wikidata labels → CineShelf genres)', () => {
  it('maps the common labels', () => {
    // Inception's Wikidata genres:
    expect(
      mapGenres(['science fiction action film', 'thriller film', 'mystery film', 'heist film', 'science fiction film', 'adventure film', 'action film', 'drama film']),
    ).toEqual(['Action', 'Adventure', 'Crime', 'Drama', 'Mystery', 'Science Fiction', 'Thriller']);
    expect(mapGenres(['romantic comedy'])).toEqual(['Comedy', 'Romance']);
    expect(mapGenres(['animated feature film', "children's film"])).toEqual(['Animation', 'Family']);
    expect(mapGenres(['biographical film', 'historical film'])).toEqual(['Drama', 'History']);
    expect(mapGenres(['Western film'])).toEqual(['Western']);
    expect(mapGenres(['war film', 'anti-war film'])).toEqual(['War']);
    expect(mapGenres(['documentary film'])).toEqual(['Documentary']);
  });

  it('keeps musical and music apart, and "war" as a whole word', () => {
    expect(mapGenres(['musical film'])).toEqual(['Musical']);
    expect(mapGenres(['music film', 'concert film'])).toEqual(['Music']);
    expect(mapGenres(['Star Wars film'.replace('Wars', 'Warsaw')])).toEqual([]);
  });

  it('ignores labels it does not know', () => {
    expect(mapGenres(['LGBTQ-related film', 'independent film', 'Christmas film'])).toEqual([]);
    expect(mapGenres([])).toEqual([]);
  });
});
