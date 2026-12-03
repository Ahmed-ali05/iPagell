"use client";

import { Pencil, Plus, Trash2, UserRoundCheck } from "lucide-react";
import type { Absence, Subject } from "@/types/domain";
import { ActionMenu } from "@/components/action-menu";
import { EmptyState } from "@/components/diary-empty-state";
import { useI18n } from "@/components/i18n-provider";
import { formatDate, formatNumber } from "@/lib/i18n";

export function AbsencesView({
  items,
  subjects,
  threshold,
  onThreshold,
  onAdd,
  onEdit,
  onDelete,
}: {
  items: Absence[];
  subjects: Subject[];
  threshold: number;
  onThreshold: (value: number) => void;
  onAdd: () => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const { t, locale } = useI18n();
  const total = items.reduce((sum, item) => sum + item.durationHours, 0);
  const unjustified = items
    .filter((item) => !item.justified)
    .reduce((sum, item) => sum + item.durationHours, 0);
  const percentage = Math.min(100, (total / threshold) * 100);
  const thresholdMessage =
    total > threshold
      ? t("absence.overThreshold", { value: formatNumber(locale, total - threshold, { maximumFractionDigits: 1 }) })
      : total === threshold
        ? t("absence.atThreshold")
        : percentage >= 80
          ? t("absence.nearThreshold", { value: formatNumber(locale, threshold - total, { maximumFractionDigits: 1 }) })
          : null;
  const bySubject = subjects
    .map((subject) => ({
      subject,
      hours: items
        .filter((item) => item.subjectId === subject.id)
        .reduce((sum, item) => sum + item.durationHours, 0),
    }))
    .filter((item) => item.hours > 0)
    .sort((a, b) => b.hours - a.hours);
  return (
    <section className="module-view">
      <div className="module-toolbar">
        <button className="primary-button" onClick={onAdd}>
          <Plus size={18} /> {t("absence.add")}
        </button>
      </div>
      {!!items.length && <div className="absence-stats">
        <div className="absence-stat">
          <small>{t("absence.totalHours")}</small>
          <b>{formatNumber(locale, total, { maximumFractionDigits: 1 })} <span>{t("common.hoursShort")}</span></b>
        </div>
        <div className="absence-stat">
          <small>{t("absence.unjustified")}</small>
          <b>{formatNumber(locale, unjustified, { maximumFractionDigits: 1 })} <span>{t("common.hoursShort")}</span></b>
        </div>
        <div className="absence-stat">
          <small>{t("absence.registered")}</small>
          <b>{items.length}</b>
        </div>
      </div>}
      {!!items.length && <section className={`absence-alert ${percentage >= 80 ? "warning" : ""}`}>
        <div
          className="circle-progress"
          style={
            { "--progress": `${percentage * 3.6}deg` } as React.CSSProperties
          }
        >
          <span>{Math.round(percentage)}%</span>
        </div>
        <div>
          <span className="section-label">{t("absence.personalThreshold")}</span>
          <h3>
            {formatNumber(locale, total, { maximumFractionDigits: 1 })} {t("common.of")} {formatNumber(locale, threshold)} {t("common.hours")}
          </h3>
          <p>{thresholdMessage && `${thresholdMessage} `}{t("absence.notOfficialLimit")}</p>
        </div>
        <details className="reference-options">
          <summary>{t("absence.editReference")}</summary>
        <label>
          {t("absence.referenceHours")}
          <input
            type="number"
            min="1"
            max="200"
            defaultValue={threshold}
            onBlur={(event) => {
              const value = Number(event.target.value);
              if (value >= 1 && value <= 200) onThreshold(value);
              else event.target.value = String(threshold);
            }}
          />
        </label>
        </details>
      </section>}
      <div className={`absence-layout ${bySubject.length ? "" : "single"}`}>
        <section className="panel absence-list">
          {!!items.length && <div className="panel-title">
            <div>
              <h3>{t("absence.recent")}</h3>
            </div>
          </div>}
          {items.length ? (
            [...items]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((item) => (
                <article key={item.id}>
                  <div className="date-block">
                    <b>{new Date(item.date).getDate()}</b>
                    <small>
                      {formatDate(locale, item.date, { month: "short" })}
                    </small>
                  </div>
                  <div>
                    <button type="button" className="row-edit" onClick={() => onEdit(item.id)}>
                    <span className="sr-only">{t("entry.editAbsence")}, {formatDate(locale, item.date, { day: "numeric", month: "long" })}: </span>
                    <b>
                      {subjects.find((subject) => subject.id === item.subjectId)?.name ??
                        t("absence.unspecifiedSubject")}
                    </b>
                    <small>
                      {item.kind === "late"
                        ? t("absence.late")
                        : item.kind === "early-exit"
                          ? t("absence.earlyExit")
                          : item.justified
                            ? t("absence.justified")
                            : t("absence.unjustified")}
                      {item.note ? ` · ${item.note}` : ""}
                    </small>
                    </button>
                  </div>
                  <strong>{formatNumber(locale, item.durationHours, { maximumFractionDigits: 1 })} {t("common.hoursShort")}</strong>
                  <ActionMenu label={t("common.moreFor", { name: formatDate(locale, item.date, { day: "numeric", month: "long" }) })} items={[
                    { label: t("entry.editAbsence"), icon: Pencil, onSelect: () => onEdit(item.id) },
                    { label: t("absence.delete"), icon: Trash2, danger: true, onSelect: () => onDelete(item.id) },
                  ]} />
                </article>
              ))
          ) : (
            <EmptyState
              icon={UserRoundCheck}
              title={t("absence.emptyTitle")}
            />
          )}
        </section>
        {!!bySubject.length && <aside className="panel absence-subjects">
          <div className="panel-title">
            <div>
              <h3>{t("common.bySubject")}</h3>
            </div>
          </div>
          {bySubject.map(({ subject, hours }) => (
            <div key={subject.id}>
              <div>
                <span>
                  <i style={{ background: subject.color }} />
                  {subject.name}
                </span>
                <b>{formatNumber(locale, hours, { maximumFractionDigits: 1 })} {t("common.hoursShort")}</b>
              </div>
              <span className="mini-track">
                <i
                  style={{
                    background: subject.color,
                    width: `${(hours / Math.max(total, 1)) * 100}%`,
                  }}
                />
              </span>
            </div>
          ))}
        </aside>}
      </div>
    </section>
  );
}
