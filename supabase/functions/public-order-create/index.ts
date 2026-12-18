import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { alertNewOrder } from "./fcm.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const TEST_BUSINESS_ID = "11111111-1111-4111-8111-111111111111";
const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });
async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed." });

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return reply(500, { error: "Order service is not configured." });

  try {
    const body = await req.json();
    if (body?.business_id !== TEST_BUSINESS_ID) {
      return reply(400, { error: "This order endpoint is not configured for that store." });
    }
    const customerName = String(body.customer_name || "").trim();
    const customerPhone = String(body.customer_phone || "").trim();
    const deliveryAddress = String(body.delivery_address || "").trim();
    const customerNote = String(body.customer_note || "").trim();
    if (customerName.length < 2 || customerName.length > 100 ||
        customerPhone.length < 7 || customerPhone.length > 30 ||
        deliveryAddress.length > 500 || customerNote.length > 1000) {
      return reply(400, { error: "Please check the customer and delivery details." });
    }
    if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 30) {
      return reply(400, { error: "An order must contain between 1 and 30 item lines." });
    }

    const merged = new Map<string, { product_id: string; variant_id?: string; quantity: number }>();
    for (const item of body.items) {
      const productId = String(item?.product_id || "");
      const variantId = item?.variant_id ? String(item.variant_id) : "";
      const quantity = Number(item?.quantity);
      if (!/^[A-Za-z0-9_-]{1,100}$/.test(productId) ||
          (variantId && !/^[A-Za-z0-9_-]{1,100}$/.test(variantId)) ||
          !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 999) {
        return reply(400, { error: "One or more order items are invalid." });
      }
      const key = productId + "::" + variantId;
      const previous = merged.get(key);
      const combined = (previous?.quantity || 0) + quantity;
      if (combined > 999) return reply(400, { error: "The requested quantity is too large." });
      merged.set(key, { product_id: productId, ...(variantId ? { variant_id: variantId } : {}), quantity: combined });
    }

    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const ip = (req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") ||
      req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown").trim().slice(0, 100);
    const keyHash = await sha256(TEST_BUSINESS_ID + "|" + ip);
    const { data: allowed, error: rateError } = await admin.rpc("consume_public_order_rate_limit", {
      p_key_hash: keyHash,
    });
    if (rateError) {
      console.error("order rate-limit check failed", rateError.message);
      return reply(503, { error: "Order service is temporarily unavailable. Please try again later." });
    }
    if (allowed !== true) return reply(429, { error: "Too many order attempts. Please wait a few minutes and try again." });

    const { data, error } = await admin.rpc("create_public_online_order", {
      p_business_id: TEST_BUSINESS_ID,
      p_customer_name: customerName,
      p_customer_phone: customerPhone,
      p_delivery_address: deliveryAddress,
      p_customer_note: customerNote,
      p_items: Array.from(merged.values()),
    });
    if (error) {
      console.error("public-order error", error.message);
      return reply(400, { error: "The order could not be accepted. Please check availability and try again." });
    }
    // Ring the owner's phone (and staff who see orders). Runs after the reply; never blocks the order.
    const orderId = String((data as Record<string, unknown>)?.order_id || "");
    if (orderId) {
      const job = alertNewOrder(admin, TEST_BUSINESS_ID, orderId);
      // deno-lint-ignore no-explicit-any
      const rt = (globalThis as any).EdgeRuntime;
      if (rt?.waitUntil) rt.waitUntil(job); else await job;
    }
    return reply(201, data as Record<string, unknown>);
  } catch (error) {
    console.error("public-order request error", error);
    return reply(400, { error: "Invalid order request." });
  }
});