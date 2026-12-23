// "Send a test alert" from the app: sends one alert to the signed-in person's own phones.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { sendToTokens } from "./fcm.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const reply = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), { status, headers: cors });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed." });
  const url = Deno.env.get("SUPABASE_URL"), anon = Deno.env.get("SUPABASE_ANON_KEY"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return reply(500, { error: "Alert service is not configured." });
  const auth = req.headers.get("Authorization") || "";
  const userClient = createClient(url, anon, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: u, error: ue } = await userClient.auth.getUser();
  if (ue || !u?.user) return reply(401, { error: "Sign in first." });
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: rows } = await admin.from("push_devices").select("token").eq("user_id", u.user.id);
  const tokens = (rows || []).map((r: { token: string }) => r.token);
  if (!tokens.length) return reply(200, { configured: !!Deno.env.get("FCM_SERVICE_ACCOUNT"), phones: 0, sent: 0 });
  const res = await sendToTokens(admin, tokens, {
    title: "BURHAN test alert ✅",
    body: "Order alerts work on this phone. New website orders will ring like this.",
    route: "orders", tag: "burhan-test",
  });
  console.log("test alert", JSON.stringify({ phones: tokens.length, ...res }));
  return reply(200, { phones: tokens.length, ...res });
});
