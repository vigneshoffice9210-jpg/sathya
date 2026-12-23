import { revalidatePath } from "next/cache";

/**
 * After any change visitors can see: every page picks up the new content, and so does /sitemap.xml
 * (named explicitly, so search engines see new or removed pages right away rather than within the hour).
 */
export function refreshSite() {
  revalidatePath("/", "layout");
  revalidatePath("/sitemap.xml");
}
