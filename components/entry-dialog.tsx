"use client";

import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { useI18n } from "@/components/i18n-provider";
import { formatDate, formatNumber, type Locale } from "@/lib/i18n";
import { MissingEntryError, editEntry, editedInstant, entryStep, localDateTimeInput } from "@/lib/entry-edit";
import { gradePeriodMismatch, overlappingPeriods, periodLongerThanYear } from "@/lib/grade-scope";
import { Plus, Trash2, TriangleAlert } from "lucide-react";
import { NativeDateInput } from "@/components/ui/native-date-input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { parseGrade } from "@/lib/validation";
import type { MessageKey } from "@/lib/i18n";
import type {
  Absence,
  AgendaItem,
  Grade,
  SchoolData,
  Semester,
  Subject,
} from "@/types/domain";

export type ModalType =
  "grade" | "agenda" | "absence" | "subject" | "semester" | null;
const uid = () => crypto.randomUUID();
const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
// Period warnings always show the year: a mistyped year is what they catch.
const dayWithYear = (locale: Locale, day: string) =>
  formatDate(locale, day, { day: "numeric", month: "short", year: "numeric" });

type Props = {
  type: ModalType;
  onClose: () => void;
  data: SchoolData;
  semesterId: string;
  initialSubjectId?: string;
  editingSubject: Subject | null;
  editingSemester: Semester | null;
  /** Grade, personal activity or absence being edited; null when adding. */
  editingEntryId: string | null;
  onRefresh?: () => Promise<void>;
  fallbackFocusRef?: RefObject<HTMLElement | null>;
  onSave: (
    recipe: (data: SchoolData) => SchoolData,
    message: string,
  ) => Promise<void>;
};

