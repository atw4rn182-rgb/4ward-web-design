"use client";

const PROMO_URL = "https://www.4wardwebdesign.com/starter-special";

export function PromoCard() {
  return (
    <article className="max-w-xl rounded-2xl border border-black/10 bg-paper p-6 shadow-soft">
      <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink">Tier 4 — $44 Promotional Offer</h2>
      <p className="mt-2 text-sm text-muted">$44/month. The $200 setup fee is waived. The offer page is unlisted.</p>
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
