# Sathya Infosystems – Website & Admin Panel

Next.js 16 (React 19) website with a MySQL database and a built-in admin panel.

## Contents

- **Public pages:** Home, About, Services, one page for each service category, one page for every individual service, Process (with FAQ), Why Us, Blog (list, category filter, article pages) and Contact.
- **Contact form:** checks every field in the browser and again on the server, saves each enquiry to MySQL, and can optionally email you a copy.
- **Newsletter sign-up:** stores subscribers in the database. You can export them as a CSV file.
- **Admin panel** (`/admin`):
  - Sign-in with three roles: **Administrator**, **Editor** and **SEO** (see the table below).
  - Dashboard: quick actions, counts, an SEO-health "Needs attention" box, an enquiry chart and the latest team activity.
  - **Services:** filter by Live / Hidden / Missing SEO, by category or by search. Shows/hides with one click, with a Google preview on every edit screen.
  - **Blog:** write posts with a simple formatting toolbar (headings, lists, links, images) and preview them. Save as draft, publish now or schedule a date, and set a cover image and SEO fields.
  - **Pages:** edit the heading, intro text and SEO title/description of Home, About, Services, Process, Why Us, Blog and Contact.
  - **Version history:** every service, category, blog post, page and the site settings keep their last 50 versions. You can compare any version with the current one and restore it.
  - **Activity log:** who did what and when (sign-ins, edits, restores, deletions), filterable by person, action, area and date.
  - **Website chat:** a chat button at the bottom right of every public page. An assistant answers common questions instantly (services, prices, timelines, contact details); visitors then leave their name and email to talk to the team. Replies are sent from **Website chat** in the admin, with unread badges and a sound alert. Chats can be closed, reopened, saved as an enquiry or deleted. Visitors see "team online" while an Administrator or Editor has the admin open. If SMTP is set up, each new chat is also emailed to `MAIL_TO`.
  - **Team chat:** internal team channel plus private one-to-one messages between admin users.
  - **Site settings** (tabs): site name and logo upload, contact details, header menu and button, footer text/menus/toggles, social links, statistics and live chat (on/off, title, welcome and away messages).
  - Enquiries (follow-up status and notes), subscribers (CSV export), user management, and your own profile/password.
- **SEO:**
  - Server-rendered pages, with a unique title, description and canonical URL on every page.
  - Open Graph tags for social media previews.
  - Structured data for Google: Organization, Service, BreadcrumbList, FAQPage and ItemList.
  - `sitemap.xml` (it includes every service) and `robots.txt` (it blocks `/admin`).

## Requirements

- Node.js 20.12 or newer
- MySQL 5.7+ or MariaDB 10.3+ (XAMPP works)

## Setup (local)

```bash
npm install
cp .env.example .env.local        # then edit the DB_* values
npm run db:setup                   # creates the database, tables and default content
npm run create-admin -- --name "Your Name" --email you@company.com --password "a-strong-password1"
npm run dev                        # http://localhost:3000   admin: http://localhost:3000/admin
```

**Upgrading an existing database** (from the first version of this project):

```bash
npm run db:migrate                 # adds the new tables, converts old "admin" users to "administrator", adds default pages and posts
```

It is safe to run more than once: finished migrations are recorded in `schema_migrations`, and existing content is never overwritten.

If you use XAMPP, start MySQL from the XAMPP Control Panel first. The default `.env.local` values
(user `root`, no password) match a fresh XAMPP install.

If you use phpMyAdmin instead of `npm run db:setup`, import `database/schema.sql` and then `database/seed.sql`.

**Full database copy:** `database/sathya_infosystems_dump.sql` is a complete export of the live database (all content, settings, users, blog posts, enquiries and chats). Use it to move the site to another machine: create an empty `sathya_infosystems` database and import the file (phpMyAdmin → Import, or `mysql -u root sathya_infosystems < database/sathya_infosystems_dump.sql`). Refresh it before committing with `npm run db:dump`. It contains admin password hashes and customer enquiries, so keep the repository **private**.

## Production

```bash
npm run build
npm start                          # or run with PM2:  pm2 start npm --name sathya -- start
```

Before going live:

1. Set `SITE_URL` in `.env.local` to your real domain, for example `https://www.sathyainfosystems.com`. Canonical links, the sitemap and social previews all use it.
2. Use a dedicated MySQL user with a strong password. Don't use `root`.
3. Serve the site over HTTPS through a reverse proxy (Nginx, Apache or your host's load balancer) in front of `npm start`. Don't expose port 3000 directly. The admin sign-in cookie is only sent over HTTPS in production, and the sign-in/form limits rely on the proxy adding the real visitor address to `X-Forwarded-For` (Nginx: `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`).
4. Optional: fill in the `SMTP_*` and `MAIL_TO` values to get an email for each new enquiry.
5. Sign in to `/admin` → **Site settings** and enter your real phone number, email, address, social links and statistics.

## Roles

| | Administrator | Editor | SEO |
|---|---|---|---|
| Dashboard, team chat, blog | ✓ | ✓ | ✓ |
| Services & pages: SEO title/description | ✓ | ✓ | ✓ |
| Services & pages: all other content, restore versions | ✓ | ✓ | – |
| Enquiries, subscribers, website chat | ✓ | ✓ | – |
| Categories, site settings, users, activity log | ✓ | – | – |

The full matrix is also shown in the admin under **Users**. There must always be at least one active administrator; the panel won't let you remove or demote the last one.

## Security notes

- Passwords are hashed with bcrypt (cost 12). Sessions are random tokens, and only their SHA-256 hash is stored.
- Sessions end after `SESSION_IDLE_HOURS` (default 8) without using the admin, and 7 days after signing in at the latest. Changing your password, an administrator deactivating an account or changing its role, or **My account → Signed-in devices → Sign out** ends sessions immediately.
- Roles are checked on the server for every page, action and API request, using the current role in the database, so a role change applies on the very next click.
- The session cookie is `httpOnly` and `SameSite=Lax`, and is marked `Secure` in production.
- After 5 failed sign-ins for one email (or 10 from one IP address) within 15 minutes, further attempts are blocked for 15 minutes.
- The contact form has a hidden spam trap and accepts at most 3 messages per IP address every 10 minutes.
- Every admin page and every admin server action checks the session and role on the server.
- Uploaded images (logo, covers) are checked by their file contents (PNG, JPG, WebP, GIF, max 2 MB), renamed randomly and stored in `storage/uploads/`, outside `public/`. They are served by `/media/<name>`. Back up this folder together with the database.
- Blog posts are stored as plain text with simple markup and rendered without raw HTML, so pasted scripts never run. Links must start with `https://`, `http://`, `/`, `mailto:` or `#`.

## Project structure

```
database/        schema.sql, seed.sql, migrations/
scripts/         db setup, migrate, create-admin, seed generator
storage/uploads/ images uploaded from the admin (not in git)
src/app/(site)/  public pages
src/app/admin/   admin panel (login + (panel)/ pages + actions.js)
src/components/  site/ and admin/ components
src/lib/         db, auth, data access, validation, default content
src/proxy.js     redirects signed-out visitors away from /admin (401 for /admin/api)
```

To change the default content, edit `src/lib/defaults.js`, then run `node scripts/build-seed-sql.mjs`.
Once the site is running, edit content in the admin panel instead.
