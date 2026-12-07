/**
 * Car Scanner często nazywa plik "YYYY-MM-DD HH-MM-SS.csv".
 * Jak się da — bierzemy wall-clock z nazwy; inaczej: teraz − duration.
 */
export function sessionTimesFromFilename(
  filename: string,
  durationSeconds: number,
): { sessionStart: Date; sessionEnd: Date } {
  const base = filename.replace(/\.csv$/i, "").trim();
  const m = base.match(
    /^(\d{4}-\d{2}-\d{2})[ T_](\d{2})[-:](\d{2})[-:](\d{2})/,
  );

  if (m) {
    const start = new Date(`${m[1]}T${m[2]}:${m[3]}:${m[4]}`);
    if (!Number.isNaN(start.getTime())) {
      return {
        sessionStart: start,
        sessionEnd: new Date(start.getTime() + durationSeconds * 1000),
      };
    }
  }

  const sessionEnd = new Date();
  return {
    sessionStart: new Date(sessionEnd.getTime() - durationSeconds * 1000),
    sessionEnd,
  };
}
