import { test } from "node:test";
import assert from "node:assert/strict";
import { MissingEntryError, editEntry, editedInstant, entryStep, localDateTimeInput } from "../lib/entry-edit";
import type { AgendaItem } from "../types/domain";

const item = (id: string, completed = false): AgendaItem => ({
  id, completed, title: id, subjectId: "math", semesterId: "period", kind: "task", dueAt: "2026-12-04T08:00:00Z",
});

test("an edit changes only its fields, keeps order and hidden state, and does not mutate the source", () => {
  const source = [item("a"), item("b", true), item("c")];
  const next = editEntry(source, "b", { title: "new" });
  assert.deepEqual(next.map((entry) => entry.id), ["a", "b", "c"]);
  assert.deepEqual(next[1], { ...item("b", true), title: "new" });
  assert.equal(source[1].title, "b");
});

test("clearing an optional field really removes its value", () => {
  const [next] = editEntry([{ id: "x", subjectId: "math" as string | undefined }], "x", { subjectId: undefined });
  assert.equal(next.subjectId, undefined);
});

test("editing a deleted entry fails instead of recreating it", () => {
  assert.throws(() => editEntry([item("a")], "gone", { title: "new" }), MissingEntryError);
});

test("an untouched due date keeps its exact instant, a changed one is converted from local time", () => {
  const previous = process.env.TZ;
  process.env.TZ = "Europe/Zurich";
  try {
    const original = "2026-12-04T09:00:27+01:00";
    assert.equal(localDateTimeInput(original), "2026-12-04T09:00");
    assert.equal(editedInstant("2026-12-04T09:00", original), original);
    assert.equal(editedInstant("2026-12-04T10:30", original), "2026-12-04T09:30:00.000Z");
    assert.equal(editedInstant("2026-07-01T10:30"), "2026-07-01T08:30:00.000Z");
  } finally {
    if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous;
  }
});

test("stored weights off the 0.1 grid stay acceptable", () => {
  assert.equal(entryStep(), ".1");
  assert.equal(entryStep(0.3), ".1");
  assert.equal(entryStep(1), ".1");
  assert.equal(entryStep(0.25), "any");
});
