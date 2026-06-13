"use client";

import { useState } from "react";
import { logout } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { LogOut, Loader2 } from "lucide-react";

export function LogoutButton() {
  const [isPending, setIsPending] = useState(false);

  async function handleLogout() {
    setIsPending(true);
    await logout();
  }

  return (
    <form action={handleLogout}>
      <Button
        type="submit"
        variant="ghost"
        disabled={isPending}
        className="w-full justify-start text-muted-steel hover:text-off-white hover:bg-charcoal"
      >
        {isPending ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <LogOut className="mr-2 h-4 w-4" />
        )}
        Log out
      </Button>
    </form>
  );
}
