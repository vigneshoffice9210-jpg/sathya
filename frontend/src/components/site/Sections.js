import Image from "next/image";
import Link from "next/link";
import Icon from "@/components/Icon";
import { IMAGES } from "@backend/lib/defaults";

export function Marquee({ items }) {
  const list = [...items, ...items];
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee__track">
        {list.map((t, i) => <span key={i}>{t}</span>)}
      </div>
    </div>
  );
}

export function SectionHead({ eyebrow, title, lead, as: H = "h2" }) {
  return (
    <div className="section__head">
      <span className="eyebrow reveal">{eyebrow}</span>
      <H className="section__title reveal" data-delay="100">{title}</H>
      {lead && <p className="section__lead reveal" data-delay="150">{lead}</p>}
    </div>
  );
}

export function AboutBlock({ settings, more = true, preload = false }) {
  return (
    <div className="container about__grid">
      <div className="about__media reveal">
        <div className="about__img about__img--main">
          <Image src={IMAGES.about} alt="Developers working together in a modern office" fill preload={preload} sizes="(max-width: 1080px) 100vw, 560px" />
        </div>
        <div className="about__img about__img--small">
          <Image src={IMAGES.aboutSmall} alt="Laptop showing code" fill sizes="280px" />
        </div>
        <div className="about__badge">
          <span className="counter" data-target={settings.stat_years}>{settings.stat_years}</span><span>+</span>
          <small>Years of<br />experience</small>
        </div>
      </div>
      <div className="about__content">
        <span className="eyebrow reveal">About Sathya Infosystems</span>
        <h2 className="section__title reveal" data-delay="100">Your technology partner from idea to launch and beyond</h2>
        <p className="reveal" data-delay="150">
          Sathya Infosystems is a full-service IT company specialising in web development, mobile application
          development and internet marketing. We combine clean design, solid engineering and data-driven marketing to
          help startups, small businesses and enterprises succeed online.
        </p>
        <ul className="checklist reveal" data-delay="200">
          <li>Custom solutions built around your business goals</li>
          <li>Responsive, fast and SEO-ready by default</li>
          <li>Transparent pricing and dedicated project managers</li>
          <li>Ongoing support, maintenance and growth marketing</li>
        </ul>
        <div className="reveal" data-delay="250" style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
          <Link href="/contact" className="btn btn--primary magnetic">Talk to Our Experts</Link>
          {more && <Link href="/about" className="btn btn--ghost">More about us</Link>}
        </div>
      </div>
    </div>
  );
}

