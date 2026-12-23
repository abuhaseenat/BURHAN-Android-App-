import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const allowed = new Set([
  "products.read","products.write","categories.read","categories.write",
  "sales.read","sales.create","sales.update","sales.profit.view","debts.read","debts.write",
  "expenses.read","expenses.write","pos.read","pos.write",
  "charging.read","charging.write","history.read","history.write",
  "orders.read","orders.update","orders.payment.update"
]);
const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });

function cleanPermissions(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Permissions must be an object.");
  const obj = input as Record<string, unknown>;
  const invalid = Object.keys(obj).filter(k => !allowed.has(k));
  if (invalid.length) throw new Error("Unknown permission keys: " + invalid.join(", "));
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value !== "boolean") throw new Error("Permission values must be true or false: " + key);
  }
  return obj as Record<string, boolean>;
}
function cleanName(input: unknown) {
  const name = String(input || "").trim().replace(/\s+/g, " ");
  if (!name || name.length > 80) throw new Error("Enter a staff name between 1 and 80 characters.");
  return name;
}

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed." });
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authHeader = req.headers.get("Authorization");
  if (!url || !anonKey || !serviceKey || !authHeader) return reply(500, { error: "Staff service is not configured." });

  const caller = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  try {
    const token = authHeader.replace(/^Bearer\s+/i, "");
    const { data: auth, error: authErr } = await caller.auth.getUser(token);
    if (authErr || !auth.user) return reply(401, { error: "Sign-in required." });
    const body = await req.json();
    const businessId = String(body.business_id || "").trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(businessId)) {
      return reply(400, { error: "A valid business ID is required." });
    }
    const { data: owner, error: ownerErr } = await admin.from("business_members")
      .select("role").eq("business_id", businessId).eq("user_id", auth.user.id).maybeSingle();
    if (ownerErr) throw ownerErr;
    if (owner?.role !== "owner") return reply(403, { error: "Only the business owner can manage staff." });

    if (body.action === "list") {
      const { data: members, error } = await admin.from("business_members")
        .select("user_id,role,permissions,created_at")
        .eq("business_id", businessId).eq("role", "staff").limit(100);
      if (error) throw error;
      const staff = [];
      for (const m of members || []) {
        const { data: userData } = await admin.auth.admin.getUserById(m.user_id);
        const meta = userData.user?.user_metadata || {};
        staff.push({
          user_id: m.user_id,
          email: userData.user?.email || "(email unavailable)",
          display_name: String(meta.display_name || meta.full_name || "").trim(),
          role: m.role, permissions: m.permissions || {}, created_at: m.created_at
        });
      }
      return reply(200, { staff });
    }

    if (body.action === "invite") {
      const email = String(body.email || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400, { error: "Enter a valid email address." });
      const display_name = cleanName(body.display_name);
      const permissions = cleanPermissions(body.permissions || {});
      const { data: invited, error: inviteErr } = await admin.auth.admin.inviteUserByEmail(email, {
        redirectTo: "https://sfpaxlsarbnemzpzwylt.supabase.co/functions/v1/staff-invite-accept",
        data: { display_name, full_name: display_name }
      });
      if (inviteErr) return reply(400, { error: inviteErr.message });
      const staffId = invited.user?.id;
      if (!staffId) return reply(500, { error: "Invitation did not return a user ID." });
      const { error: membershipErr } = await admin.from("business_members").upsert({
        business_id: businessId, user_id: staffId, role: "staff", permissions
      }, { onConflict: "business_id,user_id" });
      if (membershipErr) {
        await admin.auth.admin.deleteUser(staffId).catch(() => {});
        throw membershipErr;
      }
      return reply(200, { success: true, staff_user_id: staffId, email, display_name, message: "Invitation sent and permissions saved." });
    }

    const staffId = String(body.staff_user_id || "");
    if (!staffId || staffId === auth.user.id) return reply(400, { error: "A valid staff account is required." });
    const { data: target, error: targetErr } = await admin.from("business_members")
      .select("role").eq("business_id", businessId).eq("user_id", staffId).maybeSingle();
    if (targetErr) throw targetErr;
    if (!target || target.role !== "staff") return reply(404, { error: "Staff membership not found." });

    if (body.action === "set_name") {
      const display_name = cleanName(body.display_name);
      const { data: targetUser, error: getUserErr } = await admin.auth.admin.getUserById(staffId);
      if (getUserErr || !targetUser.user) throw getUserErr || new Error("Staff account not found.");
      const current = targetUser.user.user_metadata || {};
      const { error } = await admin.auth.admin.updateUserById(staffId, {
        user_metadata: { ...current, display_name, full_name: display_name }
      });
      if (error) throw error;
      return reply(200, { success: true, display_name, message: "Staff name updated." });
    }
    if (body.action === "set_permissions") {
      const permissions = cleanPermissions(body.permissions);
      const { error } = await admin.from("business_members").update({ permissions })
        .eq("business_id", businessId).eq("user_id", staffId).eq("role", "staff");
      if (error) throw error;
      return reply(200, { success: true, message: "Permissions updated." });
    }
    if (body.action === "remove") {
      const { error } = await admin.from("business_members").delete()
        .eq("business_id", businessId).eq("user_id", staffId).eq("role", "staff");
      if (error) throw error;
      return reply(200, { success: true, message: "Staff access removed." });
    }
    return reply(400, { error: "Unsupported action." });
  } catch (error) {
    console.error("staff-admin error", error);
    return reply(400, { error: error instanceof Error ? error.message : "Staff operation failed." });
  }
});