import { clerkMiddleware } from "@clerk/nextjs/server"

// `createRouteMatcher` is deprecated; route protection now happens per page,
// Route Handler, and Server Function via `auth.protect()` instead of here.
// See https://clerk.com/docs/guides/development/upgrading/upgrade-guides/migrate-from-create-route-matcher
export default clerkMiddleware()

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
}
