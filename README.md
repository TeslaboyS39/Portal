<div align="center">

# Portal

**A personal finance web app for tracking cash flow, keeping to budgets, saving towards goals and bringing over years of history from Fast Budget.**

Server-rendered with Express and EJS, backed by PostgreSQL, with hand-drawn SVG charts, light and dark themes, and English and Indonesian interfaces.

![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-12%2B-4169E1?logo=postgresql&logoColor=white)
![Sequelize](https://img.shields.io/badge/Sequelize-6-52B0E7?logo=sequelize&logoColor=white)
![EJS](https://img.shields.io/badge/EJS-3-B4CA65)
![License](https://img.shields.io/badge/license-ISC-blue)

![Overview, light theme](docs/screenshots/overview-light.png)

</div>

---

## Table of contents

- [About](#about)
- [Features](#features)
- [Screenshots](#screenshots)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Configuration](#configuration)
  - [Database setup](#database-setup)
  - [Running the app](#running-the-app)
  - [Demo accounts](#demo-accounts)
- [Usage guide](#usage-guide)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Database schema](#database-schema)
- [Routes](#routes)
- [Internationalisation](#internationalisation)
- [Theming](#theming)
- [Security notes](#security-notes)
- [Troubleshooting](#troubleshooting)
- [Roadmap](#roadmap)
- [License](#license)

---

## About

Portal answers one question: **where does my money go, month after month?**

You record income and expenses in categories and accounts, and move money between accounts with transfers. Portal turns them into a monthly cash-flow view, a running balance, a breakdown by category, and analytics that pick out recurring bills, spending patterns and changes from one period to the next. Monthly budgets tell you how much is left to spend, and savings goals show what you need to set aside each month.

The app started as a replacement for a single-file HTML dashboard built on top of the **Fast Budget** Android app. Portal keeps everything that dashboard did, but as a proper multi-user web application: a real database, accounts and login, full create/edit/delete for every record, and a one-click importer for Fast Budget `.bak` backups. That makes it easy to move years of history over from your phone.

All amounts are in Indonesian rupiah (IDR).

## Features

### Overview
- Current balance, end-of-period balance and a one-sentence summary of the period
- Income, expenses, net, savings rate and **runway**: how many months your balance lasts at your average spending
- Monthly cash-flow chart (income and expense bars with a net line)
- Balance over the full history, with the selected period highlighted
- Spending by category and income sources, switchable between subcategories and parent categories
- Period statistics: spending per day, the largest transaction, the most frequent category, the highest- and lowest-spending months, and the average and median transaction
- A **category × month** heat table of the top 10 expense categories
- This month's **budgets** at a glance, when you have any

### Analytics
- **Plain-language findings**, generated from your data
- **Projection for the current month**, based on your daily pace so far
- **Recurring bill detection**: similar amounts in the same category that appear in at least 3 of the last 6 months
- Comparison with the previous period, per category, sorted by the largest change
- Spending trend with 3-month moving averages, and the savings rate per month
- **Spending calendar** (GitHub-style heat map), with an option to hide large one-off transactions
- Average spending by day of the week and by day of the month
- Distribution of transaction sizes
- Keywords from transaction notes that took the most money (click one to search for it)
- Year-over-year table for expenses, income and net

### Planning
- **Budgets**: a monthly spending limit per expense category. A budget on a parent category also counts its subcategories. Each budget shows what is spent, what is left, its average over the last three months and where the month is heading at the current pace. A status label (*On track*, *Spending fast*, *Almost used*, *Over*) is shown next to the colour, never colour alone. The page also shows how much is **safe to spend per day** for the rest of the month, and which categories had spending with no budget, each with a one-click *Set budget* button. Browse past and future months with the month arrows.
- **Goals**: savings targets with an optional deadline. Each goal shows its progress, what is still needed and, with a deadline, how much to set aside each month. Portal compares the total needed per month with your average net saving over the last six months and tells you whether it fits. Add money to a goal or take some out at any time. Goals work like envelopes: they are a note to yourself and do not move money between accounts.

### Records
- **Transactions**: search, filter by type, category and account, sort, and group by day with daily totals. Add, edit, duplicate or delete them in a dialog; press `N` anywhere to add one. Amounts can be typed as `50000`, `50,000`, `50.000`, `50k`, `50rb`, `1.5m` or `1,5jt`. Export the filtered list to CSV.
- **Categories**: two levels (parent and subcategory) for both income and expenses. Rename a category, move a subcategory to another parent, or delete a category safely; its transactions move to a category you pick. Each category has a detail page with its own trend.
- **Accounts**: multiple bank accounts or wallets, each with an opening balance. Balances are always calculated from transactions and transfers, never stored.
- **Transfers**: move money between two of your accounts, for example from your bank to your wallet. A transfer changes both balances but is never counted as income or expense, so it does not distort your cash flow or analytics. Transfers are listed, edited and deleted on the Accounts page.

### Data and platform
- **Fast Budget import**: upload a `.bak` backup and Portal reads the SQLite file on the server with `sql.js`, then replaces your accounts, categories and transactions in one database transaction.
- **A period picker on every page**: this month, 3/6/12 months, this year, all time, or any custom month range. It is remembered for your session.
- **English and Indonesian**, switchable at any time. English is the default.
- **Light, dark or follow the system** theme, switchable instantly.
- Responsive layout that works on phones; the sidebar becomes a top bar on small screens.
- **Forgotten password**: request a reset link by email. The link works once, for one hour. Without SMTP configured, the link is printed to the server console so the flow can be tried locally.
- An admin page listing users with their transaction counts and last activity.
- Works without JavaScript for every core action. JavaScript only adds dialogs, charts and shortcuts.

## Screenshots

| Overview (dark) | Analytics |
|---|---|
| ![Overview, dark theme](docs/screenshots/overview-dark.png) | ![Analytics](docs/screenshots/analytics.png) |

| Budgets | Goals (dark) |
|---|---|
| ![Budgets](docs/screenshots/budgets.png) | ![Goals, dark theme](docs/screenshots/goals-dark.png) |

| Transactions and the edit dialog | Categories |
|---|---|
| ![Transactions with edit dialog](docs/screenshots/transactions.png) | ![Categories](docs/screenshots/categories.png) |

| Accounts and transfers (dark) | Analytics in Indonesian (dark) |
|---|---|
| ![Accounts, dark theme](docs/screenshots/accounts-dark.png) | ![Analytics in Indonesian](docs/screenshots/analytics-id-dark.png) |

| Sign in | Forgotten password |
|---|---|
| ![Sign in](docs/screenshots/login.png) | ![Forgotten password](docs/screenshots/forgot-password.png) |

## Tech stack

| Layer | Technology | Why |
|---|---|---|
| Runtime | **Node.js 18+** | Modern JavaScript (`Array.prototype.at`, `Intl`) and `node --watch` for development |
| Web framework | **Express 4** | Routing, middleware, static files |
| Views | **EJS** (server-rendered) | Fast first paint, no build step, works without JavaScript |
| Database | **PostgreSQL** | Relational data with foreign keys and transactions |
| ORM and migrations | **Sequelize 6**, **sequelize-cli** | Models, validation, migrations, seeders |
| Auth | **express-session**, **bcrypt** | Cookie sessions; passwords hashed with bcrypt |
| Import | **sql.js** (SQLite compiled to WebAssembly) | Reads Fast Budget `.bak` files in pure JavaScript, with no native build |
| Email (optional) | **Nodemailer** | Welcome email and password-reset links |
| Config | **dotenv** | Secrets in `.env` |
| Charts | Custom SVG renderer (`public/js/charts.js`) | Small and accessible, styled entirely with CSS variables, so themes switch live |
| Styling | Plain CSS with design tokens | One stylesheet, no framework, light and dark token sets |

The front end has no bundler, framework or chart library: two small scripts and one stylesheet.

## Getting started

### Prerequisites

- **Node.js 18 or newer** ([download](https://nodejs.org/))
- **PostgreSQL 12 or newer**, running locally ([download](https://www.postgresql.org/download/))
- **Git**

Check your versions:

```bash
node -v    # v18.x or newer
psql --version
```

### Installation

```bash
git clone https://github.com/TeslaboyS39/Portal.git
cd Portal
npm install
```

You can also download the repository as a ZIP from GitHub (**Code → Download ZIP**), extract it, and run `npm install` inside the folder.

### Configuration

Copy the example environment file and edit it:

```bash
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env
```

| Variable | Required | Description |
|---|---|---|
| `PORT` | no | Port to listen on. Default `3000`. |
| `SESSION_SECRET` | **yes** in production | Long random string used to sign session cookies. |
| `SMTP_SERVICE` | no | Nodemailer service name. Default `gmail`. |
| `SMTP_USER` / `SMTP_PASS` | no | Set both to send email: the welcome email on sign-up and password-reset links. For Gmail, use an [App Password](https://support.google.com/accounts/answer/185833). Without them, reset links are printed to the server console. |
| `APP_URL` | **yes** in production | Public address of the app, such as `https://portal.example.com`. Used to build password-reset links. If it is not set, the link uses the address of the incoming request, which is fine locally but should not be relied on in production. |

Database credentials are in `config/config.json`. The defaults expect PostgreSQL at `127.0.0.1` with user `postgres`, password `postgres`, and database `portalDB`. Change them to match your setup.

### Database setup

Create the database, run the migrations, and load the demo data in one step:

```bash
npm run db:setup
```

To wipe everything and start again with fresh demo data:

```bash
npm run db:reset
```

### Running the app

```bash
npm start          # production-style
npm run dev        # restarts automatically when files change
```

Open **http://localhost:3000**.

### Demo accounts

| Role | Email | Password | What you'll see |
|---|---|---|---|
| User | `userDemo@gmail.com` | `abc123` | About 14 months of generated transactions across two accounts, monthly transfers to savings, six budgets and three goals |
| Admin | `admin1@gmail.com` | `abc123` | The users page |
| Admin | `admin2@gmail.com` | `abc123` | The users page |

The demo ledger comes from a fixed-seed generator in `seeders/20261210000100-demo-finance.js`, and the transfers, budgets and goals from `seeders/20261215000100-demo-planning.js`. Budgets are sized from the demo user's own recent spending, with one deliberately tight so the *Over* state shows. It is not real data.

**Upgrading an existing database?** Run `npx sequelize-cli db:migrate` to add the new tables, then optionally `npx sequelize-cli db:seed --seed 20261215000100-demo-planning.js` to add the planning demo data.

## Usage guide

1. **Sign in** with the demo user, or **create an account**. A new account starts with one wallet and a default category tree in the language you're using.
2. **Import your history** (optional). In Fast Budget, open *Settings → Backup*, save a backup, copy the `.bak` file to your computer, then upload it on the **Import** page. Your existing data is replaced, and you confirm before anything changes.
3. **Record transactions** with the **+ Transaction** button, or press `N`. The category list remembers your last choice per type. To move money between your own accounts, use **Transfer** on the Accounts page instead, so it is not counted as spending.
4. **Pick a period** at the top of any page. Every figure, chart and table follows it.
5. **Explore**: click a category bar to open its detail page, a keyword chip to search for it, or a transaction to edit it.
6. **Set budgets** on the Budgets page for the categories you want to keep an eye on. The *Spending without a budget* list suggests where to start.
7. **Add goals** for what you are saving towards, then use **Add money** as you set money aside.
8. **Switch language or theme** from the sidebar footer, the sign-in page, or **Profile → Preferences**.
9. **Export** the current, filtered transaction list as CSV from the Transactions page or the sidebar.

## Architecture

```mermaid
flowchart LR
  B[Browser] -- HTTP --> E[Express app.js]
  E --> M[Middleware<br/>prefs · session · flash · auth]
  M --> R[routes/index.js]
  R --> C[Controllers]
  C --> S[Services<br/>ledger · analytics · budgets · period · import · mailer]
  S --> Q[(PostgreSQL<br/>via Sequelize)]
  C --> V[EJS views]
  V -- HTML --> B
  B -. charts.js / app.js .-> B
```

**Request flow**

1. `middlewares/prefs.js` reads the `lang` and `theme` cookies and attaches a translator (`req.t`) and a formatter (`req.F`) for the request's language.
2. `middlewares/auth.js` loads the signed-in user and provides one-shot flash messages.
3. A controller builds the **page context** (`controllers/context.js`):
   - `services/ledger.js` loads the user's accounts, categories, transactions and transfers in four queries. It shapes them into an in-memory ledger: a flat transaction list, totals per month, running balances and the balance of each account.
   - `services/period.js` resolves the selected period from the query string or the session.
4. `services/analytics.js` computes every figure on the Overview, Analytics and category pages from the ledger and the period, and `services/budgets.js` computes the monthly budget report. These are pure functions with no database access.
5. An EJS view renders the HTML. Chart data goes into a `data-chart` attribute as JSON, and `public/js/charts.js` draws it as SVG.

**Design decisions**

- **Balances are derived, not stored.** An account's balance is its opening balance plus its transactions and transfers, so it cannot drift out of sync.
- **Transfers are not transactions.** They live in their own table, so they change account balances without ever appearing as income or expense in the cash flow, budgets or analytics.
- **Analytics run in memory.** One user's ledger is a few thousand rows. Computing in JavaScript keeps the SQL simple and the logic easy to test.
- **Progressive enhancement.** Every form posts normally and every switch is a plain link. JavaScript only makes these faster to use.
- **Writes are scoped by user.** Every query for a user's records filters by `UserId`, and anything a form references (a category or an account) is checked against the signed-in user's records.

## Project structure

```
Portal/
├── app.js                     # Express setup: static files, sessions, middleware, error pages
├── routes/
│   └── index.js               # Every route, public and signed-in
├── middlewares/
│   ├── auth.js                # attachUser, requireAuth, requireAdmin, flash, backTo
│   └── prefs.js               # Language and theme cookies, GET /prefs
├── controllers/
│   ├── context.js             # Shared page context and form error helper
│   ├── authController.js      # Sign in, register (with starter data), sign out
│   ├── dashboardController.js # Overview and Analytics
│   ├── transactionController.js
│   ├── categoryController.js
│   ├── accountController.js
│   ├── transferController.js  # Transfers between accounts
│   ├── budgetController.js    # Monthly budgets
│   ├── goalController.js      # Savings goals and adding or taking out money
│   ├── passwordController.js  # Forgotten password: request link, reset
│   ├── importController.js    # Fast Budget upload (JSON API used by the import page)
│   ├── profileController.js
│   └── adminController.js
├── services/
│   ├── ledger.js              # Loads a user's data into the in-memory ledger
│   ├── analytics.js           # Every figure on the Overview, Analytics and category pages
│   ├── budgets.js             # Monthly budget report: spent, left, pace, unbudgeted spending
│   ├── period.js              # Period presets and custom ranges
│   ├── fastBudgetImport.js    # Reads .bak (SQLite) with sql.js and imports it
│   └── mailer.js              # Welcome and password-reset email (console fallback)
├── helpers/
│   ├── format.js              # Per-language number, currency and date formatting; amount parser
│   ├── i18n.js                # Translator with fallback and plurals
│   └── icons.js               # Inline SVG icon set
├── locales/
│   ├── en.js                  # English strings (default)
│   └── id.js                  # Indonesian strings
├── models/                    # Sequelize models: User, Account, Category, Transaction, Transfer, Budget, Goal
├── migrations/                # Schema history
├── seeders/                   # Demo users, the demo ledger and planning demo data
├── data/
│   ├── users.json             # Demo users
│   └── categories.json        # Default category tree per language
├── views/
│   ├── partials/              # Layout (head, top, bottom), period bar, preferences, dialogs, rows
│   ├── auth/                  # Sign in, register, forgotten password, reset
│   └── *.ejs                  # One template per page
├── public/
│   ├── css/app.css            # Design tokens, components, light and dark themes, responsive rules
│   └── js/
│       ├── app.js             # Dialogs, confirmations, shortcuts, theme switch
│       └── charts.js          # SVG bar and area charts with tooltips
├── docs/
│   ├── erd.svg                # Source of the ERD image
│   └── screenshots/           # Images used in this README
├── config/config.json         # Database connection per environment
└── .env.example
```

## Database schema

![Entity relationship diagram](PP_ERD_Scheme.png)

| Table | Purpose | Key columns |
|---|---|---|
| **Users** | People who sign in | `email` (unique), `password` (bcrypt), `name`, `role` (`user`/`admin`), `resetTokenHash`, `resetTokenExpires` |
| **Accounts** | Bank accounts and wallets | `UserId`, `name`, `accountNumber`, `initialBalance`, `position` |
| **Categories** | Two-level income and expense categories | `UserId`, `name`, `type` (`income`/`expense`), `ParentId` (self-reference), `position` |
| **Transactions** | Every income or expense | `UserId`, `AccountId`, `CategoryId`, `type`, `amount`, `date`, `note`, `counterparty` |
| **Transfers** | Money moved between two of a user's accounts | `UserId`, `FromAccountId`, `ToAccountId`, `amount`, `date`, `note` |
| **Budgets** | Monthly spending limit for one expense category | `UserId`, `CategoryId` (unique per user), `amount` |
| **Goals** | Savings targets | `UserId`, `name`, `target`, `saved`, `deadline` (optional) |

- Deleting a user removes all of their data (`ON DELETE CASCADE`).
- Accounts and categories that still have transactions cannot be deleted directly (`RESTRICT`). The app moves the transactions first, and when an account is deleted its transfers move too (a transfer that would end up between the same account is removed).
- Deleting a category deletes its budget (`CASCADE`).
- Category names are unique per user and type.
- The ERD source is `docs/erd.svg`.

## Routes

| Method | Path | Description |
|---|---|---|
| GET/POST | `/login` | Sign in |
| GET/POST | `/register` | Create an account |
| POST | `/logout` | Sign out |
| GET/POST | `/forgot` | Request a password-reset link |
| GET/POST | `/reset/:token` | Choose a new password with a reset link |
| GET | `/prefs?lang=&theme=&back=` | Save language and theme preferences |
| GET | `/` | Overview |
| GET | `/analytics` | Analytics |
| GET | `/transactions` | List, search and filter transactions |
| GET | `/transactions/export.csv` | CSV of the current filter |
| POST | `/transactions`, `/transactions/:id`, `/transactions/:id/delete` | Create, update, delete |
| GET | `/categories`, `/categories/:id` | Category tree and category detail |
| POST | `/categories`, `/categories/:id`, `/categories/:id/delete` | Create, update, delete |
| GET/POST | `/accounts`, `/accounts/:id`, `/accounts/:id/delete` | Accounts |
| POST | `/transfers`, `/transfers/:id`, `/transfers/:id/delete` | Create, update, delete a transfer |
| GET | `/budgets?m=YYYY-MM` | Budgets for a month (default: this month) |
| POST | `/budgets`, `/budgets/:id`, `/budgets/:id/delete` | Create, update, delete a budget |
| GET | `/goals` | Savings goals |
| POST | `/goals`, `/goals/:id`, `/goals/:id/delete` | Create, update, delete a goal |
| POST | `/goals/:id/money` | Add money to a goal (`dir=add`) or take some out (`dir=take`) |
| GET/POST | `/import` | Fast Budget import page and upload |
| GET/POST | `/profile`, `/profile/password` | Profile and password |
| GET | `/admin` | Users list (admins only) |

## Internationalisation

- Strings live in `locales/en.js` and `locales/id.js` as flat `key → text` maps with `{placeholder}` parameters. A `key_one` variant handles singular forms.
- `helpers/i18n.js` falls back to English for any missing key, so a partial translation never breaks a page.
- `helpers/format.js` formats numbers, rupiah, compact amounts (`1.2M` / `1,2 jt`), dates and month names for each language. The amount parser accepts both conventions.
- The language is kept in a `lang` cookie, so it applies on the sign-in page too and survives signing out.
- Model validation messages are translation keys, translated when they are shown.

**Adding a language:** copy `locales/en.js` to `locales/<code>.js`, translate the values, register it in `helpers/i18n.js`, and add its locale settings to `helpers/format.js`. Optionally, add a default category tree for it in `data/categories.json`.

## Theming

- `public/css/app.css` defines every colour as a CSS variable. The light and dark token sets are separate, each tuned on its own rather than inverted.
- `<html data-theme="light|dark|system">` is rendered on the server from the `theme` cookie, so pages never flash the wrong theme. `system` follows `prefers-color-scheme`.
- Charts use the same variables, so switching the theme recolours them instantly without redrawing.
- The income colour (teal) and expense colour (orange) were checked for colour-blind separation in both themes.

## Security notes

- Passwords are hashed with bcrypt, including the seeded demo accounts.
- Sessions are regenerated on sign-in. Cookies are `httpOnly` and `SameSite=Lax`.
- Every read and write of user data is scoped to the signed-in user.
- Redirect targets (`back`) are limited to paths on the same site.
- Email uniqueness is checked case-insensitively on sign-up and on profile changes.
- Password-reset tokens are 256-bit random values. Only their SHA-256 hash is stored, they expire after one hour and are cleared once used. The request form gives the same answer whether or not an email is registered, and each email can request a link at most once a minute.
- Set `APP_URL` in production so reset links never depend on the request's `Host` header.
- Secrets belong in `.env`, which git ignores. **Always set `SESSION_SECRET` in production.**
- Uploaded backups are parsed in memory and never written to disk.

## Troubleshooting

| Problem | Fix |
|---|---|
| `EADDRINUSE: address already in use :::3000` | Another server is already running. Stop it, or start this one with `PORT=3001 npm start`. |
| `password authentication failed for user "postgres"` | Update `config/config.json` with your PostgreSQL credentials. |
| `database "portalDB" does not exist` | Run `npm run db:setup`. |
| Seeding fails with a foreign-key error | Run `npm run db:reset` to rebuild from scratch. |
| Import says "not a Fast Budget backup" | Make sure you upload the `.bak` file that Fast Budget's backup feature creates, not an export. |
| A table or column does not exist after pulling new code | Run `npx sequelize-cli db:migrate`. |
| The reset email never arrives | Without `SMTP_USER` and `SMTP_PASS`, the link is printed in the server console. With Gmail, use an App Password, not your login password. |
| Fonts look different | Inter loads from Google Fonts; offline, the app falls back to your system font. |

## Roadmap

- [x] Monthly budgets per category with progress
- [x] Transfers between accounts
- [x] Savings goals
- [x] Forgotten-password reset by email
- [ ] Export back to a Fast Budget `.bak`
- [ ] Recurring transactions: detect repeating payments and offer to schedule them
- [ ] Multiple currencies
- [ ] Automated tests for `services/analytics.js` and the amount parser

## License

Released under the ISC License (see `package.json`).

Fast Budget is a third-party app. Portal is not affiliated with it; it only reads the backup files that app produces.
