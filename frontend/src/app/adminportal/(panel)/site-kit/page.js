import Link from "next/link";
import { Suspense } from "react";
import AIcon from "@/components/admin/AIcon";
import { PageSpeedButton, RefreshButton } from "@/components/admin/SiteKitButtons";
import { BarList, LineChart, ScoreRing, Stat, fmtDuration, fmtNum, fmtPct, fmtPos } from "@/components/admin/SiteKitUI";
import { requireAdmin } from "@backend/lib/auth";
import { can } from "@backend/lib/permissions";
import { googleConnection } from "@backend/lib/integrations";
import { RANGES, analyticsReport, isPublicUrl, lastCached, pageSpeedUrl, searchConsoleReport } from "@backend/lib/google";
import { timeAgo } from "@backend/lib/format";

export const metadata = { title: "Site Kit" };

const BLUE = "#1a73e8", PURPLE = "#7b4fd6", GREEN = "#0f9d58", ORANGE = "#e8710a";

const pathOf = (url) => {
  try { return new URL(url).pathname || "/"; } catch { return url; }
};

function Updated({ report }) {
  if (!report?.fetchedAt) return null;
  return <span className="a-muted a-small">Updated {timeAgo(report.fetchedAt)}</span>;
}

function ReportError({ title, message, isAdmin }) {
  return (
    <div className="sk-error" role="alert">
      <AIcon name="alert" size={18} />
      <div>
        <strong>{title} couldn&apos;t load</strong>
        <p>{message}</p>
        {isAdmin && <Link href="/adminportal/site-kit/connect" className="a-link">Check the Google connection →</Link>}
      </div>
    </div>
  );
}

function NotConnected({ what, isAdmin, steps }) {
  return (
    <div className="sk-empty">
      <p><strong>{what} isn&apos;t connected yet.</strong> {steps}</p>
      {isAdmin ? <Link href="/adminportal/site-kit/connect" className="a-btn a-btn--primary a-btn--sm"><AIcon name="plug" size={16} /> Connect Google</Link> : <p className="a-muted a-small">Ask an administrator to connect it.</p>}
    </div>
  );
}

/* ---------------- Search Console ---------------- */

async function SearchCard({ days, isAdmin }) {
  const r = await searchConsoleReport(days);
  return (
    <section className="a-card sk-card">
      <div className="sk-card__head">
        <h2><span className="sk-logo sk-logo--gsc" aria-hidden="true" /> Search – how people find you on Google</h2>
        <Updated report={r} />
      </div>
      {r.notConnected ? (
        <NotConnected what="Search Console" isAdmin={isAdmin} steps="See how often your site appears on Google, which searches bring visitors and your average position." />
      ) : r.error ? (
        <ReportError title="Search Console" message={r.error} isAdmin={isAdmin} />
      ) : (
        <>
          <div className="sk-stats">
            <Stat label="Clicks from Google" value={fmtNum(r.totals.clicks)} now={r.totals.clicks} before={r.previous.clicks} />
            <Stat label="Times shown (impressions)" value={fmtNum(r.totals.impressions)} now={r.totals.impressions} before={r.previous.impressions} />
            <Stat label="Click-through rate" value={fmtPct(r.totals.ctr)} now={r.totals.ctr} before={r.previous.ctr} />
            <Stat label="Average position" value={fmtPos(r.totals.position)} now={r.totals.position} before={r.previous.position} lowerIsBetter hint="Lower is better" />
          </div>
          <LineChart label="Search clicks and impressions per day" data={r.daily}
            series={[{ key: "impressions", label: "Impressions", color: PURPLE }, { key: "clicks", label: "Clicks", color: BLUE }]} />
          <div className="sk-grid2">
            <div>
              <h3>Top searches</h3>
              {r.queries.length ? (
                <table className="a-table sk-table">
                  <thead><tr><th>Search term</th><th className="num">Clicks</th><th className="num">Shown</th><th className="num">Position</th></tr></thead>
                  <tbody>{r.queries.map((q) => <tr key={q.query}><td>{q.query}</td><td className="num">{fmtNum(q.clicks)}</td><td className="num">{fmtNum(q.impressions)}</td><td className="num">{fmtPos(q.position)}</td></tr>)}</tbody>
                </table>
              ) : <p className="a-muted a-small">No searches yet. New sites take a few weeks to appear.</p>}
            </div>
            <div>
              <h3>Top pages in search</h3>
              {r.pages.length ? (
                <table className="a-table sk-table">
                  <thead><tr><th>Page</th><th className="num">Clicks</th><th className="num">Position</th></tr></thead>
                  <tbody>{r.pages.map((p) => <tr key={p.page}><td><a href={p.page} target="_blank" rel="noopener">{pathOf(p.page)}</a></td><td className="num">{fmtNum(p.clicks)}</td><td className="num">{fmtPos(p.position)}</td></tr>)}</tbody>
                </table>
              ) : <p className="a-muted a-small">No pages yet.</p>}
            </div>
          </div>
          <p className="sk-foot a-muted a-small">{r.range.start} to {r.range.end}. Google shares search data with a 2–3 day delay. <a href="https://search.google.com/search-console" target="_blank" rel="noopener">Open Search Console ↗</a></p>
        </>
      )}
    </section>
  );
}

