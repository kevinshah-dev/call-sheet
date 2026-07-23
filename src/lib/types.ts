export type CastMember = {
  actor: string;
  character: string;
};

export type Movie = {
  id: string;
  title: string;
  year: number;
  aliases?: string[];
  cast: [CastMember, CastMember, CastMember, CastMember, CastMember];
};

export type MovieGuess = {
  movieId: string;
  title: string;
  correct: boolean;
};

export type SavedDailyGame = {
  version: 1;
  dateKey: string;
  guesses: MovieGuess[];
  hintCastIndex: number | null;
};
