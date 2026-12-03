import { NextResponse } from "next/server";
import { getAdminUser } from "@/lib/supabase/admin";
import { legacyQuote } from "@/lib/promotions/tier4-promo.mjs";
import { tier4Op } from "@/lib/promotions/tier4-store";

export const runtime = "nodejs";

function json(body, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

async function requireAdmin() {
  const user = await getAdminUser();
  if (!user) return json({ error: "Sign in as an admin." }, 401);
  return null;
}

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const result = await tier4Op("state");
    return json({ legacy: false, ...result });
  } catch (error) {
    if (error && error.code === "legacy") return json({ legacy: true, quote: legacyQuote() });
    return json({ error: "The promotion settings could not be loaded." }, 503);
  }
}

export async function POST(request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  const action = body.action === "reset" ? "reset" : "save";
  const payload =
    action === "reset"
      ? {}
      : {
          discountPercent: body.discountPercent,
          spotsTotal: body.spotsTotal,
          status: body.status === "active" ? "active" : "paused",
        };
  try {
    const result = await tier4Op(action, payload);
    return json({ legacy: false, ...result });
  } catch (error) {
    if (error && error.code === "legacy") {
      return json({ error: "Apply supabase/migrations/015_tier4_promotions.sql before saving a promotion." }, 503);
    }
    const message = /Invalid promotion settings|whole number/.test(String(error && error.message))
      ? "Enter a setup discount from 0 to 100 and spots from 0 to 1000."
      : "The promotion could not be saved.";
    return json({ error: message }, 400);
  }
}
