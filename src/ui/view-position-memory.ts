/**
 * Session-only memory of where the user was in each Explorer listing: scroll
 * offset and how far pagination had gone. It lives in module memory, so it is
 * never written to disk and resets when the plugin reloads.
 */
export type ViewPosition = {
  scrollTop?: number;
  revealedCount?: number;
  page?: number;
};

const DEFAULT_LIMIT = 200;

export class ViewPositionMemory {
  private readonly positions = new Map<string, ViewPosition>();

  constructor(private readonly limit = DEFAULT_LIMIT) {}

  get(key: string): ViewPosition | undefined {
    return this.positions.get(key);
  }

  update(key: string, patch: ViewPosition): void {
    const next = { ...this.positions.get(key), ...patch };
    // Re-insert so the most recently used entries survive trimming.
    this.positions.delete(key);
    this.positions.set(key, next);
    for (const oldest of this.positions.keys()) {
      if (this.positions.size <= this.limit) break;
      this.positions.delete(oldest);
    }
  }

  clear(): void {
    this.positions.clear();
  }
}

export const viewPositionMemory = new ViewPositionMemory();

/** One listing per folder page; a note embedding Explorer is its own page. */
export function getViewPositionKey(input: {
  folderPath: string;
  sourcePath: string;
}): string {
  return `${input.folderPath}\0${input.sourcePath}`;
}

/** Saved revealed count, never below one page. */
export function resolveRestoredCount(
  saved: number | undefined,
  pageSize: number,
): number {
  return Math.max(pageSize, saved ?? 0);
}

/** Saved classic page, clamped to the pages that exist now. */
export function resolveRestoredPage(
  saved: number | undefined,
  totalPages: number,
): number {
  if (saved === undefined || saved < 0) return 0;
  return Math.min(saved, Math.max(totalPages - 1, 0));
}
