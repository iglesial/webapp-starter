// French has a third plural form, `many`, for round millions
// (`new Intl.PluralRules('fr').select(2_000_000)` is "many"; Spanish and
// Italian have it too). i18next does not fall back from `_many` to `_other`:
// without a `_many` entry it renders the raw key. So every `_other` without
// its `_many` lends it its text, and a catalog never has to write one.

type Catalog = { readonly [key: string]: string | Catalog };

export function withManyForms<T extends Catalog>(catalog: T): T {
  const out: Record<string, string | Catalog> = {};
  for (const [key, value] of Object.entries(catalog)) {
    out[key] = typeof value === 'string' ? value : withManyForms(value);
  }
  for (const [key, value] of Object.entries(catalog)) {
    if (typeof value !== 'string' || !key.endsWith('_other')) continue;
    const many = `${key.slice(0, -'_other'.length)}_many`;
    if (!(many in out)) out[many] = value;
  }
  return out as T;
}
