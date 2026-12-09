# MaMoney feature map

How to reach each feature in the running web app and what to expect.
App URL: `http://localhost:8081` — start with `./scripts/verify/start-app.sh`,
log in as `d2@gmail.com` / `123456`.

Selectors: React Native `testID` props render as `data-testid` on web. Where no
testID exists, use visible text / placeholder.

**Status column** — updated by the verify skill after every verification run:
`verified YYYY-MM-DD` (+ proof path), `broken — <reason>`, or `unverified`.
A status records the last date the feature was proven in the running app — it
is not a guarantee it still works.

| Feature | How to reach it | Selector / testID | Expected result | Status |
|---|---|---|---|---|
| Login | App start (logged out) | placeholders `Email`, `Password`; button `Sign In`; button testID `google-sign-in-button` ("Continue with Google") | Dashboard tab loads; balance + charts visible | verified 2026-12-01 · `.verify/login-google-button.png` |
| Google sign-in | Login screen → `Continue with Google` | `google-sign-in-button`; native unavailable hint `google-sign-in-unavailable` | Desktop web: Firebase `signInWithPopup`. Mobile web: GIS One Tap id_token when `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` is set (Vercel env required — missing it silently falls back to `signInWithRedirect`, which loses state on iOS Safari), else `signInWithRedirect`. Native (dev build only, not Expo Go): `expo-auth-session` id_token → `signInWithCredential`; without the platform client ID or in Expo Go the button is disabled with a hint (no crash) | verified end-to-end 2026-12-02 — Google provider enabled + `59d9-113-161-72-73.ngrok-free.app` authorized; mobile-UA redirect round trip completed to Dashboard on BOTH `localhost:8081` and the ngrok link, zero console errors (`.verify/google-signin-ngrok-success.png`). Desktop popup path also verified earlier. Native not run on device; needs dev build + `EXPO_PUBLIC_GOOGLE_*_CLIENT_ID`. Re-verified on production 2026-12-04: `re-mamoney.vercel.app` authorized, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` + `EXPO_PUBLIC_GITHUB_TOKEN` added to Vercel env, mobile-UA takes `mobile → GIS` path (gis loaded), desktop popup completes to Dashboard (`.verify/vercel-google-login-dashboard.png`) |
| Dashboard | Bottom tab `Dashboard` | tab label `Dashboard`; own header `dashboard-header` (no nav header); `dashboard-scroll`; `screen-bg-wave`; FAB (floating `+` button, `FloatingActionButton`) | Header + year/chart pills, Monthly Net card (`monthly-chart-title-icon`, active month `monthly-chart-value-pill`), Net Change card (`progress-track-expense` / `-income`), Category Breakdown | verified 2026-12-09 · `.verify/dashboard-h3-pill.png`, `.verify/dashboard-h2-ring.png` |
| Monthly line chart | Dashboard | `monthly-line-chart`, `monthly-line-chart-title-icon`, `monthly-chart-info-btn`, `monthly-chart-drag-area`, `line-month-*` | SVG path `monthly-line-path` renders; dragging scrubs months | verified 2026-11-26 · `.verify/dashboard.png` |
| Chart mode toggle | Dashboard / charts | `chart-mode-toggle` | Switches between line/bar (or equivalent) chart modes | verified 2026-11-26 · `.verify/chart-mode-bar.png` |
| Category donut chart | Dashboard | `donut-icon-*`, `donut-pct-*`, `donut-halo` (ring behind the donut), `donut-svg-layer`, `segment-icon-0/1` on the Expense/Income switch, `chart-back` | Donut segments per category; tap a legend row to drill down; mint back button returns | verified 2026-12-09 · `.verify/dashboard-h2-drill.png` |
| Add Transaction (manual + NL) | Dashboard FAB, or header `+` | hidden tab `AddTransaction`; input placeholder `What did you spend?`; button `Send`; parsed segments `group-*` | Type e.g. `Coffee 30k yesterday` → parsed preview → Send → transaction saved, appears in lists | verified 2026-11-26 · `.verify/add-transaction.png` |
| Transactions list | Bottom tab `Transactions` | tab label `Transactions`; `transactions-header` (own header inside the scroll, scrolls with content; no nav header); `screen-bg-wave` (mint wave top-right, decorative); `transaction-list-scroll`; `net-total-card` (`NetTotalCard`: white card fading to pink/green by sign via `net-total-gradient`; no label text, amount only), `net-total-amount` (rose `#E11D48` / green) | Page header with wallet icon, month calendar, tinted net-total card; page/body background `#F5F7FA` (no white Safari bands) | verified 2026-12-09 · `.verify/transactions-h1-bg.png`, `.verify/transactions-h1-bg-scrolled.png`, `.verify/net-total-no-label-tx.png` |
| Month calendar | Transactions tab | `calendar-prev`, `calendar-header`, `calendar-next`, `calendar-swipe-area`, `day-{n}`, `day-pill-{n}` (red/green tint when the day has a net), `today-circle`, `selected-circle`, `matching-dot` (no legend) | ‹ › arrows change month (wrap across years); swipe the day grid: drag right → previous month, drag left → next (≥50px or a fast flick; a swipe never opens a day); header opens month/year picker; tapping a day opens that day | verified 2026-12-09 · `.verify/transactions-h1.png`, `.verify/calendar-swipe.png` |
| Day transactions modal | Tap a day in calendar | `day-modal-overlay`, `day-transactions-modal`, `day-modal-net-total`, `day-modal-input`, `day-modal-paste`, `day-modal-send`, `day-modal-close`, `day-modal-add` | Modal shows day's transactions + net total; input accepts NL/pasted transaction | verified 2026-11-26 · `.verify/day-14-transactions.png` |
| Edit Transaction | Tap a transaction item | stack screen `EditTransaction` | Pre-filled form; save updates the transaction everywhere | verified 2026-11-26 · `.verify/edit-transaction.png` (open only — save not exercised) |
| Ask AI | Bottom tab `Ask AI` | tab label `Ask AI`; input placeholder `Ask about your finances...`; button `Ask` | Chat answers finance questions; messages persist in chat store | broken — see Known issues |
| Settings | Bottom tab `Settings` | tab label `Settings`; own header `settings-header` (no nav header); `settings-scroll`; `screen-bg-wave`; `sign-out-button` | Account card, Add Transaction quick action (navigates), saved device accounts with `Switch`, rounded Sign Out | verified 2026-12-09 · `.verify/settings-styled.png` (Sign Out not clicked) |

