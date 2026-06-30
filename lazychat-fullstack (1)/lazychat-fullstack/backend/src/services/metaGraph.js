import fetch from "node-fetch";

const GRAPH_VERSION = "v19.0";
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

/**
 * Step 1 of OAuth: exchange the ?code= Facebook redirected back with for a
 * short-lived user access token.
 */
export async function exchangeCodeForUserToken({ code, appId, appSecret, redirectUri }) {
  const url = new URL(`${GRAPH_BASE}/oauth/access_token`);
  url.searchParams.set("client_id", appId);
  url.searchParams.set("client_secret", appSecret);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("code", code);

  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok) throw new GraphApiError("Failed to exchange code for user token", data);
  return data; // { access_token, token_type, expires_in }
}

/**
 * Step 2: exchange the short-lived user token for a long-lived one (~60 days).
 * Long-lived user tokens let you mint Page tokens that effectively never expire
 * (they're refreshed implicitly as long as the user re-auths periodically).
 */
export async function exchangeForLongLivedToken({ shortLivedToken, appId, appSecret }) {
  const url = new URL(`${GRAPH_BASE}/oauth/access_token`);
  url.searchParams.set("grant_type", "fb_exchange_token");
  url.searchParams.set("client_id", appId);
  url.searchParams.set("client_secret", appSecret);
  url.searchParams.set("fb_exchange_token", shortLivedToken);

  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok) throw new GraphApiError("Failed to exchange for long-lived token", data);
  return data; // { access_token, token_type, expires_in }
}

/**
 * Step 3: list the Facebook Pages this user manages, with a Page access
 * token for each — this is what actually lets you send/receive messages
 * on behalf of the Page.
 */
export async function getManagedPages({ userAccessToken }) {
  const url = new URL(`${GRAPH_BASE}/me/accounts`);
  url.searchParams.set("access_token", userAccessToken);
  url.searchParams.set("fields", "id,name,access_token,instagram_business_account{id,username}");

  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok) throw new GraphApiError("Failed to fetch managed pages", data);
  return data.data; // [{ id, name, access_token, instagram_business_account? }]
}

/**
 * Subscribes the app to a Page's webhook events (messages, messaging_postbacks).
 * Required once per Page after connecting — without this, Meta won't call your
 * webhook even if it's verified.
 */
export async function subscribePageToWebhooks({ pageId, pageAccessToken }) {
  const url = new URL(`${GRAPH_BASE}/${pageId}/subscribed_apps`);
  url.searchParams.set("subscribed_fields", "messages,messaging_postbacks,message_deliveries");
  url.searchParams.set("access_token", pageAccessToken);

  const res = await fetch(url, { method: "POST" });
  const data = await res.json();
  if (!res.ok) throw new GraphApiError("Failed to subscribe page to webhooks", data);
  return data; // { success: true }
}

/**
 * Sends a text message back to a customer via Messenger (Facebook) using
 * the Send API. The same endpoint shape works for Instagram messaging too,
 * called against the IG-connected Page token.
 */
export async function sendMessengerText({ pageAccessToken, recipientPsid, text }) {
  const url = new URL(`${GRAPH_BASE}/me/messages`);
  url.searchParams.set("access_token", pageAccessToken);

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      recipient: { id: recipientPsid },
      message: { text },
      messaging_type: "RESPONSE",
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new GraphApiError("Failed to send Messenger text", data);
  return data;
}

/** Instagram DMs use the same Send API shape, scoped to the IG-linked page token. */
export async function sendInstagramText({ pageAccessToken, recipientIgsid, text }) {
  return sendMessengerText({ pageAccessToken, recipientPsid: recipientIgsid, text });
}

export class GraphApiError extends Error {
  constructor(message, graphResponse) {
    super(`${message}: ${JSON.stringify(graphResponse?.error ?? graphResponse)}`);
    this.name = "GraphApiError";
    this.graphResponse = graphResponse;
  }
}
