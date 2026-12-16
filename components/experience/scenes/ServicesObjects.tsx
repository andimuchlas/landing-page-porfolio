"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line, RoundedBox, PerspectiveCamera } from "@react-three/drei";
import * as THREE from "three";
import { S, POINTER } from "@/lib/state";
import { fbm, slot } from "@/lib/utils";
import StudioEnv from "../StudioEnv";

/* ------------------------------------------------------------------ */
/* Shared visual language: gunmetal bodies, hairline ink lines, one    */
/* orange accent for "data in motion". Every object is a literal       */
/* picture of the expertise it sits next to.                           */
/* ------------------------------------------------------------------ */

const INK = "#f2f1ec";
const ACCENT = "#ff4d00";
const BODY = "#17181d";
const SCREEN = "#0b0c10";

export const SERVICE_COUNT = 5;

/* ------------------------------------------------------------------ */
/* FadeSlot — shows/hides its child on the same sequential schedule    */
/* as the DOM copy. Pure function of scroll progress → scrub-safe.     */
/* ------------------------------------------------------------------ */

function FadeSlot({
  order,
  children,
}: {
  order: number;
  children: React.ReactNode;
}) {
  const group = useRef<THREE.Group>(null);

  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const { v: s, dir } = slot(S.services.p, SERVICE_COUNT, order);
    if (s <= 0.001) {
      g.visible = false;
      return;
    }
    g.visible = true;
    const e = s * s * (3 - 2 * s);
    g.scale.setScalar(0.001 + e * 0.999);
    g.rotation.y = (1 - e) * Math.PI * 0.5 * dir;
    g.position.y = (1 - e) * -0.6 * -dir;
  });

  return <group ref={group}>{children}</group>;
}

/* helpers ------------------------------------------------------------- */

const lerpV = (a: THREE.Vector3, b: THREE.Vector3, t: number, out: THREE.Vector3) =>
  out.copy(a).lerp(b, t);

/** Point at normalized distance `t` along a polyline. */
function along(pts: THREE.Vector3[], lengths: number[], total: number, t: number, out: THREE.Vector3) {
  let d = t * total;
  for (let i = 0; i < lengths.length; i++) {
    if (d <= lengths[i] || i === lengths.length - 1) {
      return lerpV(pts[i], pts[i + 1], Math.min(1, d / lengths[i]), out);
    }
    d -= lengths[i];
  }
  return out.copy(pts[pts.length - 1]);
}

function measure(pts: THREE.Vector3[]) {
  const lengths = pts.slice(1).map((p, i) => p.distanceTo(pts[i]));
  return { lengths, total: lengths.reduce((a, b) => a + b, 0) };
}

/* ------------------------------------------------------------------ */
/* 01 — SPATIAL: an H3-style hex grid terrain with a routed trip        */
/* ------------------------------------------------------------------ */

const HEX_R = 0.19;
const hexCenter = (q: number, r: number) =>
  new THREE.Vector3(HEX_R * 1.5 * q, 0, HEX_R * Math.sqrt(3) * (r + q / 2));