## Known issues

- **Ask AI fails on web (found 2026-11-26):**
  1. `src/services/aiConfig.ts` calls `https://models.github.ai/inference/chat/completions`
     directly from the browser → blocked by CORS (`No 'Access-Control-Allow-Origin'`
     header). UI shows `API Error: undefined — Network Error`. Needs a proxy
     (e.g. a Vercel serverless function) before Ask AI works on web.
  2. `src/store/chatStore.ts` `sendMessage` calls `addMessage` locally AND the
     Firestore `subscribe` listener echoes the same doc → every message renders
     twice and React logs duplicate-key warnings (`AskScreen.tsx` keys on
     `msg.id`).

## Notes

- Tab bar labels: `Dashboard`, `Transactions`, `Ask AI`, `Settings`. The tab bar floats (rounded, absolute); the active tab shows `tab-underline`. Tabs are hard to click by text (hidden duplicate text); click the label by position. Verified 2026-12-09 · `.verify/tabbar-ask.png`, `.verify/tabbar-settings.png`.
  `AddTransaction` and `EditTransaction` are stack/hidden screens — reach them
  via the FAB / transaction items, not the tab bar.
- Add Transaction parses natural language locally first
  (`localTransactionParser`) then falls back to the AI parser
  (`aiTransactionParser` → Firebase). Parse failures show
  "Could not parse. Try 'Coffee 30k' or 'Grab 120k yesterday'".
- Keyboard: on web the tab bar hides while the keyboard is open
  (`useWebKeyboard`) — don't treat a missing tab bar as a bug if an input is
  focused.
- Swipe-to-delete (`ReanimatedSwipeable`, `renderLeftActions` → delete on
  right-swipe) did not trigger via Playwright mouse drags on web — drags were
  treated as taps and opened EditTransaction. Verify delete on a real touch
  device, or delete via Firestore if automation is needed.
- Update this file whenever UI, routes, labels, or testIDs change — and after
  every verify run, update the Status column (see SKILL.md "Record the result").
