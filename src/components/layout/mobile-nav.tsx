"use client";

import Link from "next/link";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { LogoutButton } from "@/components/auth/logout-button";
import { Menu, Plane, MessageSquare, Calendar, LifeBuoy, ShieldCheck, User } from "lucide-react";
import { useState } from "react";

interface MobileNavProps {
  user: { email?: string | null } | null;
  isAdmin?: boolean;
}

export function MobileNav({ user, isAdmin = false }: MobileNavProps) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-md bg-transparent text-off-white hover:bg-charcoal transition-colors">
        <Menu className="h-5 w-5" />
        <span className="sr-only">Toggle menu</span>
      </SheetTrigger>
      <SheetContent side="right" className="w-[300px] bg-surface border-cyan-500/10">
        <SheetTitle className="text-off-white">Menu</SheetTitle>
        <nav className="flex flex-col gap-2 mt-6">
          <MobileNavLink href="/flights" icon={<Plane className="h-4 w-4" />} onClick={() => setOpen(false)}>
            Flights
          </MobileNavLink>
          {user && (
            <>
              <MobileNavLink href="/bookings" icon={<Calendar className="h-4 w-4" />} onClick={() => setOpen(false)}>
                Bookings
              </MobileNavLink>
              <MobileNavLink href="/chat" icon={<MessageSquare className="h-4 w-4" />} onClick={() => setOpen(false)}>
                AI Agent
              </MobileNavLink>
              <MobileNavLink href="/support" icon={<LifeBuoy className="h-4 w-4" />} onClick={() => setOpen(false)}>
                Support
              </MobileNavLink>
              {isAdmin && (
                <MobileNavLink href="/admin/support" icon={<ShieldCheck className="h-4 w-4" />} onClick={() => setOpen(false)}>
                  Admin
                </MobileNavLink>
              )}
            </>
          )}

          <div className="my-4 border-t border-cyan-500/10" />

          {user ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 px-3 text-sm text-muted-steel">
                <User className="h-4 w-4" />
                {user.email}
              </div>
              <LogoutButton />
            </div>
          ) : (
            <Link
              href="/auth/login"
              onClick={() => setOpen(false)}
              className="inline-flex h-9 items-center justify-center rounded-md bg-neon-cyan px-4 text-sm font-medium text-canvas-black transition-colors hover:bg-neon-cyan/90 active:translate-y-[1px]"
            >
              Sign In
            </Link>
          )}
        </nav>
      </SheetContent>
    </Sheet>
  );
}

function MobileNavLink({
  href,
  icon,
  children,
  onClick,
}: {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-muted-steel transition-colors hover:bg-charcoal hover:text-off-white"
    >
      {icon}
      {children}
    </Link>
  );
}
