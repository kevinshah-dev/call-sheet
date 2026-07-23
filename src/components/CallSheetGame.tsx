"use client";

import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Copy,
  Lightbulb,
  RotateCcw,
  Send,
  Share2,
  X,
} from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import { movies } from "@/data/movies";
import {
  ARCHIVE_START_KEY,
  getDailyMovie,
  getNewYorkDateKey,
  getPuzzleNumber,
  resolveArchiveDate,
  shiftArchiveDate,
} from "@/lib/daily";
import {
  findExactMovie,
  getMovieSuggestions,
  isCorrectGuess,
  MAX_GUESSES,
  moveSuggestionIndex,
  pickHintIndex,
  scoreForResult,
} from "@/lib/game";
import {
  clearDailyGame,
  loadDailyGame,
  saveDailyGame,
} from "@/lib/storage";
import { useScoreSubmission } from "@/lib/statsRecorder";
import type { Movie, MovieGuess } from "@/lib/types";
import { ClerkAuthControls } from "./ClerkAuthControls";

function requestedArchiveDateKey(): string | undefined {
  if (typeof window === "undefined") {
    return undefined;
  }

  return new URLSearchParams(window.location.search).get("date") ?? undefined;
}

function archiveHref(dateKey: string, todayKey: string): string {
  const resolvedDateKey = resolveArchiveDate(dateKey, todayKey);

  return resolvedDateKey === todayKey ? "/" : `/?date=${resolvedDateKey}`;
}

function movieById(movieId: string): Movie | undefined {
  return movies.find((movie) => movie.id === movieId);
}

function resultMessage(score: number): string {
  if (score === 3) return "First take. Nailed it.";
  if (score === 2) return "A clean second take.";
  if (score === 1) return "Just before the credits.";
  return "That one stayed off screen.";
}

