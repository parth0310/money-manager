# Pfennig (repository: money-manager)

Personal money tracking PWA, mainly used on an iPhone. It supports several invited users, and each sees only their own data. The person building it is the owner and decides who gets an account. `BUILD_SPEC.md` is the full specification: read the relevant section before starting a phase.

## How to work

- The user is a beginner and wants to learn. Explain in plain words.
- One phase at a time (spec section 9). Plan first and wait for approval. Never build features from a later phase early.
- At the end of a phase: run all checks, say what was built, list how to test it by hand, commit, then stop.
- Give exact click-by-click steps for anything the user must do.
- Never ask for a secret in chat. Say where to enter it.
- Ask before adding another large dependency, or if the spec is unclear.

Phase 0 (setup) is finished: live at https://parth0310.github.io/money-manager/. Phase 1 (design) is finished and approved. Phase 2 (backend and sign-in) is finished: the database is live in the Supabase project `money-manager` (Ireland, EU), and sign-in and My account work. Phase 3 (core app) is finished: all screens load and save real data, checked on iPhone and Mac. Phase 4 (export, backup and PWA) is finished: sharing, installing and airplane mode are checked on a real iPhone. Phase 5 (everyday extras) is finished: repeating entries, budgets, bookmarks and the year overview are live. Phase 6 (Splitwise) is live with "Sync now": adding, changing and deleting were checked with the real Splitwise. The automatic sync every 6 hours runs on the server since 30 December 2026. Phase 7 (notifications) is live since 30 December 2026. A real message on the iPhone still has to be checked.

## Design decisions that refine the spec

- White, light theme by default, even when the device is in dark mode. Dark stays available through `data-theme="dark"` on `<html>`, to be switched in More.
- Transactions views are Daily (one day), Monthly (entries grouped by day, the default), Yearly (what each month added) and Calendar. Each shows a summary for its own period, with the total largest.

- Typed amounts: a dot followed by exactly three digits means thousands (`1.234` is 1234 €). Unclear input such as `1,234` is rejected, never guessed.
- A negative starting balance is chosen with "Money I owe", because the iPhone number keypad has no minus key.
- The first day of the month can be changed. A month is named after the day it starts: with 25, January is 25 January to 24 February. In a month that is too short, it starts on the last day.
- There is no carry-over, although the spec lists it: every month starts at 0. Stats shows each month's result for the year, minus months too, and the final balance after all expenses.
- A budget limit stays valid until it is changed, and earlier months keep their old limit.
- Changing a repeating entry affects only future entries. One that was created and then deleted does not come back.
- Splitwise: only the owner's own share is imported, as one expense, after a review. Repayments are not imported. Expenses that the owner and somebody else paid together, or that are not in euros, are only listed. This replaces the transfers and the "Splitwise" account in section 8 of the spec. Money that comes back and automatic approval may follow later.
- pg_cron starts the Splitwise sync every 6 hours through `private.start_scheduled_sync()`. It proves itself with a random token from the Vault. The address of the function is the Vault secret `splitwise_sync_url`, saved only in the real project, so test databases never call it.
- Splitwise decides amount, date and title of an imported entry (a trigger protects them). Deleting the entry ignores its expense.
- Search covers all entries, not only the month on screen.
- These approved decisions win where section 3.1 of the spec still describes the older Daily and Monthly views.

- `add_due_entries()` creates repeating entries every night (pg_cron), and the app calls it if something is still due. A unique index on rule and date makes a second one impossible.
- Restore replaces everything with the backup, in one step. If anything is refused, nothing changes.
- Without internet, or while the server does not answer, the app is read-only: buttons use `isBlocked` or `isReadOnly` (`src/lib/online.ts`). It tries again every 10 seconds.
- A new table or column with user data must be added to the backup and to `restore_backup()`. `push_devices` is left out on purpose: a device belongs to a sign-in session and cannot be restored.

## Commands

- `npm run dev`: local app at http://localhost:5173/money-manager/
- `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test`, `npm run test:e2e`: all must pass before a commit
- `npm run test:auth`: real sign-in tests. They need a local Supabase server (Docker), so they run on GitHub
- `npm run reset-password`: for the owner, see `docs/reset-a-password.md`
- `npx supabase db push --remote`: apply new migrations to the real project. Preview with `--dry-run` first
- `npx supabase gen types --remote --schema public > src/lib/database.types.ts`: after every schema change
- `npm run format`: fix formatting
- `test:e2e` makes a production build and serves it on port 4173

## Structure

