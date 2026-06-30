# LazyChat — Backend

Express server handling the real parts the frontend can't do on its own:

- **Facebook OAuth** — sends the merchant to Facebook's login dialog, exchanges
  the result for a long-lived Page access token, and (if the Page has one
  linked) an Instagram Business account.
- **Webhook receiver** — the endpoint Meta calls every time a customer sends a
  message on Messenger or Instagram. Verifies Meta's signature, stores the
  message, and broadcasts it.
- **WebSocket server** — pushes every new message to connected frontend
  clients the instant it arrives, so the inbox updates with no polling.
- **Send API wrapper** — lets your team reply to a customer from the inbox,
  through the same Messenger/Instagram Send API Meta expects.

Storage is a small JSON-file-backed datastore (`lazychat-data.json`,
created automatically) — no native compilation, no separate database server
to stand up. It's fine for development and small production use; see
"Swapping in a real database" below for scaling beyond that.

## 1. Create a Meta App

**Having trouble with the webhook handshake?** Skip straight to
[`WEBHOOK_SETUP.md`](./WEBHOOK_SETUP.md) — it's a linear, no-skip-ahead
guide with an automatic checker script, written for exactly the
"callback URL or verify token couldn't be validated" error.

1. Go to [developers.facebook.com/apps](https://developers.facebook.com/apps)
   and create a new app (type: **Business**).
2. Add the **Messenger** product and the **Instagram** product (under
   "Add products to your app").
3. Under **Facebook Login for Business** (or the app's Settings → Basic),
   note your **App ID** and **App Secret** — these go in `.env`.
4. Under **Facebook Login → Settings**, add a **Valid OAuth Redirect URI**:
   it must exactly match `META_REDIRECT_URI` in your `.env`, e.g.
   `https://your-tunnel-url.example.com/auth/facebook/callback`.
5. Under **Messenger → Settings → Webhooks**, click "Add Callback URL":
   - Callback URL: `https://your-tunnel-url.example.com/webhook`
   - Verify Token: any string you choose — put the same value in
     `META_VERIFY_TOKEN` in `.env`
   - Subscribe to: `messages`, `messaging_postbacks`, `message_deliveries`
6. Repeat the webhook subscription under **Instagram → Settings → Webhooks**
   if you want Instagram DMs too (same callback URL).

Meta requires HTTPS for both the redirect URI and the webhook URL, even in
development — see step 2 below.

## 2. Expose your local server over HTTPS

Meta will not call `http://localhost`. Use a tunnel while developing:

```bash
# ngrok
ngrok http 3001

# or cloudflared
cloudflared tunnel --url http://localhost:3001
```

Copy the resulting `https://...` URL into `PUBLIC_BASE_URL`,
`META_REDIRECT_URI` (with `/auth/facebook/callback` appended), and use it as
the webhook Callback URL in the Meta dashboard (step 1.5 above).

## 3. Configure environment variables

```bash
cp .env.example .env
```

Fill in:

| Variable | Where it comes from |
| --- | --- |
| `META_APP_ID` / `META_APP_SECRET` | Meta App dashboard → Settings → Basic |
| `META_VERIFY_TOKEN` | Any string you choose — must match what you entered in the Meta webhook config |
| `META_REDIRECT_URI` | Your tunnel URL + `/auth/facebook/callback` |
| `PUBLIC_BASE_URL` | Your tunnel URL |
| `FRONTEND_URL` | Where the React app runs, e.g. `http://localhost:5173` |

## 4. Run it

```bash
npm install
npm run dev
```

The server starts on `http://localhost:3001` (configurable via `PORT`), with
a WebSocket endpoint at `ws://localhost:3001/ws`.

## 5. Connect a Page

With the frontend running and pointed at this backend (`VITE_API_URL`),
click **Connect with Facebook** on the Connect screen. You'll be sent to
Facebook's real login dialog, asked to grant permissions, and redirected
back — at which point your Page (and linked Instagram account, if any) is
stored and subscribed to webhooks automatically.

Send a message to your Page on Messenger from another account — it should
appear in the inbox within a second or two, pushed over WebSocket.

## How it fits together

```
Browser (React)                Backend (Express)              Meta
─────────────────              ──────────────────              ────
Click "Connect" ─────────────► GET /auth/facebook
                                  redirects to ─────────────────► Facebook Login
                                ◄───────────────────── user approves, code
                                GET /auth/facebook/callback
                                  exchanges code for tokens ───► Graph API
                                  stores Page + IG account
                                  subscribes page to webhooks ─► Graph API
                                ◄─ redirect back to frontend

Customer sends a DM ───────────────────────────────────────────► (Meta)
                                POST /webhook ◄──────────────────  Meta calls this
                                  verifies signature
                                  stores message
                                  broadcasts over WebSocket
WebSocket receives ◄─────────  ws://.../ws
  message appears instantly

Agent types a reply ──────────► POST /api/messages/reply
                                  calls Send API ───────────────► Graph API
                                  stores + broadcasts outbound
```

## API reference

| Method & path | Purpose |
| --- | --- |
| `GET /auth/facebook` | Redirects the browser to Facebook's login dialog |
| `GET /auth/facebook/callback` | OAuth callback — exchanges code, stores Page/IG, redirects to frontend |
| `GET /webhook` | Meta's one-time webhook verification handshake |
| `POST /webhook` | Receives live Messenger/Instagram events |
| `GET /api/channels` | List connected Pages/IG accounts |
| `GET /api/messages?pageId=&limit=` | Recent messages across (or filtered to) a page |
| `GET /api/messages/thread?pageId=&senderPsid=` | Full conversation with one customer |
| `POST /api/messages/reply` | Send a reply to a customer (`{ pageId, senderPsid, platform, text }`) |
| `GET /health` | Liveness check + connected WebSocket client count |
| `ws://.../ws` | Real-time message push |

## Swapping in a real database

The file-backed store in `src/db/index.js` exports a small set of functions
(`upsertConnectedPage`, `insertMessage`, `listMessages`, etc.) — that's the
entire contract the rest of the app relies on. To move to Postgres or SQLite
for production:

- **Postgres**: install `pg`, replace the function bodies with SQL queries
  against `connected_pages` and `messages` tables (mirroring the shape used
  here), keep the same exported function names.
- **SQLite with native bindings**: if your deploy target can compile native
  modules (most cloud hosts can, even though this sandbox couldn't),
  `better-sqlite3` is a drop-in upgrade with the same function shapes.

Nothing outside `src/db/index.js` needs to change either way.

## Known gaps to close before production

- **CSRF protection on OAuth**: the `state` parameter in `/auth/facebook` is
  currently a static string. Generate a random value per request, store it
  in a signed cookie/session, and verify it in the callback.
- **Customer display names**: inbound messages store the customer's
  page-scoped ID (PSID) but not their name. Add a `GET /{psid}?fields=name`
  Graph API call in the webhook handler (cached, since it costs a request
  per new customer) if you want real names instead of IDs in the UI.
- **Multi-tenant auth**: this backend assumes one merchant. For multiple
  merchants, tie `connected_pages` to your own user accounts and scope all
  queries by the logged-in user.
- **Token refresh**: long-lived Page tokens last ~60 days unless refreshed.
  Add a periodic job that re-validates and refreshes tokens before they
  expire.
