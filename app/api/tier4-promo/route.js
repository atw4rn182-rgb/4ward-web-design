import { NextResponse } from "next/server";
import { promoCopy, legacyQuote } from "@/lib/promotions/tier4-promo.mjs";
import { tier4Op } from "@/lib/promotions/tier4-store";

export const runtime = "nodejs";

function json(body, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET() {
  try {
    const result = await tier4Op("state");
    const quote = result.quote;
    return json({ ...quote, copy: promoCopy(quote) });
  } catch (error) {
    if (error && error.code === "legacy") {
      const quote = legacyQuote();
      return json({ ...quote, copy: null });
    }
    return json({ error: "The promotion is unavailable." }, 503);
  }
}
