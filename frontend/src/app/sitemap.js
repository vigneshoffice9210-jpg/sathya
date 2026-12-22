import { getCategories, getPublishedCustomPages, getPublishedPosts } from "@backend/lib/data";
import { absoluteUrl } from "@backend/lib/site";

export const revalidate = 3600;

export default async function sitemap() {
  const [categories, posts, custom] = await Promise.all([getCategories(), getPublishedPosts(), getPublishedCustomPages()]);
  const now = new Date();
  const staticPages = [
    ["/", 1.0, "weekly"],
    ["/about", 0.7, "monthly"],
    ["/services", 0.9, "weekly"],
    ["/process", 0.6, "monthly"],
    ["/why-us", 0.6, "monthly"],
    ["/blog", 0.8, "weekly"],
    ["/contact", 0.8, "monthly"],
  ].map(([path, priority, changeFrequency]) => ({ url: absoluteUrl(path), lastModified: now, changeFrequency, priority }));

  const categoryPages = categories.map((c) => ({
    url: absoluteUrl(c.href), lastModified: c.updated_at ? new Date(c.updated_at) : now, changeFrequency: "monthly", priority: 0.8,
  }));
  const servicePages = categories.flatMap((c) =>
    c.services.map((s) => ({
      url: absoluteUrl(s.href), lastModified: s.updated_at ? new Date(s.updated_at) : now, changeFrequency: "monthly", priority: 0.7,
    }))
  );
  const postPages = posts.map((p) => ({
    url: absoluteUrl(p.href), lastModified: new Date(p.updated_at || p.published_at), changeFrequency: "monthly", priority: 0.6,
  }));
  const customPages = custom.map((p) => ({
    url: absoluteUrl(p.href), lastModified: p.updated_at ? new Date(p.updated_at) : now, changeFrequency: "monthly", priority: 0.6,
  }));
  return [...staticPages, ...customPages, ...categoryPages, ...servicePages, ...postPages];
}
