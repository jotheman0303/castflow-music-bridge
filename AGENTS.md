<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- The app is fully static and is hosted on GitHub Pages (`.github/workflows/pages.yml`, `npm run build:pages`, entry `pages/index.html` → `src/pages-main.tsx`). Do not add server functions or server routes. Why: the owner doesn't want to depend on Lovable's hosting.
- The browser talks to Home Assistant only through `src/lib/webhook.ts`: a no-cors, form-encoded POST to a Nabu Casa cloudhook (`VITE_HANDOFF_WEBHOOK_URL`, a GitHub Actions secret). Fields: `player`, `media_id` (an `https://open.spotify.com/...` link), `media_type`, `enqueue`. Why: no Home Assistant token on the phone and no CORS setup; the automation behind the webhook only accepts its own speaker list and Spotify links.
- Speakers are a fixed list in `src/lib/speakers.ts`, mirrored in the automation's `allowed_players`. Only the default speaker is kept in localStorage.
- UI lives in the router-agnostic `src/components/Handoff.tsx`, rendered by both `src/routes/index.tsx` (Lovable preview) and the Pages entry.
- Spotify link parsing lives in the pure module `src/lib/spotify-link.ts` with tests beside it. Why: shared by browser and server.
