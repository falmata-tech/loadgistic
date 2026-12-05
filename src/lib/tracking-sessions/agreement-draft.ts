export const minimumReportingWindowMinutes = 30;
export const maximumHandlingNoteLength = 500;

export function normalizeHandlingNote(value: string) {
  return value.replace(/[\r\n\t]+/g, ' ').trim();
}

export function reportingWindowFromInput(value: string) {
  const text = value.trim();
  if (!/^\d{1,10}$/.test(text)) return null;
  const minutes = Number(text);
  return minutes >= minimumReportingWindowMinutes && minutes <= 2_147_483_647
    ? minutes
    : null;
}