/* ---------------- Analytics ---------------- */

async function AnalyticsCard({ days, isAdmin }) {
  const r = await analyticsReport(days);
  return (
    <section className="a-card sk-card">
      <div className="sk-card__head">
        <h2><span className="sk-logo sk-logo--ga" aria-hidden="true" /> Visitors – what people do on your site</h2>
        <Updated report={r} />
      </div>
      {r.notConnected ? (
        <NotConnected what="Google Analytics" isAdmin={isAdmin} steps="See how many people visit, where they come from and which pages they read." />
      ) : r.error ? (
        <ReportError title="Google Analytics" message={r.error} isAdmin={isAdmin} />
      ) : (
        <>
          <div className="sk-stats">
            <Stat label="Visitors" value={fmtNum(r.totals.users)} now={r.totals.users} before={r.previous.users} />
            <Stat label="New visitors" value={fmtNum(r.totals.newUsers)} now={r.totals.newUsers} before={r.previous.newUsers} />
            <Stat label="Page views" value={fmtNum(r.totals.views)} now={r.totals.views} before={r.previous.views} />
            <Stat label="Avg. visit length" value={fmtDuration(r.totals.avgSession)} now={r.totals.avgSession} before={r.previous.avgSession} />
          </div>
          <LineChart label="Visitors and visits per day" data={r.daily}
            series={[{ key: "sessions", label: "Visits", color: ORANGE }, { key: "users", label: "Visitors", color: GREEN }]} />
          <div className="sk-grid3">
            <div>
              <h3>Most viewed pages</h3>
              {r.pages.length ? (
                <table className="a-table sk-table">
                  <thead><tr><th>Page</th><th className="num">Views</th></tr></thead>
                  <tbody>{r.pages.map((p) => <tr key={p.page}><td><a href={p.page} target="_blank" rel="noopener">{p.page}</a></td><td className="num">{fmtNum(p.views)}</td></tr>)}</tbody>
                </table>
              ) : <p className="a-muted a-small">No page views yet.</p>}
            </div>
            <div>
              <h3>Where visitors come from</h3>
              <BarList items={r.channels.map((c) => ({ name: c.name, value: c.sessions }))} valueLabel="Visits by channel" />
            </div>
            <div>
              <h3>Devices</h3>
              <BarList items={r.devices.map((d) => ({ name: d.name[0]?.toUpperCase() + d.name.slice(1), value: d.users }))} valueLabel="Visitors by device" />
            </div>
          </div>
          <p className="sk-foot a-muted a-small">Last {days} days, compared with the {days} days before. <a href="https://analytics.google.com/" target="_blank" rel="noopener">Open Google Analytics ↗</a></p>
        </>
      )}
    </section>
  );
}

/* ---------------- PageSpeed ---------------- */

const RATING = { FAST: "Good", AVERAGE: "Needs work", SLOW: "Poor" };

function PageSpeedResult({ r, strategy, label }) {
  return (
    <div className="sk-psi">
      <div className="sk-psi__head">
        <h3>{label}</h3>
        {r ? <span className="a-muted a-small">Tested {timeAgo(r.fetchedAt)}</span> : <span className="a-muted a-small">Not tested yet</span>}
      </div>
      {r && (
        <>
          <div className="sk-rings">
            <ScoreRing score={r.scores.performance} label="Speed" />
            <ScoreRing score={r.scores.accessibility} label="Accessibility" />
            <ScoreRing score={r.scores.bestPractices} label="Best practices" />
            <ScoreRing score={r.scores.seo} label="SEO" />
          </div>
          <dl className="sk-metrics">
            <div><dt>First content</dt><dd>{r.lab.fcp || "–"}</dd></div>
            <div><dt>Largest content (LCP)</dt><dd>{r.lab.lcp || "–"}</dd></div>
            <div><dt>Blocking time</dt><dd>{r.lab.tbt || "–"}</dd></div>
            <div><dt>Layout shift (CLS)</dt><dd>{r.lab.cls || "–"}</dd></div>
          </dl>
          {r.field && (
            <p className="a-small">
              <strong>Real visitors (Chrome data):</strong> {RATING[r.field.overall] || "–"}
              {r.field.lcp && ` · LCP ${r.field.lcp.value}`}{r.field.inp && ` · INP ${r.field.inp.value}`}{r.field.cls && ` · CLS ${r.field.cls.value}`}
            </p>
          )}
          {r.opportunities?.length > 0 && (
            <details className="a-help">
              <summary>How to make it faster ({r.opportunities.length})</summary>
              <ul>{r.opportunities.map((o) => <li key={o.title}>{o.title} <span className="a-muted">– saves about {o.saving}</span></li>)}</ul>
            </details>
          )}
        </>
      )}
      <PageSpeedButton strategy={strategy} label={label.toLowerCase()} hasResult={Boolean(r)} />
    </div>
  );
}

