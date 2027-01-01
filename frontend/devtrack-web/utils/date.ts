const DATE_ONLY_PREFIX = /^(\d{4})-(\d{2})-(\d{2})/;

/**
 * Parses an ISO date or timestamp string (e.g. "2027-01-08" or
 * "2027-01-08T00:00:00Z") as a local calendar date without timezone shift.
 */
export function parseDateOnly(value?: string | null): Date | null {
  if (!value) {
    return null;
  }

  const match = DATE_ONLY_PREFIX.exec(value);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const localDate = new Date(year, month - 1, day);
    if (
      localDate.getFullYear() === year &&
      localDate.getMonth() === month - 1 &&
      localDate.getDate() === day
    ) {
      return localDate;
    }
    return null;
  }

  const fallback = new Date(value);
  if (Number.isNaN(fallback.getTime())) {
    return null;
  }

  return new Date(fallback.getFullYear(), fallback.getMonth(), fallback.getDate());
}

/**
 * Returns "YYYY-MM-DD" for `<input type="date">` without shifting across timezones.
 */
export function toDateOnlyInput(value?: string | null): string {
  const date = parseDateOnly(value);
  if (!date) {
    return "";
  }

  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");

  return `${year}-${month}-${day}`;
}

/**
 * Returns "YYYYMMDD" for RFC 5545 all-day calendar exports (`DTSTART;VALUE=DATE:...`).
 */
export function toIcsDateValue(value?: string | null): string | null {
  const isoDate = toDateOnlyInput(value);
  return isoDate ? isoDate.replaceAll("-", "") : null;
}

/**
 * Formats a date-only field (such as `interviewDate`) without timezone conversion.
 */
export function formatDateOnly(
  value?: string | null,
  options: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
    year: "numeric",
  },
): string {
  const date = parseDateOnly(value);
  if (!date) {
    return "";
  }

  return new Intl.DateTimeFormat("en", options).format(date);
}

/**
 * Compares two date-only strings chronologically (missing dates sort last).
 */
export function compareDateOnly(left?: string | null, right?: string | null): number {
  const leftTime = parseDateOnly(left)?.getTime() ?? Number.POSITIVE_INFINITY;
  const rightTime = parseDateOnly(right)?.getTime() ?? Number.POSITIVE_INFINITY;
  return leftTime - rightTime;
}
