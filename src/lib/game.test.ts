import { describe, expect, it } from "vitest";
import { movies } from "@/data/movies";
import {
  ARCHIVE_START_KEY,
  getDailyMovie,
  getPuzzleNumber,
  resolveArchiveDate,
  shiftArchiveDate,
} from "@/lib/daily";
import {
  findExactMovie,
  getMovieSuggestions,
  isCorrectGuess,
  moveSuggestionIndex,
  normalizeTitle,
  pickHintIndex,
  scoreForResult,
} from "@/lib/game";

describe("Call Sheet game helpers", () => {
  it("normalizes punctuation, accents, and ampersands", () => {
    expect(normalizeTitle("Ocean’s Eleven")).toBe("ocean s eleven");
    expect(normalizeTitle("Amélie & Friends")).toBe("amelie and friends");
  });

  it("accepts alternate movie titles", () => {
    const starWars = movies.find((movie) => movie.id === "star-wars");
    const harryPotter = movies.find(
      (movie) => movie.id === "harry-potter-and-the-sorcerers-stone",
    );

    expect(starWars).toBeDefined();
    expect(harryPotter).toBeDefined();
    expect(isCorrectGuess("A New Hope", starWars!)).toBe(true);
    expect(isCorrectGuess("Harry Potter and the Philosopher's Stone", harryPotter!)).toBe(true);
  });

  it("finds exact answers and useful suggestions", () => {
    expect(findExactMovie("dune 2", movies)?.id).toBe("dune-part-two");
    expect(getMovieSuggestions("dark kn", movies)[0]?.id).toBe("the-dark-knight");
    expect(
      getMovieSuggestions("dark kn", movies, new Set(["the-dark-knight"])),
    ).toEqual([]);
  });

  it("moves through the suggestion list without leaving its bounds", () => {
    expect(moveSuggestionIndex(-1, 4, 1)).toBe(0);
    expect(moveSuggestionIndex(0, 4, -1)).toBe(3);
    expect(moveSuggestionIndex(3, 4, 1)).toBe(0);
    expect(moveSuggestionIndex(0, 0, 1)).toBe(-1);
  });

  it("scores a solve by the take it used", () => {
    expect(scoreForResult(1, true)).toBe(3);
    expect(scoreForResult(2, true)).toBe(2);
    expect(scoreForResult(3, true)).toBe(1);
    expect(scoreForResult(3, false)).toBe(0);
  });

  it("maps random values to a valid cast hint", () => {
    expect(pickHintIndex(5, 0)).toBe(0);
    expect(pickHintIndex(5, 9)).toBe(4);
    expect(pickHintIndex(5, -6)).toBe(1);
    expect(() => pickHintIndex(0, 1)).toThrow();
  });

  it("clamps and advances archive dates", () => {
    expect(ARCHIVE_START_KEY).toBe("2026-07-21");
    expect(resolveArchiveDate("2026-07-01", "2026-08-01")).toBe(ARCHIVE_START_KEY);
    expect(resolveArchiveDate("2026-08-09", "2026-08-01")).toBe("2026-08-01");
    expect(shiftArchiveDate("2026-07-21", -1, "2026-08-01")).toBe("2026-07-21");
    expect(shiftArchiveDate("2026-07-21", 1, "2026-08-01")).toBe("2026-07-22");
  });

  it("assigns one movie per date without repeating during the first pool cycle", () => {
    const first = getDailyMovie(movies, ARCHIVE_START_KEY);
    const second = getDailyMovie(movies, "2026-07-22");
    const selected = Array.from({ length: movies.length }, (_, index) => {
      const date = new Date(Date.UTC(2026, 6, 21 + index));
      const key = date.toISOString().slice(0, 10);
      return getDailyMovie(movies, key).id;
    });

    expect(getPuzzleNumber(ARCHIVE_START_KEY)).toBe(1);
    expect(first.id).not.toBe(second.id);
    expect(new Set(selected).size).toBe(movies.length);
  });

  it("keeps a substantial, well-formed movie pool", () => {
    expect(movies.length).toBeGreaterThanOrEqual(50);
    expect(new Set(movies.map((movie) => movie.id)).size).toBe(movies.length);

    for (const movie of movies) {
      expect(movie.title.length).toBeGreaterThan(0);
      expect(movie.year).toBeGreaterThanOrEqual(1970);
      expect(movie.cast).toHaveLength(5);
      expect(new Set(movie.cast.map((member) => member.actor)).size).toBe(5);

      for (const member of movie.cast) {
        expect(member.actor.length).toBeGreaterThan(0);
        expect(member.character.length).toBeGreaterThan(0);
      }
    }
  });
});
