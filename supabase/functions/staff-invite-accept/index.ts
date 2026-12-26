import "jsr:@supabase/functions-js/edge-runtime.d.ts";
// Supabase shows HTML from functions as plain text, so the password page lives on a Cloudflare Worker
// (name: burhan-staff, created through the Cloudflare API on 26 Dec 2026; separate from the Hub).
// The browser keeps the #token part of the link when it follows this redirect.
Deno.serve(() => new Response(null, {
  status: 302,
  headers: { Location: "https://burhan-staff.abuhaseenat1.workers.dev/", "Cache-Control": "no-store" },
}));
