"use client";

import { LogOut, Menu, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

import { logout } from "@/components/app/logout";
import { useMe } from "@/components/app/me-context";
import { MOBILE_PINNED, PRIMARY_NAV, SECONDARY_NAV, visibleNav, type NavItem } from "@/components/app/nav";
import { Logo } from "@/components/brand";
import { QuickAddProvider, useQuickAdd } from "@/components/quick-add/quick-add";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarLink({ item, active, onClick }: { item: NavItem; active: boolean; onClick?: () => void }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors md:min-h-10",
        active
          ? "bg-sidebar-accent text-sidebar-accent-foreground"
          : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
      )}
    >
      <Icon className={cn("size-4", item.colour)} aria-hidden />
      {item.label}
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <QuickAddProvider>
      <Shell>{children}</Shell>
    </QuickAddProvider>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const me = useMe();
  const quickAdd = useQuickAdd();
  const [moreOpen, setMoreOpen] = useState(false);
  const primary = visibleNav(PRIMARY_NAV, me.profile.enabled_modules);
  const secondary = visibleNav(SECONDARY_NAV, me.profile.enabled_modules);
  const pinned = primary.filter((i) => MOBILE_PINNED.includes(i.href));
  const more = [...primary.filter((i) => !MOBILE_PINNED.includes(i.href)), ...secondary];
  const moreActive = more.some((i) => isActive(pathname, i.href));
  const left = pinned.slice(0, 2);
  const right = pinned.slice(2);

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-background px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="no-print hidden border-r bg-sidebar md:sticky md:top-0 md:flex md:h-dvh md:flex-col">
        <div className="px-5 py-5">
          <Logo href="/dashboard" />
        </div>
        <div className="px-3 pb-3">
          <Button className="w-full justify-start" onClick={() => quickAdd.open()}>
            <Plus /> Quick add
            <kbd className="ml-auto rounded border border-primary-foreground/30 px-1.5 text-[10px] font-normal opacity-80">
              Ctrl K
            </kbd>
          </Button>
        </div>
        <nav aria-label="Main" className="flex flex-1 flex-col gap-1 px-3">
          {primary.map((item) => (
            <SidebarLink key={item.href} item={item} active={isActive(pathname, item.href)} />
          ))}
        </nav>
        <div className="flex flex-col gap-1 border-t px-3 py-3">
          {secondary.map((item) => (
            <SidebarLink key={item.href} item={item} active={isActive(pathname, item.href)} />
          ))}
          <div className="mt-2 flex items-center justify-between gap-2 px-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{me.profile.name}</p>
              <p className="truncate text-xs text-muted-foreground">{me.user.email}</p>
            </div>
            <Button variant="ghost" size="icon" onClick={() => logout()} aria-label="Log out">
              <LogOut />
            </Button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        {/* Mobile top bar */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center border-b bg-background/90 px-4 backdrop-blur md:hidden">
          <Logo href="/dashboard" />
        </header>

        <main id="main" className="mx-auto w-full max-w-[1600px] flex-1 px-4 pt-6 pb-28 md:px-6 md:pt-8 md:pb-12 xl:px-10">
          {children}
        </main>
      </div>

      {/* Mobile bottom bar: two pinned, Quick Add, the rest, More */}
      <nav
        aria-label="Main"
        className="no-print fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <ul className="mx-auto flex max-w-md items-stretch justify-around">
          {left.map((item) => (
            <BottomLink key={item.href} item={item} active={isActive(pathname, item.href)} />
          ))}
          <li className="flex flex-1 items-center justify-center">
            <Button
              size="icon-lg"
              className="size-12 rounded-full shadow-md"
              aria-label="Quick add"
              onClick={() => quickAdd.open()}
            >
              <Plus className="size-6" />
            </Button>
          </li>
          {right.map((item) => (
            <BottomLink key={item.href} item={item} active={isActive(pathname, item.href)} />
          ))}
          <li className="flex-1">
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-haspopup="dialog"
              className={cn(
                "flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-xs font-medium",
                moreActive ? "text-primary" : "text-muted-foreground",
              )}
            >
              <Menu className="size-5" aria-hidden />
              More
            </button>
          </li>
        </ul>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl pb-[max(1rem,env(safe-area-inset-bottom))]">
          <SheetHeader>
            <SheetTitle>More</SheetTitle>
            <SheetDescription className="sr-only">Other pages and your account</SheetDescription>
          </SheetHeader>
          <nav aria-label="More" className="flex flex-col gap-1 px-4">
            {more.map((item) => (
              <SidebarLink
                key={item.href}
                item={item}
                active={isActive(pathname, item.href)}
                onClick={() => setMoreOpen(false)}
              />
            ))}
            <button
              type="button"
              onClick={() => logout()}
              className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-muted"
            >
              <LogOut className="size-4" aria-hidden /> Log out
            </button>
          </nav>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function BottomLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <li className="flex-1">
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium",
          active ? "text-primary" : "text-muted-foreground",
        )}
      >
        <Icon className="size-5" aria-hidden />
        {item.label}
      </Link>
    </li>
  );
}
