// Default site content. Used to seed the database (npm run db:setup)
// and as a fallback so public pages still render if the database is unreachable.

import { FOOTER_BOTTOM_NAV, FOOTER_NAV, NAV } from "./nav.js";

const img = (id, w = 1200) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`;

export const SITE_NAME = "Sathya Infosystems";

export const DEFAULT_SETTINGS = {
  // General / branding
  site_name: "Sathya Infosystems",
  tagline: "Web Development, Mobile Apps & Digital Marketing",
  logo_url: "/logo.png",
  logo_alt: "Sathya Infosystems",
  favicon_url: "/icon.png",
  // Brand colours (Admin → Site settings → General & logo). Empty dark = worked out from the brand colour.
  theme_brand: "#0a6fc2",
  theme_dark: "#05213f",
  about_text:
    "{site} is a full-service IT company specialising in web development, mobile application development and internet marketing. We combine clean design, solid engineering and data-driven marketing to help startups, small businesses and enterprises succeed online.",
  // Contact
  phone: "+91 00000 00000",
  email: "info@example.com",
  address: "Your office address, City, State – PIN",
  business_hours: "Mon – Sat, 9:30 AM – 6:30 PM",
  // Header
  header_menu: JSON.stringify(NAV),
  header_cta_show: "1",
  header_cta_label: "Get a Free Quote",
  header_cta_href: "/contact",
  // Footer
  footer_about: "Web development, mobile apps and internet marketing that help businesses grow online.",
  footer_menu: JSON.stringify(FOOTER_NAV),
  footer_bottom_menu: JSON.stringify(FOOTER_BOTTOM_NAV),
  footer_show_services: "1",
  footer_show_newsletter: "1",
  footer_copyright: "© {year} Sathya Infosystems. All rights reserved.",
  // Social
  facebook: "",
  instagram: "",
  linkedin: "",
  twitter: "",
  // Statistics
  stat_years: "10",
  stat_projects: "500",
  stat_clients: "350",
  stat_team: "25",
  stat_retention: "98",
  // Website live chat
  chat_enabled: "1",
  chat_title: "Chat with us",
  chat_welcome: "Hi there 👋 Welcome to Sathya Infosystems. How can we help you today? Pick a topic below or type your question.",
  chat_offline: "Our team is away right now, but your message is saved and we'll get back to you within one business day.",
  // Email (SMTP) – used for chat and enquiry notifications. The password is stored encrypted (lib/secret.js).
  mail_enabled: "0",
  smtp_host: "",
  smtp_port: "587",
  smtp_secure: "starttls",
  smtp_user: "",
  smtp_pass: "",
  mail_from: "",
  mail_from_name: "Sathya Infosystems",
  notify_to: "",
  chat_notify_new: "1",
  chat_notify_messages: "1",
  chat_email_replies: "1",
  chat_transcript: "0",
  // Contact form & newsletter emails
  form_notify: "1",
  form_notify_to: "",
  form_autoreply: "0",
  form_autoreply_subject: "Thanks for contacting {site}",
  form_autoreply_message: "Hi {first_name},\n\nThank you for getting in touch about {service}. We've received your message and one of our team will reply within one business day.\n\nIf it's urgent, call us on {phone}.\n\nBest regards,\n{site}",
  newsletter_notify: "0",
  newsletter_welcome: "0",
};

export const DEFAULT_CATEGORIES = [
  {
    slug: "web-development",
    name: "Web Development",
    icon: "code",
    description:
      "Beautiful, fast and secure websites and web applications – from simple brochure sites to full e-commerce platforms and custom PHP systems.",
    intro:
      "Your website is often the first impression customers have of your business. We design and build websites that look professional, load quickly, rank well on search engines and turn visitors into enquiries and sales.",
    image_url: img("photo-1517694712202-14dd9538aa97"),
    meta_title: "Web Development Company – Websites, E-commerce & CMS",
    meta_description:
      "Static and dynamic websites, e-commerce stores, WordPress, Magento and custom PHP applications built by Sathya Infosystems.",
    services: [
      {
        slug: "static-websites",
        title: "Static Websites",
        summary: "Lightning-fast, secure sites perfect for showcasing your business and services.",
        content:
          "A static website is the quickest and most affordable way to establish a professional online presence. Pages are pre-built, so they load almost instantly, are extremely secure and cost very little to host.\n\nWe design every static site around your brand, write clean semantic code and make sure it looks great on phones, tablets and desktops. It is the ideal choice for small businesses, professionals and new ventures that need a credible, polished website quickly.",
        features:
          "Custom, mobile-responsive design\nFast loading and SEO-friendly structure\nContact and enquiry forms\nGoogle Maps and social media integration\nFree SSL setup and hosting guidance",
      },
      {
        slug: "dynamic-websites",
        title: "Dynamic Websites",
        summary: "Database-driven sites you can update easily, with admin panels and rich features.",
        content:
          "Dynamic websites pull their content from a database, so you can add pages, products, news and photos yourself through an easy admin panel – no developer needed for everyday updates.\n\nWe build dynamic sites with user accounts, search, filters, galleries, booking forms and any custom feature your business needs, all on a secure and scalable foundation.",
        features:
          "Easy-to-use admin panel\nUser registration and login\nSearch, filters and listings\nSecure database design\nScalable architecture that grows with you",
      },
      {
        slug: "logo-design",
        title: "Logo Design",
        summary: "Memorable brand marks that capture who you are and stand out from competitors.",
        content:
          "Your logo is the face of your brand. Our designers research your industry, audience and competitors, then craft original logo concepts that are simple, memorable and work at every size – from a favicon to a billboard.\n\nYou receive multiple concepts, rounds of revisions and final files in every format you need for print and digital use.",
        features:
          "Multiple original concepts\nUnlimited revisions until you are happy\nColour and typography guidance\nVector, PNG and print-ready files\nFull ownership of the final design",
      },
      {
        slug: "brochure-design",
        title: "Brochure Design",
        summary: "Print and digital brochures that tell your story with clarity and style.",
        content:
          "A well-designed brochure explains your products and services clearly and leaves a lasting impression. We plan the content flow, write supporting copy if needed and design layouts that guide readers to take action.\n\nWe deliver print-ready files with correct bleeds and colour profiles, plus a lightweight digital PDF version for email and WhatsApp sharing.",
        features:
          "Bi-fold, tri-fold and multi-page layouts\nProfessional copywriting support\nPrint-ready CMYK files\nDigital PDF for online sharing\nConsistent with your brand identity",
      },
      {
        slug: "visiting-cards-design",
        title: "Visiting Cards Design",
        summary: "Professional business cards that leave a lasting first impression.",
        content:
          "Your visiting card is often the first thing a potential client keeps. We design elegant, readable cards that reflect your brand and make it easy for people to contact you.\n\nChoose from classic, modern or premium finishes – we prepare files ready for any printer, including special finishes like spot UV and foil.",
        features:
          "Front and back design\nMultiple style options\nQR code integration\nPrint-ready files for any printer\nMatching designs for your whole team",
      },
      {
        slug: "ecommerce-website-service",
        title: "E-commerce Website Service",
        summary: "Online stores with secure payments, inventory, shipping and order management.",
        content:
          "Sell your products online 24/7 with a fast, secure and easy-to-manage e-commerce store. We build stores that make browsing and buying effortless, with smooth checkout flows that reduce abandoned carts.\n\nWe integrate payment gateways, shipping partners, GST invoicing and inventory management, and train your team to run the store with confidence.",
        features:
          "Product catalogue with variants\nSecure payment gateway integration\nShipping and GST configuration\nOrder, customer and inventory management\nDiscount coupons and offers",
      },
      {
        slug: "cms-website-package",
        title: "CMS Website Package",
        summary: "Easy-to-manage websites so your team can publish content without a developer.",
        content:
          "Our CMS website package gives you a professionally designed website with a content management system, so your team can update text, images, blogs and pages in minutes.\n\nWe set up user roles, train your staff and provide documentation so you stay in full control of your website.",
        features:
          "Professional responsive design\nBlog and news section\nUser roles and permissions\nStaff training and documentation\nOngoing support options",
      },
      {
        slug: "php-applications-development",
        title: "PHP Applications Development",
        summary: "Custom, scalable PHP web applications engineered for your workflows.",
        content:
          "When off-the-shelf software does not fit, we build custom PHP applications around the way your business actually works – CRMs, ERPs, portals, booking systems, dashboards and more.\n\nUsing modern frameworks such as Laravel and CodeIgniter, we deliver secure, well-tested and maintainable applications that scale with your business.",
        features:
          "Laravel and CodeIgniter expertise\nCustom CRM, ERP and portals\nAPI development and integrations\nRole-based access and security\nPerformance optimisation",
      },
      {
        slug: "magento-development",
        title: "Magento Development",
        summary: "Powerful Magento stores, extensions, themes and performance optimisation.",
        content:
          "Magento (Adobe Commerce) is a powerful platform for growing online retailers. Our certified approach covers store setup, custom themes, extensions, migrations and speed optimisation.\n\nWhether you are launching a new store or improving an existing one, we help you get the most out of Magento's advanced catalogue, pricing and multi-store features.",
        features:
          "Custom Magento themes\nExtension development and integration\nMagento 1 to 2 migration\nSpeed and performance tuning\nMulti-store and multi-currency setup",
      },
      {
        slug: "wordpress-development",
        title: "WordPress Development",
        summary: "Custom themes, plugins and WooCommerce builds on the world's top CMS.",
        content:
          "WordPress powers over 40% of the web. We build fast, secure and fully custom WordPress websites – not cluttered templates – with clean themes tailored to your brand.\n\nWe also develop custom plugins, set up WooCommerce stores, fix and speed up existing sites, and provide ongoing maintenance and security updates.",
        features:
          "Custom theme development\nPlugin development and customisation\nWooCommerce online stores\nSpeed optimisation and security hardening\nMaintenance and update plans",
      },
    ],
  },
  {
    slug: "mobile-apps-development",
    name: "Mobile Apps Development",
    icon: "mobile",
    description:
      "Engaging, high-performance mobile experiences for iPhone, Android and the web, designed to delight users and drive results.",
    intro:
      "Your customers spend hours on their phones every day. We design and develop mobile apps that are intuitive, fast and reliable – helping you engage customers, streamline operations and open new revenue streams.",
    image_url: img("photo-1512941937669-90a1b58e7e9c"),
    meta_title: "Mobile App Development Company – iOS, Android & Web Apps",
    meta_description:
      "Native iPhone iOS apps, Android apps and progressive web apps designed and developed by Sathya Infosystems.",
    services: [
      {
        slug: "end-to-end-app-development",
        title: "Mobile Apps Development",
        summary: "End-to-end app strategy, UI/UX design, development, testing and store launch.",
        content:
          "From idea to App Store, we handle every step of your mobile app journey: product strategy, UX research, interface design, development, testing and launch.\n\nWe choose the right technology for your goals – native, cross-platform (Flutter / React Native) or progressive web app – and build apps that users love to open again and again.",
        features:
          "Product strategy and wireframes\nUI/UX design and prototypes\nNative and cross-platform development\nBackend APIs and admin panels\nApp Store and Play Store launch",
      },
      {
        slug: "iphone-ios-apps-development",
        title: "iPhone iOS Apps Development",
        summary: "Native Swift apps built to Apple's guidelines for a premium iOS experience.",
        content:
          "iPhone users expect polish. We build native iOS apps in Swift and SwiftUI that follow Apple's Human Interface Guidelines, feel instantly familiar and perform beautifully on every iPhone and iPad.\n\nWe take care of App Store submission, in-app purchases, push notifications and integrations with Apple services such as Sign in with Apple and Apple Pay.",
        features:
          "Swift and SwiftUI development\niPhone and iPad support\nIn-app purchases and subscriptions\nPush notifications\nApp Store submission support",
      },
      {
        slug: "android-apps-development",
        title: "Android Apps Development",
        summary: "Robust Kotlin/Java apps optimised for the full range of Android devices.",
        content:
          "Android is the most used mobile platform in India and worldwide. We develop Android apps in Kotlin that run smoothly across thousands of device types, screen sizes and Android versions.\n\nOur apps follow Material Design, integrate with Google services and payment gateways, and are optimised for performance even on budget devices.",
        features:
          "Kotlin and Jetpack Compose\nMaterial Design interfaces\nPayment gateway integration\nOffline support and sync\nGoogle Play Store publishing",
      },
      {
        slug: "web-apps-development",
        title: "Web Apps Development",
        summary: "Progressive web apps that work offline and feel native in any browser.",
        content:
          "Progressive web apps (PWAs) combine the reach of the web with the feel of a native app. They install from the browser, work offline, send notifications and load instantly – with a single codebase for every device.\n\nWe build web apps with modern frameworks such as React and Next.js, ideal for dashboards, booking systems, internal tools and customer portals.",
        features:
          "React and Next.js development\nInstallable, offline-capable PWAs\nReal-time dashboards\nSecure user authentication\nOne codebase for every device",
      },
    ],
  },
  {
    slug: "internet-marketing",
    name: "Internet Marketing",
    icon: "chart",
    description:
      "Data-driven campaigns that put your brand in front of the right audience and turn clicks into customers.",
    intro:
      "A great website needs visitors. Our digital marketing team uses SEO, paid ads, social media and email to bring the right people to your business – and we report on the results that matter: leads, sales and return on investment.",
    image_url: img("photo-1460925895917-afdab827c52f"),
    meta_title: "Internet Marketing Services – SEO, Paid Ads, SMM & Email",
    meta_description:
      "SEO services, Google and social paid advertising, social media marketing and email marketing by Sathya Infosystems.",
    services: [
      {
        slug: "seo-services",
        title: "SEO Services",
        summary: "Technical, on-page and off-page SEO to rank higher and win organic traffic.",
        content:
          "Search engine optimisation brings customers who are already searching for what you offer. We audit your site, fix technical issues, research the keywords your customers use and optimise your content to rank on Google.\n\nWe also build quality backlinks, optimise your Google Business Profile for local searches and send clear monthly reports on rankings, traffic and leads.",
        features:
          "Technical SEO audit and fixes\nKeyword research and on-page optimisation\nLocal SEO and Google Business Profile\nQuality link building\nMonthly ranking and traffic reports",
      },
      {
        slug: "paid-advertising",
        title: "Paid Advertising",
        summary: "Google Ads and social ad campaigns optimised for maximum return on spend.",
        content:
          "Paid advertising delivers targeted traffic from day one. We plan, launch and manage campaigns on Google Search, Display, YouTube, Facebook, Instagram and LinkedIn.\n\nEvery campaign is built around conversion tracking, so we can continuously optimise bids, audiences and ad creatives for the lowest cost per lead.",
        features:
          "Google Search, Display and YouTube ads\nFacebook, Instagram and LinkedIn ads\nConversion tracking setup\nA/B testing of ads and landing pages\nTransparent spend and ROI reporting",
      },
      {
        slug: "smm",
        title: "SMM",
        summary: "Social media marketing that builds community and brand loyalty.",
        content:
          "Social media is where your customers discover, discuss and recommend brands. Our social media marketing (SMM) service plans your content calendar, designs engaging posts and reels, and grows an active community around your brand.\n\nWe manage your pages, respond to comments and messages, and track engagement to keep improving what works.",
        features:
          "Content calendar and strategy\nPost, carousel and reel design\nCommunity management\nInfluencer collaborations\nMonthly engagement reports",
      },
      {
        slug: "email-marketing",
        title: "Email Marketing",
        summary: "Targeted campaigns and automations that nurture leads and drive repeat sales.",
        content:
          "Email marketing remains one of the highest-return digital channels. We design branded templates, write compelling campaigns and set up automated journeys such as welcome series, abandoned cart reminders and re-engagement emails.\n\nWe segment your audience, manage deliverability and report on opens, clicks and revenue generated.",
        features:
          "Responsive email template design\nNewsletter and promotional campaigns\nAutomated email journeys\nList segmentation and management\nDeliverability and performance reports",
      },
    ],
  },
];

/** Flat list of service titles for the contact form dropdown, grouped by category. */
export function serviceOptions(categories = DEFAULT_CATEGORIES) {
  return categories.map((c) => ({ group: c.name, options: (c.services || []).map((s) => s.title) }));
}

export const BUDGET_OPTIONS = [
  "Under ₹25,000",
  "₹25,000 – ₹1,00,000",
  "₹1,00,000 – ₹5,00,000",
  "Above ₹5,00,000",
];

export const IMAGES = {
  hero: img("photo-1522071820081-009f0129c71c", 1000),
  about: img("photo-1551434678-e076c223a692", 1000),
  aboutSmall: img("photo-1498050108023-c5249f4df085", 600),
  team: img("photo-1556761175-b413da4baf72", 1200),
  process: img("photo-1531482615713-2afd69097998", 1200),
};

// Hero text and SEO for the fixed pages – editable in Admin → Pages.
// `fields` lists what the page actually shows (the home page has its own animated headline).
export const DEFAULT_PAGES = {
  home: {
    label: "Home", path: "/", fields: ["eyebrow", "lead"],
    eyebrow: "Digital solutions that deliver",
    title: "",
    lead: "From stunning websites and powerful e-commerce stores to native mobile apps and result-driven internet marketing, Sathya Infosystems turns ideas into digital products your customers love.",
    meta_title: "Sathya Infosystems | Web Development, Mobile Apps & Digital Marketing Company",
    meta_description: "Websites, e-commerce stores, iOS & Android apps, SEO and digital marketing from Sathya Infosystems. Get a free consultation and quote within 24 hours.",
  },
  about: {
    label: "About", path: "/about",
    eyebrow: "About us",
    title: "A digital partner invested in your growth",
    lead: "Designers, developers and marketers working together to build products and campaigns that deliver measurable results.",
    meta_title: "About Us – Web, App & Digital Marketing Experts",
    meta_description: "Learn about Sathya Infosystems – a full-service IT company delivering websites, mobile apps and internet marketing with transparent pricing and dedicated support.",
  },
  services: {
    label: "Services", path: "/services",
    eyebrow: "Services",
    title: "Everything you need to succeed online",
    lead: "Websites, mobile apps and marketing under one roof – planned, built and grown by one dedicated team.",
    meta_title: "Our Services – Web Development, Mobile Apps & Internet Marketing",
    meta_description: "Explore Sathya Infosystems services: static and dynamic websites, e-commerce, WordPress, Magento, PHP apps, iOS and Android apps, SEO, paid ads, SMM and email marketing.",
  },
  process: {
    label: "Process", path: "/process",
    eyebrow: "Our process",
    title: "A clear, proven process from idea to launch",
    lead: "No surprises: you always know what happens next, what it costs and when it will be ready.",
    meta_title: "Our Process – How We Plan, Design, Build & Launch",
    meta_description: "See how Sathya Infosystems delivers websites, apps and marketing campaigns: discovery, design, development, launch and growth – with answers to common questions.",
  },
  "why-us": {
    label: "Why Us", path: "/why-us",
    eyebrow: "Why choose us",
    title: "The partner businesses trust to get it right",
    lead: "Great work, clear communication and honest pricing – that's why clients stay with us for years.",
    meta_title: "Why Choose Us – Quality, Honest Pricing & Real Results",
    meta_description: "Why businesses choose Sathya Infosystems: secure and reliable builds, fast delivery, affordable fixed pricing and dedicated support from one in-house team.",
  },
  blog: {
    label: "Blog", path: "/blog",
    eyebrow: "Blog",
    title: "Insights on websites, apps and digital marketing",
    lead: "Practical, jargon-free advice to help you plan your website, launch your app and win more customers online.",
    meta_title: "Blog – Website, App & Digital Marketing Tips",
    meta_description: "Practical guides from Sathya Infosystems on planning websites, choosing between static and dynamic sites, mobile apps, SEO and digital marketing.",
  },
  contact: {
    label: "Contact", path: "/contact",
    eyebrow: "Contact us",
    title: "Let's build something great together",
    lead: "Tell us about your project and our team will get back to you within one business day.",
    meta_title: "Contact Us – Get a Free Quote",
    meta_description: "Contact Sathya Infosystems for a free consultation and quote on websites, e-commerce, mobile apps and digital marketing. We reply within one business day.",
  },
};

export const PAGE_KEYS = Object.keys(DEFAULT_PAGES);

// Starter blog posts (editable or deletable in Admin → Blog).
export const DEFAULT_POSTS = [
  {
    slug: "static-vs-dynamic-website",
    title: "Static vs Dynamic Website: Which One Does Your Business Need?",
    category: "Web Development",
    tags: "websites, planning, cms",
    published_at: "2026-11-10T05:30:00.000Z",
    cover_image: img("photo-1517694712202-14dd9538aa97"),
    excerpt: "A plain-English comparison of static and dynamic websites – cost, speed, updates and security – so you can choose the right type for your business.",
    meta_title: "Static vs Dynamic Website – Which Is Right for Your Business?",
    meta_description: "Compare static and dynamic websites on cost, speed, ease of updates and security, and find out which type suits your business best.",
    content: `Choosing between a static and a dynamic website is one of the first decisions you make when planning a new site. Both can look equally professional – the difference is in how the pages are built and how easily you can change them.

