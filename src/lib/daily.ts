import type { Movie } from "@/lib/types";

export const ARCHIVE_START_KEY = "2026-07-21";
export const NEW_YORK_TIME_ZONE = "America/New_York";

export function getNewYorkDateKey(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: NEW_YORK_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error("Could not format the New York date.");
  }

  return `${year}-${month}-${day}`;
}

function parseDateKey(dateKey: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

function formatUtcDateKey(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function latestArchiveKey(todayKey: string): string {
  return parseDateKey(todayKey) && todayKey >= ARCHIVE_START_KEY
    ? todayKey
    : ARCHIVE_START_KEY;
}

export function resolveArchiveDate(
  requestedDateKey?: string,
  todayKey = getNewYorkDateKey(),
): string {
  const latestKey = latestArchiveKey(todayKey);
  const requestedKey =
    requestedDateKey && parseDateKey(requestedDateKey)
      ? requestedDateKey
      : latestKey;

  if (requestedKey < ARCHIVE_START_KEY) {
    return ARCHIVE_START_KEY;
  }

  if (requestedKey > latestKey) {
    return latestKey;
  }

  return requestedKey;
}

export function shiftArchiveDate(
  dateKey: string,
  offsetDays: number,
  todayKey = getNewYorkDateKey(),
): string {
  const resolvedKey = resolveArchiveDate(dateKey, todayKey);
  const resolvedDate = parseDateKey(resolvedKey);

  if (!resolvedDate) {
    return resolveArchiveDate(undefined, todayKey);
  }

  resolvedDate.setUTCDate(resolvedDate.getUTCDate() + offsetDays);

  return resolveArchiveDate(formatUtcDateKey(resolvedDate), todayKey);
}

export function getPuzzleNumber(dateKey: string): number {
  const archiveStart = parseDateKey(ARCHIVE_START_KEY);
  const requestedDate = parseDateKey(resolveArchiveDate(dateKey, dateKey));

  if (!archiveStart || !requestedDate) {
    return 1;
  }

  return Math.floor(
    (requestedDate.getTime() - archiveStart.getTime()) / 86_400_000,
  ) + 1;
}

export function getDailyMovie(moviePool: Movie[], dateKey: string): Movie {
  if (moviePool.length === 0) {
    throw new Error("Call Sheet needs at least one movie.");
  }

  return moviePool[(getPuzzleNumber(dateKey) - 1) % moviePool.length];
}
