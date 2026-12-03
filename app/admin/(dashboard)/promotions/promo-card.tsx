"use client";

import { useEffect, useState } from "react";

const PROMO_URL = "https://www.4wardwebdesign.com/starter-special";

type PromoQuote = {
  phase?: string;
  discountPercent?: number;
  spotsRemaining?: number | null;
  spotsTotal?: number | null;
  spotsRedeemed?: number;
  spotsHeld?: number;
  setupFeeCents?: number;
  firstPaymentCents?: number;
};

type PromoSettings = {
  status?: string;
  discountPercent?: number;
  spotsTotal?: number;
  spotsRedeemed?: number;
};

type PromoResponse = {
  legacy?: boolean;
  quote?: PromoQuote;
  settings?: PromoSettings;
  error?: string;
};

function dollars(cents?: number) {
  if (typeof cents !== "number") return "";
  const amount = cents / 100;
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}

export function PromoCard() {
  const [legacy, setLegacy] = useState(false);
  const [quote, setQuote] = useState<PromoQuote | null>(null);
  const [discount, setDiscount] = useState("100");
  const [spots, setSpots] = useState("100");
  const [status, setStatus] = useState("active");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  function apply(body: PromoResponse) {
    setLegacy(Boolean(body.legacy));
    setQuote(body.quote || null);
    if (typeof body.settings?.spotsTotal === "number") setSpots(String(body.settings.spotsTotal));
    if (typeof body.settings?.discountPercent === "number") setDiscount(String(body.settings.discountPercent));
    if (body.settings?.status === "active" || body.settings?.status === "paused") setStatus(body.settings.status);
  }

  useEffect(() => {
    let ignore = false;
    fetch("/api/admin/tier4-promo", { cache: "no-store" })
      .then((response) => response.json())
      .then((body: PromoResponse) => {
        if (!ignore) apply(body);
      })
      .catch(() => {
        if (!ignore) setMessage("The promotion settings could not be loaded.");
      });
    return () => {
      ignore = true;
    };
  }, []);

  async function save(action: "save" | "reset", nextStatus = status) {
    setPending(true);
    setMessage("");
    const response = await fetch("/api/admin/tier4-promo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        discountPercent: Number(discount),
        spotsTotal: Number(spots),
        status: nextStatus,
      }),
    });
    const body = (await response.json()) as PromoResponse;
    setPending(false);
    if (!response.ok) {
      setMessage(body.error || "The promotion could not be saved.");
      return;
    }
    apply(body);
    setStatus(nextStatus);
    setMessage(action === "reset" ? "The spot counter was reset. Past Stripe payments were not changed." : "Promotion saved.");
  }

  return (
    <article className="max-w-xl rounded-2xl border border-black/10 bg-paper p-6 shadow-soft">
      <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink">Tier 4 — $44 Promotional Offer</h2>
      <p className="mt-2 text-sm text-muted">The monthly price stays $44. The discount applies only to the $200 setup fee.</p>
      {legacy ? (
        <p className="mt-3 text-sm text-muted">Apply supabase/migrations/015_tier4_promotions.sql before these controls can be saved. Until then, the public offer stays $44 with the $200 setup fee waived.</p>
      ) : null}
      {quote && !legacy ? (
        <p className="mt-3 text-sm text-ink">
          {quote.phase === "sold_out" ? "Sold out. " : quote.phase === "paused" ? "Paused. " : "Active. "}
          {quote.spotsRemaining ?? 0} spots remaining. {quote.spotsRedeemed || 0} redeemed. {quote.spotsHeld || 0} held at checkout.
          First payment {dollars(quote.firstPaymentCents)}, then $44/month.
        </p>
      ) : null}
      <form
        className="mt-5 grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void save("save");
        }}
      >
        <label className="grid gap-1 text-sm font-semibold text-ink">
          Setup fee discount (0–100%)
          <input className="rounded-xl border border-black/15 px-3 py-2 font-normal" inputMode="numeric" value={discount} onChange={(event) => setDiscount(event.target.value)} />
        </label>
        <label className="grid gap-1 text-sm font-semibold text-ink">
          Promotional spots
          <input className="rounded-xl border border-black/15 px-3 py-2 font-normal" inputMode="numeric" value={spots} onChange={(event) => setSpots(event.target.value)} />
        </label>
        <div className="flex flex-wrap gap-3">
          <button className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-paper" type="submit" disabled={pending}>
            Save
          </button>
          <button
            className="rounded-xl border border-black/15 px-4 py-2 text-sm font-semibold text-ink"
            type="button"
            disabled={pending}
            onClick={() => {
              setStatus("active");
              void save("save", "active");
            }}
          >
            Activate
          </button>
          <button
            className="rounded-xl border border-black/15 px-4 py-2 text-sm font-semibold text-ink"
            type="button"
            disabled={pending}
            onClick={() => {
              setStatus("paused");
              void save("save", "paused");
            }}
          >
            Pause
          </button>
          <button
            className="rounded-xl border border-black/15 px-4 py-2 text-sm font-semibold text-ink"
            type="button"
            disabled={pending}
            onClick={() => {
              if (window.confirm("Reset the spot counter? Completed Stripe payments stay as they are.")) void save("reset");
            }}
          >
            Reset
          </button>
        </div>
      </form>
      {message ? <p className="mt-3 text-sm text-muted">{message}</p> : null}
      <div className="mt-5 flex flex-wrap gap-3">
        <a className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-paper" href="/starter-special" target="_blank" rel="noreferrer">
          View Promotional Page
        </a>
        <button
          className="rounded-xl border border-black/15 px-4 py-2 text-sm font-semibold text-ink"
          type="button"
          onClick={() => navigator.clipboard.writeText(PROMO_URL)}
        >
          Copy Promotional Link
        </button>
        <a className="rounded-xl border border-black/15 px-4 py-2 text-sm font-semibold text-ink" href="/starter-special-qr.svg" download="4ward-tier4-qr.svg">
          Download QR Code
        </a>
      </div>
    </article>
  );
}
