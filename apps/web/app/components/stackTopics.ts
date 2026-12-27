export type StackTopic = {
  id: string;
  name: string;
  summary: string;
  inThisRepo: string;
};

export type StackSector = {
  id: string;
  title: string;
  topics: StackTopic[];
};

export const STACK_SECTORS: StackSector[] = [
  {
    id: "frontend",
    title: "Frontend",
    topics: [
      {
        id: "nextjs",
        name: "Next.js (App Router)",
        summary:
          "React framework that maps folders in app/ to URLs. Pages are server components by default; files marked \"use client\" run in the browser.",
        inThisRepo:
          "app/dashboard/page.tsx fetches data on the server; app/layout.tsx wraps every page.",
      },
      {
        id: "react",
        name: "React",
        summary:
          "UI library built from components and state. Hooks like useState, useReducer and useEffect manage data and side effects.",
        inThisRepo: "app/components/StackChecklist.tsx uses useReducer + useEffect.",
      },
      {
        id: "tailwind",
        name: "Tailwind CSS",
        summary:
          "Utility classes (p-4, grid, md:grid-cols-2) written straight in JSX instead of separate CSS files. Prefixes like sm: and lg: apply styles from a screen width up.",
        inThisRepo:
          "Every page; theme colors come from CSS variables in app/globals.css.",
      },
      {
        id: "recharts",
        name: "Recharts",
        summary: "React chart components (line, bar, area) driven by arrays of data.",
        inThisRepo: "The analytics dashboard charts.",
      },
    ],
  },
  {
    id: "backend",
    title: "Backend",
    topics: [
      {
        id: "route-handlers",
        name: "API route handlers",
        summary:
          "route.ts files export GET/POST functions that receive a Request and return a Response — the app's own REST API.",
        inThisRepo: "app/api/workouts/route.ts handles saving and listing workouts.",
      },
      {
        id: "zod",
        name: "Zod validation",
        summary:
          "Describes the expected shape of data and checks untrusted input at runtime, returning typed data or readable errors.",
        inThisRepo: "WorkoutPayloadSchema in app/api/workouts/route.ts.",
      },
      {
        id: "proxy",
        name: "Proxy (middleware)",
        summary:
          "Runs before every request: refreshes the login session, blocks bad origins (CORS), and rate-limits the API.",
        inThisRepo: "proxy.ts with lib/cors.ts and lib/rateLimit.ts.",
      },
      {
        id: "openai",
        name: "OpenAI API",
        summary:
          "Sends prompts to a language model and gets text back, used to generate training advice.",
        inThisRepo: "app/api/ai and the AI report page (model gpt-4o-mini).",
      },
    ],
  },
  {
    id: "database",
    title: "Database & auth",
    topics: [
      {
        id: "supabase",
        name: "Supabase",
        summary:
          "Hosted Postgres plus authentication. The client library queries tables with .from().select() and calls SQL functions with .rpc().",
        inThisRepo: "lib/supabase/server.ts creates the client used by pages and routes.",
      },
      {
        id: "postgres",
        name: "Postgres & SQL functions",
        summary:
          "The relational database underneath Supabase. Functions written in SQL can do several inserts in one transaction.",
        inThisRepo: "log_workout_with_sets saves a workout, its exercises and sets together.",
      },
      {
        id: "auth",
        name: "Session auth (cookies)",
        summary:
          "After login the session lives in cookies; the server reads it with auth.getUser() to know who is asking.",
        inThisRepo: "@supabase/ssr in lib/supabase/middleware.ts redirects logged-out users.",
      },
    ],
  },
  {
    id: "tooling",
    title: "Tooling & testing",
    topics: [
      {
        id: "typescript",
        name: "TypeScript",
        summary:
          "JavaScript with types, checked before running. pnpm type-check runs tsc --noEmit to catch mistakes.",
        inThisRepo: "Almost every .ts/.tsx file.",
      },
      {
        id: "monorepo",
        name: "pnpm + Turborepo",
        summary:
          "pnpm installs packages; Turborepo runs scripts like build and test across every app in the repo.",
        inThisRepo: "Root package.json, pnpm-workspace.yaml and turbo.json.",
      },
      {
        id: "vitest",
        name: "Vitest + Testing Library",
        summary:
          "Test runner (vitest) and helpers to render components and assert what the user sees.",
        inThisRepo: "lib/cors.test.ts; run with pnpm test.",
      },
      {
        id: "eslint",
        name: "ESLint & Prettier",
        summary: "ESLint flags risky code patterns; Prettier formats code consistently.",
        inThisRepo: "eslint.config.mjs and the root format script.",
      },
    ],
  },
  {
    id: "hosting",
    title: "Hosting & CI/CD",
    topics: [
      {
        id: "github-actions",
        name: "GitHub Actions",
        summary:
          "Workflows that run on every push: install, typecheck, lint, test and build, so broken code is caught before merging.",
        inThisRepo: ".github/workflows/ci.yml, db-check.yml and deploy.yml.",
      },
      {
        id: "env-vars",
        name: "Environment variables & secrets",
        summary:
          "Keys and URLs kept out of the code. NEXT_PUBLIC_ ones reach the browser; the rest stay on the server.",
        inThisRepo: "lib/env.ts validates them; CI reads them from GitHub secrets.",
      },
      {
        id: "deploy",
        name: "Deployment",
        summary:
          "Building the app and serving it publicly. The deploy workflow currently only runs a build check — it doesn't publish anywhere yet.",
        inThisRepo: ".github/workflows/deploy.yml.",
      },
    ],
  },
];