function HexRouteObject() {
  const spin = useRef<THREE.Group>(null);
  const cells = useRef<THREE.InstancedMesh>(null);
  const driver = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Mesh>(null);

  const data = useMemo(() => {
    const R = 5;
    const list: { q: number; r: number; h: number }[] = [];
    for (let q = -R; q <= R; q++) {
      for (let r = Math.max(-R, -q - R); r <= Math.min(R, -q + R); r++) {
        const c = hexCenter(q, r);
        list.push({ q, r, h: 0.04 + Math.pow(fbm(c.x * 1.6 + 3, c.z * 1.6 + 7), 2.2) * 0.55 });
      }
    }
    const height = (q: number, r: number) => list.find((c) => c.q === q && c.r === r)?.h ?? 0.04;

    // a dispatch route: two straight hex runs with a turn (OSRM-ish)
    const path: [number, number][] = [];
    for (let i = -4; i <= 0; i++) path.push([i, 2]);
    for (let i = 1; i <= 4; i++) path.push([i, 2 - i]);
    const onRoute = new Set(path.map(([q, r]) => `${q},${r}`));
    const pts = path.map(([q, r]) => hexCenter(q, r).setY(height(q, r) + 0.03));

    // hex rims on top of every cell — reads as an H3 index at a glance
    const rim: number[] = [];
    const rr = HEX_R * 0.9;
    for (const cell of list) {
      const c = hexCenter(cell.q, cell.r);
      for (let k = 0; k < 6; k++) {
        const a0 = (k / 6) * Math.PI * 2;
        const a1 = ((k + 1) / 6) * Math.PI * 2;
        rim.push(c.x + Math.cos(a0) * rr, cell.h + 0.002, c.z + Math.sin(a0) * rr);
        rim.push(c.x + Math.cos(a1) * rr, cell.h + 0.002, c.z + Math.sin(a1) * rr);
      }
    }
    const outline = new THREE.BufferGeometry();
    outline.setAttribute("position", new THREE.Float32BufferAttribute(rim, 3));
    return { list, pts, onRoute, outline, ...measure(pts) };
  }, []);

  // instance transforms + colors, set once
  const ready = useRef(false);
  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    if (cells.current && !ready.current) {
      ready.current = true;
      const m = new THREE.Matrix4();
      const c = new THREE.Color();
      data.list.forEach((cell, i) => {
        const p = hexCenter(cell.q, cell.r);
        m.compose(
          new THREE.Vector3(p.x, cell.h / 2, p.z),
          new THREE.Quaternion(),
          new THREE.Vector3(1, cell.h, 1)
        );
        cells.current!.setMatrixAt(i, m);
        const route = data.onRoute.has(`${cell.q},${cell.r}`);
        c.set(route ? "#c2501f" : cell.h > 0.3 ? "#5d626e" : "#3a3e48");
        cells.current!.setColorAt(i, c);
      });
      cells.current.instanceMatrix.needsUpdate = true;
      if (cells.current.instanceColor) cells.current.instanceColor.needsUpdate = true;
    }
    if (spin.current) spin.current.rotation.y += dt * 0.12;
    if (driver.current) {
      const k = (t * 0.16) % 1;
      along(data.pts, data.lengths, data.total, k, driver.current.position);
      driver.current.position.y += 0.06;
      if (halo.current) {
        halo.current.position.copy(driver.current.position);
        const pulse = (t * 1.4) % 1;
        halo.current.scale.setScalar(0.6 + pulse * 1.6);
        (halo.current.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - pulse);
      }
    }
  });

  const start = data.pts[0];
  const end = data.pts[data.pts.length - 1];

  return (
    <group rotation={[0.62, 0, 0]} position={[0, -0.1, 0]}>
      <group ref={spin}>
        <instancedMesh ref={cells} args={[undefined, undefined, data.list.length]}>
          <cylinderGeometry args={[HEX_R * 0.9, HEX_R * 0.9, 1, 6, 1, false, Math.PI / 2]} />
          <meshStandardMaterial metalness={0.35} roughness={0.55} />
        </instancedMesh>
        <lineSegments geometry={data.outline}>
          <lineBasicMaterial color={INK} transparent opacity={0.16} />
        </lineSegments>
        <Line points={data.pts} color={ACCENT} lineWidth={2.2} />
        {[start, end].map((p, i) => (
          <group key={i} position={[p.x, p.y + 0.02, p.z]}>
            <mesh position={[0, 0.22, 0]}>
              <sphereGeometry args={[0.055, 16, 16]} />
              <meshStandardMaterial color={i ? ACCENT : INK} metalness={0.4} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0.1, 0]}>
              <cylinderGeometry args={[0.006, 0.006, 0.2, 6]} />
              <meshBasicMaterial color={INK} transparent opacity={0.5} />
            </mesh>
          </group>
        ))}
        <mesh ref={driver}>
          <sphereGeometry args={[0.05, 16, 16]} />
          <meshBasicMaterial color="#ffb08a" />
        </mesh>
        <mesh ref={halo} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.07, 0.085, 32]} />
          <meshBasicMaterial color={ACCENT} transparent opacity={0.4} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* 02 — WEB & MOBILE: browser + phone showing the same map product     */
/* ------------------------------------------------------------------ */

