# Sathya Infosystems – Website & Admin Panel

Next.js 16 (React 19) website with a MySQL database and a built-in admin panel.

## Contents

- **Public pages:** Home, About, Services, one page for each service category, one page for every individual service, Process (with FAQ), Why Us, Blog (list, category filter, article pages) and Contact.
- **Contact form:** checks every field in the browser and again on the server, saves each enquiry to MySQL, and can optionally email you a copy.
- **Newsletter sign-up:** stores subscribers in the database. You can export them as a CSV file.
- **Admin panel** (`/adminportal`):
  - Sign-in with three roles: **Administrator**, **Editor** and **SEO** (see the table below).
  - Dashboard: quick actions, counts, an SEO-health "Needs attention" box, an enquiry chart and the latest team activity.
  - **Services:** filter by Live / Hidden / Missing SEO, by category or by search. Shows/hides with one click, with a Google preview on every edit screen.
  - **Blog:** write posts with a simple formatting toolbar (headings, lists, links, images) and preview them. Save as draft, publish now or schedule a date, and set a cover image and SEO fields.
  - **Pages:** edit the heading, intro text and SEO title/description of Home, About, Services, Process, Why Us, Blog and Contact, and **create your own pages** (Pricing, Careers, Privacy policy…) with rich content, served at `/<address>`.
  - **Menus:** choose which links show in the main menu, footer and bottom bar, each with a show/hide switch (see below).
  - **Version history:** every service, category, blog post, page and the site settings keep their last 50 versions. You can compare any version with the current one and restore it.
  - **Activity log:** who did what and when (sign-ins, edits, restores, deletions), filterable by person, action, area and date.
  - **Website chat:** a chat button at the bottom right of every public page. An assistant answers common questions instantly (services, prices, timelines, contact details); visitors then leave their name and email to talk to the team. Replies are sent from **Website chat** in the admin, with unread badges and a sound alert. Chats can be closed, reopened, saved as an enquiry or deleted. Visitors see "team online" while an Administrator or Editor has the admin open. Chat emails are set up under **Site settings → Email** (see below).
  - **Team chat:** internal team channel plus private one-to-one messages between admin users.
  - **Site settings** (tabs): email/SMTP for notifications, site name, logo, browser-tab icon and **brand colours** (picked from the logo automatically), contact details, header menu and button, footer text/menus/toggles, social links, statistics and live chat (on/off, title, welcome and away messages).
  - **Forms:** build any number of forms (quote, callback, careers, feedback…) without code, each with its own page and embeddable in blog posts, fully validated in the browser and on the server (see below).
  - Enquiries (follow-up status and notes), subscribers (CSV export), user management, and your own profile/password.
- **SEO:**
  - Server-rendered pages, with a unique title, description and canonical URL on every page.
  - Open Graph tags for social media previews.
  - Structured data for Google: Organization, Service, BreadcrumbList, FAQPage and ItemList.
  - `sitemap.xml` (it includes every service) and `robots.txt` (it blocks `/adminportal`).

## Same website for another company (white-label)

Nothing about the company is fixed in the code: the name, tagline, logo, browser-tab icon, colours, contact details, menus, about text and every page's content come from the admin panel. To run the same website for another company, give it **its own copy and its own database**:

1. **Copy the code** to a new folder (or a new repository). Do not copy `backend/.env`, `backend/storage/` or `frontend/.next/`.
2. **New settings:** `cp backend/.env.example backend/.env`. Set `DB_NAME` to a new database name (e.g. `acme_website`), `SITE_URL` to the new domain, and `APP_SECRET` to a new random value (or leave it empty: a new `backend/storage/secret.key` is made on first run). Never share the secret between companies.
3. **New database and first admin:**
   ```bash
   cd backend
   npm install
   npm run db:setup
   npm run create-admin -- --name "Their Name" --email admin@acme.com --password "a-strong-password1"
   ```
   Use `db:setup`, not `sathya_infosystems_dump.sql`: the dump is this company's data (enquiries, users, chats).
4. **Start it** (`cd ../frontend && npm install && npm run dev`, or a production build), sign in at `/adminportal` and set up two-step sign-in.
5. **Admin → Site settings → Logo & colours:** upload the new logo. The **brand colours are picked from the logo automatically** and the preview shows the result; change them by hand if needed, then **Save**. Buttons, links, the dark hero and footer, highlights, the chat button and the admin panel all switch to the new colours. Also set the website name, tagline, about text and browser-tab icon.
6. **Edit the content:** contact details, social links and statistics (Site settings), the service categories and services, pages, blog posts and menus. The database starts with this website's sample content, so change or hide what doesn't fit.

