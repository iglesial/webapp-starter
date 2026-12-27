# What came from ai-upskill and saisystems-frontend

Most of this template was ported, generalized and hardened from [ai-upskill](https://github.com/iglesial/ai-upskill), a production app built on the original version of this template. The two repositories share no git history, so changes can't be cherry-picked. This file records what came from where, so a later sync can see what changed upstream since.

**Sync point:** ai-upskill `dev` at **`b4a3420`** (2026-09-28). The ports were made that day from branch `85-beta-access`, which merged as that commit.

To find upstream changes worth porting since then:

```bash
git -C ../ai-upskill log --oneline b4a3420..dev -- \
  src/i18n src/components/core src/components/layout src/components/learn \
  src/components/presentations src/hooks src/utils amplify/functions/shared \
  amplify/functions/account amplify/functions/post-confirmation \
  amplify/functions/payments amplify/functions/stripe-webhook amplify/storage \
  eslint.config.js vite.config.ts playwright.config.ts amplify.yml package.json
```

## Ported, by template PR

| PR | Template location | From ai-upskill | How it changed |
|---|---|---|---|
| #1 | toolchain, `amplify.yml`, `playwright.config.ts`, CI, `npm run synth` | same files | Playwright on a strict port 5199. Synth runs in CI. |
| #3 | `src/i18n/`, `LocaleProvider`, `LocaleToggle`, `src/test/i18n.ts` | same | English is the default. `formatPrice` takes a currency. Domain namespaces dropped. `AFTER_SIGN_IN_PATH` added. The language save-failure warning is now shown. |
| #4 | `src/components/layout/`, core `Checkbox`/`FileInput`/`Switch`/`Toast`, `designTokens.test.ts`, admin home | same | Links and brand made generic. `--on-*` contrast tokens and a contrast test added. Spinner, Hero and Modal bugs fixed. |
| #5 | `amplify/functions/{account,post-confirmation,shared}`, `DeleteAccountSection` | same | The deletion cascade became the `ACCOUNT_CLEANUPS` list, with the certificate logic dropped. Synth now fails on circular dependencies. |
| #6 | `amplify/storage`, `uploadService`, `useStorageUrl`, `awsJson`, `imageValidation`, `imageResize` | `thumbnailService` and the same helpers | Prefixes became `public/` and `members/`. Generic `uploadImage(prefix, name, file)`. |
| #7 | `/legal`, `/privacy`, `src/data/legalEntity.ts`, `analytics.ts` | `LegalNoticePage`, `PrivacyPolicyPage`, `legalEntity.ts`, Plausible init | **All identity data removed**, along with the French-law specifics (mediator, CGV, proctoring). Shows a "not configured" banner until filled in. |
| #8 | `src/modules/markdown/` | `components/learn/Markdown.tsx`, `lessonDirectives.ts`, video and callout widgets | Allowlist cut to `video` and `callout`. Figure widgets dropped. |
| #9 | `src/modules/payments/`, `amplify/modules/payments/` | `functions/payments`, `functions/stripe-webhook`, the checkout pages | Generic products priced by Stripe `lookup_key`. **Off by default** (`PAYMENTS_ENABLED`). Tracks, exams, the withdrawal waiver and partner referral dropped. |
| #10 | `src/modules/presentations/` | `components/presentations/`, `useSlideNavigation` | Chrome moved to i18n. A deck registry added. ai-upskill's slides replaced by an example deck. |

## Fixes ported later, by issue

From ai-upskill `origin/dev` (`b4a3420..140b567`) and saisystems-frontend `dev` (27 December 2026), which also grew from this template.

### #12: bugs and accessibility

| Template location | From | How it changed |
|---|---|---|
| `outcomeOf` in `authService.ts` | saisystems-frontend `5a429bd` | Adds `RESET_PASSWORD`, which leads to `/forgot-password`. Any step the app has no page for gets its own message and is logged. MFA and first-password steps dropped. |
| `src/components/errors/` | saisystems-frontend `db20431` (`staleChunk/`) | `useLeaveGuard` and its "unsaved edits" prompt dropped. The boundary also catches other render errors, which the source rethrows: here nothing above it would catch them. No automatic reload when sessionStorage is blocked. |
| `dialogFocus.ts`, `Modal` | saisystems-frontend `1c49b5e`, ai-upskill `9d46e75` | Keys are heard on the document, for the innermost open dialog, so Escape works after focus falls to `<body>`. `alertdialog`, `returnFocusTo` and `data-autofocus` dropped. |
| `Toast` | ai-upskill `cf5f54e` | The stack stays outside a dialog's inert page. |
| `formFieldContext.ts` | ai-upskill `81ec407` | A control used alone links its error even without an `id`. |
| `src/i18n/pluralForms.ts` | saisystems-frontend `7d18bf3` | Applied to French only. |
| `formatDateTime`, `formatList`, `Spinner` | ai-upskill `d209c61`, `ac7ec27` | Same. |
| Navbar display name | ai-upskill `0b999ab` | Navbar part only. |
| `SafeMarkdown` tables and inline code | ai-upskill `15ce754` | Same. |
| `WordCloud` tilt | ai-upskill `2e74d62` | `rotate` only. Reduced motion is #13. |
| `fadeIn` | ai-upskill `ccf7f8b` | Adds a test that every animation has its `@keyframes`. Motion tokens are #13. |
| French no-break spaces | ai-upskill `1d1b9db` | Catalogs, test and test helpers. The course build script dropped. |

### #13: CSS baseline

From ai-upskill unless said otherwise.

| Template location | From | How it changed |
|---|---|---|
| Global `border-box` reset | `35992e6` | Same. Fixed widths that relied on `content-box` were adjusted to keep their size. |
| `AppShell.css`, full-width navbar and footer | `6a416c8`, `4c1d7e5` | No `container-type` on `body`: older browsers then position fixed elements (dialogs, toasts) against the body instead of the window. The shell is full width and each page is capped instead. |
| Focus ring | `cd979d6` | Same. Text fields keep a transparent outline for high-contrast mode. |
| Reduced motion | `2e74d62` | Same approach, for the animations this template has. |
| Hover only with a mouse | `6ea1550` | Same. |
| Motion tokens, button press, entrances | `ccf7f8b` | Same. |
| `--info`, `--ring`, `Alert`, `Badge`, `Hero` colours | `f47c841` | Adds `--on-success` and `--on-warning` for the `ProgressBar` label. The auth and profile pages lose their copies of the shared tokens and buttons. |
| Heading and button line wrapping | `f792b29` | Adds a line height for `h1`, whose wrapped lines overlapped. |
| Touch targets | `90b14d7` | `LocaleToggle` and the `Alert` close button. |
| Radii | `1b90774` | Same scale. Slide decks keep their own look. |
| "Stylesheet rules" in `designTokens.test.ts` | saisystems-frontend `92783b74`, `28081ac6` | The hover rule covers every stylesheet, not only the core components. Adds checks for redefined tokens, local `box-sizing`, and `Alert` and `Badge` contrast. |

CSS left over from ai-upskill's exam, wallet and token shop was removed.

### #14: toolchain

From saisystems-frontend.

| Template location | From | How it changed |
|---|---|---|
| `aws-cdk-lib` pin | `ff89e8d1` | Same. |
| `.gitattributes`, `scripts/lineEndings.test.ts` | `34c5db53`, `23bad325` | Rules for its own fixtures dropped. |
| `scripts/tsconfigStrict.test.ts` | `e36f3c7b` | Its media project dropped. |
| `scripts/check-template-sizes.mjs` | `77564e4e` | One report for size and resource count, with generic advice. |
| `cdk.out` in the eslint ignores, heap note in `amplify.yml` | `dev` | The heap setting is commented out: a new project doesn't need it. |

## Deliberately not ported

- **The course domain:** exam, proctoring (AutoProctor), learn and lessons, tracks, dashboard, questions and CSV import, certificates, beta access, retention rules, and the `scripts/build-*` tooling.
- **Partner referral discounts:** left out of the payments module by decision. The `partner-referral-discount` skill covers it.
- **ai-upskill's legal content and publisher identity.**
- **AI and process tooling** (`.claude/skills`, `.specify`, `.packmind`): distributed through Packmind when a repo is created. The exception is this template's own `webapp-starter` skill, which lives here because it describes this repo.

## Fixes made here that ai-upskill may want back

- **`npm run synth`** must pass `--context @aws-cdk/core:validateAgainstDefaultRules=true`. Without it, a circular dependency is only a warning (fixed in ai-upskill too).
- **`designTokens.test.ts` contrast check.** White text on themed fills failed WCAG AA.
