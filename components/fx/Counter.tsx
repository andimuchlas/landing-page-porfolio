"use client";

import { gsap } from "@/lib/gsap";
import { prefersReducedMotion } from "@/lib/state";
import type { Metric } from "@/lib/content";

const format = (v: number, dec: number, prefix: string, suffix: string) =>
  `${prefix}${v.toFixed(dec)}${suffix}`;

/**
 * Static row of project metrics. Server-renders the final values (readable
 * without JS); `playCounters` rolls them up from zero when the row becomes
 * the active content.
 */
export function MetricRow({
  metrics,
  className = "",
}: {
  metrics: Metric[];
  className?: string;
}) {
  return (
    <dl className={`flex flex-wrap gap-x-8 gap-y-4 ${className}`}>
      {metrics.map((m) => (
        <div key={m.label} className="flex flex-col-reverse">
          <dt className="mt-1 font-tech text-[10px] tracking-[0.25em] text-dim">
            {m.label}
          </dt>
          <dd
            className="metric-value font-display font-expanded text-2xl leading-none tabular-nums text-ink md:text-3xl"
            data-value={m.value}
            data-dec={m.decimals ?? 0}
            data-prefix={m.prefix ?? ""}
            data-suffix={m.suffix ?? ""}
          >
            {format(m.value, m.decimals ?? 0, m.prefix ?? "", m.suffix ?? "")}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const running = new WeakMap<HTMLElement, gsap.core.Tween>();

/** Roll every `.metric-value` inside `root` up from zero. */
export function playCounters(root: ParentNode) {
  const els = root.querySelectorAll<HTMLElement>(".metric-value");
  const rm = prefersReducedMotion();
  els.forEach((el, i) => {
    const to = Number(el.dataset.value ?? 0);
    const dec = Number(el.dataset.dec ?? 0);
    const prefix = el.dataset.prefix ?? "";
    const suffix = el.dataset.suffix ?? "";
    running.get(el)?.kill();
    if (rm) {
      el.textContent = format(to, dec, prefix, suffix);
      return;
    }
    const state = { v: 0 };
    el.textContent = format(0, dec, prefix, suffix);
    const tween = gsap.to(state, {
      v: to,
      duration: 1.3,
      delay: i * 0.12,
      ease: "power3.out",
      onUpdate: () => {
        el.textContent = format(state.v, dec, prefix, suffix);
      },
    });
    running.set(el, tween);
  });
}
