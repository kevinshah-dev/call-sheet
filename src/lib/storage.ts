import { MAX_GUESSES } from "@/lib/game";
import type { MovieGuess, SavedDailyGame } from "@/lib/types";

const STORAGE_PREFIX = "call-sheet-daily";

export function getStorageKey(dateKey: string): string {
  return `${STORAGE_PREFIX}:${dateKey}`;
}

function isMovieGuess(value: unknown): value is MovieGuess {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  return (
    typeof candidate.movieId === "string" &&
    typeof candidate.title === "string" &&
    typeof candidate.correct === "boolean"
  );
}

function parseSavedGame(value: unknown, dateKey: string): SavedDailyGame | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const candidate = value as Record<string, unknown>;
  const guesses = Array.isArray(candidate.guesses)
    ? candidate.guesses.filter(isMovieGuess).slice(0, MAX_GUESSES)
    : [];
  const hintCastIndex =
    candidate.hintCastIndex === null || candidate.hintCastIndex === undefined
      ? null
      : typeof candidate.hintCastIndex === "number" &&
          Number.isInteger(candidate.hintCastIndex) &&
          candidate.hintCastIndex >= 0 &&
          candidate.hintCastIndex < 5
        ? candidate.hintCastIndex
        : null;

  if (candidate.version !== 1 || candidate.dateKey !== dateKey) {
    return null;
  }

  return {
    version: 1,
    dateKey,
    guesses,
    hintCastIndex,
  };
}

export function loadDailyGame(dateKey: string): SavedDailyGame | null {
  if (typeof window === "undefined") {
    return null;
  }

  const raw = window.localStorage.getItem(getStorageKey(dateKey));

  if (!raw) {
    return null;
  }

  try {
    const parsed = parseSavedGame(JSON.parse(raw), dateKey);

    if (!parsed) {
      window.localStorage.removeItem(getStorageKey(dateKey));
    }

    return parsed;
  } catch {
    window.localStorage.removeItem(getStorageKey(dateKey));
    return null;
  }
}

export function saveDailyGame(state: SavedDailyGame): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(getStorageKey(state.dateKey), JSON.stringify(state));
}

export function clearDailyGame(dateKey: string): void {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(getStorageKey(dateKey));
  }
}
