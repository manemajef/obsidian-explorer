import { useEffect, type RefObject } from "react";
import { viewPositionMemory } from "./view-position-memory";

/** Give up waiting for the listing to grow tall enough after this long. */
const RESTORE_TIMEOUT_MS = 800;
/** After restoring, undo host-initiated resets for this long. */
const HOLD_MS = 600;
/** Scroll events this soon after user input count as the user's scrolling. */
const USER_SCROLL_WINDOW_MS = 1500;

const USER_INPUT_EVENTS = [
  "wheel",
  "touchstart",
  "touchmove",
  "touchend",
  "keydown",
] as const;

/**
 * Remember the scroll offset of the pane that hosts this Explorer, and return
 * to it when the same folder page is shown again in this session.
 *
 * Only scrolling that follows user input is recorded: when the pane switches
 * to another note, Obsidian resets the shared scroller, and that reset must
 * not overwrite the saved offset. For the same reason, a reset by the host
 * right after restoring is undone for a short moment.
 */
export function useScrollMemory(
  anchorRef: RefObject<HTMLElement | null>,
  key: string,
): void {
  useEffect(() => {
    const anchor = anchorRef.current;
    const scroller = anchor ? findScrollContainer(anchor) : null;
    if (!anchor || !scroller) return;

    const win = scroller.ownerDocument.defaultView ?? window;
    const now = (): number => win.performance.now();
    const saved = viewPositionMemory.get(key)?.scrollTop ?? 0;
    const startedAt = now();
    let lastUserInput = -Infinity;
    let restoredAt: number | null = null;
    let frame = 0;
    let pending = 0;

    const isMounted = (): boolean =>
      anchor.isConnected && scroller.contains(anchor);
    const userIsScrolling = (): boolean =>
      now() - lastUserInput < USER_SCROLL_WINDOW_MS;

    const restore = (): void => {
      if (!isMounted()) return;
      const reachable = scroller.scrollHeight - scroller.clientHeight;
      if (reachable >= saved || now() - startedAt > RESTORE_TIMEOUT_MS) {
        if (!userIsScrolling()) {
          scroller.scrollTop = Math.min(saved, Math.max(reachable, 0));
        }
        restoredAt = now();
        return;
      }
      frame = win.requestAnimationFrame(restore);
    };
    if (saved > 0) frame = win.requestAnimationFrame(restore);

    const onUserInput = (): void => {
      lastUserInput = now();
    };
    // Pressing the scrollbar targets the scroller itself; a click on a link
    // inside it navigates away and must not count as scrolling.
    const onPointerDown = (event: PointerEvent): void => {
      if (event.target === scroller) onUserInput();
    };
    const onScroll = (): void => {
      if (!isMounted()) return;
      if (!userIsScrolling()) {
        const holding =
          saved > 0 && restoredAt !== null && now() - restoredAt < HOLD_MS;
        if (holding && Math.abs(scroller.scrollTop - saved) > 1) {
          scroller.scrollTop = saved;
        }
        return;
      }
      if (pending) return;
      pending = win.requestAnimationFrame(() => {
        pending = 0;
        if (isMounted()) {
          viewPositionMemory.update(key, { scrollTop: scroller.scrollTop });
        }
      });
    };

    for (const type of USER_INPUT_EVENTS) {
      scroller.addEventListener(type, onUserInput, { passive: true });
    }
    scroller.addEventListener("pointerdown", onPointerDown, { passive: true });
    scroller.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      win.cancelAnimationFrame(frame);
      win.cancelAnimationFrame(pending);
      for (const type of USER_INPUT_EVENTS) {
        scroller.removeEventListener(type, onUserInput);
      }
      scroller.removeEventListener("pointerdown", onPointerDown);
      scroller.removeEventListener("scroll", onScroll);
    };
  }, [anchorRef, key]);
}

function findScrollContainer(element: HTMLElement): HTMLElement | null {
  const win = element.ownerDocument.defaultView;
  let node = element.parentElement;
  while (node && win) {
    const { overflowY } = win.getComputedStyle(node);
    if (overflowY === "auto" || overflowY === "scroll") return node;
    node = node.parentElement;
  }
  return null;
}
