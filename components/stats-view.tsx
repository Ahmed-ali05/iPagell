"use client";

import { useSyncExternalStore } from "react";
import { Archive, GraduationCap } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { generalAverage, gradeTrend, subjectAverage } from "@/lib/calculations";
import { CURRENT_GRADING_SYSTEM, CURRENT_GRADING_TICKS, compareGradeValues } from "@/lib/grading";
import type { Grade, SchoolData, Semester } from "@/types/domain";
import { EmptyMini, EmptyState } from "@/components/diary-empty-state";
import { ChevronLeft } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { formatDate, formatNumber, selectPlural } from "@/lib/i18n";

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(reducedMotionQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

// Room for the subject names beside the bars, and height per bar so every name fits on two lines.
const subjectAxisWidth = 116;
const subjectRowHeight = 42;

export function StatsView({
  data,
  periods,
  scopeLabel,
  onShowHistory,
  historyAvailable,
  grades,
  goal,
  reduceMotion: reduceMotionPreference = false,
  onAddGrade,
  onBackToGrades,
}: {
  data: SchoolData;
  periods: Semester[];
  scopeLabel: string;
  onShowHistory: () => void;
  historyAvailable: boolean;
  grades: Grade[];
  goal: number;
  reduceMotion?: boolean;
  onAddGrade: () => void;
  onBackToGrades: () => void;
}) {
  const { t, locale } = useI18n();
  // Recharts' "auto" leaves a zero-length dash on the line when the system reduces motion, so turn animations off explicitly.
  const systemReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(reducedMotionQuery).matches,
    () => false,
  );
  const reduceMotion = reduceMotionPreference || systemReducedMotion;
  const subjectData = data.subjects
    .map((subject) => ({
      id: subject.id,
      fullName: subject.name,
      media: Number((subjectAverage(subject, grades) ?? 0).toFixed(2)),
      fill: subject.color,
    }))
    .filter((item) => item.media > 0);
  const subjectChartHeight = Math.max(150, subjectData.length * subjectRowHeight + 38);
  const trendData = gradeTrend(data.subjects, grades);
  const average = generalAverage(data.subjects, grades);
  const strongest = [...subjectData].sort((a, b) => compareGradeValues(b.media, a.media))[0];
  const weakest = [...subjectData].sort((a, b) => compareGradeValues(a.media, b.media))[0];
  const oldSemesters = periods;
  if (!grades.length) {
    return (
      <section className="module-view">
        <div className="module-toolbar"><button className="soft-button" onClick={onBackToGrades}><ChevronLeft size={18} /> {t("stats.backToGrades")}</button></div>
        <section className="panel">
          <p className="scope-note">{scopeLabel}</p>
          {historyAvailable && <button className="soft-button" onClick={onShowHistory}>{t("scope.showHistory")}</button>}
          <EmptyState
            icon={GraduationCap}
            title={t("stats.emptyTitle")}
            actionLabel={t("stats.firstGrade")}
            onAction={onAddGrade}
          />
        </section>
      </section>
    );
  }
  return (
    <section className="module-view">
      <div className="module-toolbar"><button className="soft-button" onClick={onBackToGrades}><ChevronLeft size={18} /> {t("stats.backToGrades")}</button></div>
      <div className="stats-hero">
        <div>
          <span className="section-label">{scopeLabel}</span>
          <h2>{average === null ? "—" : formatNumber(locale, average, { minimumFractionDigits: CURRENT_GRADING_SYSTEM.formatting.displayFractionDigits, maximumFractionDigits: CURRENT_GRADING_SYSTEM.formatting.displayFractionDigits })}</h2>
          <p>{t("stats.weightedAverage")}</p>
          <small className="scope-note">{t("scope.calculated")}</small>
        </div>
        <div>
          <b>{formatNumber(locale, grades.length)} {t(selectPlural(locale, grades.length, "stats.gradeOne", "stats.gradeMany"))}</b>
          <small>{formatNumber(locale, subjectData.length)} {t(selectPlural(locale, subjectData.length, "stats.subjectOne", "stats.subjectMany"))}</small>
        </div>
      </div>
      <div className="stats-layout">
        <section className="panel chart-card wide">
          <div className="panel-title">
            <div>
              <h3>{t("stats.averageBySubject")}</h3>
            </div>
          </div>
          <div className="chart-wrap subject-chart" style={{ height: subjectChartHeight }}>
            <ResponsiveContainer
              width="100%"
              height="100%"
              minWidth={0}
              initialDimension={{ width: 640, height: subjectChartHeight }}
            >
              <BarChart
                data={subjectData}
                layout="vertical"
                margin={{ top: 4, right: 12, left: 0, bottom: 4 }}
              >
                <CartesianGrid stroke="var(--line)" horizontal={false} />
                <YAxis
                  type="category"
                  dataKey="id"
                  tickFormatter={(id: string) => subjectData.find((item) => item.id === id)?.fullName ?? ""}
                  interval={0}
                  width={subjectAxisWidth}
                  tick={{ fill: "var(--subtle)", fontSize: 12, width: subjectAxisWidth - 10, maxLines: 2 }}
                  axisLine={false}
                  tickLine={false}
                />
                <XAxis
                  type="number"
                  domain={[CURRENT_GRADING_SYSTEM.values.minimum, CURRENT_GRADING_SYSTEM.values.maximum]}
                  ticks={CURRENT_GRADING_TICKS}
                  tick={{ fill: "var(--subtle)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <ReferenceLine x={CURRENT_GRADING_SYSTEM.passingValue} stroke="#e45c67" strokeDasharray="5 5" />
                <Tooltip
                  isAnimationActive={reduceMotion ? false : "auto"}
                  labelFormatter={(id) => subjectData.find((item) => item.id === id)?.fullName ?? ""}
                  cursor={{ fill: "var(--accent-soft)" }}
                  contentStyle={{
                    borderRadius: 14,
                    border: "1px solid var(--line)",
                    background: "var(--surface)",
                    color: "var(--ink)",
                  }}
                />
                <Bar isAnimationActive={reduceMotion ? false : "auto"} dataKey="media" name={t("stats.averageBySubject")} radius={[3, 8, 8, 3]} maxBarSize={24} fill="#0071e3" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        {subjectData.length > 1 ? (
          <section className="panel insight-card">
            <h3>{t("stats.subjectsCompared")}</h3>
            <div className="insight success">
              <small>{t("stats.strongest")}</small>
              <b>{strongest?.fullName ?? "—"}</b>
              <strong>{strongest ? formatNumber(locale, strongest.media, { minimumFractionDigits: CURRENT_GRADING_SYSTEM.formatting.displayFractionDigits, maximumFractionDigits: CURRENT_GRADING_SYSTEM.formatting.displayFractionDigits }) : "—"}</strong>
            </div>
            <div className="insight warning">
              <small>{t("stats.toImprove")}</small>
              <b>{weakest?.fullName ?? "—"}</b>
              <strong>{weakest ? formatNumber(locale, weakest.media, { minimumFractionDigits: CURRENT_GRADING_SYSTEM.formatting.displayFractionDigits, maximumFractionDigits: CURRENT_GRADING_SYSTEM.formatting.displayFractionDigits }) : "—"}</strong>
            </div>
            <div className="goal-line">
              <span>{t("stats.semesterGoal")}</span>
              <b>{formatNumber(locale, goal, { minimumFractionDigits: CURRENT_GRADING_SYSTEM.formatting.displayFractionDigits, maximumFractionDigits: CURRENT_GRADING_SYSTEM.formatting.displayFractionDigits })}</b>
            </div>
          </section>
        ) : (
          <section className="panel insight-card">
            <h3>{t("stats.needSubject")}</h3>
            <div className="goal-line">
              <span>{t("stats.semesterGoal")}</span>
              <b>{formatNumber(locale, goal, { minimumFractionDigits: CURRENT_GRADING_SYSTEM.formatting.displayFractionDigits, maximumFractionDigits: CURRENT_GRADING_SYSTEM.formatting.displayFractionDigits })}</b>
            </div>
          </section>
        )}
        <section className="panel chart-card wide">
          <div className="panel-title">
            <div>
              <h3>{t("stats.trend")}</h3>
              <p className="scope-note">{t("scope.cumulative")}</p>
            </div>
          </div>
          <div className="chart-wrap">
            <ResponsiveContainer
              width="100%"
              height="100%"
              minWidth={0}
              minHeight={270}
              initialDimension={{ width: 640, height: 270 }}
            >
              <LineChart
                data={trendData}
                margin={{ top: 10, right: 15, left: -22, bottom: 4 }}
              >
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={(value: string) => formatDate(locale, value, { day: "numeric", month: "short", year: "2-digit" })}
                  tick={{ fill: "var(--subtle)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[CURRENT_GRADING_SYSTEM.values.minimum, CURRENT_GRADING_SYSTEM.values.maximum]}
                  ticks={CURRENT_GRADING_TICKS}
                  tick={{ fill: "var(--subtle)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <ReferenceLine y={CURRENT_GRADING_SYSTEM.passingValue} stroke="#e45c67" strokeDasharray="5 5" />
                <Tooltip
                  isAnimationActive={reduceMotion ? false : "auto"}
                  labelFormatter={(value) => formatDate(locale, String(value), { day: "numeric", month: "long", year: "numeric" })}
                  contentStyle={{
                    borderRadius: 14,
                    border: "1px solid var(--line)",
                    background: "var(--surface)",
                    color: "var(--ink)",
                  }}
                />
                <Line
                  isAnimationActive={reduceMotion ? false : "auto"}
                  type="monotone"
                  dataKey="media"
                  name={t("stats.weightedAverage")}
                  stroke="#0071e3"
                  strokeWidth={3}
                  dot={{
                    r: 4,
                    fill: "#0071e3",
                    strokeWidth: 2,
                    stroke: "var(--surface)",
                  }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="panel semester-compare">
          <h3>{t("stats.compareSemesters")}</h3>
          {oldSemesters.map((item) => {
            const oldGrades = data.grades.filter(
              (grade) => grade.semesterId === item.id,
            );
            const oldAvg = generalAverage(data.subjects, oldGrades);
            return (
              <div key={item.id}>
                <span>
                  <Archive />
                  {item.name}
                  <small>{item.schoolYear}</small>
                </span>
                <b>{oldAvg === null ? "—" : formatNumber(locale, oldAvg, { minimumFractionDigits: CURRENT_GRADING_SYSTEM.formatting.displayFractionDigits, maximumFractionDigits: CURRENT_GRADING_SYSTEM.formatting.displayFractionDigits })}</b>
              </div>
            );
          })}
          {!oldSemesters.length && (
            <EmptyMini text={t("stats.noArchivedSemesters")} />
          )}
        </section>
      </div>
    </section>
  );
}
