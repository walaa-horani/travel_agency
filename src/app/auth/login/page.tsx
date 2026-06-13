import { Suspense } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LoginForm } from "@/components/auth/login-form";
import { SignupForm } from "@/components/auth/signup-form";
import { Plane } from "lucide-react";

function AuthContent({
  searchParams,
}: {
  searchParams: { error?: string; message?: string };
}) {
  return (
    <div className="mx-auto w-full max-w-[420px] space-y-6">
      <div className="flex flex-col items-center space-y-2 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-neon-cyan/10">
          <Plane className="h-6 w-6 text-neon-cyan" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-off-white">
          AeroMind
        </h1>
        <p className="text-sm text-muted-steel">
          AI Travel & Flight Booking Agent
        </p>
      </div>

      <Tabs defaultValue="login" className="w-full">
        <TabsList className="grid w-full grid-cols-2 bg-surface">
          <TabsTrigger
            value="login"
            className="data-[state=active]:bg-charcoal data-[state=active]:text-off-white text-muted-steel"
          >
            Sign In
          </TabsTrigger>
          <TabsTrigger
            value="signup"
            className="data-[state=active]:bg-charcoal data-[state=active]:text-off-white text-muted-steel"
          >
            Create Account
          </TabsTrigger>
        </TabsList>
        <TabsContent value="login" className="mt-4">
          <div className="rounded-xl border border-cyan-500/10 bg-surface p-6">
            <LoginForm error={searchParams.error} message={searchParams.message} />
          </div>
        </TabsContent>
        <TabsContent value="signup" className="mt-4">
          <div className="rounded-xl border border-cyan-500/10 bg-surface p-6">
            <SignupForm error={searchParams.error} />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const params = await searchParams;

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-canvas-black px-4 py-12">
      <Suspense fallback={<div className="text-muted-steel">Loading...</div>}>
        <AuthContent searchParams={params} />
      </Suspense>
    </div>
  );
}