export function EntryDialog(props: Props) {
  // A click outside must not discard typed data; Escape and Cancel still close.
  const dirtyRef = useRef(false);
  return (
    <Dialog
      open={!!props.type}
      onOpenChange={(open) => !open && props.onClose()}
    >
      <DialogContent
        className="entry-dialog"
        aria-describedby={undefined}
        fallbackFocusRef={props.fallbackFocusRef}
        onInteractOutside={(event) => { if (dirtyRef.current) event.preventDefault(); }}
      >
        {props.type && (
          <EntryForm
            key={`${props.type}-${props.editingSubject?.id ?? props.editingSemester?.id ?? props.editingEntryId ?? "new"}`}
            {...props}
            dirtyRef={dirtyRef}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function EntryForm({
  type,
  onClose,
  data,
  semesterId,
  initialSubjectId,
  editingSubject,
  editingSemester,
  editingEntryId,
  onSave,
  onRefresh,
  dirtyRef,
}: Props & { dirtyRef: RefObject<boolean> }) {
  const { t, locale } = useI18n();
  const gradeValueRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    dirtyRef.current = false;
    return () => { dirtyRef.current = false; };
  }, [dirtyRef]);
  // Read once: a sync while the dialog is open must not swap what the user is editing.
  const [entry] = useState(() => ({
    grade: type === "grade" ? data.grades.find((item) => item.id === editingEntryId) : undefined,
    agenda: type === "agenda" ? data.agenda.find((item) => item.id === editingEntryId) : undefined,
    absence: type === "absence" ? data.absences.find((item) => item.id === editingEntryId) : undefined,
  }));
  const editing = entry.grade ?? entry.agenda ?? entry.absence;
  const [selected, setSelected] = useState(() => editing
    ? editing.subjectId ?? ""
    : data.subjects.find((subject) => subject.id === initialSubjectId)?.id ?? data.subjects[0]?.id ?? "");
  const [types, setTypes] = useState(
    editingSubject?.gradeTypes ?? [
      { id: uid(), name: t("entry.written"), weight: 1 },
      { id: uid(), name: t("entry.oral"), weight: 1 },
    ],
  );
  const [busy, setBusy] = useState(false);
  const [subjectOptionsOpen, setSubjectOptionsOpen] = useState(!!editingSubject);
  const busyRef = useRef(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [gradePeriodId, setGradePeriodId] = useState(entry.grade?.semesterId ?? semesterId);
  const [gradeDate, setGradeDate] = useState(() => entry.grade?.date ?? today());
  // Fixed before saving, so the draft never overlaps its own saved copy.
  const [periodId] = useState(() => editingSemester?.id ?? uid());
  const [periodDates, setPeriodDates] = useState({
    id: periodId,
    startDate: editingSemester?.startDate ?? today(),
    endDate: editingSemester?.endDate ?? "",
  });
  const gradeMismatch = type === "grade" ? gradePeriodMismatch(gradeDate, gradePeriodId, data.semesters) : null;
  const periodOverlaps = type === "semester" ? overlappingPeriods(periodDates, data.semesters) : [];
  const periodTooLong = type === "semester" && periodLongerThanYear(periodDates);
  // Same label as the period selects, so the warning names what the user sees.
  const periodLabel = (period: Semester) => `${period.name} · ${period.schoolYear}`;
  const periodList = (periods: Semester[]) =>
    new Intl.ListFormat(locale, { type: "conjunction" }).format(periods.map(periodLabel));
  const subject = data.subjects.find((s) => s.id === selected);
  const usedType = (id: string) =>
    data.grades.some(
      (g) => g.subjectId === editingSubject?.id && g.typeId === id,
    ) ||
    data.agenda.some(
      (a) => a.subjectId === editingSubject?.id && a.typeId === id,
    );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const f = new FormData(event.currentTarget);
      const str = (name: string) => String(f.get(name) ?? "").trim();
      const num = (name: string) => Number(f.get(name));
      if (type === "grade") {
        let value: number;
        try { value = parseGrade(str("value")); }
        catch {
          setError("error.grade");
          requestAnimationFrame(() => gradeValueRef.current?.focus());
          return;
        }
        const fields: Omit<Grade, "id"> = {
          subjectId: str("subjectId"),
          semesterId: str("semesterId"),
          typeId: str("typeId"),
          value,
          weight: num("weight"),
          date: str("date"),
          note: str("note"),
        };
        await onSave(
          (d) => ({ ...d, grades: entry.grade ? editEntry(d.grades, entry.grade.id, fields) : [{ id: uid(), ...fields }, ...d.grades] }),
          t(entry.grade ? "entry.changesSaved" : "entry.saveDevice"),
        );
      } else if (type === "agenda") {
        const fields: Omit<AgendaItem, "id" | "semesterId" | "completed"> = {
          subjectId: str("subjectId"),
          kind: str("kind") as AgendaItem["kind"],
          title: str("title"),
          description: str("description"),
          dueAt: editedInstant(str("dueAt"), entry.agenda?.dueAt),
          reminder: f.get("reminder") === "on",
          typeId: str("typeId"),
          weight: num("weight"),
        };
        await onSave(
          (d) => ({ ...d, agenda: entry.agenda ? editEntry(d.agenda, entry.agenda.id, fields) : [{ id: uid(), semesterId, completed: false, ...fields }, ...d.agenda] }),
          t(entry.agenda ? "entry.changesSaved" : "entry.agendaSaved"),
        );
      } else if (type === "absence") {
        const absenceType = str("absenceType");
        const justified = str("justified") === "yes";
        const kind = (
          absenceType === "absence"
            ? justified
              ? "justified"
              : "unjustified"
            : absenceType
        ) as Absence["kind"];
        const fields: Omit<Absence, "id" | "semesterId"> = {
          date: str("date"),
          subjectId: str("subjectId") || undefined,
          kind,
          durationHours: num("durationHours"),
          justified,
          note: str("note"),
        };
        await onSave(
          (d) => ({ ...d, absences: entry.absence ? editEntry(d.absences, entry.absence.id, fields) : [{ id: uid(), semesterId, ...fields }, ...d.absences] }),
          t(entry.absence ? "entry.changesSaved" : "entry.absenceSaved"),
        );
      } else if (type === "subject") {
        const item: Subject = {
          id: editingSubject?.id ?? uid(),
          name: str("name"),
          color: str("color"),
          teacher: str("teacher"),
          coefficient: num("coefficient"),
          gradeTypes: types,
        };
        await onSave(
          (d) => ({
            ...d,
            subjects: editingSubject
              ? d.subjects.map((s) => (s.id === item.id ? item : s))
              : [...d.subjects, item],
          }),
          t("entry.subjectSaved"),
        );
      } else if (type === "semester") {
        const item: Semester = {
          id: periodId,
          name: str("name"),
          schoolYear: str("schoolYear"),
          startDate: str("startDate"),
          endDate: str("endDate"),
          archived: editingSemester?.archived,
        };
        if (item.endDate < item.startDate) {
          setError("entry.invalidSemesterDates");
          return;
        }
        await onSave(
          (d) => ({
            ...d,
            semesters: editingSemester
              ? d.semesters.map((s) => (s.id === item.id ? item : s))
              : [item, ...d.semesters],
          }),
          t("entry.semesterSaved"),
        );
      }
    } catch (failure) {
      setError(failure instanceof MissingEntryError ? "entry.missing" : "entry.saveFailed");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }
  const titles = {
    grade: t(editing ? "entry.editGrade" : "entry.gradeTitle"),
    agenda: t(editing ? "entry.editActivity" : "entry.newActivity"),
    absence: t(editing ? "entry.editAbsence" : "absence.add"),
    subject: editingSubject ? t("entry.editSubjectTitle") : t("entry.subjectTitle"),
    semester: editingSemester ? t("entry.editSemester") : t("entry.newSemester"),
  };
  const submitLabels = {
    grade: t(editing ? "entry.saveChanges" : "grades.add"),
    agenda: t(editing ? "entry.saveChanges" : "entry.addActivity"),
    absence: t(editing ? "entry.saveChanges" : "absence.add"),
    subject: editingSubject ? t("entry.saveChanges") : t("entry.addSubject"),
    semester: editingSemester ? t("entry.saveChanges") : t("entry.addSemester"),
  };
  const needsSubject = type === "grade" || type === "agenda";
  return (
    <form onSubmit={submit} onInput={() => { dirtyRef.current = true; }}>
      <DialogHeader>
        <DialogTitle>{titles[type!]}</DialogTitle>
      </DialogHeader>
      <fieldset disabled={busy} className="form-grid">
        {(needsSubject || type === "absence") && (
          <label className="full">
            {t("common.subject")}
            <NativeSelect
              name="subjectId"
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              required={needsSubject}
            >
              <NativeSelectOption value="">
                {needsSubject
                  ? t("entry.selectSubject")
                  : t("entry.noSubjectOptional")}
              </NativeSelectOption>
              {data.subjects.map((s) => (
                <NativeSelectOption key={s.id} value={s.id}>
                  {s.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
        )}
        {needsSubject && !data.subjects.length && (
          <p className="full form-error">
            {t("entry.noSubject")}
          </p>
        )}
        {type === "grade" && (
          <>
            <label className="full">
              {t("scope.recordIn")}
              <NativeSelect
                id="grade-period"
                name="semesterId"
                aria-label={t("scope.recordIn")}
                aria-describedby={gradeMismatch ? "grade-period-hint grade-period-warning" : "grade-period-hint"}
                value={gradePeriodId}
                onChange={(event) => setGradePeriodId(event.target.value)}
                required
              >
                {data.semesters.map((period) => <NativeSelectOption key={period.id} value={period.id}>{period.name} · {period.schoolYear}{period.archived ? ` · ${t("scope.archived")}` : ""}</NativeSelectOption>)}
              </NativeSelect>
              <small id="grade-period-hint">{t("scope.writeHint")}</small>
            </label>
            <label>
              {t("common.grade")}
              <input
                ref={gradeValueRef}
                name="value"
                inputMode="decimal"
                autoComplete="off"
                defaultValue={entry.grade ? String(entry.grade.value) : undefined}
                placeholder={t("entry.gradePlaceholder")}
                maxLength={12}
                required
                aria-invalid={error === "error.grade" || undefined}
                aria-describedby={error === "error.grade" ? "grade-value-error" : undefined}
                onChange={() => { if (error === "error.grade") setError(null); }}
              />
              {error === "error.grade" && (
                <small id="grade-value-error" className="form-error" role="alert">
                  {t("error.grade")}
                </small>
              )}
            </label>
            <label>
              {t("common.date")}
              <NativeDateInput
                name="date"
                defaultValue={gradeDate}
                onChange={(event) => setGradeDate(event.target.value)}
                aria-describedby={gradeMismatch ? "grade-period-warning" : undefined}
                required
              />
            </label>
            {gradeMismatch && (
              <div id="grade-period-warning" className="full form-warning">
                <TriangleAlert aria-hidden="true" />
                <div>
                  <p>
                    {t("entry.gradeOutsidePeriod", {
                      period: periodLabel(gradeMismatch.period),
                      start: dayWithYear(locale, gradeMismatch.period.startDate),
                      end: dayWithYear(locale, gradeMismatch.period.endDate),
                    })}
                  </p>
                  {gradeMismatch.suggestion && (
                    <button
                      type="button"
                      className="soft-button"
                      onClick={() => {
                        setGradePeriodId(gradeMismatch.suggestion!.id);
                        // The button disappears with the warning: keep focus on the changed field.
                        requestAnimationFrame(() => document.getElementById("grade-period")?.focus());
                      }}
                    >
                      {t("entry.useMatchingPeriod", { period: periodLabel(gradeMismatch.suggestion) })}
                    </button>
                  )}
                </div>
              </div>
            )}
            <label>
              {t("entry.type")}
              <NativeSelect key={selected} name="typeId" defaultValue={entry.grade?.typeId} required>
                {subject?.gradeTypes.map((gradeType) => (
                  <NativeSelectOption key={gradeType.id} value={gradeType.id}>
                    {gradeType.name} · {formatNumber(locale, gradeType.weight)}×
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </label>
            <label>
              {t("entry.weight")}
              <input
                name="weight"
                type="number"
                min=".1"
                max="100"
                step={entryStep(entry.grade?.weight)}
                defaultValue={entry.grade?.weight ?? 1}
                required
              />
            </label>
            <label className="full">
              {t("common.note")}
              <input name="note" maxLength={4000} defaultValue={entry.grade?.note} placeholder={t("entry.noteOptional")} />
            </label>
          </>
        )}
        {type === "agenda" && (
          <>
            <label>
              {t("entry.kind")}
              <NativeSelect name="kind" defaultValue={entry.agenda?.kind}>
                <NativeSelectOption value="task">{t("entry.task")}</NativeSelectOption>
                <NativeSelectOption value="test">{t("entry.test")}</NativeSelectOption>
              </NativeSelect>
            </label>
            <label>
              {t("entry.dueDate")}
              <NativeDateInput
                name="dueAt"
                type="datetime-local"
                defaultValue={entry.agenda ? localDateTimeInput(entry.agenda.dueAt) : `${today()}T16:00`}
                required
              />
            </label>
            <label className="full">
              {t("entry.title")}
              <input name="title" maxLength={200} defaultValue={entry.agenda?.title} required />
            </label>
            <label className="full">
              {t("entry.details")}
              <textarea name="description" maxLength={4000} defaultValue={entry.agenda?.description} />
            </label>
            <label>
              {t("entry.assessmentType")}
              <NativeSelect name="typeId" key={selected} defaultValue={entry.agenda?.typeId}>
                <NativeSelectOption value="">
                  {t("entry.unspecified")}
                </NativeSelectOption>
                {subject?.gradeTypes.map((t) => (
                  <NativeSelectOption key={t.id} value={t.id}>
                    {t.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </label>
            <label>
              {t("entry.expectedWeight")}
              <input
                name="weight"
                type="number"
                min=".1"
                max="100"
                step={entryStep(entry.agenda?.weight)}
                defaultValue={entry.agenda?.weight ?? 1}
                required
              />
            </label>
            <label className="switch-row full">
              <input type="checkbox" name="reminder" defaultChecked={entry.agenda?.reminder} />
              {t("entry.reminderWhileOpen")}
            </label>
            <small className="full">
              {t("entry.reminderHint")}
            </small>
          </>
        )}
        {type === "absence" && (
          <>
            <label>
              {t("entry.date")}
              <NativeDateInput name="date" defaultValue={entry.absence?.date ?? today()} required />
            </label>
            <label>
              {t("entry.absenceType")}
              <NativeSelect name="absenceType" defaultValue={entry.absence?.kind === "late" || entry.absence?.kind === "early-exit" ? entry.absence.kind : "absence"}>
                <NativeSelectOption value="absence">{t("entry.absence")}</NativeSelectOption>
                <NativeSelectOption value="late">
                  {t("entry.lateArrival")}
                </NativeSelectOption>
                <NativeSelectOption value="early-exit">
                  {t("absence.earlyExit")}
                </NativeSelectOption>
              </NativeSelect>
            </label>
            <label>
              {t("entry.justification")}
              <NativeSelect name="justified" defaultValue={entry.absence?.justified ? "yes" : "no"}>
                <NativeSelectOption value="no">{t("entry.notExcused")}</NativeSelectOption>
                <NativeSelectOption value="yes">{t("entry.excused")}</NativeSelectOption>
              </NativeSelect>
            </label>
            <label>
              {t("entry.durationHours")}
              <input
                name="durationHours"
                type="number"
                min=".1"
                max="24"
                step={entryStep(entry.absence?.durationHours)}
                defaultValue={entry.absence?.durationHours ?? 1}
                required
              />
            </label>
            <label>
              {t("entry.note")}
              <input name="note" maxLength={4000} defaultValue={entry.absence?.note} aria-describedby="absence-note-hint" />
              <small id="absence-note-hint">{t("absence.noteHint")}</small>
            </label>
          </>
        )}
        {type === "subject" && (
          <>
            <label className="full">
              {t("entry.subjectName")}
              <input
                name="name"
                maxLength={120}
                defaultValue={editingSubject?.name}
                required
              />
            </label>
            <details
              className="subject-options"
              open={subjectOptionsOpen}
              onToggle={(event) => setSubjectOptionsOpen(event.currentTarget.open)}
              onInvalidCapture={() => setSubjectOptionsOpen(true)}
            >
              <summary>{t("entry.subjectOptions")}</summary>
              <div className="subject-options-grid">
                <label>
                  {t("entry.subjectColor")}
                  <input
                    name="color"
                    className="color-input"
                    type="color"
                    defaultValue={editingSubject?.color ?? "#6655e6"}
                  />
                </label>
                <label>
                  {t("entry.subjectCoefficient")}
                  <input
                    name="coefficient"
                    type="number"
                    min=".1"
                    max="100"
                    step=".1"
                    defaultValue={editingSubject?.coefficient ?? 1}
                    required
                  />
                </label>
                <label className="full">
                  {t("entry.teacher")}
                  <input
                    name="teacher"
                    defaultValue={editingSubject?.teacher}
                    maxLength={120}
                  />
                </label>
                <div className="full type-editor">
                  <h3>{t("entry.typeWeights")}</h3>
                  {editingSubject && data.grades.some((grade) => grade.subjectId === editingSubject.id) &&
                    <p className="weight-history-warning">{t("entry.historicalWeightsWarning")}</p>}
                  <details className="weight-help">
                    <summary>{t("entry.typeWeightsHelp")}</summary>
                    <p>{t("entry.typeWeightsInfo")}</p>
                  </details>
                  {types.map((gradeType, index) => (
                    <div className="type-row" key={gradeType.id}>
                      <label>
                        {t("entry.nameNumber", { number: index + 1 })}
                        <input
                          value={gradeType.name}
                          maxLength={120}
                          required
                          onChange={(e) =>
                            setTypes(
                              types.map((x) =>
                                x.id === gradeType.id ? { ...x, name: e.target.value } : x,
                              ),
                            )
                          }
                        />
                      </label>
                      <label>
                        {t("entry.weightShort")}
                        <input
                          type="number"
                          min=".1"
                          max="100"
                          step=".1"
                          required
                          value={gradeType.weight || ""}
                          onChange={(e) =>
                            setTypes(
                              types.map((x) =>
                                x.id === gradeType.id
                                  ? { ...x, weight: Number(e.target.value) }
                                  : x,
                              ),
                            )
                          }
                        />
                      </label>
                      <button
                        type="button"
                        className="icon-button danger"
                        disabled={types.length === 1 || usedType(gradeType.id)}
                        title={
                          usedType(gradeType.id)
                            ? t("entry.subjectNoDelete")
                            : undefined
                        }
                        aria-label={t("entry.deleteType", { name: gradeType.name })}
                        onClick={() => setTypes(types.filter((x) => x.id !== gradeType.id))}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="soft-button"
                    disabled={types.length >= 30}
                    onClick={() =>
                      setTypes([...types, { id: uid(), name: "", weight: 1 }])
                    }
                  >
                    <Plus />
                    {t("entry.addType")}
                  </button>
                </div>
              </div>
            </details>
          </>
        )}
        {type === "semester" && (
          <>
            <label className="full">
              {t("entry.name")}
              <input
                name="name"
                maxLength={120}
                defaultValue={editingSemester?.name}
                required
              />
            </label>
            <label>
              {t("entry.schoolYear")}
              <input
                name="schoolYear"
                maxLength={120}
                defaultValue={editingSemester?.schoolYear}
                placeholder="2026/27"
                required
              />
            </label>
            <label>
              {t("entry.startDate")}
              <NativeDateInput
                name="startDate"
                type="date"
                defaultValue={periodDates.startDate}
                onChange={(event) => setPeriodDates((dates) => ({ ...dates, startDate: event.target.value }))}
                aria-describedby={periodOverlaps.length || periodTooLong ? "period-dates-warning" : undefined}
                required
              />
            </label>
            <label>
              {t("entry.endDate")}
              <NativeDateInput
                name="endDate"
                type="date"
                defaultValue={periodDates.endDate || undefined}
                onChange={(event) => setPeriodDates((dates) => ({ ...dates, endDate: event.target.value }))}
                aria-describedby={periodOverlaps.length || periodTooLong ? "period-dates-warning" : undefined}
                required
              />
            </label>
            {(periodOverlaps.length > 0 || periodTooLong) && (
              <div id="period-dates-warning" className="full form-warning">
                <TriangleAlert aria-hidden="true" />
                <div>
                  {periodTooLong && <p>{t("entry.periodTooLong")}</p>}
                  {periodOverlaps.length > 0 && (
                    <p>{t("entry.periodOverlap", { periods: periodList(periodOverlaps) })}</p>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </fieldset>
      {/* Errors stay with the actions, which remain visible while the fields scroll. */}
      <div className="entry-footer">
      {error && error !== "error.grade" && (
        <p className="form-error" role="alert">
          {t(error)}
        </p>
      )}
      {onRefresh && (
        <button type="button" className="soft-button" disabled={busy}
          onClick={async () => {
            setBusy(true);
            try { await onRefresh(); setError(null); }
            catch { setError("entry.refreshFailed"); }
            finally { setBusy(false); }
          }}>
          {t("entry.refresh")}
        </button>
      )}
      <DialogFooter>
        <button
          type="button"
          className="soft-button"
          disabled={busy}
          onClick={onClose}
        >
          {t("common.cancel")}
        </button>
        <button
          type="submit"
          className="primary-button"
          disabled={busy || (needsSubject && !data.subjects.length)}
        >
          {busy ? t("entry.saving") : submitLabels[type!]}
        </button>
      </DialogFooter>
      </div>
    </form>
  );
}
