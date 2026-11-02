import type { Movie } from './types';

/**
 * Built-in test catalog: 30 well-known films so the app works offline with no API key.
 *
 * To add more permanently, append an object below with a unique `id` ("seed-031", …)
 * and genres from GENRES in ./types. Movies added inside the app are stored separately
 * (see customMovies in the store), so you never need to edit this file to grow your lists.
 */
export const SEED_MOVIES: readonly Movie[] = [
  { id: 'seed-001', title: 'The Shawshank Redemption', year: 1994, genres: ['Drama'], director: 'Frank Darabont', runtimeMinutes: 142, overview: 'A banker sentenced to life in prison forms a lasting friendship and quietly plans his way out.', source: 'seed' },
  { id: 'seed-002', title: 'The Godfather', year: 1972, genres: ['Crime', 'Drama'], director: 'Francis Ford Coppola', runtimeMinutes: 175, overview: "A reluctant son is drawn into running his family's New York crime empire.", source: 'seed' },
  { id: 'seed-003', title: 'The Dark Knight', year: 2008, genres: ['Action', 'Crime', 'Drama'], director: 'Christopher Nolan', runtimeMinutes: 152, overview: 'Batman faces an anarchic criminal who pushes Gotham and its defenders to the edge.', source: 'seed' },
  { id: 'seed-004', title: 'Pulp Fiction', year: 1994, genres: ['Crime', 'Drama'], director: 'Quentin Tarantino', runtimeMinutes: 154, overview: 'Interlocking stories of hitmen, a boxer and a gangster’s wife in Los Angeles.', source: 'seed' },
  { id: 'seed-005', title: 'Forrest Gump', year: 1994, genres: ['Drama', 'Romance'], director: 'Robert Zemeckis', runtimeMinutes: 142, overview: 'A kind-hearted man drifts through decades of American history while loving one woman.', source: 'seed' },
  { id: 'seed-006', title: 'Inception', year: 2010, genres: ['Action', 'Science Fiction'], director: 'Christopher Nolan', runtimeMinutes: 148, overview: 'A thief who steals secrets from dreams is hired to plant an idea instead.', source: 'seed' },
  { id: 'seed-007', title: 'The Matrix', year: 1999, genres: ['Action', 'Science Fiction'], director: 'Lana Wachowski, Lilly Wachowski', runtimeMinutes: 136, overview: 'A hacker learns that everyday reality is a simulation and joins the resistance.', source: 'seed' },
  { id: 'seed-008', title: 'Spirited Away', year: 2001, genres: ['Animation', 'Fantasy'], director: 'Hayao Miyazaki', runtimeMinutes: 125, overview: 'A girl trapped in a spirit world works at a bathhouse to free her parents.', source: 'seed' },
  { id: 'seed-009', title: 'Parasite', year: 2019, genres: ['Thriller', 'Drama'], director: 'Bong Joon Ho', runtimeMinutes: 132, overview: 'A poor family infiltrates a wealthy household, with escalating consequences.', source: 'seed' },
  { id: 'seed-010', title: 'Interstellar', year: 2014, genres: ['Science Fiction', 'Drama'], director: 'Christopher Nolan', runtimeMinutes: 169, overview: 'Explorers travel through a wormhole to find a new home for humanity.', source: 'seed' },
  { id: 'seed-011', title: 'Goodfellas', year: 1990, genres: ['Crime', 'Drama'], director: 'Martin Scorsese', runtimeMinutes: 145, overview: 'The rise and fall of a mob associate over three decades.', source: 'seed' },
  { id: 'seed-012', title: 'The Lord of the Rings: The Fellowship of the Ring', year: 2001, genres: ['Fantasy', 'Adventure'], director: 'Peter Jackson', runtimeMinutes: 178, overview: 'A hobbit and eight companions set out to destroy a ring of terrible power.', source: 'seed' },
  { id: 'seed-013', title: 'Amélie', year: 2001, genres: ['Comedy', 'Romance'], director: 'Jean-Pierre Jeunet', runtimeMinutes: 122, overview: 'A shy Parisian waitress secretly improves the lives of the people around her.', source: 'seed' },
  { id: 'seed-014', title: 'Get Out', year: 2017, genres: ['Horror', 'Thriller'], director: 'Jordan Peele', runtimeMinutes: 104, overview: "A young man's visit to his girlfriend's family turns sinister.", source: 'seed' },
  { id: 'seed-015', title: 'Mad Max: Fury Road', year: 2015, genres: ['Action', 'Adventure'], director: 'George Miller', runtimeMinutes: 120, overview: 'A desert chase as a rebel warrior helps captives escape a tyrant.', source: 'seed' },
  { id: 'seed-016', title: 'La La Land', year: 2016, genres: ['Musical', 'Romance'], director: 'Damien Chazelle', runtimeMinutes: 128, overview: 'A jazz pianist and an aspiring actress chase their dreams in Los Angeles.', source: 'seed' },
  { id: 'seed-017', title: 'Toy Story', year: 1995, genres: ['Animation', 'Comedy', 'Family'], director: 'John Lasseter', runtimeMinutes: 81, overview: "A cowboy doll's place as favourite toy is threatened by a new space ranger.", source: 'seed' },
  { id: 'seed-018', title: 'Alien', year: 1979, genres: ['Horror', 'Science Fiction'], director: 'Ridley Scott', runtimeMinutes: 117, overview: 'The crew of a commercial spaceship is hunted by a deadly creature.', source: 'seed' },
  { id: 'seed-019', title: 'Casablanca', year: 1942, genres: ['Drama', 'Romance'], director: 'Michael Curtiz', runtimeMinutes: 102, overview: 'A cynical club owner must choose between love and helping a resistance leader escape.', source: 'seed' },
  { id: 'seed-020', title: 'Whiplash', year: 2014, genres: ['Drama', 'Music'], director: 'Damien Chazelle', runtimeMinutes: 106, overview: 'A young drummer is pushed to his limits by a ruthless instructor.', source: 'seed' },
  { id: 'seed-021', title: 'The Grand Budapest Hotel', year: 2014, genres: ['Comedy'], director: 'Wes Anderson', runtimeMinutes: 99, overview: 'A concierge and his lobby boy are caught up in the theft of a priceless painting.', source: 'seed' },
  { id: 'seed-022', title: 'Everything Everywhere All at Once', year: 2022, genres: ['Science Fiction', 'Comedy', 'Action'], director: 'Daniel Kwan, Daniel Scheinert', runtimeMinutes: 139, overview: 'A laundromat owner discovers she can access the skills of her alternate selves.', source: 'seed' },
  { id: 'seed-023', title: 'Oppenheimer', year: 2023, genres: ['Drama', 'History'], director: 'Christopher Nolan', runtimeMinutes: 180, overview: 'The physicist who led the Manhattan Project and the aftermath of his work.', source: 'seed' },
  { id: 'seed-024', title: 'Dune: Part Two', year: 2024, genres: ['Science Fiction', 'Adventure'], director: 'Denis Villeneuve', runtimeMinutes: 166, overview: 'Paul Atreides unites with the Fremen while facing a terrible future.', source: 'seed' },
  { id: 'seed-025', title: 'Seven Samurai', year: 1954, genres: ['Action', 'Drama'], director: 'Akira Kurosawa', runtimeMinutes: 207, overview: 'Villagers hire seven masterless samurai to defend them from bandits.', source: 'seed' },
  { id: 'seed-026', title: 'The Silence of the Lambs', year: 1991, genres: ['Thriller', 'Crime', 'Horror'], director: 'Jonathan Demme', runtimeMinutes: 118, overview: 'An FBI trainee seeks help from an imprisoned killer to catch another.', source: 'seed' },
  { id: 'seed-027', title: 'Back to the Future', year: 1985, genres: ['Science Fiction', 'Comedy', 'Adventure'], director: 'Robert Zemeckis', runtimeMinutes: 116, overview: 'A teenager accidentally travels to 1955 and must get his parents together.', source: 'seed' },
  { id: 'seed-028', title: 'Jaws', year: 1975, genres: ['Thriller', 'Adventure'], director: 'Steven Spielberg', runtimeMinutes: 124, overview: 'A police chief, a scientist and a fisherman hunt a great white shark.', source: 'seed' },
  { id: 'seed-029', title: 'Coco', year: 2017, genres: ['Animation', 'Family', 'Music'], director: 'Lee Unkrich', runtimeMinutes: 105, overview: 'A boy who dreams of music journeys into the Land of the Dead.', source: 'seed' },
  { id: 'seed-030', title: 'Arrival', year: 2016, genres: ['Science Fiction', 'Drama'], director: 'Denis Villeneuve', runtimeMinutes: 116, overview: 'A linguist is recruited to communicate with mysterious visitors.', source: 'seed' },
];

/** A few entries pre-placed in the lists so the screens are not empty on first launch. */
export const DEMO_ENTRIES: ReadonlyArray<{ movieId: string; status: 'watched' | 'towatch'; rating?: number }> = [
  { movieId: 'seed-006', status: 'watched', rating: 5 },
  { movieId: 'seed-008', status: 'watched', rating: 5 },
  { movieId: 'seed-017', status: 'watched', rating: 4 },
  { movieId: 'seed-009', status: 'towatch' },
  { movieId: 'seed-024', status: 'towatch' },
  { movieId: 'seed-030', status: 'towatch' },
];
