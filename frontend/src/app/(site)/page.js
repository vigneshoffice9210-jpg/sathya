import Link from "next/link";
import Icon from "@/components/Icon";
import SiteImage from "@/components/SiteImage";
import HeroCanvas from "@/components/site/HeroCanvas";
import Typed from "@/components/site/Typed";
import ServiceTabs from "@/components/site/ServiceTabs";
import PostCard from "@/components/site/PostCard";
import { AboutBlock, CtaBanner, Marquee, ProcessTimeline, SectionHead, StatsStrip, WhyBlock } from "@/components/site/Sections";
import { getCategories, getPage, getPublishedPosts, getSettings, pageMetadata } from "@backend/lib/data";
import { DEFAULT_CATEGORIES } from "@backend/lib/defaults";

export const revalidate = 300;

export async function generateMetadata() {
  return pageMetadata("home");
}

const TYPED_WORDS = ["websites", "mobile apps", "online stores", "brands", "campaigns"];

export default async function HomePage() {
  const [categories, settings, page, posts] = await Promise.all([getCategories(), getSettings(), getPage("home"), getPublishedPosts()]);
  const marqueeItems = categories.flatMap((c) => c.services.map((s) => s.title));

  return (
    <>
      <section className="hero hero--dark" data-dark-hero="">
        <HeroCanvas rgb="159,208,247" />
        <div className="hero__grid" aria-hidden="true" />
        <div className="hero__glow hero__glow--1" aria-hidden="true" />
        <div className="hero__glow hero__glow--2" aria-hidden="true" />

        <div className="container hero__inner">
          <div className="hero__content">
            <span className="hero__badge reveal"><span className="hero__badge-dot" aria-hidden="true" />{page.eyebrow}</span>
            <h1 className="hero__title reveal" data-delay="100">
              We build <Typed words={TYPED_WORDS} /> that grow your business.
            </h1>
            <p className="hero__text reveal" data-delay="200">{page.lead}</p>
            <div className="hero__actions reveal" data-delay="300">
              <Link href="/contact" className="btn btn--primary btn--lg magnetic hero__cta">
                Start Your Project <Icon name="arrow" size={18} />
              </Link>
              <Link href="/services" className="btn btn--lg hero__ghost">Explore Services</Link>
            </div>
            <dl className="hero__stats reveal" data-delay="400">
              <div><dt>Years of experience</dt><dd>{settings.stat_years}+</dd></div>
              <div><dt>Projects delivered</dt><dd>{settings.stat_projects}+</dd></div>
              <div><dt>Happy clients</dt><dd>{settings.stat_clients}+</dd></div>
            </dl>
          </div>

          {/* Service photo collage: one photo per service category (Admin → Services → Edit category → Image) */}
          <div className="hero__gallery reveal" data-delay="200">
            {categories.slice(0, 3).map((c, i) => (
              <Link key={c.slug} href={c.href} className={`hero__shot hero__shot--${i + 1}`}>
                <SiteImage
                  src={c.image_url || DEFAULT_CATEGORIES[i]?.image_url}
                  alt={`${c.name} services by Sathya Infosystems`}
                  fill
                  sizes={i === 0 ? "(max-width: 760px) 92vw, (max-width: 1080px) 60vw, 380px" : "(max-width: 760px) 46vw, (max-width: 1080px) 40vw, 300px"}
                  {...(i === 0 ? { preload: true } : {})}
                />
                <span className="hero__shot-label">
                  <span className="hero__shot-icon"><Icon name={c.icon || "code"} size={18} /></span>
                  <span className="hero__shot-text"><strong>{c.name}</strong><small>{c.services.length} services</small></span>
                  <Icon name="arrow" size={16} />
                </span>
              </Link>
            ))}
            <div className="hero__chip hero__chip--launch" aria-hidden="true">
              <span className="hero__chip-icon hero__chip-icon--green"><Icon name="check" size={16} /></span>
              <span><strong>Launched</strong><small>On time, on budget</small></span>
            </div>
            <div className="hero__chip hero__chip--growth" aria-hidden="true">
              <span className="hero__chip-icon"><Icon name="chart" size={16} /></span>
              <span><strong>+128%</strong><small>Organic traffic</small></span>
            </div>
          </div>
        </div>

        <div className="container hero__services reveal" data-delay="500">
          {categories.map((c) => (
            <Link key={c.slug} href={c.href} className="hero__svc">
              <span className="hero__svc-icon"><Icon name={c.icon || "code"} size={22} /></span>
              <span className="hero__svc-text"><strong>{c.name}</strong><small>{c.services.length} services</small></span>
              <Icon name="arrow" size={18} />
            </Link>
          ))}
        </div>
      </section>

      <Marquee items={marqueeItems} />

      <section className="section about" id="about">
        <AboutBlock settings={settings} />
      </section>

      <section className="section services" id="services">
        <div className="container">
          <SectionHead eyebrow="What we do" title="Services built to move your business forward" lead="Choose a category to see everything we offer." />
          <ServiceTabs categories={categories} />
        </div>
      </section>

      <StatsStrip settings={settings} />

      <section className="section process">
        <div className="container">
          <SectionHead eyebrow="How we work" title="A simple, proven process" />
          <ProcessTimeline />
          <p style={{ textAlign: "center", marginTop: 40 }}>
            <Link href="/process" className="link-arrow">See our process in detail <Icon name="arrow" size={16} /></Link>
          </p>
        </div>
      </section>

      <section className="section why">
        <WhyBlock />
      </section>

      {posts.length > 0 && (
        <section className="section blog-teaser">
          <div className="container">
            <SectionHead eyebrow="From our blog" title="Tips to grow your business online" />
            <div className="post-grid">
              {posts.slice(0, 3).map((p, i) => <PostCard key={p.slug} post={p} index={i} />)}
            </div>
            <p style={{ textAlign: "center", marginTop: 40 }}>
              <Link href="/blog" className="link-arrow">Read all articles <Icon name="arrow" size={16} /></Link>
            </p>
          </div>
        </section>
      )}

      <CtaBanner />
    </>
  );
}
