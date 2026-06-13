import Link from "next/link";
import { ArrowRight, Sparkles, Shield, Zap } from "lucide-react";

export default function HomePage() {
  return (
    <div className="flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-cyan-500/10">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-neon-cyan/5 via-transparent to-transparent" />

        <div className="relative mx-auto flex min-h-[calc(100dvh-4rem)] max-w-7xl flex-col items-start justify-center px-4 py-24 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/20 bg-cyan-500/5 px-4 py-1.5 text-sm font-medium text-neon-cyan">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Powered Travel Agent
            </div>

            <h1 className="text-4xl font-bold tracking-tight text-off-white sm:text-5xl lg:text-6xl">
              Travel Smarter.
              <br />
              <span className="text-neon-cyan">Book Faster.</span>
            </h1>

            <p className="text-lg leading-relaxed text-muted-steel max-w-lg">
              Experience the future of flight booking. Our AI agent finds the
              best routes, manages your trips, and handles changes — all in one
              intelligent workspace.
            </p>

            <div className="flex flex-col sm:flex-row gap-4">
              <Link
                href="/flights"
                className="inline-flex h-11 items-center justify-center rounded-md bg-neon-cyan px-8 text-sm font-semibold text-canvas-black transition-colors hover:bg-neon-cyan/90 active:translate-y-[1px]"
              >
                Search Flights
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Feature pills */}
          <div className="mt-16 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FeatureCard
              icon={<Zap className="h-5 w-5 text-neon-cyan" />}
              title="Intelligent Search"
              description="AI understands your preferences and finds optimal routes instantly"
            />
            <FeatureCard
              icon={<Sparkles className="h-5 w-5 text-neon-cyan" />}
              title="Smart Booking"
              description="One-click booking with automatic confirmation and itinerary management"
            />
            <FeatureCard
              icon={<Shield className="h-5 w-5 text-neon-cyan" />}
              title="Secure & Private"
              description="Your data is protected with enterprise-grade security and privacy"
            />
          </div>
        </div>
      </section>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-cyan-500/10 bg-surface p-6 transition-colors hover:border-cyan-500/20">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-neon-cyan/10">
        {icon}
      </div>
      <h3 className="mb-1 text-base font-semibold text-off-white">{title}</h3>
      <p className="text-sm leading-relaxed text-muted-steel">{description}</p>
    </div>
  );
}
