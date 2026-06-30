# Webhook Setup — Do This In Order

This is the one path that works. Don't jump ahead, don't open the Meta
dashboard until Step 5 tells you to.

## Step 1 — Get cloudflared (no account needed)

1. Download: https://github.com/cloudflare/cloudflared/releases/latest
   → grab `cloudflared-windows-amd64.exe`
2. Move it into this `backend` folder and rename it to `cloudflared.exe`

You should now have:
```
backend\
  cloudflared.exe   ← new
  package.json
  src\
  ...
```

## Step 2 — Start the backend (Terminal 1)

```powershell
cd path\to\lazychat-fullstack\backend
copy .env.example .env
npm install
npm run dev
```

Leave this terminal running. You should see:
```
LazyChat backend listening on http://localhost:3001
```

## Step 3 — Start the tunnel (Terminal 2 — a NEW window)

Don't close Terminal 1. Open a second PowerShell window:

```powershell
cd path\to\lazychat-fullstack\backend
.\cloudflared.exe tunnel --url http://localhost:3001
```

Wait for output containing a URL like:
```
https://some-random-words.trycloudflare.com
```

**Copy that exact URL.** This is your tunnel URL for this session — it'll be
different every time you restart cloudflared.

## Step 4 — Put the tunnel URL into .env, then restart the backend

Open `backend\.env` in a text editor and set:

```
PUBLIC_BASE_URL=https://some-random-words.trycloudflare.com
META_REDIRECT_URI=https://some-random-words.trycloudflare.com/auth/facebook/callback
```

(using your actual URL from Step 3). Also fill in `META_APP_ID`,
`META_APP_SECRET`, and pick any random string for `META_VERIFY_TOKEN` —
write it down, you'll need it again in Step 6.

Save the file, then go back to **Terminal 1** and restart it:
- Press `Ctrl+C` to stop
- Run `npm run dev` again

(`.env` is only read when the server starts — editing it while the server is
already running does nothing until you restart.)

## Step 5 — Run the automatic checker (Terminal 3, or reuse Terminal 2 after Ctrl+C... actually open a 3rd)

Open a third terminal (cloudflared in Terminal 2 needs to keep running):

```powershell
cd path\to\lazychat-fullstack\backend
npm run check-webhook -- https://some-random-words.trycloudflare.com
```

(your actual tunnel URL from Step 3). This checks everything Meta will check
— backend running, tunnel forwarding correctly, verify token set, full
handshake working — and tells you exactly which one is broken if any.

**Do not continue until this prints "All checks passed!"** It will print the
exact Callback URL and Verify Token to paste into Meta.

## Step 6 — Now, and only now, open the Meta dashboard

Go to your Meta App → Messenger (or Instagram) → Settings → Webhooks →
Add Callback URL. Paste in **exactly** what Step 5 printed:

- **Callback URL**: `https://your-tunnel-url.trycloudflare.com/webhook`
- **Verify Token**: whatever you set in `.env`

Don't retype them by hand — copy-paste, to avoid typos. Click **Verify and
Save**. It should succeed immediately, since you already proved the
handshake works in Step 5.

Then subscribe to the `messages` and `messaging_postbacks` fields.

## If it still fails at Step 6

That means something changed between Step 5 and Step 6 — almost always:
- cloudflared restarted (new URL, old one now dead) → re-run from Step 3
- you edited `.env` again without restarting the backend → restart Terminal 1
- you pasted the URL with a typo or trailing slash → copy it fresh from
  Step 5's output, don't retype

Re-run `npm run check-webhook -- <url>` any time — it's safe to run
repeatedly and always reflects current reality.
