import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server"

// Only the auth screens are reachable while signed out; everything else
// (including the dashboard at "/") requires a session.
const isPublicRoute = createRouteMatcher([
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/organizations(.*)",
])

export default clerkMiddleware(async (auth, req) => {
  if (!isPublicRoute(req)) {
    // Signed-out visitors are redirected to NEXT_PUBLIC_CLERK_SIGN_IN_URL
    await auth.protect()
  }
})

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
}
