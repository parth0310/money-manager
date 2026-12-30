# Personal Money Manager: Build Specification

## 1. Goal and how to work with me

Build a responsive, installable web app (PWA) for tracking my personal money. I use it mainly on an iPhone, and sometimes on a Mac. It supports several users. Each person signs in and sees only their own private data. I am the owner and decide who gets an account.

I am a beginner and want to learn while we build.

- Work on **one phase at a time** (section 9). Plan first and wait for my approval.
- At the end of each phase: run all checks, tell me in plain words what you built, list how I can test it by hand, commit, then stop.
- When I must do something myself (create an account, copy a key), give me exact click-by-click steps.
- Never ask me to paste a secret into the chat. Tell me where to enter it.
- Do not build features from a later phase early.
- If this document is unclear or contradicts itself, ask before coding.

My screenshots show an app I use today. Use them only to understand features and layout. Create an **original design** with its own name, colors and icons. No ads.

## 2. Technology

| Part | Choice |
|---|---|
| Frontend | React, TypeScript (strict mode), Vite |
| Styling | Tailwind CSS with design tokens for color, spacing and type |
| Server data | TanStack Query |
| Forms and validation | React Hook Form, Zod |
| Backend | Supabase: Postgres, Auth, Edge Functions (EU region) |
| Frontend hosting | GitHub Pages, deployed with GitHub Actions |
| Tests | Vitest, Testing Library, Playwright |

Everything must run on free plans. Use current stable versions and check their official documentation. Ask before adding any other large dependency.

GitHub Pages serves the app from a subfolder and has no server-side routing, so set the Vite base path and use hash routing.

## 3. Features

### 3.1 Transactions tab (home)
- Previous and next month arrows, with the month and year shown between them
- Summary: income, expenses, total
- Views: **Daily**, **Calendar**, **Monthly**
- Daily: entries grouped by day, newest first. Each day shows its date, weekday, income and expenses. Each entry shows category, title or note, account and amount
- Calendar: daily totals in a month grid. Tapping a day opens its entries
- Monthly: income, expenses and total for each month of the year
- Search by text; filter by category, account, type and amount
- Floating **+** button to add an entry
- Phase 5: bookmarked entries for quick reuse, and duplicating an entry

### 3.2 Add and edit entry
- Type: expense, income or transfer
- Amount (numeric keypad), date (default today), category, account, title, note
- A transfer has a from-account and a to-account instead of a category
- Remember the last account used
- Delete asks for confirmation and offers Undo

### 3.3 Stats tab
- Period: week, month, year or custom range, with previous and next arrows
- Switch between income and expenses, showing the total
- Horizontal bars by category, sorted by amount, with amount and percentage. Do not use a pie chart
- Tapping a category shows its entries and its trend over 6 months
- Phase 5: a Budget view with a monthly limit per category, the amount used and the amount left

### 3.4 Accounts tab
- Summary: assets, liabilities, total
- Accounts grouped by type: cash, bank, card, savings, other
- Each account has a name, type, starting balance and current balance
- Card accounts can also show the amount due
- Add, edit, reorder and archive accounts. An account with entries can be archived but not deleted
- Tapping an account shows its entries

Accounts are places that hold money. Things I spend on, such as gym, haircut, groceries and health insurance, are **categories**, not accounts.

Starter accounts: Cash, Bank, Card.
Starter expense categories: Rent, Groceries, Food out, Health insurance, Gym, Haircut, Mobile plan, WiFi, Subscriptions, Shopping, Activities, Other.
Starter income categories: Salary, Refund, Gift, Other.

### 3.5 More tab
- Manage categories: add, rename, change icon and color, reorder, merge, archive
- First day of the month (for example, the day my salary arrives)
- Phase 5: carry the previous month's balance forward (on or off)
- Phase 5: repeating entries (weekly, monthly, yearly), with pause and end date
- Export, backup and restore
- Theme: light, dark or system
- Phase 6: Splitwise connection
- My account: name, change password, sign out on this device, sign out on all devices, delete my account and data

## 4. Data model

Use UUID primary keys, plus `user_id`, `created_at` and `updated_at` on every table. Manage the schema only through SQL migration files stored in the repository.

- **accounts**: name, type, starting_balance_cents, sort_order, archived_at
- **categories**: name, kind (income or expense), icon, color, sort_order, archived_at
- **transactions**: type (expense, income, transfer), amount_cents, date, title, note, category_id, account_id, to_account_id, source (manual, splitwise, recurring), import_id, deleted_at
- **budgets** (phase 5): category_id, month, limit_cents
- **recurring_rules** (phase 5): entry template, frequency, next_date, end_date, paused
- **splitwise_imports** (phase 6): external_id, external_updated_at, raw values needed for comparison, status (pending, approved, ignored, deleted), with a unique constraint on user_id + external_id
- **settings**: month_start_day, theme, carry_over, last_splitwise_sync_at

