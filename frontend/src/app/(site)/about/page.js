import Image from "next/image";
import Icon from "@/components/Icon";
import PageHero from "@/components/site/PageHero";
import { AboutBlock, CategoryLinks, CtaBanner, SectionHead, StatsStrip } from "@/components/site/Sections";
import { getCategories, getSettings, getPage, pageMetadata } from "@backend/lib/data";
import { IMAGES } from "@backend/lib/defaults";

export const revalidate = 300;

export async function generateMetadata() {
  return pageMetadata("about");
}

const VALUES = [
  ["target", "Our Mission", "To help every business – from first-time founders to established enterprises – grow online with technology that is reliable, affordable and built around real business goals."],
  ["eye", "Our Vision", "To be the most trusted digital partner for growing businesses, known for honest advice, high-quality work and long-term relationships."],
  ["heart", "Our Values", "Transparency in pricing and progress, craftsmanship in every detail, and genuine care for our clients' success long after launch."],
];

export default async function AboutPage() {
  const page = await getPage("about");
  const [settings, categories] = await Promise.all([getSettings(), getCategories()]);
  return (
    <>
      <PageHero
        eyebrow={page.eyebrow}
        title={page.title}
        lead={page.lead}
        crumbs={[{ label: "About", href: "/about" }]}
      />

      <section className="section">
        <AboutBlock settings={settings} more={false} preload />
      </section>

      <section className="section services">
        <div className="container">
          <SectionHead eyebrow="What drives us" title="Mission, vision and values" />
          <div className="values">
            {VALUES.map(([icon, title, text], i) => (
              <div className="value reveal" data-delay={i * 100} key={title}>
                <div className="feature__icon"><Icon name={icon} size={26} /></div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <StatsStrip settings={settings} />

      <section className="section">
        <div className="container about__grid">
          <div className="about__content">
            <span className="eyebrow reveal">Our team</span>
            <h2 className="section__title reveal" data-delay="100">One team for design, development and marketing</h2>
            <p className="reveal" data-delay="150">
              Instead of juggling separate agencies, you work with one coordinated team. Your project manager is your
              single point of contact, keeping designers, developers and marketers aligned on your goals, timeline and budget.
            </p>
            <ul className="checklist reveal" data-delay="200">
              <li>Dedicated project manager for every client</li>
              <li>Weekly progress updates and demos</li>
              <li>Clear documentation and hand-over</li>
            </ul>
          </div>
          <div className="about__media reveal" style={{ padding: 0 }}>
            <div className="about__img about__img--main">
              <Image src={IMAGES.team} alt={`${settings.site_name} team in a planning meeting`} fill sizes="(max-width: 1080px) 100vw, 560px" />
            </div>
          </div>
        </div>
      </section>

      <section className="section services">
        <CategoryLinks categories={categories} eyebrow="What we do" title="Services we offer" />
      </section>

      <CtaBanner title="Let's build something great together" />
    </>
  );
}
