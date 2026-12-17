import { App, TFile, TFolder } from "obsidian";
import {
  BlockSettings,
  parseSettings,
  resolveBlockSettings,
} from "../settings";
import {
  FOLDERNOTE_TEMPLATE,
  hasExplorerBlock,
  isFolderNote,
  upsertExplorerBlock,
} from "../domain/folder-note";
import type {
  FolderNoteLookup as DomainFolderNoteLookup,
} from "../domain/folder-page-opening";

export type FolderNoteLookup = DomainFolderNoteLookup<TFile>;

export type WriteFolderNoteResult =
  | { kind: "written"; file: TFile }
  | { kind: "collision"; path: string }
  | { kind: "failed"; error: unknown };

export function getFolderNotePath(folder: TFolder): string {
  return `${folder.path}/${folder.name}.md`;
}

function getFolderNoteCandidate(app: App, folder: TFolder): TFile | null {
  const file = app.vault.getAbstractFileByPath(getFolderNotePath(folder));
  return file instanceof TFile ? file : null;
}

/** Synchronous best-effort check from Obsidian's metadata cache. */
export function isFolderNoteFile(app: App, file: TFile): boolean {
  return isFolderNote(file, app.metadataCache.getFileCache(file));
}

/** Synchronous best-effort lookup used while rendering. */
export function getFolderNoteForFolder(
  app: App,
  folder: TFolder,
): TFile | null {
  const file = getFolderNoteCandidate(app, folder);
  return file && isFolderNoteFile(app, file) ? file : null;
}

/**
 * Exact lookup used before opening a folder: a same-named note is only a
 * folder note when it contains an Explorer code block.
 */
export async function findFolderNoteForFolder(
  app: App,
  folder: TFolder,
): Promise<FolderNoteLookup> {
  const file = getFolderNoteCandidate(app, folder);
  if (!file) return { kind: "missing" };
  const content = await app.vault.cachedRead(file);
  return hasExplorerBlock(content)
    ? { kind: "folder-note", file }
    : { kind: "plain-note", file };
}

export async function createFolderNoteFile(
  app: App,
  folder: TFolder,
  content = FOLDERNOTE_TEMPLATE,
): Promise<WriteFolderNoteResult> {
  const existing = getFolderNoteCandidate(app, folder);
  if (existing) {
    const current = await app.vault.cachedRead(existing);
    if (hasExplorerBlock(current)) return { kind: "written", file: existing };
  }
  return writeFolderNoteFile(app, getFolderNotePath(folder), content);
}

export async function writeFolderNoteFile(
  app: App,
  path: string,
  content: string,
): Promise<WriteFolderNoteResult> {
  const existing = app.vault.getAbstractFileByPath(path);
  if (existing && !(existing instanceof TFile)) {
    return { kind: "collision", path };
  }

  try {
    if (existing instanceof TFile) {
      // Never drop the note's own text: only the Explorer block is written.
      await app.vault.process(existing, (current) =>
        upsertExplorerBlock(current, content),
      );
      return { kind: "written", file: existing };
    }
    return {
      kind: "written",
      file: await app.vault.create(path, content),
    };
  } catch (error) {
    return { kind: "failed", error };
  }
}

export async function readFolderNoteBlockSettings(
  app: App,
  file: TFile,
  blockDefaults: BlockSettings,
): Promise<BlockSettings> {
  const content = await app.vault.cachedRead(file);
  const source = content.match(/```explorer\s*\n([\s\S]*?)```/)?.[1] ?? "";
  return resolveBlockSettings(blockDefaults, parseSettings(source));
}