export function StatsStrip({ settings }) {
  const stats = [
    [settings.stat_projects, "+", "Projects delivered"],
    [settings.stat_clients, "+", "Happy clients"],
    [settings.stat_team, "+", "Team members"],
    [settings.stat_retention, "%", "Client retention"],
  ];
  return (
    <section className="stats" aria-label="Company statistics">
      <div className="container stats__grid">
        {stats.map(([n, suffix, label], i) => (
          <div className="stat reveal" data-delay={i * 100} key={label}>
            <span className="stat__num"><span className="counter" data-target={n}>{n}</span>{suffix}</span>
            <span className="stat__label">{label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export const PROCESS_STEPS = [
  {
    title: "Discover",
    short: "We learn about your business, goals, audience and competitors.",
    long: "Every project starts with listening. We run a discovery call to understand your business, your customers and what success looks like, then study your competitors and market. You receive a clear proposal with scope, timeline and fixed pricing.",
    tags: ["Requirement analysis", "Competitor research", "Proposal & estimate"],
  },
  {
    title: "Design",
    short: "Wireframes and visual designs that reflect your brand and convert visitors.",
    long: "Our designers map the user journey with wireframes, then create pixel-perfect visual designs that reflect your brand. You review interactive prototypes and request changes before a single line of code is written.",
    tags: ["Wireframes", "UI/UX design", "Clickable prototypes"],
  },
  {
    title: "Develop",
    short: "Clean, tested code built on modern, secure and scalable technology.",
    long: "Developers build your product in short sprints with regular demos, so you always see progress. Every feature is tested across devices and browsers, and we follow security and performance best practices throughout.",
    tags: ["Agile sprints", "Quality assurance", "Security & performance"],
  },
  {
    title: "Launch & Grow",
    short: "Go live, then grow with SEO, marketing and ongoing support.",
    long: "We handle deployment, domain, hosting and analytics setup, then stay with you after launch. Our support plans cover updates, backups and monitoring, and our marketing team helps you attract and convert more customers.",
    tags: ["Deployment", "Training", "Support & marketing"],
  },
];

export function ProcessTimeline() {
  return (
    <ol className="timeline">
      {PROCESS_STEPS.map((s, i) => (
        <li className="timeline__item reveal" data-delay={i * 100} key={s.title}>
          <span className="timeline__dot">{i + 1}</span>
          <h3 style={{ fontSize: "1.2rem" }}>{s.title}</h3>
          <p>{s.short}</p>
        </li>
      ))}
    </ol>
  );
}

const FEATURES = [
  ["shield", "Secure & Reliable", "Best-practice security and rock-solid hosting setups."],
  ["bolt", "Fast Delivery", "Agile sprints and clear milestones keep projects on time."],
  ["tag", "Affordable Pricing", "Packages that fit startups and scale with enterprises."],
  ["headset", "Dedicated Support", "A real team that answers when you need help."],
];

export function WhyBlock({ more = true }) {
  return (
    <div className="container why__grid">
      <div>
        <span className="eyebrow reveal">Why choose us</span>
        <h2 className="section__title reveal" data-delay="100">Quality work, honest pricing, real results</h2>
        <p className="reveal" data-delay="150">
          We treat every project like our own. Our team focuses on what matters to you: a product that works
          beautifully, launches on schedule and brings measurable growth.
        </p>
        <div className="progress-list reveal" data-delay="200">
          {[["Web Development", 98], ["Mobile Apps", 95], ["Digital Marketing", 92]].map(([label, pct]) => (
            <div className="progress" key={label}>
              <div className="progress__head"><span>{label}</span><span>{pct}%</span></div>
              <div className="progress__bar"><span data-width={pct} /></div>
            </div>
          ))}
        </div>
        {more && (
          <p className="reveal" data-delay="250" style={{ marginTop: 30 }}>
            <Link href="/why-us" className="link-arrow">Why clients choose us <Icon name="arrow" size={16} /></Link>
          </p>
        )}
      </div>
      <div className="features">
        {FEATURES.map(([icon, title, text], i) => (
          <div className="feature reveal" data-delay={i * 100} key={title}>
            <div className="feature__icon"><Icon name={icon} size={26} /></div>
            <h3 style={{ fontSize: "1.15rem" }}>{title}</h3>
            <p>{text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CtaBanner({ title = "Ready to take your business online?", text = "Tell us about your project and get a free consultation and quote within 24 hours." }) {
  return (
    <section className="cta">
      <div className="container cta__inner reveal">
        <div>
          <h2>{title}</h2>
          <p>{text}</p>
        </div>
        <Link href="/contact" className="btn btn--white btn--lg magnetic">Get a Free Quote</Link>
      </div>
    </section>
  );
}

/** One card per service category with links to its top services – used for internal linking across pages. */
export function CategoryLinks({ categories, eyebrow = "What we do", title = "Explore our services", exclude }) {
  const list = categories.filter((c) => c.slug !== exclude);
  if (!list.length) return null;
  return (
    <div className="container">
      <SectionHead eyebrow={eyebrow} title={title} />
      <div className="cat-links">
        {list.map((c, i) => (
          <div className="cat-link reveal" data-delay={i * 100} key={c.slug}>
            <div className="feature__icon"><Icon name={c.icon} size={26} /></div>
            <h3><Link href={c.href}>{c.name}</Link></h3>
            <p>{c.description}</p>
            <ul>
              {c.services.slice(0, 4).map((s) => (
                <li key={s.slug}><Link href={s.href}>{s.title}</Link></li>
              ))}
            </ul>
            <Link href={c.href} className="link-arrow">
              All {c.services.length} {c.name.toLowerCase()} services <Icon name="arrow" size={16} />
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
