import { NextResponse } from "next/server";

// Fast, optimistic check: no session cookie → straight to the login page.
// The real session validation happens in the admin layout and in every admin server action.
export function proxy(request) {
  const { pathname, search } = request.nextUrl;
  if (pathname === "/admin/login") return NextResponse.next();

  if (!request.cookies.has("sathya_admin")) {
    // Background requests (chat polling, badges) get a plain 401 so the page can send the person to sign in
    if (pathname.startsWith("/admin/api/")) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    const url = new URL("/admin/login", request.url);
    if (pathname !== "/admin") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
