import { lazy, Suspense, type ComponentType } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rx } from '../../test/i18n';
import { PageErrorBoundary } from './PageErrorBoundary';
import { resetStaleChunkForTests, staleChunkEnv } from './staleChunk';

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
  vi.spyOn(staleChunkEnv, 'write').mockReturnValue(true);
  // React logs every caught error; the tests check what the page shows.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

const missingPage = () =>
  lazy(() =>
    Promise.reject(new TypeError('Failed to fetch dynamically imported module: /assets/P-1.js')),
  );

function Broken(): never {
  throw new Error('secret internal detail');
}

function renderPage(Page: ComponentType) {
  return render(
    <MemoryRouter>
      <Link to="/other">elsewhere</Link>
      <PageErrorBoundary>
        <Suspense fallback={<p>loading</p>}>
          <Routes>
            <Route path="/" element={<Page />} />
            <Route path="/other" element={<p>other page</p>} />
          </Routes>
        </Suspense>
      </PageErrorBoundary>
    </MemoryRouter>,
  );
}

// Rendering waits on a lazy import, which can take seconds on a busy machine.
const SLOW = { timeout: 10_000 };
const reloadButton = { name: rx('common.pageError.reload') };

describe('PageErrorBoundary', () => {
  it('reloads by itself when a page’s chunk is missing', async () => {
    renderPage(missingPage());
    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1), SLOW);
    // React reports the error while its message is going on screen, so the
    // spinner replaces the button a moment after the reload starts.
    await vi.waitFor(
      () => expect(screen.queryByRole('button', reloadButton)).toBeNull(),
      SLOW,
    );
  }, 15_000);

  it('offers a Reload button when the reload did not bring the chunk back', async () => {
    stored = String(NOW - 10_000);
    renderPage(missingPage());
    const button = await screen.findByRole('button', reloadButton, SLOW);
    expect(reload).not.toHaveBeenCalled();
    await userEvent.setup().click(button);
    expect(reload).toHaveBeenCalledTimes(1);
  }, 15_000);

  it('shows any other error as a generic message, without reloading or leaking it', () => {
    renderPage(Broken);
    expect(screen.getByRole('button', reloadButton)).toBeInTheDocument();
    expect(reload).not.toHaveBeenCalled();
    expect(document.body).not.toHaveTextContent('secret internal detail');
  });

  it('recovers when the user goes to another page', async () => {
    renderPage(Broken);
    await userEvent.setup().click(screen.getByRole('link', { name: 'elsewhere' }));
    expect(await screen.findByText('other page')).toBeInTheDocument();
    expect(screen.queryByRole('button', reloadButton)).toBeNull();
  });
});
