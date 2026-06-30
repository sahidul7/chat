import { useState, useEffect, useRef } from "react";
import { startFacebookConnect, getChannels, getMessages, getThread, sendReply, connectRealtime } from "./api.js";

// ─── Palette ────────────────────────────────────────────────────────────────
// Deep navy bg, electric indigo accent, soft lavender surface,
// warm white text, coral for alerts — feels like a modern fintech/SaaS tool
const C = {
  bg: "#0D0F1A",
  surface: "#161827",
  card: "#1E2138",
  border: "#2A2D4A",
  accent: "#5B6FFF",
  accentLight: "#7B8FFF",
  accentGlow: "rgba(91,111,255,0.18)",
  coral: "#FF6B6B",
  green: "#3DDC84",
  greenDim: "rgba(61,220,132,0.15)",
  text: "#F0F2FF",
  muted: "#7B7F9E",
  fb: "#1877F2",
  ig: "linear-gradient(135deg,#F58529,#DD2A7B,#8134AF,#515BD4)",
};

// ─── Components ───────────────────────────────────────────────────────────────

function Dot({ color, pulse }) {
  return (
    <span style={{
      display: "inline-block", width: 8, height: 8, borderRadius: "50%",
      background: color, flexShrink: 0,
      boxShadow: pulse ? `0 0 0 3px ${color}33` : "none",
      animation: pulse ? "pulseRing 1.6s ease infinite" : "none",
    }} />
  );
}

function Badge({ count }) {
  if (!count) return null;
  return (
    <span style={{
      background: C.coral, color: "#fff", fontSize: 10, fontWeight: 700,
      borderRadius: 99, padding: "1px 6px", lineHeight: "16px",
      minWidth: 16, textAlign: "center",
    }}>{count}</span>
  );
}

function Avatar({ initials, size = 36, channel }) {
  const grad = channel === "instagram" ? C.ig : channel === "facebook" ? C.fb : C.accent;
  const isGrad = typeof grad === "string" && grad.startsWith("linear");
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%",
      background: isGrad ? grad : grad,
      display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: size * 0.33, fontWeight: 700, color: "#fff",
      flexShrink: 0, fontFamily: "system-ui",
    }}>{initials}</div>
  );
}