## What is a static website?

A static website is a set of ready-made pages. Every visitor sees the same content until a developer edits the files and uploads them again.

- **Fast:** pages are delivered instantly, with no database to query.
- **Secure:** there is very little that can be attacked.
- **Affordable:** quick to build and cheap to host.

Static sites are a great fit for a business that needs a professional online presence – a few pages about your company, your services and how to contact you – and doesn't change its content often.

## What is a dynamic website?

A dynamic website builds its pages from a database each time someone visits. That makes it possible to update content from an **admin panel** without touching any code, and to add features such as blogs, product catalogues, customer logins and booking forms.

- **Easy updates:** edit text, images and products yourself.
- **Room to grow:** add new sections and features over time.
- **Personalised:** show different content to different visitors.

## How to decide

Ask yourself three questions:

1. How often will the content change? Weekly or more often points to a dynamic site.
2. Who will make the changes? If it's your own team, you'll want an admin panel.
3. Do you need features like online payments, logins or a blog? Those need a dynamic site.

> If you're unsure, start with what you need today and choose a platform that can grow with you.

## Our recommendation

For a new business with a small budget, a well-designed static site is often the smartest start. If you plan to publish regularly, sell online or manage enquiries, a dynamic or [CMS website](/services/web-development/cms-website-package) will save you time and money in the long run.