function MapScreen({ w, h, z, seed = 0 }: { w: number; h: number; z: number; seed?: number }) {
  const { grid, route } = useMemo(() => {
    const pts: number[] = [];
    const step = 0.16;
    for (let x = -w / 2 + step; x < w / 2; x += step) pts.push(x, -h / 2, z, x, h / 2, z);
    for (let y = -h / 2 + step; y < h / 2; y += step) pts.push(-w / 2, y, z, w / 2, y, z);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    const route = [
      [-0.38, -0.3],
      [-0.18, -0.06],
      [0.02, -0.1],
      [0.16, 0.14],
      [0.36, 0.28],
    ].map(([x, y]) => new THREE.Vector3(x * w, (y + seed * 0.05) * h, z + 0.002));
    return { grid: g, route };
  }, [w, h, z, seed]);

  return (
    <group>
      <mesh position={[0, 0, z - 0.001]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color={SCREEN} emissive="#11141b" roughness={0.6} />
      </mesh>
      <lineSegments geometry={grid}>
        <lineBasicMaterial color={INK} transparent opacity={0.07} />
      </lineSegments>
      <Line points={route} color={ACCENT} lineWidth={2} />
      <mesh position={route[route.length - 1]}>
        <circleGeometry args={[Math.min(w, h) * 0.035, 20]} />
        <meshBasicMaterial color={ACCENT} />
      </mesh>
    </group>
  );
}

function DevicesObject() {
  const root = useRef<THREE.Group>(null);
  const scan = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (root.current) {
      root.current.rotation.y = -0.38 + Math.sin(t * 0.4) * 0.12;
      root.current.position.y = Math.sin(t * 0.8) * 0.06;
    }
    // 120Hz list scroll hint on the phone
    if (scan.current) scan.current.position.y = 0.42 - ((t * 0.35) % 1) * 0.84;
  });

  return (
    <group ref={root}>
      {/* browser */}
      <group position={[-0.35, 0.18, 0]}>
        <RoundedBox args={[2.5, 1.62, 0.06]} radius={0.05} smoothness={4}>
          <meshStandardMaterial color={BODY} metalness={0.85} roughness={0.35} />
        </RoundedBox>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[-1.12 + i * 0.09, 0.69, 0.035]}>
            <circleGeometry args={[0.025, 16]} />
            <meshBasicMaterial color={i === 2 ? ACCENT : "#3a3d46"} />
          </mesh>
        ))}
        <mesh position={[0.1, 0.69, 0.035]}>
          <planeGeometry args={[1.2, 0.06]} />
          <meshBasicMaterial color="#2a2d35" />
        </mesh>
        <group position={[0, -0.06, 0]}>
          <MapScreen w={2.36} h={1.3} z={0.036} />
        </group>
      </group>

      {/* phone, in front */}
      <group position={[0.95, -0.32, 0.42]} rotation={[0, -0.18, 0]}>
        <RoundedBox args={[0.68, 1.36, 0.07]} radius={0.08} smoothness={4}>
          <meshStandardMaterial color="#1f2127" metalness={0.9} roughness={0.28} />
        </RoundedBox>
        <group position={[0, 0.18, 0]}>
          <MapScreen w={0.6} h={0.62} z={0.04} seed={1} />
        </group>
        {/* list rows under the map */}
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[0, -0.24 - i * 0.13, 0.04]}>
            <planeGeometry args={[0.54, 0.09]} />
            <meshBasicMaterial color={i === 0 ? "#2e1a12" : "#1a1c22"} />
          </mesh>
        ))}
        <mesh ref={scan} position={[0.29, 0, 0.042]}>
          <planeGeometry args={[0.012, 0.1]} />
          <meshBasicMaterial color={ACCENT} transparent opacity={0.7} />
        </mesh>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* 03 — BACKENDS: gateway → services → stores, packets under load      */
/* ------------------------------------------------------------------ */

