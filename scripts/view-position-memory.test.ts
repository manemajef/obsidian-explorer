import { describe, expect, it } from "vitest";
import {
  ViewPositionMemory,
  getViewPositionKey,
  resolveRestoredCount,
  resolveRestoredPage,
} from "../src/ui/view-position-memory";

describe("view position memory", () => {
  it("merges scroll and pagination updates for one folder page", () => {
    const memory = new ViewPositionMemory();
    const key = getViewPositionKey({
      folderPath: "Projects",
      sourcePath: "Projects/Projects.md",
    });

    memory.update(key, { revealedCount: 40 });
    memory.update(key, { scrollTop: 900 });

    expect(memory.get(key)).toEqual({ revealedCount: 40, scrollTop: 900 });
  });

  it("keeps a folder page and a note embedding the same folder apart", () => {
    expect(
      getViewPositionKey({ folderPath: "Projects", sourcePath: "Home.md" }),
    ).not.toBe(
      getViewPositionKey({
        folderPath: "Projects",
        sourcePath: "Projects/Projects.md",
      }),
    );
  });

  it("forgets the least recently used pages beyond its limit", () => {
    const memory = new ViewPositionMemory(2);

    memory.update("a", { scrollTop: 1 });
    memory.update("b", { scrollTop: 2 });
    memory.update("a", { scrollTop: 3 });
    memory.update("c", { scrollTop: 4 });

    expect(memory.get("b")).toBeUndefined();
    expect(memory.get("a")).toEqual({ scrollTop: 3 });
    expect(memory.get("c")).toEqual({ scrollTop: 4 });
  });
});

describe("restored pagination", () => {
  it("restores at least one page of revealed items", () => {
    expect(resolveRestoredCount(undefined, 20)).toBe(20);
    expect(resolveRestoredCount(10, 20)).toBe(20);
    expect(resolveRestoredCount(60, 20)).toBe(60);
  });

  it("clamps a restored page to the pages that exist now", () => {
    expect(resolveRestoredPage(undefined, 5)).toBe(0);
    expect(resolveRestoredPage(3, 5)).toBe(3);
    expect(resolveRestoredPage(7, 5)).toBe(4);
    expect(resolveRestoredPage(2, 1)).toBe(0);
  });
});
