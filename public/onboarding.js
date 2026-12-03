(function () {
  const STORAGE_KEY = "4ward-onboarding-v1";
  const PROMO_RANK = { tier4: 0, tier1: 1, tier2: 2, tier3: 3 };
  let promoCode = "";
  let promoSetupCents = 20000;
  const MAX_LOGO_BYTES = 1.2 * 1024 * 1024;
  const LAUNCH_FEE_CENTS = 20000;
  const pricingAddons = window.FwdPricingAddons || {
    addOnMonthlyCents: function () {
      return 0;
    },
    addOnSummaryLines: function () {
      return [];
    },
    normalizeAddOnIds: function () {
      return [];
    },
  };

  function money(cents) {
    const whole = cents % 100 === 0;
    return "$" + (cents / 100).toLocaleString("en-US", {
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: 2,
    });
  }

  const TIERS = {
    tier4: {
      label: "Tier 4 — Online Flyer",
      priceLabel: "$44/month",
      monthlyCents: 4400,
      mode: "subscription",
      billing: "Recurring monthly via Stripe, plus a $200 one-time setup fee. Billing continues until you cancel.",
      includes: [
        "$200 one-time setup fee",
        "Standard .com domain for the first year. Premium and aftermarket domains are quoted separately",
        "Mobile-friendly single-page flyer",
        "Business name, logo, branding, description, menu or services, prices when applicable, click-to-call, hours, location, and social links",
        "Basic on-page SEO, metadata, sitemap, and Google indexing preparation",
        "Hosting and routine maintenance while the subscription is active",
        "One small content update per month upon request",
        "English and Spanish on request, at no extra charge",
        "No owner dashboard, online checkout, Google Business Profile, or sales commission",
      ],
    },
    tier1: {
      label: "Tier 1 — Small Business Website",
      priceLabel: "$99/month",
      monthlyCents: 9900,
      mode: "subscription",
      billing: "Recurring monthly via Stripe, plus a $200 one-time Launch Fee. This does not add online payment integration.",
      includes: [
        "$200 one-time Launch Fee",
        "Professional multi-page website with pages for business information and services",
        "Mobile-friendly design and basic search engine setup",
        "Phone and contact information",
        "Contact form that emails an inbox the business already has. No hosted mailbox",
        "Optional online payment integration is available with setup assistance and is not included in the $99 price",
        "Hosting and maintenance while the subscription is active",
        "English and Spanish on request, at no extra charge",
      ],
    },
    tier2: {
      label: "Tier 2 — Business Management",
      priceLabel: "$225/month",
      monthlyCents: 22500,
      mode: "subscription",
      billing: "Recurring monthly via Stripe, plus a $200 one-time Launch Fee. The admin dashboard is included.",
      includes: [
        "$200 one-time Launch Fee",
        "Advanced multi-page website",
        "Secure admin dashboard included for supported content",
        "Update products, services, prices, pictures, and supported information",
        "Online ordering or payments when configured. Custom shipping and inventory work is quoted separately",
        "Card processing fees belong to the payment provider",
        "Hosting and maintenance while the subscription is active",
        "English and Spanish on request, at no extra charge",
      ],
    },
    tier3: {
      label: "Tier 3 — Premium Multi-Department Website",
      priceLabel: "$399/month",
      monthlyCents: 39900,
      mode: "subscription",
      billing: "Recurring monthly via Stripe, plus a $200 one-time Launch Fee. A dashboard and online payments are not included unless arranged separately.",
      includes: [
        "$200 one-time Launch Fee",
        "Multi-page website with department or division pages",
        "Detailed service pages",
        "Quote-request forms that can be routed to the right team",
        "Broader SEO setup",
        "Mobile-friendly design",
        "Admin dashboard is optional at $50/month and is not included",
        "Online payments are not included unless scoped separately",
        "English and Spanish on request, at no extra charge",
      ],
    },
    "buyout-tier4": {
      label: "Upfront buyout — 2 years of Tier 4",
      priceLabel: "$1,256 including the $200 setup",
      monthlyCents: 0,
      dueCents: 1056 * 100 + 20000,
      mode: "payment",
      billing: "One-time Stripe payment of 24 months plus the $200 setup fee. No monthly website subscription after that.",
      includes: [
        "$200 one-time setup fee included in the $1,256 due today",
        "The Online Flyer package, paid upfront",
        "Ownership of the delivered website under the buyout terms",
        "Later hosting, domain renewal, and content updates are separate unless arranged",
        "The 14-day monthly refund does not apply to this buyout",
      ],
    },
    "buyout-tier1": {
      label: "Upfront buyout — 2 years of Tier 1",
      priceLabel: "$2,576 including the $200 setup",
      monthlyCents: 0,
      dueCents: 2376 * 100 + 20000,
      mode: "payment",
      billing: "One-time Stripe payment (no monthly fee after), plus a $200 Launch Fee",
      includes: [
        "$200 one-time Launch Fee at kickoff",
        "Everything in Tier 1 for two years paid upfront",
        "Full overhaul: website, Google Business Profile, and local SEO",
        "No monthly fee after purchase",
        "Updates after buy-out: $99 each",
      ],
    },
    "buyout-tier2": {
      label: "Upfront buyout — 2 years of Tier 2",
      priceLabel: "$5,600 including the $200 setup",
      monthlyCents: 0,
      dueCents: 5400 * 100 + 20000,
      mode: "payment",
      billing: "One-time Stripe payment (no monthly fee after), plus a $200 Launch Fee",
      includes: [
        "$200 one-time Launch Fee at kickoff",
        "Everything in Tier 2 for two years paid upfront, including the admin dashboard",
        "Full overhaul: website, Google Business Profile, and local SEO",
        "No monthly website subscription after purchase",
        "Later hosting, maintenance, and third-party service costs are separate",
        "Updates after buy-out: $99 each",
      ],
    },
    "buyout-tier3": {
      label: "Upfront buyout — 2 years of Tier 3",
      priceLabel: "$9,776 including the $200 setup",
      monthlyCents: 0,
      dueCents: 9576 * 100 + 20000,
      mode: "payment",
      billing: "One-time Stripe payment (no monthly fee after), plus a $200 Launch Fee",
      includes: [
        "$200 one-time Launch Fee at kickoff",
        "Everything in Tier 3 for two years paid upfront",
        "Full overhaul: website, Google Business Profile, and local SEO",
        "No monthly fee after purchase",
        "Updates after buy-out: $99 each",
      ],
    },
  };

  const form = document.getElementById("onboard-form");

  const progress = document.getElementById("onboard-progress");
  const steps = Array.from(document.querySelectorAll(".onboard-step"));
  const tierSelect = document.getElementById("tier-select");
  const tierBreakdown = document.getElementById("tier-breakdown");
  const paymentSummary = document.getElementById("payment-summary");
  const statusEl = document.getElementById("onboard-status");
  const signDate = document.getElementById("sign-date");
  const logoInput = document.getElementById("logo");
  const logoPreview = document.getElementById("logo-preview");
  const logoPreviewImg = document.getElementById("logo-preview-img");
  const logoClear = document.getElementById("logo-clear");
  const successPanel = document.getElementById("onboard-success");
  const canceledPanel = document.getElementById("onboard-canceled");
  const resumeBtn = document.getElementById("resume-onboarding");
  const year = document.getElementById("year");
  const payBtn = document.getElementById("pay-btn");
  const addonsField = document.getElementById("recurring-addons");
  const performanceReportsInput = document.getElementById("addon-performance-reports");
  const adminDashboardInput = document.getElementById("addon-admin-dashboard");
  const addonsHidden = document.getElementById("recurring-addons-hidden");

  let currentStep = 1;
  let logoMeta = { name: "", type: "" };

  function writeSignDate() {
    if (!signDate) return;
    const spanish = document.documentElement.lang === "es";
    signDate.textContent = new Date().toLocaleDateString(spanish ? "es-US" : "en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }

  if (year) year.textContent = String(new Date().getFullYear());
  writeSignDate();
  document.addEventListener("fwd-lang", writeSignDate);

  const params = new URLSearchParams(window.location.search);
  const initialTier = {
    tier1: "tier1",
    tier2: "tier2",
    tier3: "tier3",
    tier4: "tier4",
    buyout: "buyout-tier2",
    "buyout-tier1": "buyout-tier1",
    "buyout-tier2": "buyout-tier2",
    "buyout-tier3": "buyout-tier3",
    "buyout-tier4": "buyout-tier4",
  };

  function normalizeDomain(value) {
    let s = String(value || "").trim().toLowerCase();
    if (!s) return "";
    s = s.replace(/^https?:\/\//i, "");
    s = s.replace(/^www\./i, "");
    s = s.split("/")[0].split("?")[0].split("#")[0];
    return s.slice(0, 253);
  }

  function isValidDomain(value) {
    const domain = normalizeDomain(value);
    if (!domain || domain.length < 4 || !domain.includes(".")) return false;
    if (!/^[a-z0-9][a-z0-9.-]*[a-z0-9]$/.test(domain) || domain.includes("..")) return false;
    const labels = domain.split(".");
    if (labels.some(function (label) { return !label || label.length > 63; })) return false;
    const tld = labels[labels.length - 1];
    return tld.length >= 2 && /^[a-z]{2,}$/.test(tld);
  }

  function loadState() {
    try {
      return JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "{}");
    } catch {
      return {};
    }
  }

  function saveState() {
    if (!form) return;
    const data = new FormData(form);
    const state = {
      step: currentStep,
      name: data.get("name") || "",
      signedAgreement: document.getElementById("signed-agreement")?.checked || false,
      chosenTier: data.get("chosenTier") || "tier2",
      email: data.get("email") || "",
      phone: data.get("phone") || "",
      companyInformation: data.get("companyInformation") || "",
      domainPreferred: data.get("domainPreferred") || "",
      domainSecondChoice: data.get("domainSecondChoice") || "",
      domainThirdChoice: data.get("domainThirdChoice") || "",
      existingOnlinePresence: data.get("existingOnlinePresence") || "",
      logoMeta,
      addonPerformanceReports: Boolean(performanceReportsInput && performanceReportsInput.checked),
      addonAdminDashboard: Boolean(adminDashboardInput && adminDashboardInput.checked),
      websiteLanguages: (form.querySelector('input[name="websiteLanguages"]:checked') || {}).value || "",
      websiteLanguage: (document.getElementById("website-language") || {}).value || "",
    };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function applyState(state) {
    if (!form || !state) return;
    if (state.name) form.name.value = state.name;
    if (state.signedAgreement) document.getElementById("signed-agreement").checked = true;
    if (state.chosenTier && TIERS[state.chosenTier]) tierSelect.value = state.chosenTier;
    if (state.email) form.email.value = state.email;
    if (state.phone && form.phone) form.phone.value = state.phone;
    if (state.companyInformation) form.companyInformation.value = state.companyInformation;
    if (state.domainPreferred && form.domainPreferred) form.domainPreferred.value = state.domainPreferred;
    if (state.domainSecondChoice && form.domainSecondChoice) {
      form.domainSecondChoice.value = state.domainSecondChoice;
    }
    if (state.domainThirdChoice && form.domainThirdChoice) {
      form.domainThirdChoice.value = state.domainThirdChoice;
    }
    if (state.existingOnlinePresence) form.existingOnlinePresence.value = state.existingOnlinePresence;
    if (state.logoMeta) logoMeta = state.logoMeta;
    if (performanceReportsInput) {
      performanceReportsInput.checked = Boolean(state.addonPerformanceReports);
    }
    if (adminDashboardInput) {
      adminDashboardInput.checked = Boolean(state.addonAdminDashboard);
    }
    if (state.websiteLanguages) {
      const language = form.querySelector('input[name="websiteLanguages"][value="' + state.websiteLanguages + '"]');
      if (language) language.checked = true;
    }
    if (state.websiteLanguage && document.getElementById("website-language")) {
      document.getElementById("website-language").value = state.websiteLanguage;
    }
  }

  function selectedAddOnIds(tier) {
    if (!tier || tier.mode !== "subscription") return [];
    const raw = [];
    if (performanceReportsInput && performanceReportsInput.checked) {
      raw.push("performance_reports");
    }
    if (adminDashboardInput && adminDashboardInput.checked && !adminDashboardInput.disabled) {
      raw.push("admin_dashboard");
    }
    return pricingAddons.normalizeAddOnIds(raw, true);
  }

  function addOnMonthlyCents(tierKey, ids) {
    void tierKey;
    return pricingAddons.addOnMonthlyCents(ids);
  }

  function addOnSummaryLines(tierKey, ids) {
    void tierKey;
    return pricingAddons.addOnSummaryLines(ids);
  }

  const offerSelect = document.getElementById("offer-select");
  const offerAddress = document.getElementById("offer-address");
  const offerAttest = document.getElementById("offer-attest");
  const offerService = document.getElementById("offer-service");
  const offerAddressRow = document.getElementById("offer-address-row");
  const offerAttestRow = document.getElementById("offer-attest-row");
  const offerServiceRow = document.getElementById("offer-service-row");
  let previewRequest = 0;
  let previewTimer = 0;

  function selectedOfferPayload() {
    return {
      offer: offerSelect ? offerSelect.value : "",
      businessAddress: offerAddress ? offerAddress.value : "",
      addressAttested: offerAttest && offerAttest.checked ? "yes" : "no",
      serviceBranch: offerService ? offerService.value : "",
    };
  }

  function languageSummary() {
    const choice = form.querySelector('input[name="websiteLanguages"]:checked');
    if (!choice) return "—";
    if (choice.value === "both") return "English and Spanish";
    const single = document.getElementById("website-language");
    if (single && single.value === "es") return "Spanish only";
    if (single && single.value === "en") return "English only";
    return "One language";
  }

  function syncLanguageFields() {
    const choice = form.querySelector('input[name="websiteLanguages"]:checked');
    const row = document.getElementById("single-language-row");
    const select = document.getElementById("website-language");
    const one = Boolean(choice && choice.value === "one");
    if (row) row.hidden = !one;
    if (select) select.required = one;
  }

  function syncOfferFields() {
    const offer = offerSelect ? offerSelect.value : "";
    const local = offer === "local" || offer === "both";
    const service = offer === "service" || offer === "both";
    if (offerAddressRow) offerAddressRow.hidden = !local;
    if (offerAttestRow) offerAttestRow.hidden = !local;
    if (offerServiceRow) offerServiceRow.hidden = !service;
  }

  function selectedPromoFeatures() {
    const yes = (name) => ((form.querySelector('input[name="' + name + '"]:checked') || {}).value === "yes");
    return { ordering: yes("featureOrdering"), admin: yes("featureAdmin"), multi: yes("featureMulti") };
  }

  function requiredPromoTier(features) {
    if (features.multi) return "tier3";
    if (features.admin) return "tier2";
    if (features.ordering) return "tier1";
    return "tier4";
  }

  function applyPromoTier() {
    if (!promoCode || !tierSelect) return;
    const features = selectedPromoFeatures();
    const required = requiredPromoTier(features);
    const picker = document.getElementById("promo-tier");
    const current = picker && PROMO_RANK[picker.value] >= PROMO_RANK[required] ? picker.value : required;
    if (picker) {
      Array.from(picker.options).forEach((option) => {
        option.disabled = PROMO_RANK[option.value] < PROMO_RANK[required];
      });
      picker.value = current;
    }
    tierSelect.value = current;
    ["ordering", "admin", "multi"].forEach((key) => {
      const note = document.getElementById("promo-note-" + key);
      if (note) note.hidden = !features[key];
    });
    const box = document.getElementById("promo-features");
    if (box) box.hidden = false;
    const tierRow = document.getElementById("tier-select-row");
    if (tierRow) tierRow.hidden = true;
    const approve = document.getElementById("promo-approve-row");
    const approveInput = document.getElementById("promo-approve");
    if (approve) approve.hidden = false;
    if (approveInput) approveInput.required = true;
    const names = {
      tier4: "Tier 4 — Online Flyer",
      tier1: "Tier 1 — Small Business Website",
      tier2: "Tier 2 — Business Management",
      tier3: "Tier 3 — Premium Multi-Department Website",
    };
    const tier = TIERS[current];
    const due = promoSetupCents + (tier.monthlyCents || 0);
    const setLine = (id, value) => {
      const node = document.getElementById(id);
      if (node) node.textContent = value;
    };
    setLine("promo-sum-package", "Recommended package: " + names[current]);
    setLine("promo-sum-regular", "Regular setup fee: $200");
    setLine("promo-sum-discount", "Promotional setup discount: " + Math.round((20000 - promoSetupCents) / 200) + "%");
    setLine("promo-sum-setup", "Setup fee: " + money(promoSetupCents));
    setLine("promo-sum-due", "Due today " + money(due));
    setLine("promo-sum-then", "Then " + money(tier.monthlyCents || 0) + " each month");
  }

  function renderTier() {
    if (promoCode) applyPromoTier();
    const tierKey = tierSelect.value;
    const tier = TIERS[tierKey] || TIERS.tier2;
    const isMonthly = tier.mode === "subscription";
    const dashboardIncluded = tierKey === "tier2" || tierKey === "buyout-tier2";
    const allowDashboard = isMonthly && !dashboardIncluded && tierKey !== "tier4";
    const dashboardIncludedNote = document.getElementById("dashboard-included");
    if (dashboardIncludedNote) dashboardIncludedNote.hidden = !dashboardIncluded;
    if (adminDashboardInput) {
      const adminIncluded = allowDashboard && !(promoCode && selectedPromoFeatures().admin);
      if (!adminIncluded) adminDashboardInput.checked = false;
      adminDashboardInput.disabled = !adminIncluded;
      const dashboardRow = adminDashboardInput.closest("label");
      if (dashboardRow) dashboardRow.hidden = !adminIncluded;
    }
    if (addonsField) addonsField.hidden = !isMonthly;
    const offerFields = document.getElementById("offer-fields");
    if (offerFields) offerFields.hidden = Boolean(promoCode) || !isMonthly;
    syncOfferFields();
    syncLanguageFields();

    const addOnIds = selectedAddOnIds(tier);
    const addonCents = addOnMonthlyCents(tierKey, addOnIds);
    const addonLines = addOnSummaryLines(tierKey, addOnIds);
    if (addonsHidden) {
      addonsHidden.value = isMonthly
        ? addonLines.join("; ") || "None selected"
        : "Not applicable on buy-out";
    }

    const monthlyTotal = (tier.monthlyCents || 0) + addonCents;
    const setupCents = promoCode && isMonthly ? promoSetupCents : LAUNCH_FEE_CENTS;
    const dueToday = isMonthly
      ? setupCents + monthlyTotal
      : tier.dueCents || LAUNCH_FEE_CENTS;
    const dueLabel = isMonthly
      ? money(dueToday) +
        " today (" +
        money(setupCents) +
        " launch + " +
        money(monthlyTotal) +
        " this month)"
      : money(dueToday) + " today, including the $200 setup. One-time payment, not a monthly subscription.";
    const thenLabel = isMonthly
      ? money(monthlyTotal) + "/month until canceled"
      : "No monthly fee";

    tierBreakdown.innerHTML =
      "<header><p class=\"plan-tier\">Selected package</p><h3>" +
      tier.label +
      "</h3><p class=\"plan-price\"><span>" +
      tier.priceLabel +
      "</span></p><p class=\"plan-summary\">" +
      tier.billing +
      "</p></header><ul class=\"plan-features\">" +
      tier.includes.map((item) => "<li>" + item + "</li>").join("") +
      "</ul>";

    const addonDl = addonLines
      .map((line) => "<div><dt>Add-on</dt><dd>" + line + "</dd></div>")
      .join("");

    function writeSummary(firstMonth, dueText, thenText) {
      paymentSummary.innerHTML =
        "<h3>Order summary</h3><dl>" +
        "<div><dt>Plan</dt><dd>" +
        tier.label +
        "</dd></div>" +
        "<div><dt>Launch Fee</dt><dd>" + money(setupCents) + " one-time</dd></div>" +
        "<div><dt>First month</dt><dd>" +
        firstMonth +
        "</dd></div>" +
        addonDl +
        "<div><dt>Due today</dt><dd>" +
        dueText +
        "</dd></div>" +
        "<div><dt>Then</dt><dd>" +
        thenText +
        "</dd></div>" +
        "<div><dt>Name</dt><dd>" +
        (form.name.value || "—") +
        "</dd></div>" +
        "<div><dt>Email</dt><dd>" +
        (form.email.value || "—") +
        "</dd></div>" +
        "<div><dt>Phone</dt><dd>" +
        (formatUsPhone(form.phone && form.phone.value) || form.phone.value || "—") +
        "</dd></div>" +
        "<div><dt>Preferred domain</dt><dd>" +
        (normalizeDomain(form.domainPreferred && form.domainPreferred.value) || "—") +
        "</dd></div>" +
        "<div><dt>Languages</dt><dd>" +
        languageSummary() +
        "</dd></div>" +
        "<div><dt>Agreement</dt><dd>" +
        (document.getElementById("signed-agreement")?.checked ? "Signed" : "Not signed") +
        "</dd></div>" +
        "<div><dt>Logo</dt><dd>" +
        (logoMeta.name || (logoInput && logoInput.files && logoInput.files[0] && logoInput.files[0].name) || "Not uploaded") +
        "</dd></div>" +
        "</dl>";
    }

    writeSummary(isMonthly ? money(monthlyTotal) : "Included in buy-out", dueLabel, thenLabel);
    if (promoCode) return;
    const requestId = ++previewRequest;
    const offerPayload = selectedOfferPayload();
    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => {
    if (requestId !== previewRequest) return;
    fetch("/api/offer-preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tier: tierKey,
        addOns: addOnIds,
        offer: offerPayload.offer,
        businessAddress: offerPayload.businessAddress,
        addressAttested: offerPayload.addressAttested,
        serviceBranch: offerPayload.serviceBranch,
      }),
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!data || requestId !== previewRequest) return;
        const firstMonth = isMonthly
          ? data.discountLabel
            ? data.firstMonthLabel + " (" + data.discountLabel + ")"
            : data.firstMonthLabel
          : "Included in buy-out";
        writeSummary(firstMonth, data.dueLabel, data.thenLabel);
      })
      .catch(() => {});
    }, 450);
  }

  function setStep(step) {
    currentStep = step;
    steps.forEach((section) => {
      const n = Number(section.dataset.step);
      const active = n === step;
      section.classList.toggle("is-active", active);
      section.hidden = !active;
    });
    progress.querySelectorAll("li").forEach((item) => {
      const n = Number(item.dataset.step);
      item.classList.toggle("is-active", n === step);
      item.classList.toggle("is-complete", n < step);
    });
    renderTier();
    saveState();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function formatUsPhone(value) {
    let digits = String(value || "").replace(/\D/g, "");
    if (digits.length === 11 && digits.startsWith("1")) digits = digits.slice(1);
    if (digits.length !== 10) return "";
    return "(" + digits.slice(0, 3) + ") " + digits.slice(3, 6) + "-" + digits.slice(6);
  }

  function validateStep(step) {
    const section = steps.find((s) => Number(s.dataset.step) === step);
    if (!section) return false;
    const fields = Array.from(section.querySelectorAll("input, select, textarea")).filter(
      (el) => el.type !== "file" && el.name !== "honeypot"
    );
    for (const field of fields) {
      if (field.name === "phone") {
        const formatted = formatUsPhone(field.value);
        if (!formatted) {
          field.setCustomValidity(window.fwdT ? window.fwdT("Enter a 10-digit U.S. phone number.") : "Enter a 10-digit U.S. phone number.");
          field.reportValidity();
          return false;
        }
        field.setCustomValidity("");
        field.value = formatted;
      } else if (field.name === "domainPreferred") {
        const normalized = normalizeDomain(field.value);
        if (!isValidDomain(normalized)) {
          field.setCustomValidity(
            window.fwdT
              ? window.fwdT("Enter a valid preferred domain (example: yourbusiness.com). You do not need to own it yet.")
              : "Enter a valid preferred domain (example: yourbusiness.com). You do not need to own it yet."
          );
          field.reportValidity();
          return false;
        }
        field.setCustomValidity("");
        field.value = normalized;
      } else if (field.name === "domainSecondChoice" || field.name === "domainThirdChoice") {
        const raw = String(field.value || "").trim();
        if (raw) {
          const normalized = normalizeDomain(raw);
          if (!isValidDomain(normalized)) {
            field.setCustomValidity(window.fwdT ? window.fwdT("Enter a valid domain name or leave this field blank.") : "Enter a valid domain name or leave this field blank.");
            field.reportValidity();
            return false;
          }
          field.setCustomValidity("");
          field.value = normalized;
        } else if (field.setCustomValidity) {
          field.setCustomValidity("");
        }
      } else if (field.setCustomValidity) {
        field.setCustomValidity("");
      }
      if (!field.checkValidity()) {
        field.reportValidity();
        return false;
      }
    }
    return true;
  }

  function companyLabelFromInfo(text) {
    const firstLine = String(text || "")
      .split(/\n|,/)
      .map((part) => part.trim())
      .find(Boolean);
    return firstLine || "New client";
  }

  async function readLogoBase64() {
    const file = logoInput && logoInput.files && logoInput.files[0];
    if (!file || file.size > MAX_LOGO_BYTES) return null;
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || "");
        const comma = result.indexOf(",");
        resolve({
          base64: comma >= 0 ? result.slice(comma + 1) : result,
          name: file.name,
          type: file.type,
        });
      };
      reader.onerror = () => reject(new Error("Unable to read logo file."));
      reader.readAsDataURL(file);
    });
  }

  async function startStripeCheckout() {
    const data = new FormData(form);
    const companyInformation = String(data.get("companyInformation") || "");
    const logoPayload = await readLogoBase64().catch(() => null);
    const payload = {
      tier: tierSelect.value,
      promo: promoCode,
      features: promoCode ? selectedPromoFeatures() : undefined,
      companyName: companyLabelFromInfo(companyInformation),
      contactName: data.get("name") || "",
      email: data.get("email") || "",
      phone: formatUsPhone(data.get("phone") || "") || data.get("phone") || "",
      address: "",
      existingLinks: data.get("existingOnlinePresence") || "",
      signerName: data.get("name") || "",
      agreementVersion: "service-agreement-v1",
      logoName:
        (logoPayload && logoPayload.name) ||
        (logoInput && logoInput.files && logoInput.files[0] && logoInput.files[0].name) ||
        logoMeta.name ||
        "",
      logoMimeType: (logoPayload && logoPayload.type) || logoMeta.type || "",
      logoBase64: (logoPayload && logoPayload.base64) || "",
      companyInformation,
      domainPreferred: normalizeDomain(data.get("domainPreferred") || ""),
      domainSecondChoice: normalizeDomain(data.get("domainSecondChoice") || ""),
      domainThirdChoice: normalizeDomain(data.get("domainThirdChoice") || ""),
      signedAgreement: document.getElementById("signed-agreement")?.checked ? "yes" : "no",
      addOns: selectedAddOnIds(TIERS[tierSelect.value]),
      offer: promoCode || !offerSelect ? "" : offerSelect.value,
      businessAddress: promoCode || !offerAddress ? "" : offerAddress.value,
      addressAttested: !promoCode && offerAttest && offerAttest.checked ? "yes" : "no",
      serviceBranch: promoCode || !offerService ? "" : offerService.value,
      websiteLanguages: (form.querySelector('input[name="websiteLanguages"]:checked') || {}).value || "",
      websiteLanguage: (document.getElementById("website-language") || {}).value || "",
      _hp_ref: "",
    };

    const response = await fetch("/api/create-checkout-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.skipped || (!result.url && !result.sessionId)) {
      throw new Error(
        result.error ||
          (result.skipped
            ? "We couldn't submit your request. Please try again."
            : "Unable to start Stripe Checkout.")
      );
    }

    if (result.url) {
      window.location.href = result.url;
      return;
    }

    if (window.Stripe && result.publishableKey && result.sessionId) {
      const stripe = window.Stripe(result.publishableKey);
      const { error } = await stripe.redirectToCheckout({ sessionId: result.sessionId });
      if (error) throw new Error(error.message || "Stripe redirect failed.");
      return;
    }

    throw new Error("Stripe Checkout did not return a session.");
  }

  if (logoInput) {
    logoInput.addEventListener("change", () => {
      statusEl.textContent = "";
      statusEl.classList.remove("is-error");
      const file = logoInput.files && logoInput.files[0];
      if (!file) return;
      if (file.size > MAX_LOGO_BYTES) {
        logoInput.value = "";
        statusEl.classList.add("is-error");
        statusEl.textContent = "Logo must be 1.2MB or smaller.";
        if (window.fwdApplyLang) window.fwdApplyLang();
        return;
      }
      logoMeta = { name: file.name, type: file.type };
      const reader = new FileReader();
      reader.onload = () => {
        logoPreviewImg.src = String(reader.result || "");
        logoPreview.hidden = false;
        saveState();
      };
      reader.readAsDataURL(file);
    });
  }

  if (logoClear) {
    logoClear.addEventListener("click", () => {
      logoMeta = { name: "", type: "" };
      logoInput.value = "";
      logoPreview.hidden = true;
      logoPreviewImg.removeAttribute("src");
      saveState();
    });
  }

  form?.querySelectorAll("[data-next]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!validateStep(currentStep)) return;
      setStep(Math.min(4, currentStep + 1));
    });
  });

  form?.querySelectorAll("[data-back]").forEach((btn) => {
    btn.addEventListener("click", () => setStep(Math.max(1, currentStep - 1)));
  });

  tierSelect?.addEventListener("change", () => {
    renderTier();
    saveState();
  });
  form?.querySelectorAll('input[name="websiteLanguages"]').forEach((input) => {
    input.addEventListener("change", () => {
      syncLanguageFields();
      renderTier();
      saveState();
    });
  });
  document.getElementById("website-language")?.addEventListener("change", () => {
    renderTier();
    saveState();
  });
  [offerSelect, offerAddress, offerAttest, offerService].forEach((field) => {
    if (!field) return;
    field.addEventListener("input", () => {
      renderTier();
      saveState();
    });
    field.addEventListener("change", () => {
      renderTier();
      saveState();
    });
  });

  form?.phone?.addEventListener("blur", () => {
    const formatted = formatUsPhone(form.phone.value);
    if (formatted) form.phone.value = formatted;
    saveState();
  });

  performanceReportsInput?.addEventListener("change", () => {
    renderTier();
    saveState();
  });
  adminDashboardInput?.addEventListener("change", () => {
    renderTier();
    saveState();
  });

  form?.addEventListener("input", () => saveState());

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!validateStep(1) || !validateStep(2) || !validateStep(3) || !validateStep(4)) {
      return;
    }

    statusEl.classList.remove("is-error");
    statusEl.textContent = "Saving your details and opening secure Stripe Checkout…";
    payBtn.disabled = true;

    try {
      await startStripeCheckout();
    } catch (error) {
      statusEl.classList.add("is-error");
      statusEl.textContent = error.message || "Submission failed. Please try again.";
      payBtn.disabled = false;
    }
  });

  function showOutcome() {
    if (params.get("success") === "1") {
      form.hidden = true;
      progress.hidden = true;
      successPanel.hidden = false;
      sessionStorage.removeItem(STORAGE_KEY);
      if (params.get("promo") === "tier4-setup" && typeof window.gtag === "function") {
        window.gtag("event", "promo_checkout_paid", { promo_id: "tier4-setup" });
      }
      return true;
    }
    if (params.get("canceled") === "1") {
      form.hidden = true;
      progress.hidden = true;
      canceledPanel.hidden = false;
      return true;
    }
    return false;
  }

  resumeBtn?.addEventListener("click", () => {
    canceledPanel.hidden = true;
    form.hidden = false;
    progress.hidden = false;
    setStep(4);
    history.replaceState({}, "", "/onboarding.html");
  });

  const saved = loadState();
  const storedOffer = (() => {
    try {
      return JSON.parse(sessionStorage.getItem("fwSelectedOffer") || "null");
    } catch {
      return null;
    }
  })();
  const offerParam = params.get("offer") || (storedOffer && storedOffer.offer) || "";
  if (offerSelect && ["local", "service", "both"].includes(offerParam)) offerSelect.value = offerParam;
  if (offerAddress && storedOffer && storedOffer.address) offerAddress.value = storedOffer.address;
  if (offerAttest && storedOffer && storedOffer.attested) offerAttest.checked = true;
  if (offerService && storedOffer && storedOffer.service) offerService.value = storedOffer.service;
  promoCode = params.get("promo") === "tier4-setup" ? "tier4-setup" : "";
  if (promoCode) {
    fetch("/api/tier4-promo", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((quote) => {
        if (quote && typeof quote.setupFeeCents === "number") promoSetupCents = quote.setupFeeCents;
        renderTier();
        if (window.fwdApplyLang) window.fwdApplyLang();
      })
      .catch(() => {});
    document.getElementById("promo-tier")?.addEventListener("change", () => {
      renderTier();
      saveState();
    });
    form?.querySelectorAll('input[name^="feature"]').forEach((input) => {
      input.addEventListener("change", () => {
        const picker = document.getElementById("promo-tier");
        if (picker) picker.value = requiredPromoTier(selectedPromoFeatures());
        renderTier();
        saveState();
      });
    });
  }
  const tierParam = params.get("tier");
  if (promoCode && tierSelect) {
    tierSelect.value = "tier4";
    const tierField = tierSelect.closest(".form-row");
    if (tierField) tierField.hidden = true;
  } else if (tierParam && initialTier[tierParam]) {
    tierSelect.value = initialTier[tierParam];
  } else if (saved.chosenTier && TIERS[saved.chosenTier]) {
    tierSelect.value = saved.chosenTier;
  } else {
    tierSelect.value = "tier2";
  }

  applyState(saved);

  if (!showOutcome()) {
    setStep(saved.step && saved.step >= 1 && saved.step <= 4 ? saved.step : 1);
  } else {
    renderTier();
  }
})();
