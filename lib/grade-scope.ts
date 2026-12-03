import type { Grade, Semester } from "@/types/domain";

// Consultation only: never stored in Preferences or used as a write destination.
export type GradeScope =
  | { kind: "period"; semesterId: string }
  | { kind: "year"; schoolYear: string }
  | { kind: "all" };

export function initialGradeScope(semesters: Semester[], currentSemesterId: string): GradeScope {
  const current = semesters.find((period) => period.id === currentSemesterId) ?? semesters[0];
  return current ? { kind: "year", schoolYear: current.schoolYear } : { kind: "all" };
}

export function resolveGradeScope(scope: GradeScope, semesters: Semester[], currentSemesterId: string): GradeScope {
  if (scope.kind === "all" || semesters.some((period) =>
    scope.kind === "period" ? period.id === scope.semesterId : period.schoolYear === scope.schoolYear,
  )) return scope;
  // Import/removal can replace IDs while this workspace is mounted.
  return initialGradeScope(semesters, currentSemesterId);
}

export function scopePeriods(semesters: Semester[], scope: GradeScope): Semester[] {
  return semesters.filter((period) => scope.kind === "all" || (scope.kind === "period"
    ? period.id === scope.semesterId : period.schoolYear === scope.schoolYear));
}

export function scopeGrades(grades: Grade[], semesters: Semester[], scope: GradeScope): Grade[] {
  if (scope.kind === "all") return grades;
  const ids = new Set(scopePeriods(semesters, scope).map((period) => period.id));
  // Dates may be outside the period: membership is defined by semesterId.
  return grades.filter((grade) => ids.has(grade.semesterId));
}

// Advisory checks only: periods may overlap on purpose (e.g. a whole-year period),
// so these never block saving and never move a grade between periods.
const DAY = /^\d{4}-\d{2}-\d{2}$/;
type PeriodDates = Pick<Semester, "startDate" | "endDate"> & { id?: string };
const validRange = (period: PeriodDates) =>
  DAY.test(period.startDate) && DAY.test(period.endDate) && period.startDate <= period.endDate;

export function periodContains(period: PeriodDates, day: string): boolean {
  return DAY.test(day) && period.startDate <= day && day <= period.endDate;
}

export function overlappingPeriods(draft: PeriodDates, semesters: Semester[]): Semester[] {
  if (!validRange(draft)) return [];
  return semesters.filter((period) => period.id !== draft.id && validRange(period)
    && period.startDate <= draft.endDate && draft.startDate <= period.endDate);
}

export function periodLongerThanYear(draft: PeriodDates): boolean {
  if (!validRange(draft)) return false;
  const sameDayNextYear = `${Number(draft.startDate.slice(0, 4)) + 1}${draft.startDate.slice(4)}`;
  return draft.endDate > sameDayNextYear;
}

export function gradePeriodMismatch(date: string, semesterId: string, semesters: Semester[]):
  { period: Semester; suggestion?: Semester } | null {
  const period = semesters.find((item) => item.id === semesterId);
  if (!period || !DAY.test(date) || !validRange(period) || periodContains(period, date)) return null;
  const others = semesters.filter((item) => item.id !== semesterId && validRange(item) && periodContains(item, date));
  const active = others.filter((item) => !item.archived);
  const candidates = active.length ? active : others;
  return candidates.length === 1 ? { period, suggestion: candidates[0] } : { period };
}
