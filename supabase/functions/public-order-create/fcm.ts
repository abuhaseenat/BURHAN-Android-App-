// Firebase Cloud Messaging (HTTP v1) sender for BURHAN order alerts.
// Needs the Supabase secret FCM_SERVICE_ACCOUNT (the Firebase service-account JSON).
// Never throws: alerts are extra, an order must never fail because of them.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

type ServiceAccount = { project_id: string; client_email: string; private_key: string; token_uri?: string };
let cached: { token: string; exp: number } | null = null;

function account(): ServiceAccount | null {
  try {
    const raw = Deno.env.get("FCM_SERVICE_ACCOUNT");
    if (!raw) return null;
    const a = JSON.parse(raw);
    return a?.project_id && a?.client_email && a?.private_key ? a : null;
  } catch { return null; }
}
const b64url = (bytes: Uint8Array | string) => {
  const s = typeof bytes === "string" ? btoa(unescape(encodeURIComponent(bytes))) : btoa(String.fromCharCode(...bytes));
  return s.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
async function accessToken(a: ServiceAccount): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(JSON.stringify({
    iss: a.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: a.token_uri || "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600,
  }));
  const pem = a.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(head + "." + claim)));
  const r = await fetch(a.token_uri || "https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: head + "." + claim + "." + b64url(sig) }),
    signal: AbortSignal.timeout(8000),
  });
  const j = await r.json();
  if (!r.ok || !j.access_token) throw new Error("Google sign-in for alerts failed: " + (j.error_description || j.error || r.status));
  cached = { token: j.access_token, exp: Date.now() + (Number(j.expires_in) || 3600) * 1000 };
  return cached.token;
}

export type Alert = { title: string; body: string; route: string; tag?: string; data?: Record<string, string> };

// Send to the given device tokens. Tokens Google says are dead are removed.
export async function sendToTokens(admin: SupabaseClient, tokens: string[], alert: Alert) {
  const a = account();
  const result = { configured: !!a, sent: 0, failed: 0, removed: 0, errors: [] as string[] };
  if (!a || !tokens.length) return result;
  let bearer: string;
  try { bearer = await accessToken(a); } catch (e) { result.errors.push(String((e as Error).message || e)); result.failed = tokens.length; return result; }
  const dead: string[] = [];
  await Promise.all(tokens.map(async token => {
    try {
      const r = await fetch(`https://fcm.googleapis.com/v1/projects/${a.project_id}/messages:send`, {
        method: "POST", headers: { Authorization: "Bearer " + bearer, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({ message: {
          token,
          notification: { title: alert.title.slice(0, 100), body: alert.body.slice(0, 300) },
          data: { route: alert.route, ...(alert.data || {}) },
          android: { priority: "HIGH", ttl: "86400s", notification: {
            channel_id: "burhan-orders", sound: "default", tag: alert.tag || undefined,
            default_vibrate_timings: true, notification_priority: "PRIORITY_HIGH", visibility: "PRIVATE",
            icon: "ic_stat_burhan", color: "#E8650E",
          } },
        } }),
      });
      if (r.ok) { result.sent++; return; }
      const j = await r.json().catch(() => ({}));
      const code = String(j?.error?.details?.[0]?.errorCode || j?.error?.status || r.status);
      if (["UNREGISTERED", "NOT_FOUND", "SENDER_ID_MISMATCH"].includes(code) || r.status === 404) dead.push(token);
      result.failed++; result.errors.push(code);
    } catch (e) { result.failed++; result.errors.push(String((e as Error).message || e)); }
  }));
  if (dead.length) {
    const { error } = await admin.from("push_devices").delete().in("token", dead);
    if (!error) result.removed = dead.length;
  }
  return result;
}

// Phones of the owner and of active staff who may see online orders.
export async function orderTokens(admin: SupabaseClient, businessId: string): Promise<string[]> {
  const { data: members } = await admin.from("business_members").select("user_id,role,permissions,is_active").eq("business_id", businessId);
  const users = (members || []).filter((m: any) => m.is_active !== false &&
    (m.role === "owner" || m.permissions?.["orders.read"] === true)).map((m: any) => m.user_id);
  if (!users.length) return [];
  const { data } = await admin.from("push_devices").select("token").eq("business_id", businessId).in("user_id", users);
  return (data || []).map((d: any) => d.token);
}

const naira = (v: unknown) => "₦" + (Number(v) || 0).toLocaleString("en-NG", { maximumFractionDigits: 0 });

export async function alertNewOrder(admin: SupabaseClient, businessId: string, orderId: string) {
  try {
    const { data: o } = await admin.from("online_orders").select("id,order_number,customer_name,total").eq("id", orderId).eq("business_id", businessId).maybeSingle();
    if (!o) return;
    const { data: items } = await admin.from("online_order_items").select("quantity").eq("order_id", orderId);
    const count = (items || []).reduce((n: number, x: any) => n + (Number(x.quantity) || 0), 0);
    const tokens = await orderTokens(admin, businessId);
    const res = await sendToTokens(admin, tokens, {
      title: `New order ${o.order_number || ""} · ${naira(o.total)}`.trim(),
      body: `${o.customer_name || "A customer"} ordered ${count || "some"} item${count === 1 ? "" : "s"} on your website. Tap to open it.`,
      route: "orders", tag: "order-" + o.id, data: { order_id: String(o.id) },
    });
    console.log("order alert", JSON.stringify({ order: o.order_number, phones: tokens.length, ...res }));
  } catch (e) { console.error("order alert failed", e); }
}
