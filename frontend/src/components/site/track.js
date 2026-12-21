// Sends website events (form sent, newsletter sign-up, chat started) to Google Tag Manager / Analytics / Ads.
// Does nothing unless tracking is set up in Admin → Tags & tracking (window.__track is printed by TrackingTags).
export function track(event, params = {}) {
  try {
    const t = window.__track;
    if (!t || !t.events) return;
    if (t.gtm) window.dataLayer.push({ event, ...params });
    if (t.ga && typeof window.gtag === "function") window.gtag("event", event, params);
    if (event === "generate_lead" && t.gads && t.label && typeof window.gtag === "function") {
      window.gtag("event", "conversion", { send_to: `${t.gads}/${t.label}` });
    }
  } catch {
    // tracking must never break the page
  }
}
