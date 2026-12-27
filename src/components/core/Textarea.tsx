import React from 'react';
import { useControlDescription } from './formFieldContext';
import './Textarea.css';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: string;
  fullWidth?: boolean;
}

export const Textarea: React.FC<TextareaProps> = ({
  error,
  fullWidth = false,
  className = '',
  ...props
}) => {
  const classes = [
    'textarea',
    error ? 'textarea-error' : '',
    fullWidth ? 'textarea-full-width' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
  const { aria, ownErrorId, showOwnError } = useControlDescription(error, props);

  return (
    <div className="textarea-wrapper">
      <textarea className={classes} {...props} {...aria} />
      {showOwnError && (
        <span id={ownErrorId} className="textarea-error-message">
          {error}
        </span>
      )}
    </div>
  );
};
