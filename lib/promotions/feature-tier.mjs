/** Feature answers from the promotional onboarding path. Higher tiers include lower ones. */

export const PROMO_TIER_RANK = { tier4: 0, tier1: 1, tier2: 2, tier3: 3 };

export function readPromoFeatures(raw) {
  const source = raw && typeof raw === "object" ? raw : {};
  const yes = (value) => value === true || value === "yes";
  return {
    ordering: yes(source.ordering),
    admin: yes(source.admin),
    multi: yes(source.multi),
  };
}

export function requiredPromoTier(features) {
  const choice = readPromoFeatures(features);
  if (choice.multi) return "tier3";
  if (choice.admin) return "tier2";
  if (choice.ordering) return "tier1";
  return "tier4";
}

export function promoTierAllowed(tierId, features) {
  const required = requiredPromoTier(features);
  const selected = PROMO_TIER_RANK[tierId];
  return selected !== undefined && selected >= PROMO_TIER_RANK[required];
}
