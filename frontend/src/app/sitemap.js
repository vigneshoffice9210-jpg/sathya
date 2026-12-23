import { getCategories, getPublishedCustomPages, getPublishedPosts, getSitemapExtras } from "@backend/lib/data";
import { absoluteUrl } from "@backend/lib/site";

// Built automatically from the database: main pages, your own pages, every live service category and service,
// and published blog posts. Hidden services, drafts and future posts are left out, and so are form pages
// (/forms/…), which tell search engines not to index them.
// Saving anything in the admin refreshes it straight away (lib/refresh.js); otherwise it's rebuilt hourly,
// which also adds scheduled posts once their date arrives.
export const revalidate = 3600;

const latest = (...dates) => {
  const times = dates.filter(Boolean).map((d) => new Date(d).getTime()).filter(Number.isFinite);
  return times.length ? new Date(Math.max(...times)) : undefined;
};

export default async function sitemap() {
  const [categories, posts, custom, { pageUpdated }] = await Promise.all([
    getCategories(), getPublishedPosts(), getPublishedCustomPages(), getSitemapExtras(),
  ]);
  const services = categories.flatMap((c) => c.services);
  const newestPost = latest(...posts.map((p) => p.updated_at || p.published_at));
  const newestService = latest(...categories.map((c) => c.updated_at), ...services.map((s) => s.updated_at));

  // Real "last changed" dates (when the page text was edited, or the newest post/service it lists)
  const staticPages = [
    ["/", "home", 1.0, "weekly", latest(pageUpdated.home, newestPost, newestService)],
    ["/about", "about", 0.7, "monthly"],
    ["/services", "services", 0.9, "weekly", latest(pageUpdated.services, newestService)],
    ["/process", "process", 0.6, "monthly"],
    ["/why-us", "why-us", 0.6, "monthly"],
    ["/blog", "blog", 0.8, "weekly", latest(pageUpdated.blog, newestPost)],
    ["/contact", "contact", 0.8, "monthly"],
  ].map(([path, key, priority, changeFrequency, date]) => ({
    url: absoluteUrl(path), lastModified: date || latest(pageUpdated[key]), changeFrequency, priority,
  }));

  const customPages = custom.map((p) => ({ url: absoluteUrl(p.href), lastModified: latest(p.updated_at), changeFrequency: "monthly", priority: 0.6 }));
  const categoryPages = categories.map((c) => ({
    url: absoluteUrl(c.href), lastModified: latest(c.updated_at, ...c.services.map((s) => s.updated_at)), changeFrequency: "monthly", priority: 0.8,
  }));
  const servicePages = services.map((s) => ({ url: absoluteUrl(s.href), lastModified: latest(s.updated_at), changeFrequency: "monthly", priority: 0.7 }));
  const postPages = posts.map((p) => ({ url: absoluteUrl(p.href), lastModified: latest(p.updated_at, p.published_at), changeFrequency: "monthly", priority: 0.6 }));

  return [...staticPages, ...customPages, ...categoryPages, ...servicePages, ...postPages];
}
