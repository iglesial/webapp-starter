// A tab opened before a deploy still runs the old bundle: its lazy chunks have
// hashed names the new deploy no longer serves, so a dynamic import gets a 404.
// The fix is a reload, which picks up the new index.html and its chunks:
//   - a chunk fails: reload once, remembering when in sessionStorage;
//   - it fails again within a minute: the chunk is really missing, so no loop.
//     The page shows a "Reload" button instead (PageErrorBoundary).
// Failures are reported by Vite's `vite:preloadError` (every dynamic import in
// a build) and by PageErrorBoundary (a lazy component, in dev too). Both may
// report the same one: within one page load, the first report decides.
//
// The reload does not ask first. If you add a form long enough that losing it
// hurts, hold the reload while it has unsaved edits.

export type StaleChunkState = 'idle' | 'reloading' | 'failed';

/** sessionStorage: when this tab last reloaded for a stale chunk (ms since epoch). */
export const STALE_CHUNK_KEY = 'app.staleChunkReloadAt';
/** A second failure this soon after the reload means the chunk is really gone. */
export const STALE_CHUNK_WINDOW_MS = 60_000;

/** What a failed dynamic import looks like, by browser and bundler. */
const CHUNK_ERROR =
  /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS|Loading (CSS )?chunk [\w-]+ failed/i;

export function isChunkLoadError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const { name, message } = err as { name?: unknown; message?: unknown };
  return name === 'ChunkLoadError' || (typeof message === 'string' && CHUNK_ERROR.test(message));
}

/** The page's side effects, swappable in tests. */
export const staleChunkEnv = {
  now: (): number => Date.now(),
  reload: (): void => window.location.reload(),
  read: (): string | null => {
    try {
      return window.sessionStorage.getItem(STALE_CHUNK_KEY);
    } catch {
      return null;
    }
  },
  /** False when storage is blocked: the reload could then not be remembered. */
  write: (value: string): boolean => {
    try {
      window.sessionStorage.setItem(STALE_CHUNK_KEY, value);
      return true;
    } catch {
      return false;
    }
  },
};

let state: StaleChunkState = 'idle';
const listeners = new Set<() => void>();

function set(next: StaleChunkState) {
  state = next;
  for (const listener of listeners) listener();
}

/** For useSyncExternalStore. */
export const staleChunkStore = {
  get: (): StaleChunkState => state,
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

/** A chunk failed to load: reload, or give up if a reload just failed to help. */
export function onStaleChunk(): StaleChunkState {
  if (state !== 'idle') return state;
  const now = staleChunkEnv.now();
  const last = Number(staleChunkEnv.read());
  const justReloaded = last > 0 && now - last < STALE_CHUNK_WINDOW_MS;
  // With storage blocked nothing would stop a reload loop, so don't start one.
  if (justReloaded || !staleChunkEnv.write(String(now))) {
    set('failed');
  } else {
    set('reloading');
    staleChunkEnv.reload();
  }
  return state;
}

/** Listens for Vite's report of a failed dynamic import (builds only; dev has no preload helper). */
export function installStaleChunkHandler(target: Pick<Window, 'addEventListener'> = window): void {
  // No preventDefault: the import still rejects, so whatever needed it can show its state.
  target.addEventListener('vite:preloadError', () => {
    onStaleChunk();
  });
}

/** Tests only: back to a fresh page load. */
export function resetStaleChunkForTests(): void {
  state = 'idle';
  listeners.clear();
}
