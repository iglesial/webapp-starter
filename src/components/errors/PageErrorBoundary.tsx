import { Component, useSyncExternalStore, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../core/Button';
import { Spinner } from '../core/Spinner';
import { isChunkLoadError, onStaleChunk, staleChunkEnv, staleChunkStore } from './staleChunk';
import './PageErrorBoundary.css';

// What a page shows when rendering it throws. Without a boundary React unmounts
// the whole app and leaves a blank screen. A chunk missing after a deploy
// reloads once by itself (./staleChunk.ts); anything else gets a "Reload"
// button. The error's own text is never shown: React logs it to the console.

interface BoundaryProps {
  children: ReactNode;
  /** A new value means another page: try rendering again. */
  resetKey: string;
}

interface BoundaryState {
  failed: boolean;
  error: unknown;
}

class Boundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false, error: null };

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return { failed: true, error };
  }

  componentDidCatch(error: unknown) {
    if (isChunkLoadError(error)) onStaleChunk();
  }

  componentDidUpdate(previous: BoundaryProps) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) {
      this.setState({ failed: false, error: null });
    }
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <PageError stale={isChunkLoadError(this.state.error)} />;
  }
}

function PageError({ stale }: { stale: boolean }) {
  const { t } = useTranslation();
  const chunkState = useSyncExternalStore(staleChunkStore.subscribe, staleChunkStore.get);
  if (chunkState === 'reloading') {
    return (
      <main className="page-error">
        <Spinner size="large" />
      </main>
    );
  }
  return (
    <main className="page-error">
      <h1 className="page-error-title">
        {t(stale ? 'common.pageError.staleTitle' : 'common.pageError.title')}
      </h1>
      <p>{t(stale ? 'common.pageError.staleBody' : 'common.pageError.body')}</p>
      <Button variant="primary" onClick={() => staleChunkEnv.reload()}>
        {t('common.pageError.reload')}
      </Button>
    </main>
  );
}

export function PageErrorBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return <Boundary resetKey={pathname}>{children}</Boundary>;
}
