import { createContext, useContext, useId, type AriaAttributes } from 'react';

// How a FormField tells the control inside it which text describes it. The
// label, helper and error are FormField's; the control (Input, Textarea,
// Select) is a child it cannot reach. So the ids travel through context, and
// the control sets aria-describedby and aria-invalid itself. Without them, a
// screen reader focusing the field never hears its error.
export interface FormFieldDescription {
  describedBy?: string;
  invalid: boolean;
}

export const FormFieldContext = createContext<FormFieldDescription | null>(null);

type ControlAria = Pick<AriaAttributes, 'aria-invalid' | 'aria-describedby'>;

/**
 * Merges what describes a control: what the caller passed, the FormField around
 * it, and the control's own `error`. When the FormField already shows an error,
 * the control does not print its own as well.
 */
export function useControlDescription(
  ownError: string | undefined,
  given: ControlAria,
): { aria: ControlAria; ownErrorId: string; showOwnError: boolean } {
  const field = useContext(FormFieldContext);
  const ownErrorId = useId();
  const showOwnError = Boolean(ownError) && !field?.invalid;
  const describedBy = [
    given['aria-describedby'],
    field?.describedBy,
    showOwnError ? ownErrorId : undefined,
  ]
    .filter(Boolean)
    .join(' ');
  return {
    aria: {
      'aria-invalid': ownError || field?.invalid ? true : given['aria-invalid'],
      'aria-describedby': describedBy || undefined,
    },
    ownErrorId,
    showOwnError,
  };
}