### Money rules
1. Store money as whole cents in integers. Never use floating-point numbers for money.
2. `amount_cents` is always positive. The type decides the direction.
3. Transfers change account balances, but never count as income or expenses.
4. Account balance = starting balance + income - expenses + transfers in - transfers out.
5. Assets are the sum of positive balances, and liabilities are the sum of negative balances.
6. Currency is EUR, displayed in German format: `1.234,56 €`. Accept both a comma and a dot as the decimal separator when typing, without ever misreading `1.234,56`.
7. An entry date is a calendar date with no time or time zone. "Today" uses Europe/Berlin.
8. Deleting is a soft delete, so it can be undone. Permanently remove entries after 30 days.
9. Use database constraints to reject invalid entries, such as a transfer to the same account.

## 5. Security and privacy

- Sign in with email and password using Supabase Auth. Do not use magic links, because on an iPhone they open in Safari instead of the installed app.
- **Accounts are by invitation only.** Public sign-up is switched off. For now, I create accounts in the Supabase dashboard as already confirmed users, with a temporary password that I give to the person privately
- On first sign-in, require a new password and create that user's own starter accounts, categories and settings
- Keep users signed in until they sign out. If a session expires, show the sign-in screen and return them to where they were
- Signing out clears all cached financial data from the device, so the next person on that device cannot see it
- Show the same general message for a wrong email and a wrong password
- Users cannot see, share or search for each other's data. Shared household accounts are out of scope
- Password reset by email needs a custom SMTP service, because Supabase's built-in email reaches only project team members. Until one is set up, do not show "Forgot password", and document a safe way for me to reset a password. Ask me before adding an email service
- Do not open public sign-up without asking me. It would first need email confirmation, bot protection and a privacy policy
- Enable Row Level Security on **every** table, so a user can only access their own rows. Write tests that prove this.
- Only the Supabase project URL and publishable key may appear in the frontend. Service keys and Splitwise keys must exist only as Edge Function secrets.
- Add `.env*` to `.gitignore` before the first commit and provide `.env.example` with empty values.
- The GitHub repository is public. Never commit real financial data, exports, backups or my screenshots. Use invented data in tests and examples.
- Validate input in the interface and again in the database or Edge Function.
- No analytics or third-party trackers. Do not write financial data to logs.

## 6. Quality requirements

**Responsive**
- Design for phones first. It must work from 320 px wide up to a desktop
- Phone: bottom tab bar. Desktop: sidebar and wider layouts
- Respect iPhone safe areas. Touch targets are at least 44 x 44 px. Input text is at least 16 px, so iOS does not zoom in

**Accessibility**
- Meet WCAG 2.2 AA: semantic HTML, labels, keyboard use, visible focus, sufficient contrast and reduced-motion support
- Never use color alone to show income or expense. Also use a sign or label

**Performance**
- Load pages on demand and load the Excel library only when exporting
- Paginate or virtualize long lists. Index the database columns used for filtering
- Lighthouse target: 90 or higher for performance, accessibility and best practices

**PWA and offline**
- Manifest, icons, standalone display and an update prompt
- Without internet, a signed-in user can open the app and see recently loaded data as read-only. Offline editing is out of scope
- **Connection check:** do not rely only on the browser's online status. Also treat failed or timed-out requests to Supabase as a connection problem
- Show different messages for "You are offline", "The server is not responding" and "Please sign in again"
- While offline, show a small banner with the time of the last update and disable saving, editing and deleting
- When the connection returns, refresh the data automatically and remove the banner
- If the connection drops while saving, keep the form contents and offer Retry. A retry must never create a duplicate entry

**Code**
- Small components, with business logic in separate, tested functions
- ESLint, Prettier and strict type checking, with no `any`
- Clear loading, empty, error and success states on every screen
- Small commits with clear messages

**Tests**
- Unit tests: money parsing and formatting, balances, transfers, totals, month start day, percentages
- Database tests: Row Level Security and constraints
- End-to-end tests: sign in, sign out, switching between two users, losing and regaining the connection, add, edit, delete and undo, transfer, export
- GitHub Actions runs linting, type checks, tests and a build, and deploys only if they all pass

## 7. Export, backup and restore

- **Excel (.xlsx)**: sheets for Transactions, Monthly summary, Categories and Accounts. Use real date and number cells, not text
- **CSV**: UTF-8, readable by German Excel
- Choose a date range and optional filters before exporting
- On an iPhone, open the system share sheet, so I can send the file through Mail, save it to Files or share it elsewhere. If sharing files is not supported, download the file. Do not build an email server
- **Full backup**: one JSON file with all data and a version number. Restoring checks the file, shows a preview and asks before changing anything
- The Supabase free plan has no automatic backups, so show a reminder if my last backup is more than 30 days old
- Escape values that begin with `=`, `+`, `-` or `@` in text cells, to prevent formula injection

## 8. Splitwise integration (phase 6)

Splitwise is the source and data flows **one way, from Splitwise into my app**. Never create, edit or delete anything in Splitwise.

**Connection**
- A Supabase Edge Function calls the official Splitwise API using my personal API key, stored as a secret. The frontend never sees the key
- This key gives access to **my** Splitwise data only, so the feature is visible and usable only for my account. Check this on the server too. Other users would each need to connect their own Splitwise account through OAuth, which is out of scope for now
- The function accepts requests only from my signed-in account or the scheduled job
- Read the current documentation at https://dev.splitwise.com before coding

