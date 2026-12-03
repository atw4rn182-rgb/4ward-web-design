/** Tier 4 setup-fee promotion. The monthly price stays $44. */

export const TIER4_MONTHLY_CENTS = 4400;
export const TIER4_SETUP_CENTS = 20000;
export const TIER4_HOLD_MS = 31 * 60 * 1000;

export function formatUsd(cents) {
  const amount = Number(cents) / 100;
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}

export function discountedSetupCents(percent) {
  const safe = Math.max(0, Math.min(100, Math.round(Number(percent))));
  return Math.round((TIER4_SETUP_CENTS * (100 - safe)) / 100);
}

export function freshPromoState() {
  return {
    status: "active",
    discountPercent: 100,
    spotsTotal: 100,
    spotsRedeemed: 0,
    holds: [],
  };
}

export function legacyQuote() {
  return {
    legacy: true,
    phase: "active",
    discountPercent: 100,
    setupFeeCents: 0,
    firstPaymentCents: TIER4_MONTHLY_CENTS,
    monthlyCents: TIER4_MONTHLY_CENTS,
    spotsRemaining: null,
    spotsTotal: null,
    spotsRedeemed: 0,
    spotsHeld: 0,
  };
}

function cloneState(state) {
  return {
    status: state.status === "paused" ? "paused" : "active",
    discountPercent: Math.round(Number(state.discountPercent) || 0),
    spotsTotal: Math.round(Number(state.spotsTotal) || 0),
    spotsRedeemed: Math.round(Number(state.spotsRedeemed) || 0),
    holds: (state.holds || []).map((hold) => ({ ...hold })),
  };
}

export function expireHolds(state, now) {
  const next = cloneState(state);
  const time = new Date(now).getTime();
  for (const hold of next.holds) {
    if (hold.status === "held" && new Date(hold.expiresAt).getTime() <= time) {
      hold.status = "released";
    }
  }
  return next;
}

export function quoteFromState(state) {
  const held = state.holds.filter((hold) => hold.status === "held");
  const spotsRemaining = Math.max(0, state.spotsTotal - state.spotsRedeemed - held.length);
  const open = state.status === "active" && spotsRemaining > 0;
  const setupFeeCents = open ? discountedSetupCents(state.discountPercent) : TIER4_SETUP_CENTS;
  return {
    legacy: false,
    phase: state.status !== "active" ? "paused" : spotsRemaining > 0 ? "active" : "sold_out",
    discountPercent: open ? state.discountPercent : 0,
    setupFeeCents,
    firstPaymentCents: setupFeeCents + TIER4_MONTHLY_CENTS,
    monthlyCents: TIER4_MONTHLY_CENTS,
    spotsRemaining,
    spotsTotal: state.spotsTotal,
    spotsRedeemed: state.spotsRedeemed,
    spotsHeld: held.length,
  };
}

function findHold(state, { holdId, sessionId }) {
  return state.holds.find(
    (hold) => (holdId && hold.id === holdId) || (sessionId && hold.sessionId && hold.sessionId === sessionId)
  );
}

export function reserveSpot(state, now, holdId) {
  const next = expireHolds(state, now);
  const quote = quoteFromState(next);
  if (quote.phase !== "active") {
    return { state: next, reserved: false, holdId: "", quote };
  }
  const id = holdId || crypto.randomUUID();
  next.holds.push({
    id,
    sessionId: "",
    status: "held",
    expiresAt: new Date(new Date(now).getTime() + TIER4_HOLD_MS).toISOString(),
  });
  return { state: next, reserved: true, holdId: id, quote };
}

export function attachPromoSession(state, holdId, sessionId) {
  const next = cloneState(state);
  const hold = next.holds.find((item) => item.id === holdId && item.status === "held");
  if (hold && sessionId) hold.sessionId = sessionId;
  return next;
}

export function redeemPromoHold(state, payload) {
  const next = cloneState(state);
  const hold = findHold(next, payload || {});
  if (!hold || hold.status === "redeemed") {
    return { state: next, counted: false, duplicate: Boolean(hold) };
  }
  hold.status = "redeemed";
  if (payload && payload.sessionId) hold.sessionId = payload.sessionId;
  next.spotsRedeemed += 1;
  return { state: next, counted: true, duplicate: false };
}