How the colours work: `backend/lib/theme.js` turns the brand colour (and an optional dark colour) into the full palette: shades, tints for dark backgrounds, the hero gradient, and so on. The root layout prints it as CSS variables that override the defaults at the top of `frontend/src/app/globals.css`. A light brand colour (yellow, cyan…) is darkened automatically so white text on buttons stays readable.

Two images in `frontend/public` are only fallbacks: `logo.png` and `icon.png` are used until a logo and icon are uploaded (and when "Go back to the original logo" is ticked). Replace them in the copy if you like.

## Requirements

- Node.js 20.12 or newer
- MySQL 5.7+ or MariaDB 10.3+ (XAMPP works)

## Setup (local)

```bash
# 1. Backend: settings, database and first admin user
cd backend
npm install
cp .env.example .env               # then edit the DB_* values
npm run db:setup                   # creates the database, tables and default content
npm run create-admin -- --name "Your Name" --email you@company.com --password "a-strong-password1"

# 2. Frontend: the website and admin panel
cd ../frontend
npm install
npm run dev                        # http://localhost:3000   admin: http://localhost:3000/adminportal
```

Only the frontend is started. It runs the backend code (database, sign-in, email, chat and admin actions) inside the same Next.js server and reads its settings from `backend/.env`. Run the database commands (`db:*`, `create-admin`) from `backend/`.

**Upgrading an existing database** (from the first version of this project):

```bash
cd backend
npm run db:migrate                 # adds the new tables, converts old "admin" users to "administrator", adds default pages and posts
```

It is safe to run more than once: finished migrations are recorded in `schema_migrations`, and existing content is never overwritten.

If you use XAMPP, start MySQL from the XAMPP Control Panel first. The default `backend/.env` values
(user `root`, no password) match a fresh XAMPP install.

If you use phpMyAdmin instead of `npm run db:setup`, import `backend/database/schema.sql` and then `backend/database/seed.sql`.

**Full database copy:** `backend/database/sathya_infosystems_dump.sql` is a complete export of the live database (all content, settings, users, blog posts, enquiries and chats). Use it to move the site to another machine: create an empty `sathya_infosystems` database and import the file (phpMyAdmin → Import, or `mysql -u root sathya_infosystems < backend/database/sathya_infosystems_dump.sql`). Refresh it before committing with `npm run db:dump` (in `backend/`). It contains admin password hashes and customer enquiries, so keep the repository **private**.

## Production

```bash
cd backend && npm install && npm run db:migrate
cd ../frontend && npm install && npm run build
npm start                          # or run with PM2 (from frontend/):  pm2 start npm --name sathya -- start
```

Deploy the whole folder: the frontend needs `../backend` next to it at runtime.

Before going live:

