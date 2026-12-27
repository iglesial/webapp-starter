import { describe, expect, it } from 'vitest';

// A custom property that was never defined does not fail loudly. The
// declaration using it becomes invalid at computed-value time and the property
// falls back to its inherited or initial value — so `background: var(--success)`
// simply paints nothing, and the element is invisible.
//
// That is not hypothetical. This test was written after a bug report that the
// progress bar "looks like a dot when empty", and it found two more of the same
// kind in the same pass:
//
//   --success / --warning   ProgressBar.css — a completed track's bar was
//                           invisible, because finishing a track switches the
//                           variant to success
//   --shadow-lg             Modal.css — the dialog had no shadow at all
//
// Every one of those had been shipping silently. Nothing else would catch them:
// jsdom applies no stylesheets, so component tests cannot, and a human only
// notices if they happen to look at the exact state that uses the token.
const cssSources = import.meta.glob('./**/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const DEFINITION = /(--[\w-]+)\s*:/g;
// A reference with no fallback: `var(--x)` breaks, `var(--x, red)` does not.
const REFERENCE_WITHOUT_FALLBACK = /var\(\s*(--[\w-]+)\s*\)/g;

describe('design tokens', () => {
  const defined = new Set<string>();
  for (const source of Object.values(cssSources)) {
    for (const [, name] of source.matchAll(DEFINITION)) defined.add(name);
  }

  it('finds the stylesheets it is meant to be checking', () => {
    // Without this, a glob that silently matched nothing would make every
    // assertion below pass by vacuity — the failure mode this whole file
    // exists to prevent.
    expect(Object.keys(cssSources).length).toBeGreaterThan(10);
    expect(defined.has('--accent')).toBe(true);
  });

  it('defines every custom property that is used without a fallback', () => {
    const missing: string[] = [];

    for (const [file, source] of Object.entries(cssSources)) {
      for (const [, name] of source.matchAll(REFERENCE_WITHOUT_FALLBACK)) {
        if (!defined.has(name)) missing.push(`${name} in ${file}`);
      }
    }

    expect(missing).toEqual([]);
  });

  // Checked in both directions deliberately. The "used without a fallback"
  // test above collects definitions from the whole file, so a token defined
  // ONLY inside the dark-mode block would satisfy it while light mode — the
  // default for most visitors — rendered nothing. Asserting each side
  // separately is what closes that gap.
  const root = cssSources['./index.css'];
  const darkStart = root?.indexOf('prefers-color-scheme: dark') ?? -1;
  const STATUS_TOKENS = ['--success', '--warning', '--danger', '--info', '--track'];

  it('defines every status and surface token for the default light theme', () => {
    expect(darkStart).toBeGreaterThan(0);
    const light = root.slice(0, darkStart);

    for (const token of STATUS_TOKENS) {
      expect(light, `${token} has no light-mode value`).toContain(`${token}:`);
    }
  });

  it('gives the dark theme a value for every status and surface token', () => {
    // These carry meaning through colour, so a token that is correct in light
    // mode and inherited in dark mode is a legibility bug rather than a
    // cosmetic one.
    const dark = root.slice(darkStart);

    for (const token of STATUS_TOKENS) {
      expect(dark, `${token} has no dark-mode value`).toContain(`${token}:`);
    }
  });
});

// An animation whose @keyframes don't exist fails just as silently: Modal and
// Hero both used a `fadeIn` that was defined nowhere, and simply never faded.
describe('animations', () => {
  const css = Object.fromEntries(
    Object.entries(cssSources).map(([file, source]) => [
      file,
      source.replace(/\/\*[\s\S]*?\*\//g, ''),
    ]),
  );
  const keyframes = new Set(
    Object.values(css).flatMap((source) =>
      [...source.matchAll(/@keyframes\s+([\w-]+)/g)].map(([, name]) => name),
    ),
  );
  const KEYWORDS =
    /^(none|inherit|initial|unset|ease|ease-in|ease-out|ease-in-out|linear|step-start|step-end|infinite|normal|reverse|alternate|alternate-reverse|forwards|backwards|both|running|paused|important)$/;

  /** The animation names in an `animation` or `animation-name` value. */
  function namesIn(value: string): string[] {
    // Drop functions (var(), cubic-bezier(), calc()), innermost first.
    let rest = value;
    while (/[\w-]*\([^()]*\)/.test(rest)) rest = rest.replace(/[\w-]*\([^()]*\)/g, ' ');
    return rest.split(/[\s,!]+/).filter((word) => /^[a-z_-]/i.test(word) && !KEYWORDS.test(word));
  }

  it('only use keyframes that exist', () => {
    const used = Object.entries(css).flatMap(([file, source]) =>
      [...source.matchAll(/[\s;{]animation(?:-name)?:\s*([^;}]+)/g)].flatMap(([, value]) =>
        namesIn(value).map((name) => ({ name, file })),
      ),
    );
    expect(used.length).toBeGreaterThan(5);
    expect(used.filter(({ name }) => !keyframes.has(name))).toEqual([]);
  });
});

// Filled controls put text on a coloured fill, and each theme can get that
// pair wrong independently: white on the dark theme's lifted purple was 2.6:1.
// Resolved per theme from index.css, so a palette change that breaks either
// theme fails here rather than in an accessibility audit.
describe('filled-control contrast', () => {
  const root = cssSources['./index.css'];
  const darkStart = root.indexOf('prefers-color-scheme: dark');
  const themes = { light: root.slice(0, darkStart), dark: root.slice(darkStart) };

  function hex(block: string, token: string): string {
    const value = block.match(new RegExp(`${token}:\\s*(#[0-9a-fA-F]{3,6})\\b`))?.[1];
    if (!value) throw new Error(`${token} is not a literal hex colour in this theme`);
    return value.length === 4 ? `#${[...value.slice(1)].map((c) => c + c).join('')}` : value;
  }

  function luminance(color: string): number {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const v = parseInt(color.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function contrast(a: string, b: string): number {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  }

  const PAIRS = [
    ['--primary', '--on-primary'],
    ['--primary-hover', '--on-primary'],
    ['--danger', '--on-danger'],
    ['--danger-hover', '--on-danger'],
    ['--success', '--on-success'],
    ['--warning', '--on-warning'],
  ] as const;

  for (const [name, block] of Object.entries(themes)) {
    for (const [fill, text] of PAIRS) {
      it(`${text} on ${fill} clears WCAG AA in the ${name} theme`, () => {
        expect(contrast(hex(block, fill), hex(block, text))).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  // Alert and Badge mix their colours from one tone and the theme's surface and
  // text. The percentages are read from the stylesheets, so a paler text or a
  // stronger tint is checked too.
  /** `color-mix(in srgb, a p%, b)` for two opaque colours. */
  function mix(a: string, percent: number, b: string): string {
    const channel = (i: number) => {
      const [x, y] = [a, b].map((c) => parseInt(c.slice(i, i + 2), 16));
      return Math.round((x * percent + y * (100 - percent)) / 100)
        .toString(16)
        .padStart(2, '0');
    };
    return `#${[1, 3, 5].map(channel).join('')}`;
  }

  for (const component of ['Alert', 'Badge']) {
    const source = cssSources[`./components/core/${component}.css`];
    const percent = (property: string, into: string) => {
      const mixed = `color-mix(in srgb, var(--${component.toLowerCase()}-tone) `;
      const line = source
        .split('\n')
        .map((l) => l.trim())
        .find((l) => l.startsWith(`${property}: ${mixed}`) && l.endsWith(`%, var(${into}));`));
      if (!line) throw new Error(`${component}.css no longer mixes its ${property} into ${into}`);
      return parseInt(line.slice(`${property}: ${mixed}`.length), 10);
    };

    for (const [name, block] of Object.entries(themes)) {
      for (const token of ['--success', '--warning', '--danger', '--info']) {
        it(`${component} text in ${token} clears WCAG AA in the ${name} theme`, () => {
          // The light theme's --bg-card is an alias of --bg.
          const surface = hex(block, name === 'light' ? '--bg' : '--bg-card');
          const background = mix(hex(block, token), percent('background', '--bg-card'), surface);
          const text = mix(hex(block, token), percent('color', '--text-h'), hex(block, '--text-h'));
          expect(contrast(background, text)).toBeGreaterThanOrEqual(4.5);
        });
      }
    }
  }
});

// Rules that hold for every stylesheet. Each is easy to break in one component,
// and nothing else would notice: jsdom applies no CSS.
describe('stylesheet rules', () => {
  const css = Object.entries(cssSources).map(
    ([file, source]) => [file, source.replace(/\/\*[\s\S]*?\*\//g, '')] as const,
  );
  const FINE_POINTER = /^@media\s*\(hover:\s*hover\)\s*and\s*\(pointer:\s*fine\)$/;

  /** Every rule whose selector has a :hover, with the at-rules around it. */
  function hoverRules(source: string): { selector: string; within: string[] }[] {
    const found: { selector: string; within: string[] }[] = [];
    const stack: string[] = [];
    let start = 0;
    for (let i = 0; i < source.length; i += 1) {
      if (!'{};'.includes(source[i])) continue;
      if (source[i] === '{') stack.push(source.slice(start, i).trim());
      if (source[i] === '}') {
        const selector = stack.pop() ?? '';
        if (selector.includes(':hover') && !selector.startsWith('@')) {
          found.push({ selector, within: [...stack] });
        }
      }
      start = i + 1;
    }
    return found;
  }

  it('close every rule they open', () => {
    // CSS nesting makes an unclosed rule legal: everything after it nests
    // inside it and silently matches nothing.
    const unbalanced = css.filter(([, source]) => {
      const code = source.replace(/(["'])(?:\\.|(?!\1).)*\1/g, '');
      let depth = 0;
      for (const char of code) {
        if (char === '{') depth += 1;
        if (char === '}') depth -= 1;
        if (depth < 0) return true;
      }
      return depth !== 0;
    });
    expect(unbalanced.map(([file]) => file)).toEqual([]);
  });

  it('never transition `all`: each transition names what it animates', () => {
    const offenders = css.filter(([, source]) =>
      /transition(-property)?\s*:[^;{}]*\ball\b/.test(source),
    );
    expect(offenders.map(([file]) => file)).toEqual([]);
  });

  it('hover only under a mouse, so a tap leaves no hover behind', () => {
    const hovers = css.flatMap(([file, source]) =>
      hoverRules(source).map((rule) => ({ file, ...rule })),
    );
    // It finds them: otherwise the check below would pass with nothing to check.
    expect(hovers.length).toBeGreaterThan(10);
    expect(
      hovers
        .filter(({ within }) => !within.some((at) => FINE_POINTER.test(at)))
        .map(({ file, selector }) => `${file}: ${selector}`),
    ).toEqual([]);
  });

  it('leave the shared tokens to index.css', () => {
    // A page that redefines --primary or --danger pins one value for both
    // themes: the auth pages had the light theme's red on a dark background.
    const tokens = (source: string) =>
      [...source.matchAll(/(--[\w-]+)\s*:/g)].map(([, name]) => name);
    const shared = new Set(
      css.filter(([file]) => file === './index.css').flatMap(([, source]) => tokens(source)),
    );
    expect(shared.has('--primary')).toBe(true);
    const redefined = css
      .filter(([file]) => file !== './index.css')
      .flatMap(([file, source]) =>
        tokens(source)
          .filter((name) => shared.has(name))
          .map((name) => `${name} in ${file}`),
      );
    expect(redefined).toEqual([]);
  });

  it('leave box-sizing to the global reset', () => {
    const local = css.filter(
      ([file, source]) => file !== './index.css' && /box-sizing\s*:/.test(source),
    );
    expect(local.map(([file]) => file)).toEqual([]);
    expect(cssSources['./index.css']).toMatch(
      /\*,\s*\*::before,\s*\*::after\s*\{\s*box-sizing: border-box;/,
    );
  });
});
