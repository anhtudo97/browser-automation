"use client"

import { OrganizationSwitcher, Show } from "@clerk/nextjs"
import { toast } from "sonner"

import { AuthHeader } from "@/components/auth-header"
import { Button } from "@/components/ui/button"

export default function Page() {
  return (
    <div className="flex min-h-svh flex-col">
      <AuthHeader />
      {/* Sits right under the header's user button; signed-in users only */}
      <Show when="signed-in">
        <div className="flex justify-end px-6 pt-3">
          <OrganizationSwitcher
            hidePersonal
            afterSelectOrganizationUrl="/"
            afterCreateOrganizationUrl="/"
          />
        </div>
      </Show>
      <div className="flex flex-1 p-6">
        <div className="flex max-w-md min-w-0 flex-col gap-4 text-sm leading-loose">
          <div>
            <h1 className="font-medium">Project ready!</h1>
            <p>You may now add components and start building.</p>
            <p>We&apos;ve already added the button component for you.</p>
            <Button
              className="mt-2"
              onClick={() =>
                toast.success("Button clicked", {
                  description: "This toast was triggered by the sonner API.",
                })
              }
            >
              Button
            </Button>
          </div>
          <div className="font-mono text-xs text-muted-foreground">
            (Press <kbd>d</kbd> to toggle dark mode)
          </div>
        </div>
      </div>
    </div>
  )
}
