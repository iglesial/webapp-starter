import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { FormField } from './FormField';
import { Input } from './Input';
import { Select } from './Select';
import { Textarea } from './Textarea';

describe('FormField', () => {
  it('renders label and children', () => {
    render(
      <FormField label="Email" htmlFor="email">
        <input id="email" />
      </FormField>
    );
    expect(screen.getByText('Email')).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toBeInTheDocument();
  });

  it('shows required asterisk when required', () => {
    const { container } = render(
      <FormField label="Email" htmlFor="email" required>
        <input id="email" />
      </FormField>
    );
    expect(container.querySelector('.form-field-required')).toBeInTheDocument();
    expect(screen.getByText('*')).toBeInTheDocument();
  });

  it('does not show required asterisk by default', () => {
    const { container } = render(
      <FormField label="Email" htmlFor="email">
        <input id="email" />
      </FormField>
    );
    expect(container.querySelector('.form-field-required')).not.toBeInTheDocument();
  });

  it('shows helper text when provided', () => {
    render(
      <FormField label="Email" htmlFor="email" helper="Enter your email">
        <input id="email" />
      </FormField>
    );
    expect(screen.getByText('Enter your email')).toBeInTheDocument();
  });

  it('shows error message when provided', () => {
    render(
      <FormField label="Email" htmlFor="email" error="Invalid email">
        <input id="email" />
      </FormField>
    );
    expect(screen.getByText('Invalid email')).toBeInTheDocument();
  });

  it('hides helper text when error is present', () => {
    render(
      <FormField label="Email" htmlFor="email" helper="Enter your email" error="Invalid email">
        <input id="email" />
      </FormField>
    );
    expect(screen.queryByText('Enter your email')).not.toBeInTheDocument();
    expect(screen.getByText('Invalid email')).toBeInTheDocument();
  });

  it('links label to input via htmlFor', () => {
    render(
      <FormField label="Email" htmlFor="email-input">
        <input id="email-input" />
      </FormField>
    );
    const label = screen.getByText('Email');
    expect(label).toHaveAttribute('for', 'email-input');
  });
});

// A message the control doesn't point at is never read out when it gets focus.
describe('FormField describes its control', () => {
  const controls = {
    Input: <Input id="f" />,
    Textarea: <Textarea id="f" />,
    Select: <Select id="f" options={[{ value: 'a', label: 'A' }]} />,
  };

  it.each(Object.entries(controls))('%s: helper, then error', (_name, control) => {
    const { rerender } = render(
      <FormField label="Field" htmlFor="f" helper="A hint">
        {control}
      </FormField>,
    );
    expect(screen.getByLabelText('Field')).toHaveAccessibleDescription('A hint');
    expect(screen.getByLabelText('Field')).not.toHaveAttribute('aria-invalid');

    rerender(
      <FormField label="Field" htmlFor="f" helper="A hint" error="Not valid">
        {control}
      </FormField>,
    );
    expect(screen.getByLabelText('Field')).toHaveAccessibleDescription('Not valid');
    expect(screen.getByLabelText('Field')).toBeInvalid();
  });

  it('keeps a description the caller passed', () => {
    render(
      <>
        <FormField label="Field" htmlFor="f" error="Not valid">
          <Input id="f" aria-describedby="extra" />
        </FormField>
        <p id="extra">More</p>
      </>,
    );
    expect(screen.getByLabelText('Field')).toHaveAccessibleDescription('More Not valid');
  });

  it('shows an error given to both the field and the control once', () => {
    render(
      <FormField label="Field" htmlFor="f" error="Not valid">
        <Input id="f" error="Not valid" />
      </FormField>,
    );
    expect(screen.getAllByText('Not valid')).toHaveLength(1);
  });

  it('a control used alone links its own error, id or not', () => {
    render(<Input aria-label="Alone" error="Not valid" />);
    expect(screen.getByLabelText('Alone')).toHaveAccessibleDescription('Not valid');
    expect(screen.getByLabelText('Alone')).toBeInvalid();
  });
});
