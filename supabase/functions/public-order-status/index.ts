import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

// Lets a Style Hub customer see the status of orders they placed from their
// phone. An order is only returned when both its order number and the
// customer phone number on the order match, so order numbers alone reveal
// nothing. Only the status, total and dates are returned.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const TEST_BUSINESS_ID = "11111111-1111-4111-8111-111111111111";
const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });
// Compare the last 10 digits so 0801 234 5678 and +234 801 234 5678 match.
const phoneKey = (value: unknown) => String(value ?? "").replace(/\D/g, "").slice(-10);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed." });

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return reply(500, { error: "Order status service is not configured." });

  try {
    const body = await req.json();
    if (body?.business_id !== TEST_BUSINESS_ID) {
      return reply(400, { error: "This endpoint is not configured for that store." });
    }
    const phone = phoneKey(body.customer_phone);
    if (phone.length < 7) return reply(400, { error: "A valid phone number is required." });
    const references = Array.isArray(body.references)
      ? [...new Set(body.references.map((r: unknown) => String(r ?? "").trim()).filter((r: string) => /^[A-Za-z0-9_-]{1,60}$/.test(r)))].slice(0, 30)
      : [];
    if (!references.length) return reply(200, { orders: [] });

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await admin.from("online_orders")
      .select("order_number,customer_phone,status,total,created_at,updated_at")
      .eq("business_id", TEST_BUSINESS_ID)
      .in("order_number", references);
    if (error) {
      console.error("order status lookup failed", error.message);
      return reply(503, { error: "Order status is temporarily unavailable." });
    }
    const orders = (data || [])
      .filter((o: any) => phoneKey(o.customer_phone) === phone)
      .map((o: any) => ({
        reference: o.order_number,
        status: String(o.status || "pending").toLowerCase(),
        total: Number(o.total) || 0,
        created_at: o.created_at,
        updated_at: o.updated_at || o.created_at,
      }));
    return reply(200, { orders });
  } catch (error) {
    console.error("order status request error", error);
    return reply(400, { error: "Invalid order status request." });
  }
});
