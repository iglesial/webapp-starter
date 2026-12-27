import React from 'react';
import { FormFieldContext } from './formFieldContext';
import './FormField.css';

export interface FormFieldProps {
  label: string;
  htmlFor: string;
  error?: string;
  required?: boolean;
  helper?: string;
  children: React.ReactNode;
}

export const FormField: React.FC<FormFieldProps> = ({
  label,
  htmlFor,
  error,
  required = false,
  helper,
  children,
}) => {
  const helperId = `${htmlFor}-helper`;
  const errorId = `${htmlFor}-error`;
  const describedBy = error ? errorId : helper ? helperId : undefined;

  return (
    <FormFieldContext.Provider value={{ describedBy, invalid: Boolean(error) }}>
      <div className="form-field">
        <label htmlFor={htmlFor} className="form-field-label">
          {label}
          {required && <span className="form-field-required">*</span>}
        </label>
        {children}
        {helper && !error && (
          <p id={helperId} className="form-field-helper">
            {helper}
          </p>
        )}
        {error && (
          <p id={errorId} className="form-field-error">
            {error}
          </p>
        )}
      </div>
    </FormFieldContext.Provider>
  );
};
