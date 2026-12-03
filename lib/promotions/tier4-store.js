import crypto from "node:crypto";
import { supabaseRest, supabaseServiceConfigured } from "@/lib/supabase/service-rest";
import { legacyQuote } from "@/lib/promotions/tier4-promo.mjs";

function markLegacy(error) {
  const message = String((error && error.message) || "");
  if (
    error &&
    (error.reason === "not_configured" ||
      error.status === 404 ||
      /does not exist|PGRST202|42883|schema cache/i.test(message))
  ) {
    error.code = "legacy";
  }
  return error;
}

export async function tier4Op(action, payload = {}) {
  if (!supabaseServiceConfigured()) {
    const error = new Error("Tier 4 promotion storage is not configured");
    error.code = "legacy";
    throw error;
  }
  try {
    return await supabaseRest("rpc/tier4_promo_op", {
      method: "POST",
      body: { p_action: action, p_payload: payload },
    });
  } catch (error) {
    throw markLegacy(error);
  }
}

export async function reserveTier4Checkout() {
  const holdId = crypto.randomUUID();
  try {
    const result = await tier4Op("reserve", { holdId });
    return { legacy: false, ...result };
  } catch (error) {
    if (error && error.code === "legacy") {
      return { legacy: true, reserved: true, holdId: "", quote: legacyQuote() };
    }
    throw error;
  }
}

export async function syncTier4PromoFromSession(session, status) {
  const metadata = (session && session.metadata) || {};
  if (metadata.promo !== "tier4-setup" || !metadata.promo_hold_id) return;
  const payload = { holdId: metadata.promo_hold_id, sessionId: session.id };
  try {
    if (status === "paid") await tier4Op("redeem", payload);
    else if (status === "canceled" || status === "failed") await tier4Op("release", payload);
  } catch (error) {
    if (error && error.code === "legacy") return;
    throw error;
  }
}
