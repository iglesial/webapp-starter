import { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Modal } from './Modal';
import { rx } from '../../test/i18n';

describe('Modal', () => {
  it('renders nothing when isOpen is false', () => {
    render(
      <Modal isOpen={false} onClose={() => {}}>Content</Modal>
    );
    expect(document.querySelector('.modal-overlay')).not.toBeInTheDocument();
  });

  it('renders content when isOpen is true', () => {
    render(
      <Modal isOpen={true} onClose={() => {}}>Modal content</Modal>
    );
    expect(screen.getByText('Modal content')).toBeInTheDocument();
  });

  it('renders title when provided', () => {
    render(
      <Modal isOpen={true} onClose={() => {}} title="Modal Title">Content</Modal>
    );
    expect(screen.getByText('Modal Title')).toBeInTheDocument();
  });

  it('does not render header when title is not provided', () => {
    render(
      <Modal isOpen={true} onClose={() => {}}>Content</Modal>
    );
    expect(document.querySelector('.modal-header')).not.toBeInTheDocument();
  });

  it('renders all size variants', () => {
    const sizes = ['small', 'medium', 'large'] as const;
    sizes.forEach((size) => {
      render(
        <Modal isOpen={true} onClose={() => {}} size={size}>Content</Modal>
      );
      expect(document.querySelector(`.modal-${size}`)).toBeInTheDocument();
    });
  });

  it('defaults to medium size', () => {
    render(
      <Modal isOpen={true} onClose={() => {}}>Content</Modal>
    );
    expect(document.querySelector('.modal-medium')).toBeInTheDocument();
  });

  it('calls onClose when overlay is clicked', async () => {
    const handleClose = vi.fn();
    render(
      <Modal isOpen={true} onClose={handleClose}>Content</Modal>
    );
    await userEvent.click(document.querySelector('.modal-overlay')!);
    expect(handleClose).toHaveBeenCalledOnce();
  });

  it('does not call onClose when content is clicked', async () => {
    const handleClose = vi.fn();
    render(
      <Modal isOpen={true} onClose={handleClose}>
        <button>Inner button</button>
      </Modal>
    );
    await userEvent.click(screen.getByText('Inner button'));
    expect(handleClose).not.toHaveBeenCalled();
  });

  it('calls onClose when Escape key is pressed', async () => {
    const handleClose = vi.fn();
    render(
      <Modal isOpen={true} onClose={handleClose}>Content</Modal>
    );
    await userEvent.keyboard('{Escape}');
    expect(handleClose).toHaveBeenCalledOnce();
  });

  it('calls onClose when close button is clicked', async () => {
    const handleClose = vi.fn();
    render(
      <Modal isOpen={true} onClose={handleClose} title="Title">Content</Modal>
    );
    await userEvent.click(screen.getByLabelText(rx('common.close')));
    expect(handleClose).toHaveBeenCalledOnce();
  });

  it('sets body overflow to hidden when open', () => {
    render(
      <Modal isOpen={true} onClose={() => {}}>Content</Modal>
    );
    expect(document.body.style.overflow).toBe('hidden');
  });
});

// WAI-ARIA's dialog pattern: what a keyboard or screen-reader user relies on.
describe('Modal as a dialog', () => {
  function Page({ nested = false }: { nested?: boolean }) {
    const [open, setOpen] = useState(false);
    const [inner, setInner] = useState(false);
    return (
      <>
        <button onClick={() => setOpen(true)}>Open</button>
        <Modal isOpen={open} onClose={() => setOpen(false)} title="Outer">
          <button>First</button>
          <button onClick={() => setInner(nested)}>Last</button>
        </Modal>
        <Modal isOpen={inner} onClose={() => setInner(false)} title="Inner">
          <button>Inside</button>
        </Modal>
      </>
    );
  }
  const button = (name: string) => screen.getByText(name, { selector: 'button' });

  async function openPage(props?: { nested?: boolean }) {
    const user = userEvent.setup();
    render(<Page {...props} />);
    await user.click(button('Open'));
    return user;
  }

  it('is a modal dialog named by its title', async () => {
    await openPage();
    const dialog = screen.getByRole('dialog', { name: 'Outer' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
  });

  it('takes focus on open, past the title bar, and gives it back on close', async () => {
    const user = await openPage();
    expect(button('First')).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(button('Open')).toHaveFocus();
  });

  it('starts on the first field when it holds one', () => {
    render(
      <Modal isOpen={true} onClose={() => {}} title="Form">
        <button>Help</button>
        <input aria-label="Name" />
      </Modal>,
    );
    expect(screen.getByLabelText('Name')).toHaveFocus();
  });

  it('keeps Tab and Shift+Tab inside', async () => {
    const user = await openPage();
    await user.tab();
    expect(button('Last')).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText(rx('common.close'))).toHaveFocus();
    await user.tab({ shift: true });
    expect(button('Last')).toHaveFocus();
  });

  it('makes the page behind inert while open', async () => {
    const user = await openPage();
    expect(button('Open').closest('[inert]')).not.toBeNull();
    expect(button('First').closest('[inert]')).toBeNull();
    await user.keyboard('{Escape}');
    expect(document.querySelector('[inert]')).toBeNull();
  });

  it('Escape closes only the innermost dialog, and the page stays locked', async () => {
    const user = await openPage({ nested: true });
    await user.click(button('Last'));
    expect(button('Inside')).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByText('Inside')).toBeNull();
    expect(button('Last')).toHaveFocus();
    expect(button('Open').closest('[inert]')).not.toBeNull();
    expect(document.body.style.overflow).toBe('hidden');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.body.style.overflow).not.toBe('hidden');
  });

  // Where a browser sends keys once the focused button becomes disabled
  // ("Deleting…"). jsdom keeps focus on the button, so send it there directly.
  it('hears Escape on the page body', async () => {
    await openPage();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('unlocks the page once every dialog has closed, in any order', () => {
    const two = (first: boolean, second: boolean) => (
      <>
        <Modal isOpen={first} onClose={() => {}}>One</Modal>
        <Modal isOpen={second} onClose={() => {}}>Two</Modal>
      </>
    );
    const { rerender } = render(two(true, true));
    rerender(two(false, true));
    expect(document.body.style.overflow).toBe('hidden');
    rerender(two(false, false));
    expect(document.body.style.overflow).toBe('');
  });
});