Not sure which is right for you? [Get a free consultation](/contact) and we'll recommend the best option for your goals and budget.`,
  },
  {
    slug: "seo-basics-for-small-businesses",
    title: "SEO Basics for Small Businesses: 7 Steps to Get Found on Google",
    category: "Internet Marketing",
    tags: "seo, google, marketing",
    published_at: "2026-11-24T05:30:00.000Z",
    cover_image: img("photo-1460925895917-afdab827c52f"),
    excerpt: "You don't need a big budget to rank on Google. These seven practical SEO steps help small businesses attract more local customers.",
    meta_title: "SEO for Small Businesses – 7 Practical Steps to Rank on Google",
    meta_description: "Seven practical SEO steps for small businesses: keywords, page titles, Google Business Profile, speed, content, links and tracking results.",
    content: `Search engine optimisation (SEO) is how you help Google understand your website and show it to people searching for what you offer. The good news: the basics are simple, and they work for businesses of every size.

## 1. Know what your customers search for

Write down the words a customer would type to find you – for example "web design company in Chennai" or "android app developer". These are your **keywords**. Use them naturally in your page headings and text.

## 2. Write a clear title and description for every page

Each page needs a unique **meta title** (about 50–60 characters) and **meta description** (about 140–160 characters). They are what people see in Google's results, so make them specific and inviting.

## 3. Set up your Google Business Profile

For local customers, a complete Google Business Profile is one of the most effective free tools available. Add your address, phone number, opening hours, photos and services, and ask happy customers for reviews.

## 4. Make your website fast and mobile-friendly

Most searches now happen on phones. Compress images, avoid heavy plugins and make sure every page is easy to read and use on a small screen.

## 5. Publish genuinely helpful content

Answer the questions your customers ask you every day. A regular blog with practical guides builds trust and gives Google more reasons to show your site.

## 6. Earn links from other websites

Links from reputable local directories, industry associations, partners and news sites tell Google your business is trustworthy.

## 7. Measure and improve

Connect Google Search Console and Google Analytics to see which searches bring visitors and which pages turn them into enquiries. Improve what works and fix what doesn't.

## Need a hand?

SEO is a long-term investment, and results build steadily over months. Our [SEO services](/services/internet-marketing/seo-services) cover everything above – from keyword research to monthly reporting. [Talk to us](/contact) about a free SEO review of your website.`,
  },
  {
    slug: "planning-your-first-mobile-app",
    title: "Planning Your First Mobile App: A Step-by-Step Guide",
    category: "Mobile Apps",
    tags: "mobile apps, android, ios, planning",
    published_at: "2026-12-08T05:30:00.000Z",
    cover_image: img("photo-1512941937669-90a1b58e7e9c"),
    excerpt: "From the first idea to the App Store: how to plan features, choose between iOS, Android or both, and set a realistic budget for your first app.",
    meta_title: "How to Plan Your First Mobile App – Step-by-Step Guide",
    meta_description: "Plan your first mobile app with confidence: define the problem, choose iOS, Android or both, prioritise features, budget and launch.",
    content: `A successful app starts long before the first line of code. Good planning keeps costs under control and makes sure you build something people actually want to use.

## Start with the problem, not the features

Describe in one sentence the problem your app solves and who it solves it for. Every feature you add later should support that sentence.

## Choose your platforms

- **Android** reaches the largest number of phone users in India.
- **iOS** users are often more willing to pay for apps and in-app purchases.
- **Both at once** is possible with cross-platform development, which shares most of the code between the two apps.

## Prioritise a first version (MVP)

List every feature you can think of, then split the list in two: what users *must* have on day one, and what can wait. Launching a focused first version sooner lets you learn from real users before investing more.

## Plan the screens

Sketch the main screens on paper – sign-up, home, the core action and settings. Walking through the screens in order quickly reveals missing steps and unnecessary ones.

## Budget for more than the build

Remember to include:

1. Design and development
2. Testing on real devices
3. App Store and Play Store accounts
4. Hosting for any server or database the app uses
5. Updates and support after launch

## Launch and keep improving

After release, watch reviews and usage data closely. The most successful apps ship small improvements regularly.

Ready to turn your idea into an app? Explore our [mobile app development services](/services/mobile-apps-development) or [request a free quote](/contact).`,
  },
];