**Sync**
- Runs from a **Sync now** button and on a schedule, every 6 hours
- Request only changes since the last successful sync, using `updated_after` with a small overlap, and fetch every page using `limit` and `offset`
- Save the last sync time only after the whole sync succeeds
- Running a sync twice must never create duplicates
- On HTTP 429 or a temporary error, wait and retry with increasing delays

**Automatic create, update and delete**
- New expense: add it to a "To review" list, where I choose a category and approve or ignore it. A setting can turn on automatic approval later
- Changed expense: update the amount, date and description. Keep my category and note
- Deleted expense (`deleted_at` is set): soft-delete my copy
- Ignored expense: stays ignored, even if it changes
- Show a sync history with counts of added, updated, deleted and failed items

**Correct accounting**
Use an account named "Splitwise" for money owed to me or by me.
- My expense is my `owed_share`, never the full cost
- Example, I pay 60 € and my share is 20 €: record a 20 € expense from Bank and a 40 € transfer from Bank to Splitwise
- Example, a friend pays 60 € and my share is 20 €: record a 20 € expense from the Splitwise account, which then shows that I owe 20 €
- A Splitwise payment that settles a debt is a transfer between Bank and Splitwise, never income or an expense. Confirm how the API's `payment` field works using a test expense
- If one import creates several entries, link them with `import_id` and create, update or delete them together
- Do not convert currencies. Mark expenses that are not in EUR for manual review

Provide a button that disconnects Splitwise and optionally deletes all imported data.

## 9. Phases

**Phase 0: Setup**
Create `CLAUDE.md` with the key rules from this document, the project structure, Git, linting, tests, `.env.example`, and a GitHub Actions pipeline. Deploy a simple "Hello" page.
*Done when:* the page opens on my iPhone at its public address.

**Phase 1: Design**
Build clickable versions of all four tabs and the entry form with invented data, in light and dark mode, on phone and desktop.
*Done when:* I approve the design.

**Phase 2: Backend and sign-in**
Create the Supabase project with me. Add migrations, Row Level Security, starter data, sign-in, sign-out, sessions and account settings.
*Done when:* two test users can sign in and out, and tests prove that neither can read or change the other's data.

**Phase 3: Core app**
Create, read, update and delete for transactions, transfers, accounts and categories. Add the Daily, Calendar and Monthly views, search, filters, Stats, Accounts and month start day.
*Done when:* all money rules pass their tests, and my data appears on both my iPhone and my Mac.

**Phase 4: Export, backup and PWA**
Excel, CSV, sharing, backup, restore, installation, offline reading and the connection check.
*Done when:* I can email myself an Excel file from my iPhone and restore a backup.

**Phase 5: Everyday extras**
Budgets, repeating entries, carry-over, bookmarks and duplicating entries.
*Done when:* repeating entries are created exactly once on the right date.

**Phase 6: Splitwise**
Section 8, beginning with Sync now and the review list. Add the schedule only after manual sync is reliable.
*Done when:* tests cover adding, changing, deleting, ignoring, settling up and syncing twice.

**Phase 7: Notifications (optional)**
Web push notifications when new Splitwise expenses are waiting for review.

## 10. Start here

1. Read this document and look at my screenshots.
2. List anything unclear, risky or contradictory, and suggest improvements.
3. Give me a plan for **Phase 0 only**.
4. Wait for my approval.

## 11. Status and decisions

The sections above are the original plan. Where a decision below differs, the decision wins.

| Phase | Status |
|---|---|
| 0 Setup | Finished |
| 1 Design | Finished |
| 2 Backend and sign-in | Finished |
| 3 Core app | Finished |
| 4 Export, backup and PWA | Finished |
| 5 Everyday extras | Finished |
| 6 Splitwise | Finished: "Sync now", the review list and a sync every 6 hours |
| 7 Notifications (optional) | Live. A real message on the iPhone still has to be checked |

**Transactions (3.1)**
- Views: Daily (one day), Monthly (entries grouped by day, the default), Yearly (what each month added) and Calendar

**Stats (3.3)**
- The year lists each month's result and ends with the final balance after all expenses

**More (3.5)**
- No carry-over. Every month starts at 0
- The light theme is the default, also when the device uses dark mode

**Splitwise (8)**
- Only my own share is imported, as one expense from the account I choose. There are no transfers and no "Splitwise" account
- Repayments are not imported
- Expenses that somebody else and I paid together, or that are not in EUR, are only listed
- Only expenses dated 1 January 2027 or later are imported
- Amount, date and title of an imported entry can be changed only in Splitwise
- Possible later: money I get back as a plus, shared payments, automatic approval

**Notifications (phase 7)**
- One message after the automatic sync, only when something new waits for a review
- It shows only the number, never amounts or titles
- The switch is separate for each device and off at first. Signing out switches it off

**Lighthouse (6)**
- Measured on 30 December 2026 on the live sign-in page: 100 for performance, accessibility and best practices
