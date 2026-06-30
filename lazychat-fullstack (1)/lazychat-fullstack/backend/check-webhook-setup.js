/**
 * Run this AFTER your backend is running and your tunnel is up, BEFORE you
 * touch the Meta dashboard. It checks the three things that cause "callback
 * URL or verify token couldn't be validated" and tells you exactly which
 * one is broken, instead of you guessing with curl commands.
 *
 * Usage:
 *   node check-webhook-setup.js https://your-tunnel-url.trycloudflare.com
 */
import "dotenv/config";

const tunnelUrl = process.argv[2];

if (!tunnelUrl) {
  console.error("\n❌ Usage: node check-webhook-setup.js <your-tunnel-url>");
  console.error("   Example: node check-webhook-setup.js https://abc-123.trycloudflare.com\n");
  process.exit(1);
}

const base = tunnelUrl.replace(/\/$/, "");
let failed = false;

function pass(msg) { console.log(`✅ ${msg}`); }
function fail(msg) { console.log(`❌ ${msg}`); failed = true; }

async function main() {
  console.log(`\nChecking webhook setup against: ${base}\n`);

  // 1. Is the local backend even running?
  try {
    const res = await fetch("http://localhost:3001/health");
    if (res.ok) {
      pass("Backend is running on localhost:3001");
    } else {
      fail(`Backend responded but with status ${res.status} — check your server logs.`);
    }
  } catch {
    fail("Backend is NOT running on localhost:3001. Start it first: npm run dev");
    printSummaryAndExit();
    return;
  }

  // 2. Does the tunnel actually forward to the backend?
  try {
    const res = await fetch(`${base}/health`, { signal: AbortSignal.timeout(8000) });
    if (res.ok) {
      pass("Tunnel is correctly forwarding to your backend");
    } else {
      fail(`Tunnel reached something, but got status ${res.status}. Is the tunnel pointed at port 3001?`);
    }
  } catch (err) {
    fail(`Could not reach ${base}/health through the tunnel (${err.message}). Is the tunnel still running? Did the URL change since you started it?`);
    printSummaryAndExit();
    return;
  }

  // 3. Does META_VERIFY_TOKEN exist in .env?
  const token = process.env.META_VERIFY_TOKEN;
  if (!token || token === "choose_a_long_random_string") {
    fail("META_VERIFY_TOKEN is not set in your .env (still has the placeholder value). Set it to any random string.");
    printSummaryAndExit();
    return;
  }
  pass("META_VERIFY_TOKEN is set in .env");

  // 4. Does the webhook verify handshake work end to end through the tunnel?
  try {
    const challenge = "check_" + Math.random().toString(36).slice(2, 8);
    const url = `${base}/webhook?hub.mode=subscribe&hub.verify_token=${encodeURIComponent(token)}&hub.challenge=${challenge}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const body = await res.text();
    if (res.ok && body === challenge) {
      pass("Webhook verify handshake works correctly through the tunnel");
    } else if (res.status === 403) {
      fail("Webhook responded 403 — your META_VERIFY_TOKEN doesn't match what's being sent. (This script uses your .env value, so if you've typed a DIFFERENT token into the Meta dashboard, make them match exactly.)");
    } else {
      fail(`Webhook responded unexpectedly (status ${res.status}, body: "${body}"). Check your server logs.`);
    }
  } catch (err) {
    fail(`Request to ${base}/webhook failed (${err.message}).`);
  }

  printSummaryAndExit();
}

function printSummaryAndExit() {
  console.log("");
  if (failed) {
    console.log("Fix the ❌ items above, then re-run this script before touching the Meta dashboard.\n");
    process.exit(1);
  } else {
    console.log("All checks passed! Now go to the Meta dashboard and enter EXACTLY:");
    console.log(`  Callback URL:  ${base}/webhook`);
    console.log(`  Verify Token:  ${process.env.META_VERIFY_TOKEN}`);
    console.log("\n(Copy-paste these — don't retype them.)\n");
    process.exit(0);
  }
}

main();
