import Script from "next/script";
import CookieConsent from "./CookieConsent";

// Prints Google Tag Manager, Google Analytics 4, Google Ads and custom code on public pages
// (never in the admin), as set in Admin → Tags & tracking. IDs are format-checked in lib/integrations.js.
const js = (v) => JSON.stringify(v).replace(/</g, "\\u003c");

function tagScript(c) {
  const gtagId = c.ga4 || c.gads;
  return [
    "window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;",
    `window.__track=${js({ gtm: Boolean(c.gtm), ga: Boolean(gtagId), events: c.events, gads: c.gads, label: c.gadsLeadLabel })};`,
    // Google Consent Mode v2: nothing is stored until the visitor accepts (only when the cookie banner is on)
    c.consent &&
      "var cc=null;try{cc=localStorage.getItem('cookie_consent')}catch(e){}var cg=cc==='granted'?'granted':'denied';" +
        "gtag('consent','default',{ad_storage:cg,ad_user_data:cg,ad_personalization:cg,analytics_storage:cg,wait_for_update:500});",
    c.gtm &&
      `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${js(c.gtm)});`,
    gtagId &&
      `var gs=document.createElement('script');gs.async=true;gs.src='https://www.googletagmanager.com/gtag/js?id='+${js(gtagId)};document.head.appendChild(gs);gtag('js',new Date());` +
        (c.ga4 ? `gtag('config',${js(c.ga4)});` : "") +
        (c.gads ? `gtag('config',${js(c.gads)});` : ""),
  ].filter(Boolean).join("");
}

// Custom snippets are pasted HTML; scripts inside them must be re-created to run.
function injectScript(html, where) {
  return `(function(){var t=document.createElement('template');t.innerHTML=${js(html)};var target=${where === "head" ? "document.head" : "document.body"};var first=target.firstChild;Array.prototype.slice.call(t.content.childNodes).forEach(function(n){if(n.nodeName==='SCRIPT'){var s=document.createElement('script');for(var i=0;i<n.attributes.length;i++)s.setAttribute(n.attributes[i].name,n.attributes[i].value);s.text=n.textContent;n=s}${where === "head" ? "target.appendChild(n)" : "target.insertBefore(n,first)"}})})();`;
}

export default function TrackingTags({ config: c }) {
  const hasTags = c.gtm || c.ga4 || c.gads;
  return (
    <>
      {hasTags && <Script id="site-tags" strategy="afterInteractive" dangerouslySetInnerHTML={{ __html: tagScript(c) }} />}
      {c.gtm && (
        <noscript>
          <iframe src={`https://www.googletagmanager.com/ns.html?id=${c.gtm}`} height="0" width="0" style={{ display: "none", visibility: "hidden" }} title="Google Tag Manager" />
        </noscript>
      )}
      {c.customHead && <Script id="custom-head" strategy="afterInteractive" dangerouslySetInnerHTML={{ __html: injectScript(c.customHead, "head") }} />}
      {c.customBody && <Script id="custom-body" strategy="afterInteractive" dangerouslySetInnerHTML={{ __html: injectScript(c.customBody, "body") }} />}
      {c.consent && <CookieConsent text={c.consentText} link={c.consentLink} />}
    </>
  );
}
