/** The entry was deleted (on another device or tab) while its editor was open. */
export class MissingEntryError extends Error {}

/**
 * Applies only the edited fields to the stored entry, so fields the form does not show
 * (period, completed state) keep their current value. Order is preserved.
 */
export function editEntry<T extends { id: string }>(list: T[], id: string, patch: Partial<Omit<T, "id">>): T[] {
  if (!list.some((item) => item.id === id)) throw new MissingEntryError();
  return list.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

/** ISO instant to the local value of a datetime-local field. */
export function localDateTimeInput(iso: string): string {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${String(date.getFullYear()).padStart(4, "0")}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Keeps the stored instant when the field was not touched: the field has no seconds and no time zone. */
export function editedInstant(input: string, original?: string): string {
  return original !== undefined && input === localDateTimeInput(original) ? original : new Date(input).toISOString();
}

/** Number fields move by 0.1; a stored value off that grid (imported) must still be accepted. */
export function entryStep(value?: number): string {
  if (value === undefined) return ".1";
  return Math.abs(value * 10 - Math.round(value * 10)) < 1e-9 ? ".1" : "any";
}
