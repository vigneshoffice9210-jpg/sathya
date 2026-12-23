import { NextResponse } from "next/server";

// The admin lives at one address: /adminportal. Signed out, that address shows the sign-in page,
// and after the right password the code step – the address bar always just says /adminportal.
// (The pages themselves are in app/adminportal/login; they're served here by rewrite, never by their own URL.)
//
// This is only a fast, optimistic check of which cookies exist. The real session check happens in the admin
// layout and in every admin server action and API route.

const SESSION = "sathya_admin";
const PENDING = "sathya_2fa"; // password was right, waiting for the authenticator code
// Sent here because the session ended, the database is down, the sign-in timed out or the app was reset:
// show the sign-in page even if an (invalid) session cookie is still in the browser
const SHOW_SIGN_IN = ["expired", "db", "expired2fa", "reset2fa"];

export function proxy(request) {
  const { pathname, search, searchParams } = request.nextUrl;

  // The sign-in pages are never shown under their own address
  if (pathname === "/adminportal/login" || pathname.startsWith("/adminportal/login/")) {
    return NextResponse.redirect(new URL(`/adminportal${search}`, request.url));
  }

  const hasSession = request.cookies.has(SESSION);

  if (pathname === "/adminportal") {
    if (hasSession && !SHOW_SIGN_IN.some((k) => searchParams.has(k))) return NextResponse.next();
    // A half-finished sign-in goes to the code step (unless it just expired)
    const step = request.cookies.has(PENDING) && !searchParams.has("expired2fa") && !searchParams.has("db") ? "/adminportal/login/verify" : "/adminportal/login";
    return NextResponse.rewrite(new URL(`${step}${search}`, request.url));
  }

  if (!hasSession) {
    // Background requests (chat polling, badges) get a plain 401 so the page can send the person to sign in
    if (pathname.startsWith("/adminportal/api/")) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    const url = new URL("/adminportal", request.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/adminportal", "/adminportal/:path*"],
};
