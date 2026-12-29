import { expect, test } from "vitest";
import { Draft } from "./draft";

const STARTER = "starter";

function createStorage() {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

test("without a stored draft, the starter is used and is unchanged", () => {
  const draft = new Draft(createStorage(), STARTER);
  expect(draft.source).toBe(STARTER);
  expect(draft.hasUnsavedChanges).toBe(false);
});

test("an untouched starter is not stored", () => {
  const storage = createStorage();
  new Draft(storage, STARTER).edit(STARTER);
  expect(new Draft(storage, "newer starter").source).toBe("newer starter");
});

test("an edit survives a reload and still counts as changed", () => {
  const storage = createStorage();
  new Draft(storage, STARTER).edit("typed");
  const restored = new Draft(storage, STARTER);
  expect(restored.source).toBe("typed");
  expect(restored.hasUnsavedChanges).toBe(true);
});

test("clearing all the text survives a reload", () => {
  const storage = createStorage();
  new Draft(storage, STARTER).edit("");
  expect(new Draft(storage, STARTER).source).toBe("");
});

test("undoing back to the loaded text is not a change", () => {
  const draft = new Draft(createStorage(), STARTER);
  draft.edit("typed");
  draft.edit(STARTER);
  expect(draft.hasUnsavedChanges).toBe(false);
});

test("loaded text is unchanged, also after a reload", () => {
  const storage = createStorage();
  const draft = new Draft(storage, STARTER);
  draft.edit("typed");
  draft.load("template");
  expect(draft.hasUnsavedChanges).toBe(false);
  const restored = new Draft(storage, STARTER);
  expect(restored.source).toBe("template");
  expect(restored.hasUnsavedChanges).toBe(false);
});

test("saved text is unchanged, also after a reload", () => {
  const storage = createStorage();
  const draft = new Draft(storage, STARTER);
  draft.edit("typed");
  draft.markSaved("typed");
  expect(draft.hasUnsavedChanges).toBe(false);
  expect(new Draft(storage, STARTER).hasUnsavedChanges).toBe(false);
});

test("text typed while saving still counts as changed", () => {
  const draft = new Draft(createStorage(), STARTER);
  draft.edit("typed");
  draft.edit("typed more");
  draft.markSaved("typed");
  expect(draft.hasUnsavedChanges).toBe(true);
});

test("a loaded file's line endings match what the editor reports back", () => {
  const draft = new Draft(createStorage(), STARTER);
  draft.load("a\r\nb\rc\n");
  draft.edit("a\nb\nc\n");
  expect(draft.hasUnsavedChanges).toBe(false);
});
