import React from 'react';
import { useTranslation } from 'react-i18next';
import './Spinner.css';

export interface SpinnerProps {
  size?: 'small' | 'medium' | 'large';
  color?: 'primary' | 'white';
}

export const Spinner: React.FC<SpinnerProps> = ({ size = 'medium', color = 'primary' }) => {
  const { t } = useTranslation();
  return (
    <div className={`spinner spinner-${size} spinner-${color}`} role="status">
      <span className="spinner-sr-only">{t('common.loading')}</span>
    </div>
  );
};
