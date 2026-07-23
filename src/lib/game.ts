import type { Movie } from "@/lib/types";

export const MAX_GUESSES = 3;

export function normalizeTitle(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function answerOptions(movie: Movie): string[] {
  return [movie.title, ...(movie.aliases ?? [])];
}

export function isCorrectGuess(guess: string, movie: Movie): boolean {
  const normalizedGuess = normalizeTitle(guess);

  return answerOptions(movie).some(
    (option) => normalizeTitle(option) === normalizedGuess,
  );
}

export function findExactMovie(
  value: string,
  moviePool: Movie[],
): Movie | null {
  const normalizedValue = normalizeTitle(value);

  if (!normalizedValue) {
    return null;
  }

  return (
    moviePool.find((movie) =>
      answerOptions(movie).some(
        (option) => normalizeTitle(option) === normalizedValue,
      ),
    ) ?? null
  );
}

export function getMovieSuggestions(
  query: string,
  moviePool: Movie[],
  excludedIds: Set<string> = new Set(),
  limit = 7,
): Movie[] {
  const normalizedQuery = normalizeTitle(query);

  if (!normalizedQuery) {
    return [];
  }

  return moviePool
    .filter((movie) => !excludedIds.has(movie.id))
    .map((movie) => {
      const candidates = answerOptions(movie).map(normalizeTitle);
      const bestScore = candidates.reduce((score, candidate) => {
        if (candidate === normalizedQuery) return Math.min(score, 0);
        if (candidate.startsWith(normalizedQuery)) return Math.min(score, 1);
        if (candidate.includes(normalizedQuery)) return Math.min(score, 2);
        return score;
      }, 9);

      return { movie, score: bestScore };
    })
    .filter((entry) => entry.score < 9)
    .sort(
      (first, second) =>
        first.score - second.score ||
        first.movie.title.localeCompare(second.movie.title),
    )
    .slice(0, limit)
    .map((entry) => entry.movie);
}

export function moveSuggestionIndex(
  currentIndex: number,
  itemCount: number,
  direction: -1 | 1,
): number {
  if (itemCount === 0) {
    return -1;
  }

  if (currentIndex < 0) {
    return direction === 1 ? 0 : itemCount - 1;
  }

  return (currentIndex + direction + itemCount) % itemCount;
}

export function scoreForResult(guessCount: number, solved: boolean): number {
  return solved ? Math.max(MAX_GUESSES - guessCount + 1, 1) : 0;
}

export function pickHintIndex(castCount: number, randomValue: number): number {
  if (!Number.isInteger(castCount) || castCount <= 0) {
    throw new Error("A cast member is required for a hint.");
  }

  const normalizedRandom = Number.isFinite(randomValue)
    ? Math.abs(Math.trunc(randomValue))
    : 0;

  return normalizedRandom % castCount;
}
