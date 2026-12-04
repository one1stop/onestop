# OneStop

> **One centralized hub for every coding platform — connect your profiles, track your progress, and streamline problem solving in one place.**

## 🎯 Why OneStop?

Competitive programmers and developers constantly switch between **GitHub**, **Codeforces**, **LeetCode**, and **CodeChef** to monitor ratings, review solved problems, check upcoming contests, and practice. **OneStop** brings all of these platforms together into a single unified workspace so you can see your overall progress at a glance and stay consistent.

---

## ✨ Key Features

- **Centralized Analytics Dashboard**
  - Connects **GitHub**, **Codeforces**, **LeetCode**, and **CodeChef** handles into a unified view.
  - Displays rating progression charts, total problems solved, contest participation, current streaks, and a combined monthly activity heatmap across coding submissions and GitHub commits.
- **Unified Contest Calendar**
  - Aggregates upcoming, live, and recent contests from Codeforces, LeetCode, and CodeChef into an interactive calendar (powered by FullCalendar) with platform filters and automatic background synchronization.
- **Solve & Submit Workspace**
  - Integrated **Monaco Editor** with multi-language support (**C++**, **Python**, **Java**, **JavaScript**).
  - Fetches problem metadata and sample test cases, runs code against test cases via **Judge0** (optional) or the local execution runner, and pairs with the included **Chrome Companion Extension** (`extension/`) to stage solutions directly onto Codeforces, LeetCode, and CodeChef.
- **Problem Tracker & Daily Recommendations**
  - Bookmark target problems across platforms, filter by difficulty/platform/status, and automatically mark unsolved bookmarks as **Solved** once matching accepted submissions are synced.
  - Provides rating-aware daily problem recommendations.
- **Developer Portfolio Profile**
  - Customizable developer profile featuring headline, bio, country, skills, education, work experience, avatar upload, and pinned GitHub repositories.
- **Authentication & Background Sync**
  - JWT-based cookie authentication with email OTP verification and password reset flows (via Nodemailer SMTP or Resend).
  - Protected cron endpoints (`/api/cron/refresh-stats`, `/api/cron/refresh-contests`, `/api/cron/sync-leetcode`) plus a GitHub Actions workflow for scheduled contest cache refreshes.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework & UI** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide React |
| **Database** | MongoDB, Mongoose |
| **Charts & Calendar** | Recharts, FullCalendar (`@fullcalendar/react`) |
| **Code Editor & Runner** | `@monaco-editor/react`, Local compiler/runtime runner (`g++`, `python`, `node`, `javac`) / RapidAPI Judge0 |
| **Platform Integrations** | GitHub REST API, Codeforces API, LeetCode GraphQL/REST, Cheerio (CodeChef) |
| **Auth & Email** | `jsonwebtoken`, `bcrypt`, `nodemailer`, Resend API |
| **Browser Companion** | Chrome Extension (Manifest V3) |

---

## 📁 Project Structure

```text
OneStop/
├── .github/workflows/
│   └── refresh-contests.yml     # Scheduled contest cache refresh workflow
├── extension/                   # Chrome MV3 Assisted Submit Companion
│   ├── manifest.json
│   ├── background.js
│   └── content.js
├── public/                      # Static SVG assets
├── src/
│   ├── app/                     # Next.js App Router pages & REST API routes
│   │   ├── api/                 # Auth, profiles, stats, contests, problems, submissions, test-runner, cron
│   │   ├── contest-calendar/    # Unified contest calendar page
│   │   ├── dashboard/           # Main analytics, charts & heatmap dashboard
│   │   ├── profile/             # Developer portfolio & edit pages
│   │   ├── settings/            # Platform handle linking & account settings
│   │   ├── solve/               # Monaco IDE & test runner page
│   │   └── tracker/             # Saved problems tracker page
│   ├── components/              # Shared UI components (Sidebar, ContestCalendar)
│   ├── lib/
│   │   ├── adapters/            # GitHub, Codeforces, LeetCode, CodeChef stats & submission adapters
│   │   ├── contests/            # Multi-platform contest fetchers & rolling-window sync scheduler
│   │   ├── execution/           # Local code compilation & execution engine
│   │   ├── services/            # LeetCode problem catalogue cache & GraphQL fetcher
│   │   ├── auth.ts              # JWT helpers & server-side user session lookup
│   │   ├── db.ts                # Cached MongoDB connection helper
│   │   ├── email.ts             # Verification & password-reset email helpers
│   │   └── sync.ts              # Submission syncing & auto-checkoff logic
│   └── models/                  # Mongoose schemas (User, PlatformStats, SubmissionHistory, SavedProblem, Contest, LeetcodeProblem)
├── middleware.ts                # Protected route & auth route redirection
├── next.config.ts
└── package.json
```

---

## 🚀 Getting Started

### 📋 Prerequisites

- **Node.js** (v18+ recommended)
- **MongoDB** (local MongoDB instance or MongoDB Atlas cluster)
- *(Optional for local code execution)* `g++`, `python`/`python3`, and JDK (`javac`/`java`) available in `PATH`

### 📦 1. Clone & Install

```bash
git clone https://github.com/one1stop/onestop.git
cd onestop
npm install
```

### 🔐 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your values:

```bash
cp .env.example .env.local
```

Key variables in `.env.local`:

- `MONGODB_URI` — MongoDB connection string (local or Atlas)
- `JWT_SECRET` — Secret key for signing authentication tokens
- `CRON_SECRET` — Bearer token for `/api/cron/*` endpoints
- `NEXT_PUBLIC_APP_URL` — App base URL (default: `http://localhost:3000`)
- `GMAIL_USER` / `GMAIL_APP_PASSWORD` *(or `RESEND_API_KEY` + `RESEND_FROM_EMAIL`)* — Email delivery for OTP verification & password reset
- `RAPIDAPI_JUDGE0_KEY` *(optional)* — Uses Judge0 if provided; otherwise falls back to local execution

### ▶️ 3. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 📜 Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the application for production |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint across the project |

### 🧩 Optional: Load the Chrome Companion Extension

1. Open `chrome://extensions` in Chrome and enable **Developer mode**.
2. Click **Load unpacked** and select the `extension/` directory.
3. Use the **Solve & Submit** workspace to stage code directly into Codeforces, LeetCode, or CodeChef editors.

---

## 👨‍💻 Authors

- **Ronak Katakiya & Dishant Thakkar** 

- [https://github.com/ronakkatakiya123](https://github.com/ronakkatakiya123) **&**
[https://github.com/Dishant-2006](https://github.com/Dishant-2006)
