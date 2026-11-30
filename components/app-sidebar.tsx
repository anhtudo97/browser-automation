"use client"

import * as React from "react"
import { OrganizationSwitcher, UserButton } from "@clerk/nextjs"
import {
  BotIcon,
  ChevronDownIcon,
  EyeIcon,
  GlobeIcon,
  MailIcon,
  PlusIcon,
  TableIcon,
  WandSparklesIcon,
  type LucideIcon,
} from "lucide-react"

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"

type Workflow = { id: string; name: string; icon: LucideIcon; color: string }

// Dummy data until workflows are backed by a real data source.
const WORKFLOWS: Workflow[] = [
  {
    id: "1",
    name: "Scrape product prices",
    icon: TableIcon,
    color: "bg-amber-500",
  },
  {
    id: "2",
    name: "Login & download invoices",
    icon: GlobeIcon,
    color: "bg-emerald-500",
  },
  {
    id: "3",
    name: "Fill signup form",
    icon: WandSparklesIcon,
    color: "bg-violet-500",
  },
  {
    id: "4",
    name: "Monitor competitor pages",
    icon: EyeIcon,
    color: "bg-sky-500",
  },
  { id: "5", name: "Research assistant", icon: BotIcon, color: "bg-rose-500" },
  {
    id: "6",
    name: "Weekly report email",
    icon: MailIcon,
    color: "bg-orange-500",
  },
]

/** Left sidebar: org switcher (header), workflow list (content), user menu (footer). */
export function AppSidebar(props: React.ComponentProps<typeof Sidebar>) {
  const [activeId, setActiveId] = React.useState<string | null>(null)

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <OrganizationSwitcher
          hidePersonal
          afterSelectOrganizationUrl="/"
          afterCreateOrganizationUrl="/"
          afterLeaveOrganizationUrl="/"
          appearance={{
            elements: {
              rootBox: "w-full",
              organizationSwitcherTrigger:
                "w-full justify-start group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-1",
              organizationPreviewTextContainer:
                "group-data-[collapsible=icon]:hidden",
              organizationSwitcherTriggerIcon:
                "ml-auto group-data-[collapsible=icon]:hidden",
            },
          }}
        />
      </SidebarHeader>

      <SidebarContent>
        <Collapsible defaultOpen className="group/collapsible">
          <SidebarGroup>
            <SidebarGroupLabel asChild>
              <CollapsibleTrigger>
                Workflows
                <ChevronDownIcon className="ml-auto transition-transform group-data-[state=closed]/collapsible:-rotate-90" />
              </CollapsibleTrigger>
            </SidebarGroupLabel>
            <CollapsibleContent>
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton tooltip="New workflow">
                      <PlusIcon />
                      <span>New workflow</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  {WORKFLOWS.map(({ id, name, icon: Icon, color }) => (
                    <SidebarMenuItem key={id}>
                      <SidebarMenuButton
                        tooltip={name}
                        isActive={activeId === id}
                        onClick={() => setActiveId(id)}
                        className="group-data-[collapsible=icon]:p-1!"
                      >
                        <span
                          className={`flex size-6 shrink-0 items-center justify-center rounded-md text-white ${color}`}
                        >
                          <Icon />
                        </span>
                        <span>{name}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </CollapsibleContent>
          </SidebarGroup>
        </Collapsible>
      </SidebarContent>

      <SidebarFooter>
        <UserButton
          showName
          appearance={{
            elements: {
              rootBox: "w-full",
              userButtonBox: "w-full",
              userButtonTrigger:
                "w-full justify-start group-data-[collapsible=icon]:justify-center",
              userButtonOuterIdentifier: "group-data-[collapsible=icon]:hidden",
            },
          }}
        />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