function ServiceGraphObject() {
  const root = useRef<THREE.Group>(null);
  const packets = useRef<THREE.InstancedMesh>(null);

  const layout = useMemo(() => {
    const gw = new THREE.Vector3(-1.45, 0, 0);
    const svc = [0.72, 0, -0.72].map((y) => new THREE.Vector3(0, y, 0));
    const db = [0.42, -0.42].map((y) => new THREE.Vector3(1.45, y, 0));
    const edges: [THREE.Vector3, THREE.Vector3][] = [];
    svc.forEach((s) => edges.push([gw, s]));
    svc.forEach((s, i) => {
      edges.push([s, db[0]]);
      if (i > 0) edges.push([s, db[1]]);
    });
    return { gw, svc, db, edges };
  }, []);

  const PACKETS = 22;
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const m = useMemo(() => new THREE.Matrix4(), []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (root.current) root.current.rotation.y = -0.32 + Math.sin(t * 0.35) * 0.2;
    if (!packets.current) return;
    for (let i = 0; i < PACKETS; i++) {
      const e = layout.edges[i % layout.edges.length];
      const k = (t * (0.55 + (i % 4) * 0.08) + i * 0.37) % 1;
      lerpV(e[0], e[1], k, tmp);
      const s = Math.sin(k * Math.PI); // grow in, shrink out at the nodes
      m.makeScale(s, s, s).setPosition(tmp);
      packets.current.setMatrixAt(i, m);
    }
    packets.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group ref={root}>
      {layout.edges.map(([a, b], i) => (
        <Line key={i} points={[a, b]} color={INK} lineWidth={1} transparent opacity={0.22} />
      ))}
      <RoundedBox args={[0.62, 0.62, 0.62]} radius={0.08} smoothness={4} position={layout.gw}>
        <meshStandardMaterial color="#4a4e58" metalness={0.25} roughness={0.5} />
      </RoundedBox>
      <mesh position={layout.gw}>
        <boxGeometry args={[0.66, 0.66, 0.66]} />
        <meshBasicMaterial color={ACCENT} wireframe transparent opacity={0.35} />
      </mesh>
      {layout.svc.map((p, i) => (
        <RoundedBox key={i} args={[0.5, 0.34, 0.34]} radius={0.05} smoothness={4} position={p}>
          <meshStandardMaterial color="#5a5f6b" metalness={0.2} roughness={0.55} />
        </RoundedBox>
      ))}
      {layout.db.map((p, i) => (
        <group key={i} position={p}>
          {[0.1, 0, -0.1].map((y) => (
            <mesh key={y} position={[0, y, 0]}>
              <cylinderGeometry args={[0.22, 0.22, 0.08, 32]} />
              <meshStandardMaterial color="#6b707c" metalness={0.25} roughness={0.45} />
            </mesh>
          ))}
        </group>
      ))}
      <instancedMesh ref={packets} args={[undefined, undefined, PACKETS]}>
        <sphereGeometry args={[0.035, 10, 10]} />
        <meshBasicMaterial color={ACCENT} />
      </instancedMesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* 04 — DISTRIBUTED: queue → worker pods, webhook in / out             */
/* ------------------------------------------------------------------ */

function QueueWorkersObject() {
  const root = useRef<THREE.Group>(null);
  const jobs = useRef<(THREE.Mesh | null)[]>([]);
  const pods = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const hook = useRef<THREE.Mesh>(null);

  const geo = useMemo(() => {
    const qStart = new THREE.Vector3(-1.55, 0, 0);
    const qEnd = new THREE.Vector3(0.15, 0, 0);
    const pods = [0.75, 0, -0.75].map((y) => new THREE.Vector3(1.25, y, 0));
    const hookPath = [
      new THREE.Vector3(1.25, -1.2, 0),
      new THREE.Vector3(-1.55, -1.2, 0),
      new THREE.Vector3(-1.55, -0.15, 0),
    ];
    return { qStart, qEnd, pods, hookPath, ...measure(hookPath) };
  }, []);

  const JOBS = 7;
  const heat = useRef(new Float32Array(3));
  const tmp = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    if (root.current) root.current.rotation.y = -0.3 + Math.sin(t * 0.3) * 0.18;
    for (let i = 0; i < JOBS; i++) {
      const mesh = jobs.current[i];
      if (!mesh) continue;
      const k = (t * 0.22 + i / JOBS) % 1;
      const pod = i % 3;
      if (k < 0.62) {
        lerpV(geo.qStart, geo.qEnd, k / 0.62, mesh.position);
      } else {
        lerpV(geo.qEnd, geo.pods[pod], (k - 0.62) / 0.38, mesh.position);
        if (k > 0.97 && k < 0.985) heat.current[pod] = 1;
      }
      const s = Math.min(1, k * 12, (1 - k) * 12);
      mesh.scale.setScalar(Math.max(0.001, s));
    }
    for (let p = 0; p < 3; p++) {
      heat.current[p] = Math.max(0, heat.current[p] - dt * 1.6);
      const mat = pods.current[p];
      if (mat) mat.emissiveIntensity = heat.current[p] * 0.4;
    }
    // outbound webhook pulse back to the source
    if (hook.current) {
      along(geo.hookPath, geo.lengths, geo.total, (t * 0.3) % 1, tmp);
      hook.current.position.copy(tmp);
    }
  });

  return (
    <group ref={root}>
      {/* queue rails */}
      {[0.11, -0.11].map((y) => (
        <Line key={y} points={[geo.qStart.clone().setY(y), geo.qEnd.clone().setY(y)]} color={INK} lineWidth={1} transparent opacity={0.3} />
      ))}
      {geo.pods.map((p, i) => (
        <Line key={i} points={[geo.qEnd, p]} color={INK} lineWidth={1} transparent opacity={0.16} />
      ))}
      {/* cluster boundary */}
      <mesh position={[1.25, 0, 0]}>
        <boxGeometry args={[0.72, 2.1, 0.62]} />
        <meshBasicMaterial color={INK} wireframe transparent opacity={0.06} />
      </mesh>
      {geo.pods.map((p, i) => (
        <RoundedBox key={i} args={[0.48, 0.42, 0.42]} radius={0.06} smoothness={4} position={p}>
          <meshStandardMaterial
            ref={(m) => {
              pods.current[i] = m;
            }}
            color="#5a5f6b"
            metalness={0.2}
            roughness={0.55}
            emissive={ACCENT}
            emissiveIntensity={0}
          />
        </RoundedBox>
      ))}
      {Array.from({ length: JOBS }, (_, i) => (
        <mesh
          key={i}
          ref={(m) => {
            jobs.current[i] = m;
          }}
        >
          <boxGeometry args={[0.13, 0.13, 0.13]} />
          <meshStandardMaterial color={i % 3 === 0 ? ACCENT : "#c9ccd4"} metalness={0.5} roughness={0.3} />
        </mesh>
      ))}
      {/* webhook loop */}
      <Line points={geo.hookPath} color={ACCENT} lineWidth={1} dashed dashSize={0.06} gapSize={0.05} transparent opacity={0.5} />
      <mesh ref={hook}>
        <sphereGeometry args={[0.045, 12, 12]} />
        <meshBasicMaterial color={ACCENT} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* 05 — AI: a model core routing tokens to small / mid / frontier tiers */
/* ------------------------------------------------------------------ */

const TIER_OF = [0, 0, 1, 0, 2, 0, 1, 0, 0, 2]; // most traffic stays cheap

function ModelRouterObject() {
  const core = useRef<THREE.Group>(null);
  const glow = useRef<THREE.Mesh>(null);
  const tokens = useRef<(THREE.Mesh | null)[]>([]);

  const geo = useMemo(() => {
    const src = new THREE.Vector3(-1.7, 0, 0);
    const mid = new THREE.Vector3(0, 0, 0);
    const tiers = [
      { p: new THREE.Vector3(1.5, 0.78, 0), r: 0.12 },
      { p: new THREE.Vector3(1.6, 0, 0), r: 0.18 },
      { p: new THREE.Vector3(1.5, -0.78, 0), r: 0.26 },
    ];
    return { src, mid, tiers };
  }, []);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    if (core.current) {
      core.current.rotation.y += dt * 0.35;
      core.current.rotation.x = Math.sin(t * 0.4) * 0.2;
    }
    if (glow.current) {
      const s = 0.85 + Math.sin(t * 3) * 0.12;
      glow.current.scale.setScalar(s);
    }
    for (let i = 0; i < TIER_OF.length; i++) {
      const mesh = tokens.current[i];
      if (!mesh) continue;
      const k = (t * 0.28 + i / TIER_OF.length) % 1;
      const tier = geo.tiers[TIER_OF[i]].p;
      if (k < 0.45) lerpV(geo.src, geo.mid, k / 0.45, mesh.position);
      else if (k < 0.55) mesh.position.copy(geo.mid); // "thinking" inside the core
      else lerpV(geo.mid, tier, (k - 0.55) / 0.45, mesh.position);
      const inCore = k >= 0.42 && k <= 0.58;
      mesh.scale.setScalar(inCore ? 0.001 : Math.min(1, k * 10, (1 - k) * 10));
      mesh.rotation.set(t * 2 + i, t * 1.5, 0);
    }
  });

  return (
    <group>
      <Line points={[geo.src, geo.mid]} color={INK} lineWidth={1} transparent opacity={0.22} />
      {geo.tiers.map((tr, i) => (
        <Line key={i} points={[geo.mid, tr.p]} color={i === 2 ? ACCENT : INK} lineWidth={1} transparent opacity={i === 2 ? 0.45 : 0.22} />
      ))}
      <group ref={core}>
        <mesh>
          <icosahedronGeometry args={[0.52, 0]} />
          <meshStandardMaterial color="#c9cdd6" metalness={0.55} roughness={0.28} flatShading />
        </mesh>
        <mesh>
          <icosahedronGeometry args={[0.72, 1]} />
          <meshBasicMaterial color={INK} wireframe transparent opacity={0.16} />
        </mesh>
      </group>
      <mesh ref={glow}>
        <sphereGeometry args={[0.2, 24, 24]} />
        <meshBasicMaterial color={ACCENT} transparent opacity={0.35} />
      </mesh>
      {geo.tiers.map((tr, i) => (
        <mesh key={i} position={tr.p}>
          <sphereGeometry args={[tr.r, 32, 32]} />
          <meshStandardMaterial
            color={i === 2 ? ACCENT : "#5d626e"}
            emissive={i === 2 ? ACCENT : "#000000"}
            emissiveIntensity={i === 2 ? 0.25 : 0}
            metalness={0.8}
            roughness={0.25}
          />
        </mesh>
      ))}
      {TIER_OF.map((_, i) => (
        <mesh
          key={i}
          ref={(m) => {
            tokens.current[i] = m;
          }}
        >
          <octahedronGeometry args={[0.055, 0]} />
          <meshBasicMaterial color={i % 4 === 0 ? ACCENT : INK} />
        </mesh>
      ))}
    </group>
  );
}

