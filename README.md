# CalCal — AI Calorie & Macro Tracker

A mobile-first, multi-user **Calorie & Macro Tracker** web app (PWA) powered by **Next.js 16**, **PostgreSQL + Prisma**, **Better Auth**, and **Google Gemini AI** (BYOK — Bring Your Own Key).

## Features

- **Multi-User Authentication:** Email & password sign-up/sign-in with session management via [Better Auth](https://www.better-auth.com/) and Next.js 16 `proxy.ts` route protection.
- **Goal Setup (BMR / TDEE):** Automatic BMR & TDEE calculation using the **Mifflin-St Jeor** equation with customizable daily Calorie, Protein, Carbs, and Fat targets.
- **Smart Food Logging (3 Modes):**
  - **Photo AI:** Upload or snap a meal photo for instant calorie & macro estimation (images are analyzed in-memory and never stored on disk or cloud).
  - **Text AI:** Describe what you ate in natural language (Thai or English).
  - **Manual:** Enter or fine-tune any nutrition numbers before saving.
- **Bring Your Own Gemini API Key (BYOK):** Each user enters their own Google Gemini API key in **Settings**. Keys are encrypted at rest with **AES-256-GCM** and never exposed back to the browser.
- **Daily Dashboard:** Animated calorie progress ring (remaining vs. over target), macro progress bars, daily streak & celebration badges, skeleton loading, toast notifications with 5-second Undo on delete, favorite meal starring, date switcher, and inline edit.
- **Quick Re-log (1 Click):** Re-log your Favorite or Recently logged meals in one tap directly from `/log`.
- **Nutrition Trends & Weight Tracker (`/analytics`):** 7 / 14 / 30-day calorie & stacked macro bar charts, plus a daily Weight Tracker with a 30 / 90-day / All-time trend line chart.
- **Bilingual UI & Theme:** English & Thai (`en` / `th`) persisted per user in PostgreSQL, plus Light / Dark / System theme support.

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack), React 19, TypeScript
- **Styling & Charts:** Tailwind CSS v4, Lucide Icons, Recharts, `next-themes`
- **Database & ORM:** PostgreSQL, Prisma ORM v6
- **Authentication:** Better Auth (Prisma Adapter)
- **AI Engine:** `@google/genai` (Gemini Interactions API `v1`, `gemini-4-hydrogen` with Structured JSON Output)
- **Validation:** Zod

## Getting Started

### 1. Prerequisites
- Node.js 20+
- PostgreSQL 16+ (local or managed e.g. Neon / Supabase)

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your values:
```bash
cp .env.example .env
```

```env
DATABASE_URL="postgresql://user@localhost:5432/calcal?schema=public"
BETTER_AUTH_SECRET="replace-with-a-long-random-secret"
BETTER_AUTH_URL="http://localhost:3000"
```

### 4. Push Database Schema
```bash
npx prisma db push
```

### 5. Run Locally
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), create an account, and add your own Gemini API key (from [Google AI Studio](https://aistudio.google.com/apikey)) in **Settings** to enable Photo AI and Text AI logging.

## Project Structure

```text
├── prisma/
│   └── schema.prisma         # User, Session, Account, Verification, UserGoal, FoodLog
├── src/
│   ├── proxy.ts              # Next.js 16 route protection
│   ├── app/
│   │   ├── (auth)/           # /login, /register
│   │   ├── (app)/            # /, /log, /analytics, /goal, /settings
│   │   └── api/              # auth, goal, logs, ai/analyze, analytics, user/preferences
│   ├── components/           # UI primitives, layout, dashboard, logging, analytics
│   ├── i18n/                 # en.json, th.json, LocaleProvider
│   └── lib/                  # auth, prisma, gemini, crypto, nutrition, validators, date
└── .env.example
```

## Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start development server |
| `npm run build` | Production build |
| `npm run lint` | Run ESLint |
| `npx tsc --noEmit` | Run TypeScript type check |
| `npx prisma db push` | Sync Prisma schema with PostgreSQL |