1. Set `SITE_URL` in `backend/.env` to your real domain, for example `https://www.sathyainfosystems.com`. Canonical links, the sitemap and social previews all use it.
2. Use a dedicated MySQL user with a strong password. Don't use `root`.
3. Serve the site over HTTPS through a reverse proxy (Nginx, Apache or your host's load balancer) in front of `npm start`. Don't expose port 3000 directly. The admin sign-in cookie is only sent over HTTPS in production, and the sign-in/form limits rely on the proxy adding the real visitor address to `X-Forwarded-For` (Nginx: `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`). If there are two proxies in front of the app (for example Cloudflare and then Nginx), set `TRUSTED_PROXY_HOPS=2` in `backend/.env`.
4. Optional: set up email under **Site settings → Email** in the admin (or use the `SMTP_*` values in `backend/.env` as a fallback).
5. Sign in to `/adminportal` → **Site settings** and enter your real phone number, email, address, social links and statistics.
6. Optional: add your Tag Manager / Analytics IDs and Search Console verification under **Google → Tags & tracking**, and connect **Site Kit**.

## Roles

| | Administrator | Editor | SEO |
|---|---|---|---|
| Dashboard, team chat, blog | ✓ | ✓ | ✓ |
| Services & pages: SEO title/description | ✓ | ✓ | ✓ |
| Services & pages: all other content, restore versions | ✓ | ✓ | – |
| Enquiries, subscribers, website chat | ✓ | ✓ | – |
| Forms: build forms, read and export submissions | ✓ | ✓ | – |
| Create pages, menus (show/hide links) | ✓ | ✓ | – |
| Site Kit reports, tags & tracking codes | ✓ | – | ✓ |
| Categories, site settings, users, activity log | ✓ | – | – |
| Connect Google, custom code, error logs | ✓ | – | – |

The full matrix is also shown in the admin under **Users**. There must always be at least one active administrator; the panel won't let you remove or demote the last one.

## Email (Site settings → Email)

Administrators set up outgoing email in the admin without editing files: SMTP server, port, security (STARTTLS / SSL / none), login, sender and who receives notifications (up to 5 addresses, or the contact email by default). **Send test email** checks the saved settings.

- **Contact form:** email the team about each enquiry (optionally to its own addresses, e.g. sales@), and optionally send the customer a thank-you email. Its subject and text can be edited and use `{first_name}`, `{name}`, `{service}`, `{site}`, `{phone}`, `{email}`.
- **Newsletter:** tell the team about new subscribers, and/or send subscribers a welcome email.
- **Website chat:** new chat, messages while nobody is online (max one email per chat per 10 minutes), replies to visitors who left the page, transcript on close.

Emails are sent after the visitor gets their answer, so a slow mail server never delays the form. Every email sent or failed is listed in **Error logs**. While email is switched off in the admin, the `SMTP_*` values in `backend/.env` are used if set.

## Pages & menus (Content → Pages, Content → Menus)

- **New page:** Pages → **New page**. Give it a heading, optional small heading and intro, content (same toolbar as blog posts; `[[form:<address>]]` shows a form) and SEO fields. Save as a draft or publish. It's served at `/<address>` (addresses used by the site itself, like `/about`, are refused) and added to `sitemap.xml` once published. Every save is kept in the version history.
- **Nothing is added to a menu automatically.** New pages and services stay out of the menu until you choose:
  - tick **Show in the main menu** (with an optional short menu label) on the page or service screen, or
  - open **Menus** and pick it from **Add from your site** (main pages, your pages, service categories, services, blog posts, forms) or add a custom link.
- **Show/hide switch:** every link in the main menu, footer links and bottom bar has a switch. Switched-off links stay in the list with their label and position, so you can bring them back later. Reorder with the arrows; remove with the bin. The main menu shows at most 9 links (5–7 fit best).
- **Links stay working:** if a page's or service's address changes, its menu links follow; if it's deleted, its menu links are removed.
- The header button and the footer's list of services are still set in Site settings.

## Forms (Leads → Forms)

Administrators and Editors build as many forms as they need, without code.

- **Start from a template** (Contact us, Quote request, Request a callback, Job application, Feedback) or a blank form. New forms start switched off. Make one live with the switch.
- **13 question types:** short text, email, phone, long text, number, dropdown, single choice, multiple choice, agree box, date, website link, plus section headings and paragraphs. Each question can be required, half-width, and have a placeholder and help text. Move questions up and down, duplicate or delete them. A live preview beside the editor shows the form as visitors will see it, with working validation.
- **Validation rules per question:** min/max length (with a character counter); letters only, digits, letters and digits, PIN code or GSTIN; Indian 10-digit mobile or any phone number; number range; future-only or past-only dates; how many checkboxes may be picked. The same rules (`backend/lib/form-builder.js`) run in the browser (errors appear when a field is left, clear as soon as it is fixed, and focus jumps to the first problem on send) and again on the server, so nothing invalid is saved.
- **Where it appears:** its own page at `/forms/<address>` (not indexed by search engines), and inside any blog post by putting `[[form:<address>]]` on a line of its own. Both are shown with copy buttons in the builder.
- **After sending:** thank-you message or redirect to a page; an email to the team (the form's own addresses or the default ones from Site settings → Email) with Reply-To set to the sender; an optional confirmation email to the sender with placeholders such as `{first_name}`, `{form}` and any question (`{phone}`, `{budget}`…). Each form sends a `generate_lead` event to Tags & tracking.
- **Spam protection:** a hidden trap field, a minimum fill time and a per-visitor limit of sends per hour (set per form).
- **Submissions:** a sidebar badge and dashboard card count new ones. Filter by new/read/archived, search any answer, open one to see every answer (opening marks it read), reply by email, archive or delete, mark all as read, and download as CSV (Excel-safe).

## Error logs (Settings → Error logs)

Administrators see problems without opening the server: failed emails (with the mail server's exact answer), crashes in pages, API routes and form actions (via Next.js `instrumentation.js`), database errors, Google connection problems and JavaScript errors in visitors' browsers (limited per visitor). Common problems show a "Fix it" hint. Sent emails are logged too. Filter by type, area or text. Entries are kept for 90 days and passwords/keys are removed from messages. A red badge in the sidebar counts new errors, and the dashboard warns about errors in the last 24 hours.

**If the database stops** (e.g. MySQL not started in XAMPP): the website keeps showing its default content; the admin APIs answer `503` with a clear message instead of failing or signing you out; open admin pages show a red "Connection problem" bar that disappears by itself once MySQL is back; and opening the admin shows what to fix on the sign-in page. Your session is kept, so there is no need to sign in again.

## Tags & tracking (Google → Tags & tracking)

Paste an ID and save. The website then loads it on every public page (never in the admin):

- **Google Tag Manager** (GTM-…), **Google Analytics 4** (G-…), **Google Ads** (AW-…) with an optional conversion label for enquiries.
- **Events:** `generate_lead` (contact form sent), `sign_up` (newsletter), `chat_start` (chat with the team).
- **Site verification** for Google Search Console and Bing. Pasting the whole `<meta>` tag works.
- **Cookie banner** with Google Consent Mode v2: tags store nothing until the visitor accepts.
- **Custom code** for the `<head>` / after `<body>` (administrators only), e.g. Microsoft Clarity or Meta Pixel.

## Site Kit (Google → Site Kit)

A dashboard like the WordPress Site Kit plugin:

- **Search Console:** clicks, impressions, CTR and position, with the change from the previous period, a daily chart, top searches and top pages.
- **Analytics 4:** visitors, new visitors, page views, visit length, a daily chart, top pages, traffic sources and devices.
- **PageSpeed Insights:** mobile and desktop scores, Core Web Vitals and what to fix. Works without connecting.

To connect (once, about 10 minutes, with the steps shown in **Site Kit → Connect Google**):

1. Create a Google Cloud project.
2. Enable the Search Console API and the Analytics Data API.
3. Create a service account and download a JSON key.
4. Add the service account's email as a user in Search Console (Restricted) and in Analytics (Viewer).
5. Paste the key and the property IDs, then click **Test connection**.

The key is stored encrypted. Reports are cached for an hour (**Refresh data** fetches them again), and problems appear in Error logs.

## Two-step sign-in (all admin accounts)

The admin panel is at **`/adminportal`**, and that is the only address you ever see: signed out, it shows the sign-in form, then the code step; `/adminportal/login` just leads back to `/adminportal`. The old `/admin` address shows "page not found", and the new address isn't listed in `robots.txt`; admin pages tell search engines not to index them.

Signing in has two steps: email and password, then a 6-digit code from an authenticator app (Google Authenticator, Microsoft Authenticator, Authy, 1Password…).

- **First sign-in:** after the password, the page shows a QR code. Scan it with the app and enter the code. You then get **10 recovery codes**, shown once. Save them somewhere safe.
- **Every sign-in after that:** password, then the current code. Each code works once. After 5 wrong codes in 15 minutes, that account waits 15 minutes.
- **Lost your phone?** Choose "Lost your phone? Use a recovery code" on the code page. Each recovery code works once. Then go to **My account → Two-step sign-in**, set up the new phone, and make new recovery codes.
- **Lost the phone and the recovery codes?** Another administrator can open **Team members → (name) → Reset two-step sign-in**. If you're the only administrator, run this on the server:

  ```bash
  cd backend && npm run reset-2fa -- --email you@company.com
  ```

  Then sign in and scan the new QR code.

Authenticator secrets are stored encrypted with the same key as the SMTP password (`APP_SECRET` or `backend/storage/secret.key`). If that key is lost, every admin has to be reset with the command above.

## Security notes

- Passwords are hashed with bcrypt (cost 12). Sessions are random tokens, and only their SHA-256 hash is stored.
- Sessions end after `SESSION_IDLE_HOURS` (default 8) without using the admin, and 7 days after signing in at the latest. Changing your password, an administrator deactivating an account or changing its role, or **My account → Signed-in devices → Sign out** ends sessions immediately.
- Roles are checked on the server for every page, action and API request, using the current role in the database, so a role change applies on the very next click.
- The session cookie is `httpOnly` and `SameSite=Lax`, and is marked `Secure` in production.
- **Email settings:** the SMTP password is stored encrypted (AES-256-GCM) and is never sent back to the browser. The key comes from `APP_SECRET` in `backend/.env`, or else from `backend/storage/secret.key`, which is created automatically and is not committed. **Back up that file, or set `APP_SECRET`.** If the key is lost, enter the SMTP password again.
- Sign-in throttling, all within 15 minutes: 5 failures for one email from one IP address, 10 from one IP address, or 30 for one email from anywhere. Then that sign-in is blocked for 15 minutes. The per-pair limit means someone guessing from elsewhere can't lock you out.
- **Bot protection on every public form** (contact, newsletter, built forms, website chat):
  - a hidden spam-trap field;
  - a signed "form opened at" token from `/api/form-token`. Bots that post without a valid token get a pretend "thank you" and nothing is saved. Forms sent less than 3 seconds after opening are asked to press send again;
  - limits counted in the database in one atomic step (table `rate_limits`), so parallel requests can't slip through and the limits hold across server restarts. The contact form allows 3 per IP every 10 minutes and 10 per day; built forms allow the per-form hourly limit plus 40 per IP per day; chats allow 5 per IP per hour, 15 per day and 200 visitor messages per chat;
  - automatic emails to addresses visitors typed (thank-you and welcome emails) are capped site-wide at 40 an hour and 300 a day. They only contain built-in placeholders, never the visitor's other answers, and the visitor's name only if it looks like a name, so the forms can't be used to send spam to other people.
- The newsletter gives the same answer whether or not an address is already subscribed, so it can't be used to check who is on the list. Unsubscribed people are not added back.
- **Security headers:** a Content-Security-Policy on every page. The admin's policy is stricter, with no outside scripts, so custom codes from Tags & tracking never run there. Also `X-Frame-Options`, `nosniff`, a strict `Referrer-Policy` and `Permissions-Policy`, and HSTS in production.
- SEO writers can edit any blog post but can only delete their own. Editors and administrators can delete any post.
- CSV downloads guard against spreadsheet formulas in visitor answers. Google service-account keys are only ever sent to Google's own token address.
- Every admin page and every admin server action checks the session and role on the server.
- Uploaded images (logo, covers) are checked by their file contents (PNG, JPG, WebP, GIF, max 2 MB), renamed randomly and stored in `backend/storage/uploads/`, outside `frontend/public/`. They are served by `/media/<name>`. Back up this folder together with the database.
- Blog posts are stored as plain text with simple markup and rendered without raw HTML, so pasted scripts never run. Links must start with `https://`, `http://`, `/`, `mailto:` or `#`.

## Testing

```bash
cd backend
npm test                                          # unit tests: validation, form builder, menus, bot protection (needs MySQL running)
BASE_URL=http://localhost:3000 npm run test:http  # checks a running site: pages, 404s, security headers, admin locked, bot handling
```

The unit tests use only test rows they create themselves and delete them afterwards. The HTTP tests only read pages and send requests that are refused, so they leave no data behind. Run them against your live site after a deploy: `BASE_URL=https://www.yourdomain.com npm run test:http`.

## Project structure

```
backend/
  .env              database login, SITE_URL, APP_SECRET, SMTP fallback (not in git; copy .env.example)
  actions/          server actions: contact form, sign-in, users, content, settings, chat
  database/         schema.sql, seed.sql, migrations/, full dump
  lib/              db, auth, permissions, data access, mail, live chat, chatbot, validation, default content
  scripts/          db setup, migrate, dump, create-admin, seed generator
  storage/          uploads/ from the admin and secret.key (not in git)
frontend/
  public/           logo, images, favicon
  src/app/(site)/   public pages
  src/app/admin/    admin panel screens (login + (panel)/ pages)
  src/app/api/      live chat API for the website widget
  src/components/   site/ and admin/ components
  src/proxy.js      redirects signed-out visitors away from /adminportal (401 for /adminportal/api)
README.md
```

The frontend imports backend code with the `@backend/...` alias (see `frontend/jsconfig.json`).

To change the default content, edit `backend/lib/defaults.js`, then run `npm run db:seed-sql` in `backend/`.
Once the site is running, edit content in the admin panel instead.
