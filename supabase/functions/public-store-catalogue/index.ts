import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const BUSINESS_ID = "11111111-1111-4111-8111-111111111111";
const BUCKET = "burhan-business-testing";
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};
const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers });
async function fingerprint(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, "0")).join("");
}
const signedUrlCache = new Map<string, { url: string; expiresAt: number }>();
const signingInFlight = new Map<string, Promise<string | null>>();
async function signed(admin: any, path: string | null) {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  if (/^data:image\//i.test(path)) return null;
  const cached = signedUrlCache.get(path);
  if (cached && cached.expiresAt > Date.now() + 60000) return cached.url;
  const pending = signingInFlight.get(path);
  if (pending) return pending;
  const task = (async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data, error } = await admin.storage.from(BUCKET).createSignedUrl(path, 21600);
      if (!error && data?.signedUrl) {
        signedUrlCache.set(path, { url: data.signedUrl, expiresAt: Date.now() + 5.5 * 60 * 60 * 1000 });
        return data.signedUrl;
      }
      console.warn("Could not sign product photo", { path, attempt: attempt + 1, error: error?.message || "No signed URL returned" });
      if (attempt < 2) await new Promise(resolve => setTimeout(resolve, attempt === 0 ? 300 : 900));
    }
    return null;
  })();
  signingInFlight.set(path, task);
  try { return await task; }
  finally { signingInFlight.delete(path); }
}
async function mapWithLimit<T, R>(items: T[], limit: number, mapper: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const index = next++;
      if (index >= items.length) return;
      results[index] = await mapper(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "GET") return reply(405, { error: "Method not allowed." });
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return reply(500, { error: "Store catalogue is not configured." });
  try {
    const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const [{ data: business, error: businessError }, { data: products, error: productError }, { data: settings, error: settingsError }] = await Promise.all([
      admin.from("businesses").select("id,name").eq("id", BUSINESS_ID).maybeSingle(),
      admin.from("products").select("id,name,category_name,price,online_price,online_description,qty,variants,photos,photo_path,legacy_data,created_at")
        .eq("business_id", BUSINESS_ID).eq("online_visible", true).order("name", { ascending: true }).limit(100),
      admin.from("online_store_settings").select("store_name,tagline,description,whatsapp_phone,contact_phone,delivery_information,logo_path")
        .eq("business_id", BUSINESS_ID).maybeSingle(),
    ]);
    if (businessError || productError || settingsError) throw new Error("Could not load the public catalogue.");
    if (!business) return reply(404, { error: "Store not found." });
    // Collect all photo paths first, then sign them through one small worker pool.
    // Signing every photo in a large Promise.all burst exhausts Storage's database
    // connections and causes intermittent missing images on the public Hub.
    const productPhotoPaths = (products || []).map((p: any) => {
      const legacy = p.legacy_data && typeof p.legacy_data === "object" ? p.legacy_data : {};
      const paths: string[] = [];
      const addPhotoRef = (photo: any) => {
        const path = typeof photo === "string" ? photo : (photo?.path || photo?.object_path || photo?.url);
        if (typeof path === "string" && path && !/^data:image\//i.test(path)) paths.push(path);
      };
      addPhotoRef(p.photo_path);
      if (Array.isArray(p.photos)) p.photos.forEach(addPhotoRef);
      addPhotoRef(legacy.photo_path);
      addPhotoRef(legacy.photo);
      if (Array.isArray(legacy.photos)) legacy.photos.forEach(addPhotoRef);
      return [...new Set(paths)].slice(0, 4);
    });
    const allPhotoPaths = [...new Set(productPhotoPaths.flat())];
    const signedPairs = await mapWithLimit(allPhotoPaths, 4, async (path) => [path, await signed(admin, path)] as const);
    const signedByPath = new Map<string, string | null>(signedPairs);
    const safeProducts = await Promise.all((products || []).map(async (p: any, index: number) => {
      const legacy = p.legacy_data && typeof p.legacy_data === "object" ? p.legacy_data : {};
      const uniquePaths = productPhotoPaths[index];
      const images = uniquePaths.map(path => signedByPath.get(path)).filter((value): value is string => !!value);
      const variants = Array.isArray(p.variants) ? p.variants.map((v: any) => ({
        id: String(v?.id || ""), color: String(v?.color || ""), size: String(v?.size || ""),
        available: Math.max(0, Number(v?.qty) || 0),
      })).filter((v: any) => v.id) : [];
      // Discount: an old (before discount) price, shown crossed out until its end date (Lagos time).
      // 2026-12-19: the owner types the price the customer pays (legacy.dealPrice). While it is live the
      // website shows and charges it (same rule as burhan_effective_online_price in the database) and the
      // normal price is shown crossed out. Older discounts saved as an "old price" (legacy.wasPrice) still work.
      const normal = Number(p.online_price ?? p.price ?? 0);
      const wasUntil = typeof legacy.wasUntil === "string" && /^\d{4}-\d{2}-\d{2}$/.test(legacy.wasUntil) ? legacy.wasUntil : "";
      const lagosToday = new Date(Date.now() + 3600000).toISOString().slice(0, 10);
      const live = !wasUntil || lagosToday <= wasUntil;
      const dealRaw = Number(legacy.dealPrice);
      const dealLive = Number.isFinite(dealRaw) && dealRaw > 0 && dealRaw < normal && live && legacy.dealPrice !== "" && legacy.dealPrice != null;
      const price = dealLive ? dealRaw : normal;
      const wasRaw = Number(legacy.wasPrice);
      const wasPrice = dealLive ? normal : (Number.isFinite(wasRaw) && wasRaw > price && price > 0 && live ? wasRaw : null);
      // Banner ad chosen by the owner in the app (any number; the website shows 3, mixed each visit).
      const adRaw = legacy.hubAd && typeof legacy.hubAd === "object" ? legacy.hubAd : null;
      const ad = adRaw && ["new", "hot", "pick"].includes(String(adRaw.label)) ? { label: String(adRaw.label), at: String(adRaw.at || "") } : null;
      const supplierAvailable = legacy.productType === "supplier" &&
        String(legacy.supplierAvailability || "").toLowerCase() === "available";
      return {
        id: p.id, name: p.name, category: p.category_name || "",
        description: p.online_description || "",
        price,
        was_price: wasPrice,
        offer_ends: wasPrice ? (wasUntil || null) : null,
        ad,
        available: Math.max(0, Number(p.qty) || 0),
        supplier_available: supplierAvailable,
        is_featured: legacy.isFeatured === true,
        created_at: p.created_at || legacy.createdAt || null,
        image_version: await fingerprint(uniquePaths.slice().sort().join("|")),
        variants, images,
      };
    }));
    const logoUrl = settings ? await signed(admin, settings.logo_path) : null;
    return reply(200, {
      store: {
        id: BUSINESS_ID,
        name: settings?.store_name || business.name,
        tagline: settings?.tagline || "",
        description: settings?.description || "",
        whatsapp_phone: settings?.whatsapp_phone || "",
        contact_phone: settings?.contact_phone || "",
        delivery_information: settings?.delivery_information || "",
        logo_url: logoUrl,
      },
      products: safeProducts,
      generated_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("public catalogue error", error);
    return reply(500, { error: "The store catalogue is temporarily unavailable." });
  }
});