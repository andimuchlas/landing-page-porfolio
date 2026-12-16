"use client";

import { useEffect, useState } from "react";
import { lockPageScroll, scrollTo } from "@/components/SmoothScroll";
import { LINKS as SOCIAL } from "@/lib/content";
import WhatsAppLink from "@/components/ui/WhatsAppLink";

// `n` mirrors the section labels on the page
const LINKS = [
  { n: "01", label: "WORK", href: "#work" },
  { n: "02", label: "EXPERTISE", href: "#services" },
  { n: "03", label: "EXPERIENCE", href: "#experience" },
  { n: "05", label: "WORLDS", href: "#game" },
];

/** Which nav target owns the middle of the viewport right now. */
function useActiveSection() {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const ids = ["hero", "work", "services", "experience", "toolbox", "game", "machine"];
    const els = ids
      .map((id) => document.getElementById(id))
      .filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          // toolbox belongs to the experience chapter in the nav
          const id = e.target.id === "toolbox" ? "experience" : e.target.id;
          setActive(`#${id}`);
        }
      },
      { rootMargin: "-50% 0px -50% 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return active;
}

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const active = useActiveSection();

  const go = (e: React.MouseEvent, href: string) => {
    e.preventDefault();
    setOpen(false);
    // unlock synchronously — lenis ignores scrollTo() while stopped
    lockPageScroll(false);
    scrollTo(href);
  };

  useEffect(() => {
    lockPageScroll(open);
    return () => lockPageScroll(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      {/* progressive blur behind the bar — content scrolling under it fades
          out instead of colliding with the logo and links */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 z-40 h-28 bg-gradient-to-b from-bg/85 via-bg/40 to-transparent backdrop-blur-md [mask-image:linear-gradient(to_bottom,black_45%,transparent)]"
      />
      <header className="fixed inset-x-0 top-0 z-50 mix-blend-difference">
        <nav className="flex items-center justify-between px-6 py-5 md:px-10">
          <a
            href="#hero"
            onClick={(e) => go(e, "#hero")}
            className="flex items-center gap-3"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/image/Logo.png" alt="" className="h-9 w-auto" />
            <span className="font-tech text-xs font-bold tracking-[0.25em] text-white md:text-sm">
              ANDI<span className="text-accent">{"//"}</span>MUCHLAS
            </span>
          </a>

          <ul className="hidden items-center gap-8 md:flex">
            {LINKS.map((l) => {
              const on = active === l.href;
              return (
                <li key={l.href}>
                  <a
                    href={l.href}
                    onClick={(e) => go(e, l.href)}
                    aria-current={on ? "location" : undefined}
                    className={`group relative py-2 font-tech text-[11px] tracking-[0.2em] transition-colors hover:text-white ${
                      on ? "text-white" : "text-white/60"
                    }`}
                  >
                    {l.label}
                    <span
                      className={`absolute bottom-0.5 left-0 h-px bg-white transition-all duration-300 group-hover:w-full ${
                        on ? "w-full" : "w-0"
                      }`}
                    />
                  </a>
                </li>
              );
            })}
            <li>
              <a
                href={SOCIAL.cv}
                target="_blank"
                rel="noreferrer"
                className="py-2 font-tech text-[11px] tracking-[0.2em] text-white/60 transition-colors hover:text-white"
              >
                CV ↗
              </a>
            </li>
          </ul>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="flex h-10 w-10 flex-col items-center justify-center gap-1.5 md:hidden"
          >
            <span
              className={`h-px w-6 bg-white transition-transform duration-300 ${
                open ? "translate-y-[3.5px] rotate-45" : ""
              }`}
            />
            <span
              className={`h-px w-6 bg-white transition-transform duration-300 ${
                open ? "-translate-y-[3.5px] -rotate-45" : ""
              }`}
            />
          </button>
        </nav>
      </header>

      {/* mobile menu overlay */}
      <div
        id="mobile-menu"
        aria-hidden={!open}
        inert={!open}
        className={`fixed inset-0 z-40 flex flex-col justify-center bg-bg/95 px-8 backdrop-blur-md transition-opacity duration-300 md:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <p className="mb-10 font-tech text-[11px] tracking-[0.35em] text-dim">
          NAVIGATION
        </p>
        <ul className="space-y-7">
          {LINKS.map((l, i) => (
            <li
              key={l.href}
              className={`transition-all duration-500 ${
                open ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
              }`}
              style={{ transitionDelay: open ? `${100 + i * 60}ms` : "0ms" }}
            >
              <a
                href={l.href}
                onClick={(e) => go(e, l.href)}
                className="group flex items-baseline gap-4 font-display font-expanded text-4xl text-ink transition-colors hover:text-accent"
              >
                <span className="font-tech text-xs tracking-[0.3em] text-dim">
                  {l.n}
                </span>
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <div
          className={`mt-12 transition-opacity delay-300 duration-500 ${
            open ? "opacity-100" : "opacity-0"
          }`}
        >
          <a
            href={`mailto:${SOCIAL.email}?subject=Project%20Inquiry`}
            className="inline-block rounded-full border border-accent px-6 py-3 font-tech text-[11px] tracking-[0.25em] text-accent"
          >
            START A PROJECT →
          </a>
          <div className="mt-8 flex gap-6 font-tech text-[11px] tracking-[0.2em] text-dim">
            <a href={SOCIAL.github} target="_blank" rel="noreferrer" className="py-2 hover:text-ink">
              GITHUB ↗
            </a>
            <a href={SOCIAL.linkedin} target="_blank" rel="noreferrer" className="py-2 hover:text-ink">
              LINKEDIN ↗
            </a>
            <a href={SOCIAL.cv} target="_blank" rel="noreferrer" className="py-2 hover:text-ink">
              CV ↗
            </a>
            <WhatsAppLink className="hover:text-ink" />
          </div>
        </div>
      </div>
    </>
  );
}
