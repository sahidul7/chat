import { Router } from "express";
import {
  exchangeCodeForUserToken,
  exchangeForLongLivedToken,
  getManagedPages,
  subscribePageToWebhooks,
} from "../services/metaGraph.js";
import { upsertConnectedPage } from "../db/index.js";
import { broadcast } from "../services/wsHub.js";

export const authRouter = Router();

const SCOPES = [
  "pages_show_list",
  "pages_messaging",
  "pages_manage_metadata",
  "instagram_basic",
  "instagram_manage_messages",
  "business_management",
].join(",");

/**
 * GET /auth/facebook
 * Step 0: send the merchant to Facebook's login dialog. This is what the
 * frontend's "Connect" button should redirect the browser to (full page
 * redirect, not a fetch — Meta's login dialog won't render in an iframe/XHR).
 */
authRouter.get("/auth/facebook", (req, res) => {
  const { META_APP_ID, META_REDIRECT_URI } = process.env;

  const url = new URL("https://www.facebook.com/v19.0/dialog/oauth");
  url.searchParams.set("client_id", META_APP_ID);
  url.searchParams.set("redirect_uri", META_REDIRECT_URI);
  url.searchParams.set("scope", SCOPES);
  url.searchParams.set("response_type", "code");
  // A random state value would normally be stored in a session/cookie here
  // and verified in the callback below, to prevent CSRF. Omitted for brevity
  // in this starter — add it before going to production.
  url.searchParams.set("state", "lazychat_connect");

  res.redirect(url.toString());
});

/**
 * GET /auth/facebook/callback
 * Step 1-4: Facebook redirects here with ?code=... after the merchant
 * approves. We exchange that for tokens, find their Pages, subscribe each
 * Page to webhooks, and store everything.
 */
authRouter.get("/auth/facebook/callback", async (req, res) => {
  const { code, error, error_description } = req.query;
  const { META_APP_ID, META_APP_SECRET, META_REDIRECT_URI, FRONTEND_URL } = process.env;

  if (error) {
    console.error("Facebook OAuth error:", error, error_description);
    return res.redirect(`${FRONTEND_URL}/connect?error=${encodeURIComponent(error_description || error)}`);
  }
  if (!code) {
    return res.status(400).send("Missing ?code from Facebook redirect.");
  }

  try {
    // 1. code -> short-lived user token
    const { access_token: shortLivedToken } = await exchangeCodeForUserToken({
      code,
      appId: META_APP_ID,
      appSecret: META_APP_SECRET,
      redirectUri: META_REDIRECT_URI,
    });

    // 2. short-lived -> long-lived user token
    const { access_token: longLivedUserToken } = await exchangeForLongLivedToken({
      shortLivedToken,
      appId: META_APP_ID,
      appSecret: META_APP_SECRET,
    });

    // 3. fetch every Page (and linked IG business account) this user manages
    const pages = await getManagedPages({ userAccessToken: longLivedUserToken });

    if (!pages.length) {
      return res.redirect(
        `${FRONTEND_URL}/connect?error=${encodeURIComponent(
          "No Facebook Pages found on this account. You need to be an admin of a Page to connect it."
        )}`
      );
    }

    // 4. subscribe + store each page. (A real onboarding UI would let the
    // merchant pick which Page if they manage several; here we connect all.)
    const connected = [];
    for (const page of pages) {
      await subscribePageToWebhooks({ pageId: page.id, pageAccessToken: page.access_token });

      upsertConnectedPage({
        pageId: page.id,
        pageName: page.name,
        pageAccessToken: page.access_token,
        igBusinessId: page.instagram_business_account?.id ?? null,
        igUsername: page.instagram_business_account?.username ?? null,
      });

      connected.push({
        pageId: page.id,
        pageName: page.name,
        igUsername: page.instagram_business_account?.username ?? null,
      });
    }

    broadcast("channels_connected", { pages: connected });

    res.redirect(`${FRONTEND_URL}/connect?connected=1`);
  } catch (err) {
    console.error("OAuth callback failed:", err);
    res.redirect(`${FRONTEND_URL}/connect?error=${encodeURIComponent(err.message)}`);
  }
});