export function releasePromoHold(state, payload) {
  const next = cloneState(state);
  const hold = findHold(next, payload || {});
  if (!hold || hold.status !== "held") return { state: next, released: false };
  hold.status = "released";
  return { state: next, released: true };
}

export function normalizePromoSettings(input) {
  const discountPercent = Number(input && input.discountPercent);
  const spotsTotal = Number(input && input.spotsTotal);
  const status = input && input.status === "active" ? "active" : "paused";
  if (!Number.isInteger(discountPercent) || discountPercent < 0 || discountPercent > 100) {
    throw new Error("Setup fee discount must be a whole number from 0 to 100.");
  }
  if (!Number.isInteger(spotsTotal) || spotsTotal < 0 || spotsTotal > 1000) {
    throw new Error("Promotional spots must be a whole number from 0 to 1000.");
  }
  return { discountPercent, spotsTotal, status };
}

export function savePromoSettings(state, input) {
  const settings = normalizePromoSettings(input);
  const next = cloneState(state);
  next.discountPercent = settings.discountPercent;
  next.spotsTotal = settings.spotsTotal;
  next.status = settings.status;
  return next;
}

export function resetPromoCounter(state) {
  const next = cloneState(state);
  next.spotsRedeemed = 0;
  for (const hold of next.holds) {
    if (hold.status === "held") hold.status = "released";
  }
  return next;
}

function withSettings(state, result) {
  return {
    ...result,
    state,
    settings: {
      status: state.status,
      discountPercent: state.discountPercent,
      spotsTotal: state.spotsTotal,
      spotsRedeemed: state.spotsRedeemed,
    },
  };
}

export function applyPromoAction(state, action, payload, now) {
  const current = expireHolds(state, now);
  const input = payload || {};
  if (action === "state") return withSettings(current, { quote: quoteFromState(current) });
  if (action === "reserve") {
    const reserved = reserveSpot(current, now, input.holdId);
    return withSettings(reserved.state, reserved);
  }
  if (action === "attach") {
    const next = attachPromoSession(current, input.holdId, input.sessionId);
    return withSettings(next, { quote: quoteFromState(next) });
  }
  if (action === "redeem") {
    const redeemed = redeemPromoHold(current, input);
    return withSettings(redeemed.state, { ...redeemed, quote: quoteFromState(redeemed.state) });
  }
  if (action === "release") {
    const released = releasePromoHold(current, input);
    return withSettings(released.state, { ...released, quote: quoteFromState(released.state) });
  }
  if (action === "save") {
    const next = savePromoSettings(current, input);
    return withSettings(next, { quote: quoteFromState(next) });
  }
  if (action === "reset") {
    const next = resetPromoCounter(current);
    return withSettings(next, { quote: quoteFromState(next) });
  }
  throw new Error("Unknown promotion action");
}

export function promoCopy(quote) {
  if (!quote || quote.legacy) return null;
  const regular = {
    price:
      "Pay $244 today, then $44 each month. The setup fee is $200. Billing continues monthly until you cancel. Cancel before your next renewal to avoid future charges.",
    due: "$244 due today",
    setup: "Setup fee: $200",
    button: "Continue at the regular price",
    kicker: "Tier 4 — $44/month",
  };
  if (quote.phase === "sold_out") {
    return { spots: "Promotion Sold Out", ...regular };
  }
  if (quote.phase === "paused") {
    return { spots: "The promotional price is paused.", ...regular };
  }
  const spots =
    quote.spotsRemaining === 1
      ? "1 promotional spot remaining"
      : `${quote.spotsRemaining} promotional spots remaining`;
  if (quote.discountPercent === 100) {
    return { spots, price: null, due: null, setup: null, button: null, kicker: null };
  }
  if (quote.discountPercent === 0) {
    return { spots, ...regular, button: "Start checkout" };
  }
  const due = formatUsd(quote.firstPaymentCents);
  const setup = formatUsd(quote.setupFeeCents);
  return {
    spots,
    kicker: "Tier 4 — $44/month",
    price: `Pay ${due} today, then $44 each month. The normal $200 setup fee is discounted to ${setup}. Billing continues monthly until you cancel. Cancel before your next renewal to avoid future charges.`,
    due: `${due} due today`,
    setup: `Setup fee: ${setup}`,
    button: "Start checkout",
  };
}
