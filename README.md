# Wishlist App

Universal wishlist app with auto-scraping, size recommendations, and price tracking. Designed following Apple Human Interface Guidelines.

## Tech Stack

- **Next.js 16** — React framework with App Router
- **TypeScript** — Type-safe development
- **Tailwind CSS 4** — Utility-first styling
- **Prisma** — Database ORM (PostgreSQL)
- **Framer Motion** — Animations
- **TanStack React Query** — Server state management
- **z-ai-web-dev-sdk** — AI-powered scraping & size recommendations
- **shadcn/ui** — UI components

## Getting Started

### Prerequisites

- [Bun](https://bun.sh/) (or npm/pnpm)
- PostgreSQL database (local or remote)

### Setup

1. **Clone the repo**

   ```bash
   git clone <repo-url>
   cd my-project
   ```

2. **Install dependencies**

   ```bash
   bun install
   ```

3. **Configure environment**

   ```bash
   cp .env.example .env
   ```

   Edit `.env` and set your `DATABASE_URL`:

   ```
   DATABASE_URL=postgresql://user:password@localhost:5432/wishlist
   ```

4. **Create the database schema**

   ```bash
   bun run db:push
   ```

5. **Start the dev server**

   ```bash
   bun run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

## Deploying to Vercel

1. Push the repo to GitHub.
2. Import the project in [Vercel](https://vercel.com).
3. Set the `DATABASE_URL` environment variable to a PostgreSQL connection string (e.g., Vercel Postgres, Neon, or Supabase).
4. Deploy. Prisma migrations run automatically via the `postinstall` hook.

## License

Private
