"use client";

import { useState } from "react";
import { login } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";

interface LoginFormProps {
  error?: string;
  message?: string;
}

export function LoginForm({ error, message }: LoginFormProps) {
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(formData: FormData) {
    setIsPending(true);
    await login(formData);
    setIsPending(false);
  }

  return (
    <form action={handleSubmit} className="space-y-4">
      {error && (
        <div className="rounded-md border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-md border border-cyan-500/20 bg-cyan-500/10 p-3 text-sm text-cyan-400">
          {message}
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="email" className="text-off-white">
          Email
        </Label>
        <Input
          id="email"
          name="email"
          type="email"
          placeholder="you@example.com"
          required
          className="border-cyan-500/10 bg-surface text-off-white placeholder:text-muted-steel focus:border-cyan-500/30 focus:ring-cyan-500/20"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password" className="text-off-white">
          Password
        </Label>
        <Input
          id="password"
          name="password"
          type="password"
          placeholder="Enter your password"
          required
          minLength={6}
          className="border-cyan-500/10 bg-surface text-off-white placeholder:text-muted-steel focus:border-cyan-500/30 focus:ring-cyan-500/20"
        />
      </div>
      <Button
        type="submit"
        disabled={isPending}
        className="w-full bg-neon-cyan text-canvas-black hover:bg-neon-cyan/90 active:translate-y-[1px]"
      >
        {isPending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Signing in...
          </>
        ) : (
          "Sign In"
        )}
      </Button>
    </form>
  );
}
