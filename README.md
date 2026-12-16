# BITwrap
Your code. Your year. Your story.

An independent GitHub annual review app built with Next.js and TypeScript.

## Setup
1. Install Node.js 20.9 or newer.
2. Run `npm install`.
3. Copy .env.example to .env.local and set GITHUB_TOKEN to a GitHub token with minimal public-data permissions. Never expose it to clients.
4. Run `npm run dev`.
5. Open http://localhost:3000.

Deploy on Vercel with the same server-side environment variable. Run npm run typecheck and npm run build before deploying.

## Data limitations
GitHub contribution rules determine counts. Repository breakdown is capped at 100 repositories; languages are repository primary languages weighted by commit contributions, not measured lines of code. Private activity depends on GitHub visibility settings and token permissions; use a dedicated minimal-privilege token. Current-year results are year-to-date. BITwrap is not affiliated with GitHub.