function formatDateLabel(dateKey: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function CallSheetGame() {
  const listboxId = useId();
  const todayKey = useMemo(() => getNewYorkDateKey(), []);
  const [dateKey, setDateKey] = useState(todayKey);
  const [guesses, setGuesses] = useState<MovieGuess[]>([]);
  const [hintCastIndex, setHintCastIndex] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [selectedMovieId, setSelectedMovieId] = useState<string | null>(null);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [shareStatus, setShareStatus] = useState("");

  const dailyMovie = useMemo(() => getDailyMovie(movies, dateKey), [dateKey]);
  const puzzleNumber = getPuzzleNumber(dateKey);
  const solved = guesses.some((guess) => guess.correct);
  const complete = solved || guesses.length >= MAX_GUESSES;
  const score = scoreForResult(guesses.length, solved);
  const attemptsRemaining = Math.max(MAX_GUESSES - guesses.length, 0);
  const isToday = dateKey === todayKey;
  const previousDateKey = shiftArchiveDate(dateKey, -1, todayKey);
  const nextDateKey = shiftArchiveDate(dateKey, 1, todayKey);
  const guessedMovieIds = useMemo(
    () => new Set(guesses.map((guess) => guess.movieId)),
    [guesses],
  );
  const suggestions = useMemo(
    () => getMovieSuggestions(query, movies, guessedMovieIds),
    [guessedMovieIds, query],
  );
  const resolvedActiveSuggestionIndex = suggestions.length
    ? Math.min(Math.max(activeSuggestionIndex, 0), suggestions.length - 1)
    : -1;
  const selectedMovie = selectedMovieId ? movieById(selectedMovieId) : undefined;
  const homeHref = archiveHref(todayKey, todayKey);

  const scorePayload = useMemo(() => {
    if (!hydrated || !complete) {
      return null;
    }

    return {
      gameId: "call-sheet",
      mode: "daily" as const,
      score,
      maxScore: MAX_GUESSES,
      playedOn: dateKey,
      idempotencyKey: `call-sheet:${dateKey}`,
      metadata: {
        movieId: dailyMovie.id,
        guesses: guesses.map((guess) => guess.movieId),
        solved,
        hintUsed: hintCastIndex !== null,
      },
    };
  }, [complete, dailyMovie.id, dateKey, guesses, hintCastIndex, hydrated, score, solved]);

  useScoreSubmission(scorePayload);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      const resolvedDateKey = resolveArchiveDate(requestedArchiveDateKey(), todayKey);
      const saved = loadDailyGame(resolvedDateKey);

      setDateKey(resolvedDateKey);
      setGuesses(saved?.guesses ?? []);
      setHintCastIndex(saved?.hintCastIndex ?? null);
      setQuery("");
      setSelectedMovieId(null);
      setHydrated(true);
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [todayKey]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    saveDailyGame({
      version: 1,
      dateKey,
      guesses,
      hintCastIndex,
    });
  }, [dateKey, guesses, hintCastIndex, hydrated]);

  function handleQueryChange(value: string) {
    const exactMovie = findExactMovie(value, movies);

    setQuery(value);
    setSelectedMovieId(
      exactMovie && !guessedMovieIds.has(exactMovie.id) ? exactMovie.id : null,
    );
    setActiveSuggestionIndex(0);
    setSuggestionsOpen(value.trim().length > 0);
  }

  function chooseMovie(movie: Movie) {
    setQuery(movie.title);
    setSelectedMovieId(movie.id);
    setSuggestionsOpen(false);
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSuggestionsOpen(true);
      setActiveSuggestionIndex((current) =>
        moveSuggestionIndex(current, suggestions.length, 1),
      );
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setSuggestionsOpen(true);
      setActiveSuggestionIndex((current) =>
        moveSuggestionIndex(current, suggestions.length, -1),
      );
      return;
    }

    if (
      event.key === "Enter" &&
      suggestionsOpen &&
      resolvedActiveSuggestionIndex > -1 &&
      suggestions[resolvedActiveSuggestionIndex]
    ) {
      event.preventDefault();
      chooseMovie(suggestions[resolvedActiveSuggestionIndex]);
      return;
    }

    if (event.key === "Escape") {
      setSuggestionsOpen(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedMovie || complete || guessedMovieIds.has(selectedMovie.id)) {
      return;
    }

    const correct = isCorrectGuess(selectedMovie.title, dailyMovie);
    const nextGuess: MovieGuess = {
      movieId: selectedMovie.id,
      title: selectedMovie.title,
      correct,
    };

    setGuesses((current) => [...current, nextGuess]);
    setQuery("");
    setSelectedMovieId(null);
    setSuggestionsOpen(false);
  }

  function revealHint() {
    if (hintCastIndex !== null || complete) {
      return;
    }

    const randomBytes = new Uint32Array(1);
    crypto.getRandomValues(randomBytes);
    setHintCastIndex(pickHintIndex(dailyMovie.cast.length, randomBytes[0]));
  }

  function navigateToArchiveDate(nextDate: string) {
    window.location.href = archiveHref(nextDate, todayKey);
  }

  function resetLocalGame() {
    clearDailyGame(dateKey);
    setGuesses([]);
    setHintCastIndex(null);
    setQuery("");
    setSelectedMovieId(null);
    setSuggestionsOpen(false);
    setShareStatus("");
  }

  async function shareResult() {
    const attemptMarks = Array.from({ length: MAX_GUESSES }, (_, index) => {
      const guess = guesses[index];
      if (!guess) return "⬛";
      return guess.correct ? "🟩" : "🟥";
    }).join("");
    const text = [
      `Call Sheet #${puzzleNumber}`,
      attemptMarks,
      `🎬 ${score}/${MAX_GUESSES}${hintCastIndex !== null ? " · 💡" : ""}`,
      "https://callsheet.cenough.games",
    ].join("\n");

    try {
      if (navigator.share) {
        await navigator.share({ title: "Call Sheet", text });
        setShareStatus("Shared");
      } else {
        await navigator.clipboard.writeText(text);
        setShareStatus("Copied");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }

      try {
        await navigator.clipboard.writeText(text);
        setShareStatus("Copied");
      } catch {
        setShareStatus("Could not copy");
      }
    }
  }

  const activeDescendant =
    suggestionsOpen && resolvedActiveSuggestionIndex > -1
      ? `${listboxId}-option-${resolvedActiveSuggestionIndex}`
      : undefined;

  return (
    <main className="call-sheet-shell">
      <header className="topbar">
        <a className="brand" href={homeHref} aria-label="Call Sheet home">
          <span className="brand-mark" aria-hidden="true">
            <Clapperboard size={19} strokeWidth={2.4} />
          </span>
          <span>Call Sheet</span>
        </a>
        <ClerkAuthControls />
      </header>

      <section className="game-layout" aria-label="Call Sheet daily movie game">
        <aside className="side-panel" aria-label="Daily game information">
          <div className="daily-intro">
            <p className="eyebrow">Five names. One movie.</p>
            <h1>Call<br />{" "}Sheet</h1>
            <p className="lede">
              Name the movie shared by all five cast members. You get three takes.
            </p>
          </div>

          <div className="daily-meta">
            <div className="meta-row">
              <span>Production</span>
              <strong>#{String(puzzleNumber).padStart(4, "0")}</strong>
            </div>
            <div className="meta-row">
              <span>Date</span>
              <strong>{formatDateLabel(dateKey)}</strong>
            </div>
            <div className="meta-row">
              <span>Score</span>
              <strong>{complete ? `${score}/${MAX_GUESSES}` : "—"}</strong>
            </div>
          </div>

          <div className="archive-panel" aria-label="Archive mode">
            <div className="archive-heading">
              <span>Archive</span>
              <strong>{isToday ? "Today's sheet" : "Past production"}</strong>
            </div>
            <div className="archive-controls">
              <button
                aria-label="Previous day"
                className="archive-nav"
                disabled={dateKey <= ARCHIVE_START_KEY}
                onClick={() => navigateToArchiveDate(previousDateKey)}
                type="button"
              >
                <ChevronLeft aria-hidden="true" size={18} />
              </button>
              <label className="archive-date-field">
                <CalendarDays aria-hidden="true" size={16} />
                <input
                  aria-label="Archive date"
                  max={todayKey}
                  min={ARCHIVE_START_KEY}
                  onChange={(event) => navigateToArchiveDate(event.target.value)}
                  type="date"
                  value={dateKey}
                />
              </label>
              <button
                aria-label="Next day"
                className="archive-nav"
                disabled={isToday}
                onClick={() => navigateToArchiveDate(nextDateKey)}
                type="button"
              >
                <ChevronRight aria-hidden="true" size={18} />
              </button>
            </div>
            {!isToday ? <a className="today-link" href={homeHref}>Return to today</a> : null}
          </div>

          <div className="attempt-block">
            <div className="attempt-heading">
              <span>Takes</span>
              <strong>{complete ? "Production wrapped" : `${attemptsRemaining} remaining`}</strong>
            </div>
            <div
              className="attempt-track"
              aria-label={
                complete
                  ? `Take results: ${guesses.map((guess) => guess.correct ? "correct" : "missed").join(", ")}`
                  : `${attemptsRemaining} ${attemptsRemaining === 1 ? "guess" : "guesses"} remaining`
              }
            >
              {Array.from({ length: MAX_GUESSES }, (_, index) => {
                const guess = guesses[index];
                const state = guess ? (guess.correct ? "correct" : "wrong") : "open";

                return (
                  <span className={`attempt-mark ${state}`} key={index}>
                    {guess ? (guess.correct ? <Check size={14} /> : <X size={14} />) : index + 1}
                  </span>
                );
              })}
            </div>
          </div>
        </aside>

        <section className="stage" aria-label="Movie cast clues">
          <article className="production-sheet">
            <div className="sheet-topline">
              <div>
                <span>CloseEnough Pictures</span>
                <strong>Principal cast call</strong>
              </div>
              <div className="sheet-stamp" aria-hidden="true">CONFIDENTIAL</div>
            </div>

            <div className="sheet-title-row">
              <div>
                <p>Production title</p>
                <h2>{complete ? dailyMovie.title : "WITHHELD"}</h2>
              </div>
              <div className="sheet-number">
                <span>Sheet</span>
                <strong>{String(puzzleNumber).padStart(4, "0")}</strong>
              </div>
            </div>

            <div className="cast-table" role="table" aria-label="Five cast members">
              <div className="cast-table-head" role="row">
                <span role="columnheader">No.</span>
                <span role="columnheader">Performer</span>
                <span role="columnheader">Role</span>
              </div>
              {dailyMovie.cast.map((castMember, index) => {
                const roleRevealed = complete || hintCastIndex === index;

                return (
                  <div
                    className={`cast-row${hintCastIndex === index && !complete ? " hint-revealed" : ""}`}
                    key={castMember.actor}
                    role="row"
                  >
                    <span className="cast-number" role="cell">{String(index + 1).padStart(2, "0")}</span>
                    <strong role="cell">{castMember.actor}</strong>
                    <span className={roleRevealed ? "role-name" : "role-withheld"} role="cell">
                      {roleRevealed ? castMember.character : "Role withheld"}
                    </span>
                  </div>
                );
              })}
            </div>

            {!complete ? (
              <div className="hint-strip">
                <div>
                  <span>Optional assist</span>
                  <p>
                    {hintCastIndex === null
                      ? "Reveal one randomly selected character name."
                      : "One character name is now on the sheet."}
                  </p>
                </div>
                <button
                  aria-pressed={hintCastIndex !== null}
                  className="hint-button"
                  disabled={hintCastIndex !== null}
                  onClick={revealHint}
                  type="button"
                >
                  <Lightbulb aria-hidden="true" size={17} />
                  {hintCastIndex === null ? "Use hint" : "Hint used"}
                </button>
              </div>
            ) : null}
          </article>

          {!complete ? (
            <article className="guess-panel">
              <div className="guess-heading">
                <div>
                  <span>Your call</span>
                  <h2>Name the movie</h2>
                </div>
                <span className="remaining-badge">Take {guesses.length + 1} of {MAX_GUESSES}</span>
              </div>

              <form className="guess-form" onSubmit={handleSubmit}>
                <label htmlFor="movie-guess">Movie title</label>
                <div
                  className="combobox"
                  onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget)) {
                      setSuggestionsOpen(false);
                    }
                  }}
                >
                  <div className="guess-row">
                    <input
                      aria-activedescendant={activeDescendant}
                      aria-autocomplete="list"
                      aria-controls={listboxId}
                      aria-expanded={suggestionsOpen}
                      autoComplete="off"
                      id="movie-guess"
                      onChange={(event) => handleQueryChange(event.target.value)}
                      onFocus={() => setSuggestionsOpen(query.trim().length > 0)}
                      onKeyDown={handleInputKeyDown}
                      placeholder="Start typing a title..."
                      role="combobox"
                      spellCheck={false}
                      value={query}
                    />
                    <button disabled={!selectedMovie} type="submit">
                      <Send aria-hidden="true" size={17} />
                      Guess
                    </button>
                  </div>

                  {suggestionsOpen ? (
                    <ul className="suggestions" id={listboxId} role="listbox">
                      {suggestions.length ? suggestions.map((movie, index) => (
                        <li
                          aria-selected={resolvedActiveSuggestionIndex === index}
                          id={`${listboxId}-option-${index}`}
                          key={movie.id}
                          role="option"
                        >
                          <button
                            onMouseDown={(event) => {
                              event.preventDefault();
                              chooseMovie(movie);
                            }}
                            type="button"
                          >
                            <span>{movie.title}</span>
                            <small>{movie.year}</small>
                          </button>
                        </li>
                      )) : (
                        <li className="suggestion-empty">No matching title in the movie list.</li>
                      )}
                    </ul>
                  ) : null}
                </div>
              </form>

              {guesses.length > 0 ? (
                <div className="guess-history" aria-live="polite">
                  <span>Previous takes</span>
                  <div>
                    {guesses.map((guess) => (
                      <p className={guess.correct ? "correct" : "wrong"} key={guess.movieId}>
                        {guess.correct ? <Check size={15} /> : <X size={15} />}
                        {guess.title}
                      </p>
                    ))}
                  </div>
                </div>
              ) : null}
            </article>
          ) : (
            <article className={`result-panel${solved ? " solved" : " missed"}`} aria-live="polite">
              <div className="result-icon" aria-hidden="true">
                {solved ? <Check size={24} /> : <Clapperboard size={24} />}
              </div>
              <p className="result-kicker">{solved ? "Picture up" : "Cut"}</p>
              <h2>{dailyMovie.title}</h2>
              <p className="result-year">{dailyMovie.year}</p>
              <p className="result-note">{resultMessage(score)}</p>

              <div className="result-score">
                <span>Score</span>
                <strong>{score}<small>/{MAX_GUESSES}</small></strong>
              </div>

              <div className="result-actions">
                <button className="share-button" onClick={() => void shareResult()} type="button">
                  {shareStatus === "Copied" ? <Copy size={17} /> : <Share2 size={17} />}
                  {shareStatus || "Share result"}
                </button>
                <button className="reset-button" onClick={resetLocalGame} type="button">
                  <RotateCcw size={16} />
                  Replay locally
                </button>
              </div>
              <p className="tomorrow-note">
                {isToday ? "A new call sheet arrives tomorrow." : "Archive production complete."}
              </p>
            </article>
          )}
        </section>
      </section>

      <footer className="site-credit">
        Created by <a href="https://cenough.games" rel="noopener" target="_blank">CloseEnough Games</a>
      </footer>
    </main>
  );
}
