import { TFile } from "obsidian";

export const FOLDERNOTE_TEMPLATE = "\n```explorer\n```\n";

const EXPLORER_BLOCK_PATTERN = /^\s*```explorer[^\S\n]*$/m;

/** Section metadata Obsidian caches for a note; `null` when not cached yet. */
export type FolderNoteCacheHint = {
  sections?: readonly { type: string }[];
} | null;

export function hasFolderNoteName(file: TFile): boolean {
  if (!file.parent) return false;
  return file.basename === file.parent.name;
}

/**
 * Synchronous best-effort check used while rendering. A same-named note only
 * counts as a folder note when it may contain an Explorer block: once
 * Obsidian has cached the note, a note without any code block is a plain
 * note. The cache does not record code-block languages, so opening a folder
 * makes the exact check with `hasExplorerBlock`.
 */
export function isFolderNote(file: TFile, cache: FolderNoteCacheHint): boolean {
  if (!hasFolderNoteName(file)) return false;
  if (!cache) return true;
  return cache.sections?.some((section) => section.type === "code") ?? false;
}

export function hasExplorerBlock(content: string): boolean {
  return EXPLORER_BLOCK_PATTERN.test(content);
}

const EXPLORER_BLOCK_WITH_BODY_PATTERN =
  /^([^\S\n]*)```explorer[^\S\n]*\n[\s\S]*?^[^\S\n]*```[^\S\n]*$/m;

/**
 * Put an Explorer block into existing note text without losing the note's
 * prose: replace the first Explorer block, or append one when there is none.
 */
export function upsertExplorerBlock(content: string, block: string): string {
  const trimmedBlock = block.trim();
  if (EXPLORER_BLOCK_WITH_BODY_PATTERN.test(content)) {
    return content.replace(
      EXPLORER_BLOCK_WITH_BODY_PATTERN,
      () => trimmedBlock,
    );
  }
  if (!content.trim()) return `\n${trimmedBlock}\n`;
  const separator = content.endsWith("\n") ? "\n" : "\n\n";
  return `${content}${separator}${trimmedBlock}\n`;
}
