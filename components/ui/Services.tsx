"use client";

import { useEffect, useRef } from "react";
import { View } from "@react-three/drei";
import { ScrollTrigger } from "@/lib/gsap";
import { S } from "@/lib/state";
import { slot, clamp01 } from "@/lib/utils";
import ServicesScene from "@/components/experience/scenes/ServicesObjects";

// order must match the FadeSlot order in ServicesObjects
const SERVICES = [
  {
    n: "01",
    title: ["SPATIAL", "SYSTEMS"],
    tags: ["POSTGIS", "UBER H3", "OSRM", "TYPESENSE"],
    desc: "Routing engines, geospatial ETL and hexagonal indexing — making the physical world computable.",
  },
  {
    n: "02",
    title: ["WEB & MOBILE", "PRODUCTS"],
    tags: ["NEXT.JS", "FLUTTER", "LEAFLET", "PWA"],
    desc: "Map-first web apps and smooth Flutter clients that field teams rely on every day.",
  },
  {
    n: "03",
    title: ["HIGH-THROUGHPUT", "BACKENDS"],
    tags: ["GO", "NESTJS", "BUN · HONO", "GRPC"],
    desc: "Gateways and core services engineered for concurrent load and low latency.",
  },
  {
    n: "04",
    title: ["DISTRIBUTED", "SYSTEMS"],
    tags: ["BULLMQ", "NATS", "WEBHOOKS", "KUBERNETES"],
    desc: "Queues, workers and webhooks that keep systems in sync — and fail gracefully.",
  },
  {
    n: "05",
    title: ["AI & LLM", "SYSTEMS"],
    tags: ["RAG · SSE", "DISTILBERT", "STT → TTS", "FASTAPI"],
    desc: "Streaming RAG assistants, voice pipelines and model routing that balances cost against latency.",
  },
];

export default function Services() {
  const section = useRef<HTMLElement>(null);
  const blocks = useRef<(HTMLDivElement | null)[]>([]);
  const rail = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = section.current;
    if (!el) return;

    let raf = 0;
    let running = false;
    let shown = -1;
    const tick = () => {
      const p = S.services.p;
      blocks.current.forEach((b, i) => {
        if (!b) return;
        // sequential curtain wipe — the next block only starts revealing
        // once the previous one is fully masked away (never two at once)
        const { v, dir } = slot(p, SERVICES.length, i);
        const hidden = ((1 - v) * 100).toFixed(2);
        b.style.visibility = v <= 0.001 ? "hidden" : "visible";
        b.style.clipPath =
          // generous negative side insets: long words may overflow the box
          dir < 0 ? `inset(${hidden}% -40% -20% -10%)` : `inset(-20% -40% ${hidden}% -10%)`;
        b.style.opacity = String(0.35 + 0.65 * v);
        b.style.transform = `translateY(${(1 - v) * 36 * (dir < 0 ? 1 : -1)}px)`;
        if (v > 0.5 && shown !== i) {
          shown = i;
          if (counter.current) counter.current.textContent = SERVICES[i].n;
        }
      });
      if (rail.current) {
        rail.current.style.transform = `scaleY(${clamp01(p)})`;
      }
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      if (running) return;
      running = true;
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    const io = new IntersectionObserver(
      ([entry]) => (entry.isIntersecting ? start() : stop()),
      { rootMargin: "120px" }
    );
    io.observe(el);

    const st = ScrollTrigger.create({
      trigger: el,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => {
        S.services.p = self.progress;
      },
    });

    return () => {
      io.disconnect();
      stop();
      st.kill();
    };
  }, []);

  return (
    <section ref={section} id="services" className="relative h-[580vh]">
      <div className="sticky top-0 h-screen overflow-hidden">
        <View className="absolute inset-0">
          <ServicesScene />
        </View>

        {/* progress rail */}
        <div className="absolute right-6 top-1/2 z-10 hidden h-56 w-px -translate-y-1/2 bg-white/10 md:right-10 md:block">
          <div
            ref={rail}
            className="h-full w-full origin-top bg-accent"
            style={{ transform: "scaleY(0)" }}
          />
        </div>

        {/* step counter */}
        <p
          aria-hidden
          className="absolute right-6 top-24 z-10 font-tech text-[11px] tracking-[0.3em] text-dim md:right-16 md:top-1/2 md:-translate-y-[9.5rem]"
        >
          <span ref={counter} className="text-ink">01</span> / {String(SERVICES.length).padStart(2, "0")}
        </p>

        {/* stacked text blocks — mobile: lower half (objects sit above) */}
        <div className="pointer-events-none relative z-10 flex h-full items-end px-6 pb-24 md:items-center md:px-16 md:pb-0">
          <div className="relative h-[300px] w-full max-w-3xl">
            {SERVICES.map((s, i) => (
              <div
                key={s.n}
                ref={(el) => {
                  blocks.current[i] = el;
                }}
                className="absolute inset-x-0 top-1/2 -translate-y-1/2 will-change-transform"
                style={{ visibility: i === 0 ? "visible" : "hidden" }}
              >
                <div className="flex items-baseline gap-4 md:gap-6">
                  <span className="text-outline font-display text-5xl font-black md:text-8xl">
                    {s.n}
                  </span>
                  <h3 className="min-w-0 font-display font-expanded text-[clamp(1.6rem,5.5vw,4.5rem)] leading-none">
                    {s.title[0]}
                    <br />
                    <span className="text-chrome">{s.title[1]}</span>
                  </h3>
                </div>
                <p className="mt-6 max-w-md text-sm leading-relaxed text-dim">
                  {s.desc}
                </p>
                <ul className="mt-5 flex flex-wrap gap-2">
                  {s.tags.map((t) => (
                    <li
                      key={t}
                      className="rounded-full border border-white/15 bg-black/50 px-3 py-1 font-tech text-[11px] tracking-wider text-ink/90 backdrop-blur"
                    >
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <p className="absolute bottom-8 left-6 z-10 font-tech text-[11px] tracking-[0.35em] text-dim md:left-16">
          02 — EXPERTISE
        </p>
      </div>
    </section>
  );
}
