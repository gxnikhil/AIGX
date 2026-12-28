"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMotion } from "@/components/MotionProvider";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard" },
  { href: "/discover", label: "Discover" },
  { href: "/profile", label: "Profile" },
];

export function NavLinks() {
  const pathname = usePathname();

  return (
    <nav className="flex items-center gap-1">
      {NAV_ITEMS.map((item) => {
        const active =
          item.href === "/"
            ? pathname === "/" || pathname.startsWith("/jobs")
            : pathname.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
              active
                ? "bg-[#1D1D1F] text-white"
                : "text-[#6E6E73] hover:bg-black/[0.04] hover:text-[#1D1D1F]"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function MotionToggle() {
  const { reducedMotion, needsExplicitEnable, toggleMotion, enableMotion } =
    useMotion();

  if (needsExplicitEnable) {
    return (
      <button
        type="button"
        onClick={enableMotion}
        className="rounded-full border border-[#0071E3]/30 bg-[#0071E3]/10 px-3 py-1 text-[12px] font-medium text-[#0071E3] transition-colors hover:bg-[#0071E3]/15"
      >
        Turn motion on
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleMotion}
      aria-pressed={!reducedMotion}
      title="Toggle smooth scroll and 3D motion"
      className="rounded-full border border-black/[0.08] bg-white px-3 py-1 text-[12px] font-medium text-[#6E6E73] transition-colors hover:border-black/20 hover:text-[#1D1D1F]"
    >
      {reducedMotion ? "Motion: Off" : "Motion: On"}
    </button>
  );
}
