import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { rx } from '../../test/i18n';
import { Toast } from './Toast';

afterEach(() => {
  vi.useRealTimers();
});

describe('Toast', () => {
  it('is a polite live region rendered at the document body', () => {
    const { container } = render(<Toast onDismiss={() => {}}>Saved</Toast>);
    const toast = screen.getByRole('status');
    expect(toast).toHaveTextContent('Saved');
    expect(toast).toHaveAttribute('aria-live', 'polite');
    // Portalled: not inside the render container, so no transformed ancestor
    // can capture its position: fixed.
    expect(container).not.toContainElement(toast);
  });

  it('dismisses itself after durationMs', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(
      <Toast onDismiss={onDismiss} durationMs={500}>
        Saved
      </Toast>,
    );
    act(() => vi.advanceTimersByTime(499));
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('can be dismissed early with its close button', async () => {
    const onDismiss = vi.fn();
    render(<Toast onDismiss={onDismiss}>Saved</Toast>);
    await userEvent.setup().click(screen.getByRole('button', { name: rx('common.dismiss') }));
    expect(onDismiss).toHaveBeenCalled();
  });

  it('keeps counting when the parent re-renders with a new onDismiss', () => {
    vi.useFakeTimers();
    const first = vi.fn();
    const latest = vi.fn();
    const { rerender } = render(
      <Toast onDismiss={first} durationMs={500}>
        Saved
      </Toast>,
    );
    act(() => vi.advanceTimersByTime(400));
    rerender(
      <Toast onDismiss={latest} durationMs={500}>
        Saved
      </Toast>,
    );
    act(() => vi.advanceTimersByTime(100));
    expect(latest).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
  });

  describe('pauses, then resumes with the time that was left', () => {
    function setHidden(hidden: boolean) {
      vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden);
      fireEvent(document, new Event('visibilitychange'));
    }
    const toast = () => screen.getByRole('status');
    const close = () => screen.getByRole('button', { name: rx('common.dismiss') });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it.each<[string, () => void, () => void]>([
      ['hover', () => fireEvent.pointerEnter(toast()), () => fireEvent.pointerLeave(toast())],
      ['focus', () => fireEvent.focus(close()), () => fireEvent.blur(close())],
      ['a hidden tab', () => setHidden(true), () => setHidden(false)],
    ])('on %s', (_name, pause, resume) => {
      vi.useFakeTimers();
      const onDismiss = vi.fn();
      render(
        <Toast onDismiss={onDismiss} durationMs={500}>
          Saved
        </Toast>,
      );
      act(() => vi.advanceTimersByTime(300));
      pause();
      act(() => vi.advanceTimersByTime(5_000));
      expect(onDismiss).not.toHaveBeenCalled();
      resume();
      act(() => vi.advanceTimersByTime(199));
      expect(onDismiss).not.toHaveBeenCalled();
      act(() => vi.advanceTimersByTime(1));
      expect(onDismiss).toHaveBeenCalledTimes(1);
    });
  });

  it('stacks two toasts in one column', () => {
    render(
      <>
        <Toast onDismiss={() => {}}>One</Toast>
        <Toast onDismiss={() => {}}>Two</Toast>
      </>,
    );
    const [one, two] = screen.getAllByRole('status');
    expect(one.parentElement).toBe(two.parentElement);
    expect(document.querySelectorAll('.toast-stack')).toHaveLength(1);
  });
});
