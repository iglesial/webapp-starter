import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  installStaleChunkHandler,
  isChunkLoadError,
  onStaleChunk,
  resetStaleChunkForTests,
  STALE_CHUNK_WINDOW_MS,
  staleChunkEnv,
  staleChunkStore,
} from './staleChunk';

const NOW = 1_000_000;
let stored: string | null;
const reload = vi.fn<() => void>();

beforeEach(() => {
  resetStaleChunkForTests();
  stored = null;
  reload.mockClear();
  vi.spyOn(staleChunkEnv, 'now').mockReturnValue(NOW);
  vi.spyOn(staleChunkEnv, 'reload').mockImplementation(reload);
  vi.spyOn(staleChunkEnv, 'read').mockImplementation(() => stored);
  vi.spyOn(staleChunkEnv, 'write').mockImplementation((value) => {
    stored = value;
    return true;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('isChunkLoadError', () => {
  it.each([
    new TypeError('Failed to fetch dynamically imported module: https://app.example/assets/a-1.js'),
    new TypeError('error loading dynamically imported module'),
    new TypeError('Importing a module script failed.'),
    new Error('Unable to preload CSS for /assets/index-abc.css'),
    Object.assign(new Error('Loading chunk 42 failed.'), { name: 'ChunkLoadError' }),
  ])('knows a missing chunk: %s', (err) => {
    expect(isChunkLoadError(err)).toBe(true);
  });

  it.each([
    new TypeError('Cannot read properties of undefined'),
    new Error('Network error'),
    null,
    'Failed to fetch dynamically imported module',
  ])('leaves anything else alone: %s', (err) => {
    expect(isChunkLoadError(err)).toBe(false);
  });
});

describe('onStaleChunk', () => {
  it('reloads once, however many times the failure is reported', () => {
    expect(onStaleChunk()).toBe('reloading');
    expect(onStaleChunk()).toBe('reloading');
    expect(reload).toHaveBeenCalledTimes(1);
    expect(stored).toBe(String(NOW));
  });

  it('gives up when the last reload was under a minute ago', () => {
    stored = String(NOW - 5_000);
    expect(onStaleChunk()).toBe('failed');
    expect(reload).not.toHaveBeenCalled();
    expect(staleChunkStore.get()).toBe('failed');
  });

  it('reloads again for a later deploy', () => {
    stored = String(NOW - STALE_CHUNK_WINDOW_MS);
    expect(onStaleChunk()).toBe('reloading');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('does not reload when it cannot remember doing so: that could loop forever', () => {
    vi.spyOn(staleChunkEnv, 'write').mockReturnValue(false);
    expect(onStaleChunk()).toBe('failed');
    expect(reload).not.toHaveBeenCalled();
  });
});

describe('installStaleChunkHandler', () => {
  it('hears Vite’s report, and lets the import still fail', () => {
    const target = new EventTarget();
    installStaleChunkHandler(target as unknown as Window);
    const event = new Event('vite:preloadError', { cancelable: true });
    target.dispatchEvent(event);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(false);
  });
});
