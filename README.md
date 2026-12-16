# CodeWrap
Annual activity reports for GitHub and Bitbucket. Public mode requires no credentials. GitHub public reports sample up to 300 indexed commits; Bitbucket reports sample workspace activity (not individual author activity) from up to 10 repositories and 100 default-branch commits each. Unavailable PR, issue and review metrics are not zero. Language counts are estimates by repository primary language.

## Deploy
Use Node 20.9+ and npm install, npm run build, npm run dev. Vercel can deploy directly from main. No environment variables required for public mode.

## Optional authorization
Set APP_ORIGIN to the canonical HTTPS deployment URL. Register a GitHub OAuth application with callback APP_ORIGIN/api/auth/github and a Bitbucket OAuth consumer with callback APP_ORIGIN/api/auth/bitbucket. Configure GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, BITBUCKET_CLIENT_ID, BITBUCKET_CLIENT_SECRET directly on Vercel. GitHub OAuth repo scope is broad (including write capability); CodeWrap only reads, but review this permission before enabling. Bitbucket consumer should have only account and repository read permissions. Authorized GitHub reports require the authenticated user's login; Bitbucket authorized workspace reports are limited to accessible repositories. Sessions expire within one hour; disconnect clears local session but does not revoke provider grants. Private reports cannot be exported or compared through the UI. Never share credentials.

Independent project, not affiliated with either provider. Reports are estimates, not measures of developer skill.

## Enhanced public GitHub calendar
Optionally configure GITHUB_TOKEN in Vercel using a dedicated credential with no private repository access. Visitors never supply this token. The public calendar may include anonymized restricted counts visible on GitHub; public repository details are filtered. Without a configured token the indexed-commit fallback remains limited. Portrait reports support five themes, accent colors, PNG exports, and comparisons. Language percentages reflect observed repository primary languages, not source-code composition.
