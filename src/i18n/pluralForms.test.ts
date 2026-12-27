import { createInstance } from 'i18next';
import { describe, expect, it } from 'vitest';
import { resources } from './config';
import { withManyForms } from './pluralForms';

describe('withManyForms', () => {
  it('lends each `_other` to its missing `_many`, at any depth, and keeps a written one', () => {
    const catalog = {
      units: { files_one: '{{count}} fichier', files_other: '{{count}} fichiers' },
      days_other: 'jours',
      days_many: 'de jours',
      plain: 'x',
    };
    expect(withManyForms(catalog)).toEqual({
      units: {
        files_one: '{{count}} fichier',
        files_other: '{{count}} fichiers',
        files_many: '{{count}} fichiers',
      },
      days_other: 'jours',
      days_many: 'de jours',
      plain: 'x',
    });
  });

  // The bug itself, through i18next: without withManyForms this renders "files".
  it('a round million renders the plural, not the key', async () => {
    const files = { files_one: '{{count}} fichier', files_other: '{{count}} fichiers' };
    const i18n = createInstance();
    await i18n.init({ lng: 'fr', resources: { fr: { translation: withManyForms(files) } } });
    const t = i18n.t as unknown as (key: string, vars: { count: number }) => string;
    expect(t('files', { count: 2_000_000 })).toBe('2000000 fichiers');
  });

  it('is applied to the French catalog the app loads', () => {
    const fr = resources.fr.translation;
    expect(fr).toEqual(withManyForms(fr));
  });
});