/* --------------------------------- rig --------------------------------- */

function CameraRig() {
  const look = useRef(new THREE.Vector3());
  useFrame((state, dt) => {
    const cam = state.camera as THREE.PerspectiveCamera;
    const targetZ = 7 - S.services.p * 0.6;
    cam.position.z += (targetZ - cam.position.z) * Math.min(1, dt * 2);
    cam.position.x +=
      (POINTER.x * 0.3 - cam.position.x) * Math.min(1, dt * 2);
    cam.position.y +=
      (-POINTER.y * 0.2 - cam.position.y) * Math.min(1, dt * 2);
    look.current.set(0, 0, 0);
    cam.lookAt(look.current);
  });
  return null;
}

/**
 * Keeps the objects out of the copy: right half on landscape screens,
 * upper half (smaller) on portrait screens where the text sits below.
 */
function Stage({ children }: { children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    const g = ref.current;
    if (!g) return;
    const aspect = state.size.width / Math.max(1, state.size.height);
    if (aspect >= 1.1) {
      g.position.set(Math.min(2.3, 1.32 * aspect), -0.05, 0);
      g.scale.setScalar(0.82);
    } else {
      g.position.set(0, 1.25, 0);
      g.scale.setScalar(Math.max(0.5, Math.min(0.8, aspect * 1.15)));
    }
  });
  return <group ref={ref}>{children}</group>;
}

export default function ServicesScene() {
  return (
    <>
      {/* own camera — never shares state with other views */}
      <PerspectiveCamera makeDefault fov={45} position={[0, 0, 7]} near={0.1} far={60} />
      <StudioEnv />
      {/* section-local fill: the shared studio env is tuned for chrome and
          leaves matte "infrastructure" bodies too dark */}
      <ambientLight intensity={0.45} />
      <directionalLight position={[3, 5, 6]} intensity={1.3} color="#eef1ff" />
      <directionalLight position={[-4, -2, 3]} intensity={0.35} color="#ffd2bd" />
      <CameraRig />
      <Stage>
        <FadeSlot order={0}>
          <HexRouteObject />
        </FadeSlot>
        <FadeSlot order={1}>
          <DevicesObject />
        </FadeSlot>
        <FadeSlot order={2}>
          <ServiceGraphObject />
        </FadeSlot>
        <FadeSlot order={3}>
          <QueueWorkersObject />
        </FadeSlot>
        <FadeSlot order={4}>
          <ModelRouterObject />
        </FadeSlot>
      </Stage>
    </>
  );
}
