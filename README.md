# Call Sheet

A daily CloseEnough Games puzzle: identify one movie from five members of its
cast. Players have three guesses and may reveal one randomly chosen character
name as an optional hint.

## Local development

```sh
npm install
cp .env.example .env.local
npm run dev
```

Set `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` to the same Clerk instance used by the
other games. `NEXT_PUBLIC_CLOSEENOUGH_STATS_API_URL` should point to the shared
stats Worker.

## Cloudflare Workers deployment

The app uses the OpenNext Cloudflare adapter and is configured for Workers in
`wrangler.jsonc`.

```sh
npm run test
npm run typecheck
npm run build:cloudflare
npm run deploy
```

For a custom hostname, add `callsheet.cenough.games` to the Worker in the
Cloudflare dashboard (or add a route to `wrangler.jsonc`). That hostname is
already registered in the shared stats API's CORS and Clerk authorized-party
lists. If you choose another hostname, add that exact origin to both lists in
`../stats-api/wrangler.jsonc` before deploying the API.

The guess limit lives in `src/lib/game.ts` as `MAX_GUESSES`.
