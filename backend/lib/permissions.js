// Roles and what each one may do. Plain data so both server code and client components can use it.
// The server is the source of truth: every admin page and server action checks `can()` itself.

export const ROLES = {
  administrator: {
    label: "Administrator",
    description: "Full access: everything below plus team members, site settings, categories and the activity log.",
  },
  editor: {
    label: "Editor",
    description: "Manages content and leads: services, pages, menus, blog posts, forms, enquiries and subscribers.",
  },
  seo: {
    label: "SEO",
    description: "Writes and publishes blog posts, edits search-engine titles and descriptions, sees Site Kit reports and manages tracking codes.",
  },
};

export const ROLE_KEYS = Object.keys(ROLES);

const ALL = ROLE_KEYS;
const PERMISSIONS = {
  dashboard: ALL,
  chat: ALL, //                                       internal team chat
  livechat: ["administrator", "editor"], //           answer visitors in the website chat (keep in step with lib/livechat.js)
  blog: ALL, //                                       write, edit and publish blog posts
  seo: ALL, //                                        edit meta titles / descriptions of services, categories and pages
  content: ["administrator", "editor"], //            edit service and page content, restore their versions
  enquiries: ["administrator", "editor"],
  forms: ["administrator", "editor"], //              build forms and read what visitors send
  menus: ["administrator", "editor"], //              main menu, footer links: add, hide, reorder
  subscribers: ["administrator", "editor"],
  categories: ["administrator"],
  users: ["administrator"],
  settings: ["administrator"],
  activity: ["administrator"],
  sitekit: ["administrator", "seo"], //               view Google Search Console, Analytics and PageSpeed reports
  tracking: ["administrator", "seo"], //              Tag Manager / Analytics IDs, site verification, cookie banner
  google: ["administrator"], //                       connect the Google account, custom code in the page
  logs: ["administrator"], //                         error & email logs
};

/** Human-readable list for the Users page. */
export const PERMISSION_LABELS = [
  ["dashboard", "Dashboard & team chat"],
  ["livechat", "Answer website live chat"],
  ["blog", "Write & publish blog posts"],
  ["seo", "Edit SEO titles & descriptions"],
  ["content", "Edit services & page content"],
  ["enquiries", "Enquiries & subscribers"],
  ["forms", "Forms & form submissions"],
  ["menus", "Menus (header & footer links)"],
  ["categories", "Service categories"],
  ["users", "Team members & roles"],
  ["settings", "Site settings (logo, contact details, header, footer)"],
  ["activity", "Activity log"],
  ["sitekit", "Site Kit (Search Console, Analytics, PageSpeed)"],
  ["tracking", "Tags & tracking codes"],
  ["google", "Connect Google, custom code"],
  ["logs", "Error & email logs"],
];

export function can(user, permission) {
  return !!user && (PERMISSIONS[permission] || []).includes(user.role);
}

export function roleLabel(role) {
  return ROLES[role]?.label || role;
}