// ─── Step 1: Landing ─────────────────────────────────────────────────────────
function Landing({ onGetStarted }) {
  return (
    <div style={{
      minHeight: "100vh", background: C.bg, display: "flex",
      flexDirection: "column", alignItems: "center", justifyContent: "center",
      padding: "40px 20px", position: "relative", overflow: "hidden",
    }}>
      {/* Ambient glow */}
      <div style={{
        position: "absolute", top: "20%", left: "50%", transform: "translateX(-50%)",
        width: 600, height: 300,
        background: "radial-gradient(ellipse, rgba(91,111,255,0.12) 0%, transparent 70%)",
        pointerEvents: "none",
      }} />

      {/* Logo */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 48 }}>
        <div style={{
          width: 40, height: 40, borderRadius: 10, background: C.accent,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 20,
        }}>💬</div>
        <span style={{ fontSize: 22, fontWeight: 800, color: C.text, letterSpacing: -0.5 }}>
          Lazy<span style={{ color: C.accentLight }}>Chat</span>
        </span>
      </div>

      {/* Hero */}
      <div style={{ textAlign: "center", maxWidth: 560, position: "relative" }}>
        <div style={{
          display: "inline-block", background: C.accentGlow, border: `1px solid ${C.accent}44`,
          borderRadius: 99, padding: "4px 14px", fontSize: 12, color: C.accentLight,
          fontWeight: 600, marginBottom: 20, letterSpacing: 0.5,
        }}>
          ⚡ AI-Powered Social Commerce Inbox
        </div>

        <h1 style={{
          fontSize: "clamp(32px,5vw,52px)", fontWeight: 900, color: C.text,
          lineHeight: 1.1, margin: "0 0 20px", letterSpacing: -1.5,
        }}>
          All your customer<br />
          <span style={{ color: C.accentLight }}>messages. One place.</span>
        </h1>

        <p style={{
          color: C.muted, fontSize: 17, lineHeight: 1.6, margin: "0 0 40px",
        }}>
          Connect your Facebook Page and Instagram account in seconds.
          AI handles customer replies instantly — in English and Bangla.
        </p>

        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
          <button onClick={onGetStarted} style={{
            background: C.accent, color: "#fff", border: "none", borderRadius: 12,
            padding: "14px 32px", fontSize: 16, fontWeight: 700, cursor: "pointer",
            boxShadow: `0 0 24px ${C.accentGlow}`,
            transition: "transform 0.15s, box-shadow 0.15s",
          }}
            onMouseEnter={e => { e.target.style.transform = "translateY(-2px)"; e.target.style.boxShadow = `0 4px 32px rgba(91,111,255,0.4)`; }}
            onMouseLeave={e => { e.target.style.transform = ""; e.target.style.boxShadow = `0 0 24px ${C.accentGlow}`; }}
          >
            Get Started Free →
          </button>
          <button onClick={onGetStarted} style={{
            background: "transparent", color: C.text, border: `1px solid ${C.border}`,
            borderRadius: 12, padding: "14px 28px", fontSize: 16, fontWeight: 600,
            cursor: "pointer",
          }}>
            Log In
          </button>
        </div>

        {/* Social proof pills */}
        <div style={{ display: "flex", gap: 16, justifyContent: "center", marginTop: 40, flexWrap: "wrap" }}>
          {["Facebook Messenger", "Instagram DMs", "WhatsApp"].map(ch => (
            <span key={ch} style={{
              background: C.surface, border: `1px solid ${C.border}`, borderRadius: 99,
              padding: "6px 14px", fontSize: 12, color: C.muted, fontWeight: 500,
            }}>✓ {ch}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Step 2: Auth (simulated) ─────────────────────────────────────────────────
function Auth({ onLogin }) {
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const handle = () => {
    if (!email || !pass) { setErr("Please fill in both fields."); return; }
    setLoading(true); setErr("");
    setTimeout(() => { setLoading(false); onLogin(); }, 1400);
  };

  const inp = (placeholder, type, val, set) => (
    <input
      type={type} placeholder={placeholder} value={val}
      onChange={e => set(e.target.value)}
      style={{
        width: "100%", padding: "12px 16px", background: C.card,
        border: `1px solid ${C.border}`, borderRadius: 10, color: C.text,
        fontSize: 14, outline: "none", boxSizing: "border-box",
        fontFamily: "inherit",
      }}
    />
  );

  return (
    <div style={{
      minHeight: "100vh", background: C.bg, display: "flex",
      alignItems: "center", justifyContent: "center", padding: 20,
    }}>
      <div style={{
        background: C.surface, border: `1px solid ${C.border}`, borderRadius: 20,
        padding: "40px 36px", width: "100%", maxWidth: 420,
        boxShadow: "0 20px 60px rgba(0,0,0,0.4)",
      }}>
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>💬</div>
          <h2 style={{ color: C.text, margin: 0, fontSize: 22, fontWeight: 800 }}>Welcome back</h2>
          <p style={{ color: C.muted, margin: "6px 0 0", fontSize: 14 }}>Log in to your LazyChat workspace</p>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {inp("Email address", "email", email, setEmail)}
          {inp("Password", "password", pass, setPass)}
          {err && <p style={{ color: C.coral, fontSize: 13, margin: 0 }}>{err}</p>}
          <button onClick={handle} disabled={loading} style={{
            background: loading ? C.border : C.accent, color: "#fff", border: "none",
            borderRadius: 10, padding: "13px", fontSize: 15, fontWeight: 700,
            cursor: loading ? "default" : "pointer", marginTop: 4,
          }}>
            {loading ? "Signing in…" : "Sign In"}
          </button>
        </div>

        <p style={{ textAlign: "center", color: C.muted, fontSize: 13, marginTop: 20 }}>
          Don't have an account?{" "}
          <span style={{ color: C.accentLight, cursor: "pointer" }} onClick={onLogin}>
            Sign up free
          </span>
        </p>
      </div>
    </div>
  );
}

// ─── Step 3: Connect Channels ─────────────────────────────────────────────────
function ConnectChannels({ onConnected }) {
  const [channels, setChannels] = useState([]);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState(null);
  const [backendDown, setBackendDown] = useState(false);

  // If we just landed back from the OAuth redirect, the URL carries
  // ?connected=1 or ?error=... — read and clear it.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("connected")) setConnecting(false);
    if (params.get("error")) setError(params.get("error"));
    if (params.toString()) {
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  // Poll the backend for connected pages — covers both the initial load and
  // right after the OAuth redirect lands back here.
  useEffect(() => {
    let cancelled = false;
    let timer;

    async function poll() {
      try {
        const data = await getChannels();
        if (cancelled) return;
        setChannels(data);
        setBackendDown(false);
        if (data.length > 0) setConnecting(false);
      } catch {
        if (!cancelled) setBackendDown(true);
      }
      timer = setTimeout(poll, 2500);
    }
    poll();

    return () => { cancelled = true; clearTimeout(timer); };
  }, []);

  const handleConnect = () => {
    setError(null);
    setConnecting(true);
    startFacebookConnect(); // full-page redirect to Facebook's login dialog
  };

  const fbConnected = channels.length > 0;
  const igConnected = channels.some((c) => c.igUsername);

  return (
    <div style={{
      minHeight: "100vh", background: C.bg, display: "flex",
      flexDirection: "column", alignItems: "center", padding: "60px 20px",
    }}>
      <div style={{ width: "100%", maxWidth: 560 }}>
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <div style={{ fontSize: 12, color: C.muted, letterSpacing: 1, marginBottom: 12, textTransform: "uppercase" }}>
            Step 1 of 1
          </div>
          <h2 style={{ color: C.text, fontSize: 26, fontWeight: 800, margin: "0 0 8px" }}>
            Connect your channels
          </h2>
          <p style={{ color: C.muted, fontSize: 15, margin: 0 }}>
            One click to connect with Facebook. Messages start flowing instantly.
          </p>
        </div>

        {backendDown && (
          <div style={{
            background: "rgba(255,107,107,0.1)", border: `1px solid ${C.coral}55`,
            borderRadius: 12, padding: "14px 16px", marginBottom: 20,
            color: C.coral, fontSize: 13,
          }}>
            Can't reach the LazyChat backend at the configured API URL. Make sure
            it's running (<code>npm run dev</code> in <code>lazychat-backend</code>)
            and reachable from this browser.
          </div>
        )}

        {error && (
          <div style={{
            background: "rgba(255,107,107,0.1)", border: `1px solid ${C.coral}55`,
            borderRadius: 12, padding: "14px 16px", marginBottom: 20,
            color: C.coral, fontSize: 13,
          }}>
            {error}
          </div>
        )}

        {/* Single connect card — one Facebook OAuth grants both Page (Messenger)
            and any linked Instagram Business account in the same flow. */}
        <div style={{
          background: C.surface, border: `1px solid ${fbConnected ? C.green + "55" : C.border}`,
          borderRadius: 16, padding: "24px 26px",
          boxShadow: fbConnected ? `0 0 20px ${C.green}22` : "none",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 16 }}>
            <div style={{
              width: 48, height: 48, borderRadius: 12, background: C.fb,
              display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22,
            }}>📘</div>
            <div>
              <div style={{ color: C.text, fontWeight: 700, fontSize: 15 }}>Facebook Page + Instagram</div>
              <div style={{ color: C.muted, fontSize: 13 }}>Connect with Meta Business Login</div>
            </div>
          </div>

          <button
            onClick={handleConnect}
            disabled={connecting || fbConnected}
            style={{
              width: "100%", padding: "12px", borderRadius: 10, fontSize: 14, fontWeight: 700,
              cursor: connecting || fbConnected ? "default" : "pointer",
              background: fbConnected ? C.green + "22" : connecting ? C.accent + "33" : C.fb,
              color: fbConnected ? C.green : "#fff",
              border: fbConnected ? `1px solid ${C.green}` : "none",
            }}
          >
            {fbConnected ? "✓ Connected" : connecting ? "Waiting for Facebook…" : "Connect with Facebook"}
          </button>

          {channels.map((ch) => (
            <div key={ch.pageId} style={{
              marginTop: 14, paddingTop: 14, borderTop: `1px solid ${C.border}`,
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Dot color={C.green} pulse />
                <span style={{ fontSize: 13, color: C.text, fontWeight: 600 }}>{ch.pageName}</span>
              </div>
              <div style={{ fontSize: 12, color: C.muted, marginTop: 2, marginLeft: 15 }}>
                Messenger live{ch.igUsername ? ` · Instagram @${ch.igUsername} live` : ""}
              </div>
            </div>
          ))}

          {!fbConnected && (
            <div style={{ color: C.muted, fontSize: 12, marginTop: 12 }}>
              Receive Messenger DMs, Page comments, Instagram DMs, and story replies — all in one inbox.
            </div>
          )}
        </div>

        {fbConnected && (
          <button onClick={onConnected} style={{
            width: "100%", marginTop: 28, padding: "15px",
            background: C.green, color: "#0A1A12", border: "none",
            borderRadius: 12, fontSize: 16, fontWeight: 800, cursor: "pointer",
            animation: "fadeInUp 0.4s ease",
          }}>
            Open Inbox → Messages Arriving
          </button>
        )}
      </div>
    </div>
  );
}

function ChannelCard({ icon, name, handle, color, status, onConnect, desc, gradient }) {
  const stateMap = {
    idle: { label: "Connect", bg: "transparent", textColor: "#fff", border: `1px solid ${color}` },
    connecting: { label: "Connecting…", bg: color + "33", textColor: color, border: `1px solid ${color}` },
    connected: { label: "✓ Connected", bg: color + "22", textColor: color, border: `1px solid ${color}` },
  };
  const s = stateMap[status];

  return (
    <div style={{
      background: C.surface, border: `1px solid ${status === "connected" ? color + "55" : C.border}`,
      borderRadius: 16, padding: "20px 22px",
      boxShadow: status === "connected" ? `0 0 20px ${color}22` : "none",
      transition: "border-color 0.3s, box-shadow 0.3s",
    }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{
            width: 48, height: 48, borderRadius: 12,
            background: gradient ? "linear-gradient(135deg,#F58529,#DD2A7B,#8134AF)" : color,
            display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22,
          }}>{icon}</div>
          <div>
            <div style={{ color: C.text, fontWeight: 700, fontSize: 15 }}>{name}</div>
            <div style={{ color: C.muted, fontSize: 13 }}>{handle}</div>
          </div>
        </div>
        <button
          onClick={onConnect}
          disabled={status !== "idle"}
          style={{
            padding: "8px 18px", borderRadius: 8, fontSize: 13, fontWeight: 700,
            cursor: status === "idle" ? "pointer" : "default",
            background: s.bg, color: s.textColor, border: s.border, whiteSpace: "nowrap",
            transition: "all 0.2s",
          }}
        >{s.label}</button>
      </div>
      <div style={{ color: C.muted, fontSize: 12, marginTop: 12 }}>{desc}</div>
      {status === "connected" && (
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 10 }}>
          <Dot color={C.green} pulse />
          <span style={{ fontSize: 12, color: C.green, fontWeight: 600 }}>Webhook active — real-time messages enabled</span>
        </div>
      )}
    </div>
  );
}

// ─── Step 4: Main Inbox ───────────────────────────────────────────────────────
// Groups flat backend messages (one row per inbound/outbound message) into
// per-customer conversation threads the sidebar can list.
function groupIntoThreads(messages, channels) {
  const byKey = new Map();
  for (const m of messages) {
    const key = `${m.page_id}:${m.sender_psid}`;
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(m);
  }
  const channelByPageId = new Map(channels.map((c) => [c.pageId, c]));

  const threads = [];
  for (const [key, msgs] of byKey) {
    msgs.sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
    const last = msgs[msgs.length - 1];
    const lastInbound = [...msgs].reverse().find((m) => m.direction === "inbound");
    const ch = channelByPageId.get(last.page_id);
    threads.push({
      key,
      pageId: last.page_id,
      senderPsid: last.sender_psid,
      platform: last.platform,
      sender: last.sender_name || (last.platform === "instagram" ? "Instagram user" : "Facebook user"),
      avatar: (last.sender_name || last.sender_psid).slice(0, 2).toUpperCase(),
      text: last.text,
      time: timeAgo(last.created_at),
      unread: Boolean(lastInbound) && lastInbound === last,
      pageName: ch?.pageName,
      messages: msgs,
    });
  }
  threads.sort((a, b) => (a.messages.at(-1).created_at < b.messages.at(-1).created_at ? 1 : -1));
  return threads;
}

function timeAgo(iso) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function Inbox() {
  const [channels, setChannels] = useState([]);
  const [threads, setThreads] = useState([]);
  const [selectedKey, setSelectedKey] = useState(null);
  const [reply, setReply] = useState("");
  const [filter, setFilter] = useState("all");
  const [newMsgAlert, setNewMsgAlert] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const chatRef = useRef(null);

  // Initial load: which channels are connected, and message history.
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [ch, msgs] = await Promise.all([getChannels(), getMessages({ limit: 200 })]);
        if (cancelled) return;
        setChannels(ch);
        const grouped = groupIntoThreads(msgs, ch);
        setThreads(grouped);
        if (grouped.length > 0) setSelectedKey((k) => k ?? grouped[0].key);
        setLoadError(null);
      } catch (err) {
        if (!cancelled) setLoadError(err.message);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  // Live updates: every new_message pushed over WebSocket gets merged into
  // the right thread instantly — this is the real-time onboarding piece.
  useEffect(() => {
    const close = connectRealtime((evt) => {
      if (evt.type !== "new_message") return;
      const m = evt.payload;
      setThreads((prev) => {
        const key = `${m.page_id}:${m.sender_psid}`;
        const next = [...prev];
        const idx = next.findIndex((t) => t.key === key);
        if (idx >= 0) {
          const t = next[idx];
          const messages = [...t.messages, m];
          next[idx] = {
            ...t,
            messages,
            text: m.text,
            time: "just now",
            unread: m.direction === "inbound",
          };
        } else {
          next.unshift({
            key,
            pageId: m.page_id,
            senderPsid: m.sender_psid,
            platform: m.platform,
            sender: m.sender_name || (m.platform === "instagram" ? "Instagram user" : "Facebook user"),
            avatar: (m.sender_name || m.sender_psid).slice(0, 2).toUpperCase(),
            text: m.text,
            time: "just now",
            unread: m.direction === "inbound",
            pageName: m.pageName,
            messages: [m],
          });
        }
        return next;
      });
      if (m.direction === "inbound") {
        setNewMsgAlert(m);
        setTimeout(() => setNewMsgAlert(null), 3500);
      }
    });
    return close;
  }, []);

  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }, [selectedKey, threads]);

  const selected = threads.find((t) => t.key === selectedKey) || null;

  const send = async () => {
    if (!reply.trim() || !selected) return;
    const text = reply;
    setReply("");
    try {
      // sendReply hits the real Send API; the resulting outbound message
      // comes back over the WebSocket broadcast and lands in the thread
      // the same way an inbound one would — no separate optimistic-update
      // path needed.
      await sendReply({
        pageId: selected.pageId,
        senderPsid: selected.senderPsid,
        platform: selected.platform,
        text,
      });
    } catch (err) {
      setLoadError(err.message);
    }
  };

  const markRead = (key) => {
    setSelectedKey(key);
    setThreads((prev) => prev.map((t) => (t.key === key ? { ...t, unread: false } : t)));
  };

  const filtered = threads.filter((t) => filter === "all" || t.platform === filter);
  const unread = threads.filter((t) => t.unread).length;
  const liveChannelCount = channels.length + channels.filter((c) => c.igUsername).length;

  return (
    <div style={{
      minHeight: "100vh", background: C.bg, display: "flex",
      flexDirection: "column", fontFamily: "system-ui, -apple-system, sans-serif",
    }}>
      {/* Top bar */}
      <div style={{
        background: C.surface, borderBottom: `1px solid ${C.border}`,
        padding: "0 24px", height: 56,
        display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 18, fontWeight: 800, color: C.text }}>💬 LazyChat</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Dot color={C.green} pulse />
          <span style={{ color: C.green, fontSize: 12, fontWeight: 600 }}>{liveChannelCount} channel{liveChannelCount === 1 ? "" : "s"} live</span>
        </div>
      </div>

      <div style={{ display: "flex", flex: 1, overflow: "hidden", minHeight: 0 }}>
        {/* Sidebar */}
        <div style={{
          width: 320, background: C.surface, borderRight: `1px solid ${C.border}`,
          display: "flex", flexDirection: "column", flexShrink: 0,
        }}>
          {/* Filters */}
          <div style={{ padding: "16px 16px 10px", borderBottom: `1px solid ${C.border}` }}>
            <div style={{ display: "flex", gap: 6 }}>
              {[["all", "All"], ["facebook", "FB"], ["instagram", "IG"]].map(([val, lab]) => (
                <button key={val} onClick={() => setFilter(val)} style={{
                  flex: 1, padding: "7px", borderRadius: 8, border: "none",
                  background: filter === val ? C.accent : C.card,
                  color: filter === val ? "#fff" : C.muted,
                  fontSize: 12, fontWeight: 700, cursor: "pointer",
                }}>{lab}</button>
              ))}
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 12, paddingLeft: 2 }}>
              <span style={{ fontSize: 12, color: C.muted }}>Messages</span>
              <Badge count={unread} />
            </div>
          </div>

          {/* Message list */}
          <div style={{ overflowY: "auto", flex: 1 }}>
            {filtered.length === 0 && (
              <div style={{ padding: "32px 16px", textAlign: "center", color: C.muted, fontSize: 13 }}>
                {threads.length === 0
                  ? "No messages yet. Send a message to your connected Page or Instagram account to see it appear here in real time."
                  : "No messages in this filter."}
              </div>
            )}
            {filtered.map(t => (
              <div key={t.key} onClick={() => markRead(t.key)}
                style={{
                  padding: "14px 16px", cursor: "pointer", borderBottom: `1px solid ${C.border}`,
                  background: selected?.key === t.key ? C.accentGlow : "transparent",
                  borderLeft: selected?.key === t.key ? `3px solid ${C.accent}` : "3px solid transparent",
                  transition: "background 0.15s",
                }}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                  <Avatar initials={t.avatar} size={36} channel={t.platform} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontWeight: t.unread ? 700 : 500, color: C.text, fontSize: 13, truncate: true }}>{t.sender}</span>
                      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        <span style={{ fontSize: 10, color: C.muted }}>{t.time}</span>
                        {t.unread && <div style={{ width: 7, height: 7, borderRadius: "50%", background: C.accent }} />}
                      </div>
                    </div>
                    <div style={{
                      fontSize: 12, color: C.muted, marginTop: 2,
                      overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis",
                    }}>{t.text}</div>
                    <div style={{ marginTop: 4 }}>
                      <span style={{
                        fontSize: 10, fontWeight: 600,
                        color: t.platform === "facebook" ? C.fb : "#DD2A7B",
                        background: t.platform === "facebook" ? "#1877F211" : "#DD2A7B11",
                        borderRadius: 4, padding: "1px 6px",
                      }}>{t.platform === "facebook" ? "FB" : "IG"}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Chat window */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
          {selected ? (
            <>
              {/* Chat header */}
              <div style={{
                padding: "12px 24px", borderBottom: `1px solid ${C.border}`,
                background: C.surface, display: "flex", alignItems: "center", gap: 12,
              }}>
                <Avatar initials={selected.avatar} size={40} channel={selected.platform} />
                <div>
                  <div style={{ color: C.text, fontWeight: 700 }}>{selected.sender}</div>
                  <div style={{ fontSize: 12, color: C.muted }}>via {selected.platform === "facebook" ? "Facebook Messenger" : "Instagram DM"}</div>
                </div>
                <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
                  <Dot color={C.green} pulse />
                  <span style={{ fontSize: 12, color: C.green }}>Live</span>
                </div>
              </div>

              {/* Messages */}
              <div ref={chatRef} style={{
                flex: 1, overflowY: "auto", padding: "24px",
                display: "flex", flexDirection: "column", gap: 16,
              }}>
                {selected.messages.map((m) => (
                  <div key={m.id} style={{
                    display: "flex",
                    justifyContent: m.direction === "inbound" ? "flex-start" : "flex-end",
                    gap: 10, alignItems: "flex-end",
                  }}>
                    {m.direction === "inbound" && <Avatar initials={selected.avatar} size={28} channel={selected.platform} />}
                    <div style={{
                      maxWidth: "65%", padding: "10px 14px", borderRadius: 16,
                      background: m.direction === "inbound" ? C.card : "#2a4d3a",
                      color: C.text, fontSize: 14, lineHeight: 1.5,
                    }}>
                      {m.direction === "outbound" && <div style={{ fontSize: 10, color: C.green, fontWeight: 700, marginBottom: 4 }}>👤 YOU</div>}
                      {m.text}
                      <div style={{ fontSize: 10, color: C.muted, marginTop: 4, textAlign: "right" }}>{timeAgo(m.created_at)}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Reply box */}
              <div style={{
                padding: "16px 24px", borderTop: `1px solid ${C.border}`,
                background: C.surface, display: "flex", flexDirection: "column", gap: 8,
              }}>
                {loadError && (
                  <div style={{ color: C.coral, fontSize: 12 }}>{loadError}</div>
                )}
                <div style={{ display: "flex", gap: 10 }}>
                  <input
                    value={reply} onChange={e => setReply(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && send()}
                    placeholder="Type a reply…"
                    style={{
                      flex: 1, background: C.card, border: `1px solid ${C.border}`,
                      borderRadius: 10, padding: "11px 16px", color: C.text, fontSize: 14,
                      outline: "none", fontFamily: "inherit",
                    }}
                  />
                  <button onClick={send} style={{
                    background: C.accent, color: "#fff", border: "none",
                    borderRadius: 10, padding: "11px 20px", fontWeight: 700,
                    fontSize: 14, cursor: "pointer",
                  }}>Send</button>
                </div>
              </div>
            </>
          ) : (
            <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", color: C.muted, textAlign: "center", padding: 24 }}>
              {threads.length === 0
                ? "Waiting for your first customer message…"
                : "Select a conversation"}
            </div>
          )}
        </div>

        {/* Right panel: live stats */}
        <div style={{
          width: 240, background: C.surface, borderLeft: `1px solid ${C.border}`,
          padding: 20, display: "flex", flexDirection: "column", gap: 16,
          flexShrink: 0,
        }}>
          <div style={{ color: C.text, fontWeight: 700, fontSize: 13 }}>Live overview</div>
          {[
            { label: "Conversations", value: threads.length, color: C.accentLight },
            { label: "Unread", value: unread, color: C.coral },
            { label: "Messages total", value: threads.reduce((n, t) => n + t.messages.length, 0), color: C.accentLight },
          ].map(s => (
            <div key={s.label} style={{
              background: C.card, border: `1px solid ${C.border}`, borderRadius: 10,
              padding: "12px 14px",
            }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: s.color }}>{s.value}</div>
              <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{s.label}</div>
            </div>
          ))}

          <div style={{ marginTop: 8 }}>
            <div style={{ fontSize: 11, color: C.muted, marginBottom: 10, fontWeight: 600, letterSpacing: 0.5, textTransform: "uppercase" }}>Channels</div>
            {channels.length === 0 && (
              <div style={{ fontSize: 12, color: C.muted }}>None connected</div>
            )}
            {channels.map(c => (
              <div key={c.pageId} style={{ marginBottom: 10 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Dot color={C.green} pulse />
                  <span style={{ fontSize: 12, color: C.text }}>📘 {c.pageName}</span>
                </div>
                {c.igUsername && (
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4, marginLeft: 15 }}>
                    <Dot color={C.green} pulse />
                    <span style={{ fontSize: 12, color: C.text }}>📸 @{c.igUsername}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Real-time alert toast */}
      {newMsgAlert && (
        <div style={{
          position: "fixed", bottom: 28, right: 28,
          background: C.card, border: `1px solid ${C.accent}55`,
          borderRadius: 14, padding: "14px 18px", maxWidth: 300,
          boxShadow: `0 8px 30px rgba(0,0,0,0.4), 0 0 0 1px ${C.accent}33`,
          animation: "slideIn 0.3s ease",
          zIndex: 1000,
        }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
            <Avatar initials={(newMsgAlert.sender_name || newMsgAlert.sender_psid).slice(0, 2).toUpperCase()} size={32} channel={newMsgAlert.platform} />
            <div>
              <div style={{ fontSize: 11, color: C.accentLight, fontWeight: 700, marginBottom: 2 }}>
                ⚡ New message via {newMsgAlert.platform === "facebook" ? "Facebook" : "Instagram"}
              </div>
              <div style={{ color: C.text, fontSize: 13, fontWeight: 600 }}>{newMsgAlert.sender_name || "New customer"}</div>
              <div style={{ color: C.muted, fontSize: 12 }}>{newMsgAlert.text}</div>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes pulseRing { 0%,100%{opacity:1} 50%{opacity:0.4} }
        @keyframes fadeInUp { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:none} }
        @keyframes slideIn { from{opacity:0;transform:translateX(20px)} to{opacity:1;transform:none} }
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #2A2D4A; border-radius: 99px; }
      `}</style>
    </div>
  );
}

// ─── App root ──────────────────────────────────────────────────────────────────
export default function App() {
  const [step, setStep] = useState("landing"); // landing | auth | connect | inbox

  return (
    <>
      {step === "landing" && <Landing onGetStarted={() => setStep("auth")} />}
      {step === "auth" && <Auth onLogin={() => setStep("connect")} />}
      {step === "connect" && <ConnectChannels onConnected={() => setStep("inbox")} />}
      {step === "inbox" && <Inbox />}
    </>
  );
}
