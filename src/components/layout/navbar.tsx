import Link from "next/link";
import { getCurrentUser, isAdmin } from "@/lib/auth/admin";
import { LogoutButton } from "@/components/auth/logout-button";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Plane, MessageSquare, Calendar, LifeBuoy, ShieldCheck, Ticket } from "lucide-react";

export async function Navbar() {
  const user = await getCurrentUser();
  const admin = user ? await isAdmin() : false;

  return (
    <header className="sticky top-0 z-50 w-full border-b border-cyan-500/10 bg-canvas-black/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2 group">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-neon-cyan/10 group-hover:bg-neon-cyan/20 transition-colors">
            <Plane className="h-4 w-4 text-neon-cyan" />
          </div>
          <span className="text-lg font-bold tracking-tight text-off-white">
            AeroMind
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          <NavLink href="/flights" icon={<Plane className="h-4 w-4" />}>
            Flights
          </NavLink>
          {user && (
            <>
              <NavLink href="/bookings" icon={<Calendar className="h-4 w-4" />}>
                Bookings
              </NavLink>
              <NavLink href="/dashboard/tickets" icon={<Ticket className="h-4 w-4" />}>
                Tickets
              </NavLink>
              <NavLink href="/chat" icon={<MessageSquare className="h-4 w-4" />}>
                Agent
              </NavLink>
              <NavLink href="/support" icon={<LifeBuoy className="h-4 w-4" />}>
                Support
              </NavLink>
              {admin && (
                <NavLink
                  href="/admin/support"
                  icon={<ShieldCheck className="h-4 w-4" />}
                >
                  Admin
                </NavLink>
              )}
            </>
          )}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          {user ? (
            <div className="flex items-center gap-3">
              <span className="text-sm text-muted-steel">
                {user.email}
              </span>
              <LogoutButton />
            </div>
          ) : (
            <Link
              href="/auth/login"
              className="inline-flex h-9 items-center justify-center rounded-md bg-neon-cyan px-4 text-sm font-medium text-canvas-black transition-colors hover:bg-neon-cyan/90 active:translate-y-[1px]"
            >
              Sign In
            </Link>
          )}
        </div>

        <MobileNav user={user} isAdmin={admin} />
      </div>
    </header>
  );
}

function NavLink({
  href,
  icon,
  children,
}: {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-muted-steel transition-colors hover:bg-charcoal hover:text-off-white"
    >
      {icon}
      {children}
    </Link>
  );
}
