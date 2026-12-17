import { describe, expect, it } from "vitest";
import { TFile, TFolder } from "obsidian";
import {
  hasExplorerBlock,
  isFolderNote,
  upsertExplorerBlock,
} from "../src/explorer/domain/folder-note";

function note(basename: string, parentName: string | null): TFile {
  const parent =
    parentName === null
      ? null
      : Object.assign(new TFolder(), { name: parentName });
  return Object.assign(new TFile(), { basename, parent });
}

describe("folder note detection", () => {
  it("requires the note to share its folder's name", () => {
    expect(isFolderNote(note("Ideas", "Projects"), null)).toBe(false);
    expect(isFolderNote(note("Projects", null), null)).toBe(false);
  });

  it("treats an uncached same-named note as a folder note", () => {
    expect(isFolderNote(note("Projects", "Projects"), null)).toBe(true);
  });

  it("treats a cached same-named note without code blocks as a plain note", () => {
    const file = note("Projects", "Projects");

    expect(isFolderNote(file, {})).toBe(false);
    expect(isFolderNote(file, { sections: [{ type: "paragraph" }] })).toBe(
      false,
    );
    expect(isFolderNote(file, { sections: [{ type: "code" }] })).toBe(true);
  });

  it.each([
    ["```explorer\n```", true],
    ["# Notes\n\n```explorer\nview: list\n```\n", true],
    ["```explorer   \n```", true],
    ["```js\nconst explorer = 1;\n```", false],
    ["Mentions ```explorer inline", false],
    ["# Just a note", false],
  ])("detects an Explorer block in %j", (content, expected) => {
    expect(hasExplorerBlock(content)).toBe(expected);
  });
});

describe("Explorer block upsert", () => {
  const block = "```explorer\nview: list\n```";

  it("appends a block to a plain note without touching its text", () => {
    expect(upsertExplorerBlock("# Notes\nKeep me", block)).toBe(
      "# Notes\nKeep me\n\n```explorer\nview: list\n```\n",
    );
    expect(upsertExplorerBlock("# Notes\n", block)).toBe(
      "# Notes\n\n```explorer\nview: list\n```\n",
    );
  });

  it("replaces only the existing Explorer block", () => {
    expect(
      upsertExplorerBlock("Intro\n```explorer\nview: grid\n```\nOutro\n", block),
    ).toBe("Intro\n```explorer\nview: list\n```\nOutro\n");
  });

  it("writes the block alone into an empty note", () => {
    expect(upsertExplorerBlock("", block)).toBe(
      "\n```explorer\nview: list\n```\n",
    );
  });
});