- `src/pages/`: one component per screen
- `src/features/`: parts of a screen
- `src/components/`: shared parts, such as the navigation
- `src/lib/`: money, date and total calculations, with tests
- `src/data/`: `book.ts` loads all of a user's data, `actions.ts` changes it, and screens use both through `useBook()`
- `src/config.ts`: the public Supabase URL and key
- `src/data/deviceCopy.ts`: the last loaded data in IndexedDB, for reading without internet. Raise `COPY_VERSION` when the shape of `Book` changes
- `src/features/export/`: `tables.ts` decides what is exported, `csv.ts` and `excel.ts` only write it
- `src/lib/backup.ts`: the backup format and its checks. Raise `VERSION` when it changes, in `restore_backup()` too, and keep reading old files
- `src/lib/recurring.ts` and `next_occurrence()` in the database follow the same date rules. Change both together
- `supabase/functions/splitwise-sync/`: reads from Splitwise. `convert.ts` decides what an expense means, `apply_splitwise()` in the database saves a whole sync or nothing. Deploy with `npx supabase functions deploy splitwise-sync --use-api`. See `docs/splitwise.md`
- `supabase/functions/splitwise-sync/notify.ts` sends notifications after the automatic sync, `public/push.js` shows them, `src/lib/push.ts` switches them on and off. See `docs/notifications.md`
- `src/lib/budgets.ts`: limits and what is left of them
- `src/features/entries/EntryFields.tsx`: the form fields shared by entries and repeating entries
- `src/components/UpdatePrompt.tsx`: offline opening and the update message (`vite-plugin-pwa`)
- `src/features/auth/`: `AuthGate` shows the app only to a signed-in user who finished the first sign-in
- `src/test/fakeSupabase.ts`: pretend server for component and browser tests, which must never reach the real project
- `src/App.tsx`: routes. Use hash routing, because GitHub Pages has no server-side routing
- `src/index.css`: Tailwind and design tokens
- `src/**/*.test.tsx`: unit and component tests
- `e2e/`: Playwright tests, run on iPhone (WebKit) and desktop (Chromium)
- `supabase/migrations/`: the database, changed only by adding new files
- `supabase/tests/`: database tests (pgTAP). They need Docker, so they run on GitHub, not on this Mac
- `.github/workflows/ci.yml`: runs all checks on every branch, then deploys `main` to GitHub Pages

The Vite `base` must match the GitHub repository name (`money-manager`).

## Version limits

- TypeScript stays on 6.0 until typescript-eslint supports 7.
- `glob` is overridden for `workbox-build` in `package.json`, because its own version has security warnings. Remove this once `workbox-build` is updated.
- jsdom stays on 29 until local Node is at least 24.15.

## Database rules

- Every new table needs `user_id`, Row Level Security, a policy and explicit grants to `authenticated` only. `privacy.test.sql` fails if a table is unprotected.
- Links between tables include `user_id`, so nobody can use another person's rows.
- A user without a `settings` row has not finished the first sign-in. `set_up_user()` creates the row and the starter data.
- `delete_my_user()` works only within 5 minutes of entering the password.

- The server sends at most 1,000 rows per request, so entries are always loaded in parts (`fetchBook`).
- Ids are created on the device and saving is an upsert, so repeating a save never creates a duplicate.
- Changes to several rows at once go through a database function, such as `merge_category()`.

## Money rules

- Store whole cents as integers. Never use floating-point numbers for money.
- `amount_cents` is always positive. The type decides the direction.
- Transfers change account balances but never count as income or expenses.
- Balance = starting balance + income - expenses + transfers in - transfers out.
- EUR in German format: `1.234,56 €`. Accept a comma or a dot as the decimal separator, and never misread `1.234,56`.
- Dates are calendar dates without a time. "Today" uses Europe/Berlin.
- Deletes are soft deletes, removed permanently after 30 days.

## Security

- Accounts are by invitation only. Public sign-up stays off, and there is no "Forgot password" until an email service is set up. Ask before adding either.
- First sign-in requires a new password, then creates that user's own starter data.
- `user_metadata.password_set` must be `true` before the app opens. A password reset by the owner sets it to `false`, so a new password is required again.
- Signing out clears all cached financial data from the device.
- A wrong email and a wrong password show the same message.
- Splitwise is for the owner's account only: the one row in `splitwise_connections`, which no user can create. The key is the Edge Function secret `SPLITWISE_API_KEY`, and only reading requests are allowed. `verify_jwt` is off, because the schedule is not a user: `findConnection()` in `handler.ts` checks every request.
- Notifications hold only the number of waiting expenses. The private key is the Edge Function secret `PUSH_PRIVATE_KEY`. The browser reads the public key from `splitwise_connections.push_key`. Every message must show something, or iOS stops them.
- `push_devices` accepts only the addresses of known push services, because the server sends requests there.
- The repository is public. Never commit real financial data, exports, backups, screenshots or secrets. Use invented data.
- Only the Supabase URL and publishable key may appear in the frontend. All other keys are Edge Function secrets.
- Row Level Security on every table, proven by tests. Schema changes only through SQL migration files.
- No analytics or trackers. Never log financial data.

## Quality

- Strict TypeScript with no `any`. Small components, with business logic in separate, tested functions.
- Phone first, from 320 px. Touch targets at least 44 x 44 px, input text at least 16 px, safe areas respected.
- WCAG 2.2 AA. Never use color alone to show income or expense.
- Every screen has loading, empty, error and success states.