async function PageSpeedCard({ isAdmin }) {
  const [c, mobile, desktop] = await Promise.all([googleConnection(), lastCached("psi:mobile"), lastCached("psi:desktop")]);
  const url = pageSpeedUrl(c);
  const publicUrl = isPublicUrl(url);
  return (
    <section className="a-card sk-card">
      <div className="sk-card__head">
        <h2><span className="sk-logo sk-logo--psi" aria-hidden="true" /> Speed – PageSpeed Insights</h2>
        {publicUrl && <span className="a-muted a-small">Testing <a href={url} target="_blank" rel="noopener">{url}</a></span>}
      </div>
      {!publicUrl ? (
        <div className="sk-empty">
          <p><strong>PageSpeed needs your live website address.</strong> Google can&apos;t open {url || "this address"} from the internet.</p>
          {isAdmin ? <Link href="/adminportal/site-kit/connect#psi" className="a-btn a-btn--ghost a-btn--sm">Set the page to test</Link> : <p className="a-muted a-small">Ask an administrator to set it.</p>}
        </div>
      ) : (
        <div className="sk-grid2">
          <PageSpeedResult r={mobile} strategy="mobile" label="Mobile" />
          <PageSpeedResult r={desktop} strategy="desktop" label="Desktop" />
        </div>
      )}
      <p className="sk-foot a-muted a-small">Scores: 90–100 good, 50–89 needs work, under 50 poor. Google uses mobile speed for ranking. <a href={`https://pagespeed.web.dev/analysis?url=${encodeURIComponent(url)}`} target="_blank" rel="noopener">Full report ↗</a></p>
    </section>
  );
}

const Loading = ({ title }) => (
  <section className="a-card sk-card sk-card--loading" aria-busy="true">
    <div className="sk-card__head"><h2>{title}</h2><span className="a-muted a-small">Loading from Google…</span></div>
    <div className="sk-stats">{[0, 1, 2, 3].map((i) => <div key={i} className="sk-skel sk-skel--stat" />)}</div>
    <div className="sk-skel sk-skel--chart" />
  </section>
);

export default async function SiteKitPage({ searchParams }) {
  const admin = await requireAdmin({ perm: "sitekit" });
  const sp = await searchParams;
  const days = RANGES.includes(Number(sp.range)) ? Number(sp.range) : 28;
  const isAdmin = can(admin, "google");
  const c = await googleConnection();
  const connected = Boolean(c.account && (c.gscProperty || c.ga4Property));

  return (
    <>
      <div className="a-head a-head--row">
        <div>
          <h1>Site Kit</h1>
          <p className="a-muted">Google Search Console, Analytics and PageSpeed for your website, in one place.</p>
        </div>
        <div className="sk-toolbar">
          <nav className="sk-range" aria-label="Date range">
            {RANGES.map((r) => (
              <Link key={r} href={`/adminportal/site-kit?range=${r}`} className={r === days ? "active" : undefined} aria-current={r === days ? "true" : undefined}>Last {r} days</Link>
            ))}
          </nav>
          {connected && <RefreshButton />}
          {isAdmin && <Link href="/adminportal/site-kit/connect" className="a-btn a-btn--ghost a-btn--sm"><AIcon name="plug" size={16} /> {connected ? "Connection" : "Connect Google"}</Link>}
        </div>
      </div>

      {!connected && (
        <div className="a-alert a-alert--info sk-intro">
          <strong>Get started:</strong> {isAdmin ? <>connect your Google account once (about 10 minutes, with step-by-step help) to see search and visitor data here. <Link href="/adminportal/site-kit/connect">Connect Google →</Link></> : "an administrator needs to connect Google before search and visitor data appear here."} PageSpeed works without connecting.
        </div>
      )}

      <Suspense fallback={<Loading title="Search – how people find you on Google" />}>
        <SearchCard days={days} isAdmin={isAdmin} />
      </Suspense>
      <Suspense fallback={<Loading title="Visitors – what people do on your site" />}>
        <AnalyticsCard days={days} isAdmin={isAdmin} />
      </Suspense>
      <Suspense fallback={<Loading title="Speed – PageSpeed Insights" />}>
        <PageSpeedCard isAdmin={isAdmin} />
      </Suspense>
    </>
  );
}
