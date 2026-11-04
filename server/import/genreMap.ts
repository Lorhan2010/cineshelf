// CineShelf · AI-assisted code: generated with Claude (Anthropic) via Claude Code, Nov 2026, from my
// requirements and feedback, then run and tested in my project. See README › "AI use and sources".
// Third-party code used here: none (only this project's own modules).
// Maps Wikidata's English genre labels ("science fiction action film", "romantic comedy", …)
// onto CineShelf's genre list. Order matters only for readability; every matching rule applies.
import { GENRES, type Genre } from '../../src/data/types.ts';

const RULES: ReadonlyArray<readonly [RegExp, Genre]> = [
  [/\baction\b|martial arts|superhero|spy film|disaster film/, 'Action'],
  [/adventure|swashbuckler|sword-and-sandal|survival film|road movie/, 'Adventure'],
  [/animat|anime|stop-motion|computer-generated|cartoon/, 'Animation'],
  [/comed|parody|satir|slapstick|mockumentary|sitcom|sketch/, 'Comedy'],
  [/crime|gangster|heist|film noir|neo-noir|mafia|police procedural|caper/, 'Crime'],
  [/documentar|docuseries|docudrama/, 'Documentary'],
  [/drama|melodrama|tragedy|coming-of-age|biographical|legal film|sports film|sport film|prison film|soap opera|telenovela|legal series/, 'Drama'],
  [/family|children|kids/, 'Family'],
  [/fantasy|fairy tale|sword and sorcery|supernatural/, 'Fantasy'],
  [/histor|period piece|period film|epic film|biographical|costume/, 'History'],
  [/horror|slasher|zombie|vampire|splatter|monster film|ghost film|werewolf/, 'Horror'],
  [/musical/, 'Musical'],
  [/\bmusic\b|concert film|dance film/, 'Music'],
  [/myster|whodunit|detective/, 'Mystery'],
  [/romance|romantic|love story|telenovela/, 'Romance'],
  [/science fiction|sci-fi|cyberpunk|space opera|dystopia|post-apocalyptic|time travel|alien invasion|kaiju/, 'Science Fiction'],
  [/thriller|suspense|psychological horror/, 'Thriller'],
  [/\bwar\b|anti-war|military/, 'War'],
  [/western/, 'Western'],
];

/** All CineShelf genres a film's Wikidata genre labels point to, in GENRES order. */
export function mapGenres(labels: readonly string[]): Genre[] {
  const found = new Set<Genre>();
  for (const raw of labels) {
    const label = raw.toLowerCase();
    // "musical" is not "music": check the more specific rule first.
    for (const [re, genre] of RULES) {
      if (genre === 'Music' && label.includes('musical')) continue;
      if (re.test(label)) found.add(genre);
    }
  }
  return GENRES.filter(g => found.has(g));
}
