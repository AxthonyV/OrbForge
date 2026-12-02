import { OrbLogo } from "@/components/brand/OrbLogo";
import { useForge } from "@/state/forge";

/**
 * Cosmic hero. The backdrop is a layered CSS scene — nebula bloom, a planet limb
 * with an atmospheric rim, orbital rings and a parallax starfield — so there is no
 * heavy bitmap to decode on startup.
 */
export function Hero() {
  const { account } = useForge();

  return (
    <section className="relative h-[180px] shrink-0 overflow-hidden rounded-xl border border-line/80">
      <div className="absolute inset-0 bg-[#070A1A]" />

      {/* nebula bloom */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(60% 120% at 78% 12%, rgba(120,44,255,0.42) 0%, rgba(120,44,255,0.12) 38%, transparent 70%)," +
            "radial-gradient(45% 90% at 92% 88%, rgba(34,211,238,0.16) 0%, transparent 62%)," +
            "radial-gradient(70% 130% at 8% 100%, rgba(91,33,182,0.36) 0%, transparent 66%)",
        }}
      />

      {/* planet limb, top-right */}
      <div
        className="absolute -right-24 -top-56 h-[440px] w-[440px] rounded-full"
        style={{
          background:
            "radial-gradient(circle at 32% 68%, #2A1A55 0%, #170E33 42%, #0A0720 70%, #06040F 100%)",
          boxShadow:
            "inset 26px 34px 90px -30px rgba(167,139,250,0.55), inset -40px -30px 90px -20px rgba(0,0,0,0.9), 0 0 0 1px rgba(167,139,250,0.14)",
        }}
      />
      <div
        className="absolute -right-24 -top-56 h-[440px] w-[440px] rounded-full"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, transparent 63%, rgba(167,139,250,0.30) 64.4%, rgba(34,211,238,0.16) 65.6%, transparent 67%)",
        }}
      />
      {/* ring */}
      <div
        className="absolute -right-40 -top-24 h-[300px] w-[560px] -rotate-[18deg] rounded-[50%] border border-accent/25"
        style={{ boxShadow: "0 0 32px rgba(167,139,250,0.22)" }}
      />

      <div className="starfield absolute inset-0 animate-drift" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#080A18] via-[#080A18]/70 to-transparent" />

      <div className="relative flex h-full flex-col justify-center gap-1 px-8">
        <div className="flex items-center gap-2.5">
          <OrbLogo size={22} />
          <span className="text-[12px] font-semibold uppercase tracking-[0.24em] text-accent/90">
            Quest Command Center
          </span>
        </div>
        <h1 className="text-[34px] font-extrabold leading-[1.1] tracking-tight">
          <span className="text-ink">Welcome to </span>
          <span className="bg-gradient-to-r from-[#C4B5FD] via-[#A78BFA] to-[#782CFF] bg-clip-text text-transparent">
            OrbForge
          </span>
        </h1>
        <p className="max-w-[420px] text-[12.5px] leading-relaxed text-dim">
          Your companion for farming Quest Orbs
          {account ? `, ${account.globalName ?? account.username}` : ""}.
        </p>
      </div>
    </section>
  );
}
