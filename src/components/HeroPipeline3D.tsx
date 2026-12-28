"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import * as THREE from "three";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight } from "lucide-react";

gsap.registerPlugin(ScrollTrigger);

interface HeroPipeline3DProps {
  signedIn: boolean;
}

const STAGES = [
  {
    id: 0,
    step: "01",
    name: "Profile",
    title: "Profile Vault & Universal Discovery",
    detail:
      "GitHub repositories, skills, and English or Hinglish search prompts stream in as structured candidate context.",
  },
  {
    id: 1,
    step: "02",
    name: "Match",
    title: "AI Matching",
    detail:
      "Groq evaluates each opportunity against your real profile—sorting fit, missing skills, and factual experience.",
  },
  {
    id: 2,
    step: "03",
    name: "Apply",
    title: "Tailored CV, Cover Note & Resend Outreach",
    detail:
      "Sorted signals form an ATS-ready PDF CV, a tailored proposal, and a one-click Resend email draft.",
  },
] as const;

const OUTPUT_CARDS = [
  {
    tag: "PDF & Markdown",
    title: "Tailored CV",
    subtitle: "ATS-formatted from your real Profile Vault",
  },
  {
    tag: "Proposal",
    title: "Cover Note",
    subtitle: "Concise role-specific pitch",
  },
  {
    tag: "Email",
    title: "Resend Outreach",
    subtitle: "Editable draft ready to send",
  },
] as const;

const CARD_SURFACE =
  "rounded-[24px] border border-black/[0.06] bg-white/95 shadow-[0_2px_10px_rgba(0,0,0,0.03),0_12px_32px_rgba(0,0,0,0.04)]";

const POINT_VERT = `
attribute float aSize;
attribute float aAlpha;
attribute vec3 aColor;

uniform float uPixelRatio;

varying float vAlpha;
varying vec3 vColor;

void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  float dist = max(1.5, -mvPosition.z);
  gl_PointSize = clamp(aSize * uPixelRatio * (18.0 / dist), 1.0, 9.0);
  float depthFade = clamp(1.22 - (dist - 6.0) * 0.08, 0.25, 1.0);
  vAlpha = aAlpha * depthFade;
  vColor = aColor;
  gl_Position = projectionMatrix * mvPosition;
}
`;

const POINT_FRAG = `
precision mediump float;
varying float vAlpha;
varying vec3 vColor;

void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float edge = smoothstep(0.5, 0.22, d);
  gl_FragColor = vec4(vColor, edge * vAlpha);
}
`;

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function quadBezier(
  p0x: number,
  p0y: number,
  cx: number,
  cy: number,
  p1x: number,
  p1y: number,
  t: number
): [number, number] {
  const u = 1 - t;
  return [
    u * u * p0x + 2 * u * t * cx + t * t * p1x,
    u * u * p0y + 2 * u * t * cy + t * t * p1y,
  ];
}

function rectPerimeter(
  cx: number,
  cy: number,
  w: number,
  h: number,
  u: number
): [number, number] {
  const p = ((u % 1) + 1) % 1;
  const hw = w * 0.5;
  const hh = h * 0.5;
  const seg = p * 4;
  if (seg < 1) return [lerp(cx - hw, cx + hw, seg), cy + hh];
  if (seg < 2) return [cx + hw, lerp(cy + hh, cy - hh, seg - 1)];
  if (seg < 3) return [lerp(cx + hw, cx - hw, seg - 2), cy - hh];
  return [cx - hw, lerp(cy - hh, cy + hh, seg - 3)];
}

export function HeroPipeline3D({ signedIn }: HeroPipeline3DProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLDivElement>(null);

  const [activeStage, setActiveStage] = useState(0);
  const [webglFailed, setWebglFailed] = useState(false);

  const scrollProgressRef = useRef(0);
  const stageOverrideRef = useRef<number | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const pin = pinRef.current;
    const headline = headlineRef.current;
    if (!section || !pin) return;

    const ctx = gsap.context(() => {
      if (headline) {
        gsap.from(headline.querySelectorAll("[data-hero-reveal]"), {
          y: 20,
          opacity: 0,
          duration: 0.6,
          stagger: 0.08,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });
      }

      ScrollTrigger.create({
        trigger: section,
        start: "top top",
        end: "+=125%",
        pin,
        pinSpacing: true,
        scrub: 0.6,
        onUpdate: (self) => {
          stageOverrideRef.current = null;
          scrollProgressRef.current = self.progress;
          const idx =
            self.progress < 0.34 ? 0 : self.progress < 0.68 ? 1 : 2;
          setActiveStage(idx);
        },
      });
    }, section);

    return () => {
      ctx.revert();
    };
  }, []);

  useEffect(() => {
    const host = canvasHostRef.current;
    const container = pinRef.current;
    if (!host || !container) return;

    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = "pointer-events-none block h-full w-full";
    host.appendChild(canvas);

    const contextAttrs: WebGLContextAttributes = {
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    };

    const gl =
      (canvas.getContext("webgl2", contextAttrs) as
        | WebGL2RenderingContext
        | null) ||
      (canvas.getContext("webgl", contextAttrs) as
        | WebGLRenderingContext
        | null);

    if (!gl || gl.isContextLost()) {
      canvas.remove();
      setWebglFailed(true);
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        context: gl,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      canvas.remove();
      setWebglFailed(true);
      return;
    }

    const isMobile = window.innerWidth < 768;
    const maxDpr = isMobile ? 1.5 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0, isMobile ? 11.2 : 8.6);

    const disposables: Array<{ dispose: () => void }> = [];

    // Focal Matching Core (Apple ink + Apple Blue precision ring)
    const coreGroup = new THREE.Group();
    scene.add(coreGroup);

    const prismGeo = new THREE.OctahedronGeometry(0.92, 0);
    const prismWire = new THREE.WireframeGeometry(prismGeo);
    const prismMat = new THREE.LineBasicMaterial({
      color: 0x1d1d1f,
      transparent: true,
      opacity: 0.22,
    });
    const prismMesh = new THREE.LineSegments(prismWire, prismMat);
    coreGroup.add(prismMesh);
    disposables.push(prismGeo, prismWire, prismMat);

    const ringOuterGeo = new THREE.TorusGeometry(
      1.45,
      0.013,
      8,
      isMobile ? 56 : 96
    );
    const ringOuterMat = new THREE.MeshBasicMaterial({
      color: 0x0071e3,
      transparent: true,
      opacity: 0.55,
    });
    const ringOuter = new THREE.Mesh(ringOuterGeo, ringOuterMat);
    ringOuter.rotation.x = Math.PI * 0.34;
    coreGroup.add(ringOuter);
    disposables.push(ringOuterGeo, ringOuterMat);

    const ringMidGeo = new THREE.TorusGeometry(
      1.18,
      0.009,
      8,
      isMobile ? 48 : 80
    );
    const ringMidMat = new THREE.MeshBasicMaterial({
      color: 0x6e6e73,
      transparent: true,
      opacity: 0.28,
    });
    const ringMid = new THREE.Mesh(ringMidGeo, ringMidMat);
    ringMid.rotation.y = Math.PI * 0.42;
    coreGroup.add(ringMid);
    disposables.push(ringMidGeo, ringMidMat);

    // Output card alignment guides on the right
    const cardYs = [1.55, 0, -1.55];
    const cardW = 2.05;
    const cardH = 0.96;
    const cardX = 3.85;
    const cardMat = new THREE.LineBasicMaterial({
      color: 0x1d1d1f,
      transparent: true,
      opacity: 0.1,
    });
    disposables.push(cardMat);

    cardYs.forEach((cy) => {
      const pts = [
        new THREE.Vector3(cardX - cardW / 2, cy + cardH / 2, 0),
        new THREE.Vector3(cardX + cardW / 2, cy + cardH / 2, 0),
        new THREE.Vector3(cardX + cardW / 2, cy - cardH / 2, 0),
        new THREE.Vector3(cardX - cardW / 2, cy - cardH / 2, 0),
      ];
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const loop = new THREE.LineLoop(geo, cardMat);
      scene.add(loop);
      disposables.push(geo);
    });

    // Dense 12,000-particle pipeline (3,600 on mobile) in Apple light palette
    const count = isMobile ? 3600 : 12000;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const alphas = new Float32Array(count);
    const initPos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const speed = new Float32Array(count);
    const stream = new Uint8Array(count);
    const source = new Uint8Array(count);
    const seedA = new Float32Array(count);
    const seedB = new Float32Array(count);

    const cBlue = new THREE.Color(0x0071e3);
    const cInk = new THREE.Color(0x1d1d1f);
    const cSlate = new THREE.Color(0x6e6e73);

    for (let i = 0; i < count; i++) {
      initPos[i * 3] = (Math.random() - 0.5) * 15;
      initPos[i * 3 + 1] = (Math.random() - 0.5) * 9;
      initPos[i * 3 + 2] = (Math.random() - 0.5) * 6;

      phase[i] = Math.random();
      speed[i] = 0.13 + Math.random() * 0.14;
      stream[i] = i % 3;
      source[i] = i % 2;
      seedA[i] = Math.random();
      seedB[i] = Math.random();

      const depthTier = Math.random();
      sizes[i] = 1.0 + depthTier * 2.0;
      alphas[i] = 0.22 + depthTier * 0.58;

      const col = stream[i] === 0 ? cBlue : stream[i] === 1 ? cInk : cSlate;
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    const particleGeo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    particleGeo.setAttribute("position", posAttr);
    particleGeo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
    particleGeo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    particleGeo.setAttribute("aAlpha", new THREE.BufferAttribute(alphas, 1));

    const particleMat = new THREE.ShaderMaterial({
      vertexShader: POINT_VERT,
      fragmentShader: POINT_FRAG,
      uniforms: {
        uPixelRatio: { value: dpr },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    const points = new THREE.Points(particleGeo, particleMat);
    scene.add(points);
    disposables.push(particleGeo, particleMat);

    const pointer = { x: 0, y: 0 };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const rect = container.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointer.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    container.addEventListener("pointermove", onPointerMove, { passive: true });

    const resize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    resize();

    let assemble = 0;
    let time = 0;
    let camX = 0;
    let camY = 0;
    let stageSmooth = 0;

    const computeStage0 = (
      t: number,
      s: number,
      src: number,
      sa: number,
      sb: number
    ): [number, number, number] => {
      const startY = src === 0 ? 1.35 : -1.35;
      const braid = Math.sin(t * Math.PI * 4 + sa * 6.283) * 0.22 * (1 - t);
      if (t < 0.72) {
        const u = t / 0.72;
        const [px, py] = quadBezier(
          -4.8,
          startY + (sa - 0.5) * 0.55,
          -2.2,
          startY * 0.5 + braid,
          0,
          0,
          u
        );
        return [
          px + (sb - 0.5) * 0.16,
          py + (sa - 0.5) * 0.16,
          (sb - 0.5) * 0.9 * (1 - u * 0.6),
        ];
      }
      const u = (t - 0.72) / 0.28;
      const angle = u * Math.PI * 2 + s * 2.094 + time * 1.2;
      const r = lerp(0.95, 0.4, u);
      return [
        Math.cos(angle) * r,
        Math.sin(angle) * r,
        Math.sin(angle * 2) * 0.45,
      ];
    };

    const computeStage1 = (
      t: number,
      s: number,
      src: number,
      sa: number,
      sb: number
    ): [number, number, number] => {
      if (t < 0.25) {
        const u = t / 0.25;
        const startY = src === 0 ? 1.15 : -1.15;
        const [px, py] = quadBezier(-4.4, startY, -2.0, startY * 0.4, 0, 0, u);
        return [px, py + (sa - 0.5) * 0.14, (sb - 0.5) * 0.5];
      }
      if (t < 0.82) {
        const u = (t - 0.25) / 0.57;
        const bandRadius = 0.78 + s * 0.34 + (sa - 0.5) * 0.08;
        const angle = u * Math.PI * 4 + s * 2.094 + time * (1.1 + s * 0.25);
        const tilt = s === 0 ? 0.52 : s === 1 ? -0.45 : 0.08;
        const x = Math.cos(angle) * bandRadius;
        const y0 = Math.sin(angle) * bandRadius;
        const y = y0 * Math.cos(tilt);
        const z = y0 * Math.sin(tilt) + (sb - 0.5) * 0.18;
        return [x, y, z];
      }
      const u = (t - 0.82) / 0.18;
      const targetY = cardYs[s];
      const [px, py] = quadBezier(
        0,
        0,
        1.5,
        targetY * 0.6,
        cardX - cardW * 0.5,
        targetY,
        u
      );
      return [px, py + (sa - 0.5) * 0.1, (sb - 0.5) * 0.25];
    };

    const computeStage2 = (
      i: number,
      t: number,
      s: number,
      src: number,
      sa: number,
      sb: number
    ): [number, number, number] => {
      const targetY = cardYs[s];
      if (t < 0.22) {
        const u = t / 0.22;
        const startY = src === 0 ? 1.0 : -1.0;
        const [px, py] = quadBezier(-4.2, startY, -1.9, startY * 0.3, 0, 0, u);
        return [px, py, (sb - 0.5) * 0.35];
      }
      if (t < 0.45) {
        const u = (t - 0.22) / 0.23;
        const [px, py] = quadBezier(
          0,
          0,
          1.4,
          targetY * 0.72,
          cardX - cardW * 0.5,
          targetY,
          u
        );
        return [px, py + (sa - 0.5) * 0.08, Math.sin(u * Math.PI) * 0.25];
      }
      const u = (t - 0.45) / 0.55;
      if (sa < 0.55) {
        const [rx, ry] = rectPerimeter(
          cardX,
          targetY,
          cardW,
          cardH,
          u + (i % 9) * 0.11
        );
        return [rx + (sb - 0.5) * 0.04, ry + (sb - 0.5) * 0.04, 0];
      }
      const row = Math.floor(sb * 4);
      const rowY = targetY + (0.28 - row * 0.18);
      const rowX = lerp(
        cardX - cardW * 0.38,
        cardX + cardW * (0.2 + (row % 2) * 0.16),
        u
      );
      return [rowX, rowY + (sa - 0.75) * 0.04, 0.04];
    };

    const updateParticles = (dt: number) => {
      assemble = Math.min(1, assemble + dt * 0.95);
      time += dt;
      const easeAssemble = 1 - Math.pow(1 - assemble, 3);

      const targetStage =
        stageOverrideRef.current !== null
          ? stageOverrideRef.current
          : scrollProgressRef.current * 2;
      stageSmooth = lerp(stageSmooth, targetStage, Math.min(1, dt * 6));

      for (let i = 0; i < count; i++) {
        phase[i] += speed[i] * dt;
        if (phase[i] >= 1) phase[i] -= 1;

        const t = phase[i];
        const s = stream[i];
        const src = source[i];
        const sa = seedA[i];
        const sb = seedB[i];

        let pA: [number, number, number];
        let pB: [number, number, number];
        let blend: number;

        if (stageSmooth <= 1) {
          pA = computeStage0(t, s, src, sa, sb);
          pB = computeStage1(t, s, src, sa, sb);
          blend = stageSmooth;
        } else {
          pA = computeStage1(t, s, src, sa, sb);
          pB = computeStage2(i, t, s, src, sa, sb);
          blend = stageSmooth - 1;
        }

        const tx = lerp(pA[0], pB[0], blend);
        const ty = lerp(pA[1], pB[1], blend);
        const tz = lerp(pA[2], pB[2], blend);

        const i3 = i * 3;
        positions[i3] = lerp(initPos[i3], tx, easeAssemble);
        positions[i3 + 1] = lerp(initPos[i3 + 1], ty, easeAssemble);
        positions[i3 + 2] = lerp(initPos[i3 + 2], tz, easeAssemble);
      }

      posAttr.needsUpdate = true;
    };

    let raf = 0;
    let last = performance.now();
    let visible = true;

    const renderFrame = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;

      updateParticles(dt);

      const stagePos =
        stageOverrideRef.current !== null
          ? stageOverrideRef.current * 0.5
          : scrollProgressRef.current;

      const targetCamX =
        stagePos < 0.34 ? -0.55 : stagePos < 0.68 ? 0 : 0.75;
      const targetCamY = -pointer.y * 0.2;

      camX = lerp(camX, targetCamX + pointer.x * 0.22, Math.min(1, dt * 4));
      camY = lerp(camY, targetCamY, Math.min(1, dt * 4));
      coreGroup.rotation.y += dt * 0.35;
      coreGroup.rotation.x = Math.sin(time * 0.5) * 0.1;
      ringOuter.rotation.z += dt * 0.45;
      ringMid.rotation.x -= dt * 0.35;

      camera.position.x = camX;
      camera.position.y = camY;
      camera.lookAt(camX * 0.25, 0, 0);

      renderer.render(scene, camera);

      if (visible) {
        raf = requestAnimationFrame(renderFrame);
      } else {
        raf = 0;
      }
    };

    const startLoop = () => {
      if (!raf && visible) {
        last = performance.now();
        raf = requestAnimationFrame(renderFrame);
      }
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) startLoop();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    });
    io.observe(container);

    updateParticles(0);
    startLoop();

    return () => {
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      container.removeEventListener("pointermove", onPointerMove);
      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
      canvas.remove();
    };
  }, []);

  const currentStage = STAGES[activeStage] ?? STAGES[0];

  const selectStage = (idx: number) => {
    stageOverrideRef.current = idx;
    scrollProgressRef.current = idx === 0 ? 0.15 : idx === 1 ? 0.5 : 0.85;
    setActiveStage(idx);
  };

  return (
    <section
      ref={sectionRef}
      className="relative left-1/2 -mx-[50vw] -mt-10 w-screen overflow-x-clip border-b border-black/[0.06] bg-[#F5F5F7] text-[#1D1D1F]"
    >
      <div
        ref={pinRef}
        className="relative flex min-h-[calc(100vh-3.5rem)] w-full flex-col justify-between px-4 py-8 sm:px-8 sm:py-10"
      >
        {!webglFailed ? (
          <div
            ref={canvasHostRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          />
        ) : (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center px-6 opacity-45"
          >
            <div className="grid w-full max-w-4xl grid-cols-3 items-center gap-6">
              <div className="space-y-4">
                <div className={`${CARD_SURFACE} p-4 text-xs font-medium`}>
                  Profile Vault
                </div>
                <div className={`${CARD_SURFACE} p-4 text-xs font-medium`}>
                  Universal Discovery
                </div>
              </div>
              <div className="mx-auto flex h-28 w-28 items-center justify-center rounded-full border border-[#0071E3] bg-white text-xs font-semibold text-[#1D1D1F]">
                AI Matching
              </div>
              <div className="space-y-3">
                {OUTPUT_CARDS.map((c) => (
                  <div key={c.title} className={`${CARD_SURFACE} p-3 text-xs`}>
                    {c.title}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Top Header & Real App Output Cards */}
        <div
          ref={headlineRef}
          className="relative z-10 mx-auto flex w-full max-w-6xl flex-col gap-6 md:flex-row md:items-start md:justify-between"
        >
          <div className={`${CARD_SURFACE} max-w-xl p-6 sm:p-8`}>
            <p
              data-hero-reveal
              className="text-[12px] font-medium uppercase tracking-widest text-[#86868B]"
            >
              AIGX Job Copilot
            </p>
            <h1
              data-hero-reveal
              className="mt-2 text-3xl font-semibold tracking-tight text-[#1D1D1F] sm:text-5xl"
            >
              From profile to sent application.
            </h1>
            <p
              data-hero-reveal
              className="mt-3 max-w-md text-[15px] leading-relaxed text-[#6E6E73]"
            >
              Sync your GitHub, discover live roles, tailor ATS-ready CVs, and
              dispatch outreach from one pipeline.
            </p>

            <div
              data-hero-reveal
              className="mt-6 flex flex-wrap items-center gap-3"
            >
              <Link
                href={signedIn ? "/discover" : "/profile"}
                className="inline-flex items-center gap-2 rounded-full bg-[#0071E3] px-5 py-2.5 text-[13px] font-medium text-white transition-colors hover:bg-[#0077ED]"
              >
                {signedIn ? "Open Universal Discovery" : "Open Profile Vault"}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/jobs/new"
                className="inline-flex items-center gap-2 rounded-full border border-black/[0.1] bg-white px-5 py-2.5 text-[13px] font-medium text-[#1D1D1F] transition-colors hover:bg-black/[0.04]"
              >
                Application Studio
              </Link>
            </div>
          </div>

          <div
            data-hero-reveal
            className="hidden w-64 grid-cols-1 gap-3 md:grid"
          >
            {OUTPUT_CARDS.map((card) => (
              <div
                key={card.title}
                className={`${CARD_SURFACE} p-4 transition-all duration-300 ${
                  activeStage === 2
                    ? "border-[#0071E3]/50 -translate-y-0.5 shadow-[0_18px_40px_rgba(0,0,0,0.08)]"
                    : ""
                }`}
              >
                <span className="inline-block rounded-full bg-[#F5F5F7] px-2.5 py-0.5 text-[11px] font-medium text-[#6E6E73]">
                  {card.tag}
                </span>
                <p className="mt-2 text-[15px] font-semibold tracking-tight text-[#1D1D1F]">
                  {card.title}
                </p>
                <p className="mt-0.5 text-[12px] text-[#6E6E73]">
                  {card.subtitle}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Middle Feature Labels (Inputs -> Focal Matching Core) */}
        <div className="pointer-events-none relative z-10 mx-auto hidden w-full max-w-6xl items-center justify-between md:flex">
          <div className="space-y-2">
            <div
              className={`rounded-full border px-4 py-1.5 text-[12px] font-medium backdrop-blur-md transition-colors ${
                activeStage === 0
                  ? "border-[#0071E3]/50 bg-white text-[#1D1D1F]"
                  : "border-black/[0.06] bg-white/85 text-[#6E6E73]"
              }`}
            >
              Profile Vault · GitHub & Skills
            </div>
            <div
              className={`rounded-full border px-4 py-1.5 text-[12px] font-medium backdrop-blur-md transition-colors ${
                activeStage === 0
                  ? "border-[#0071E3]/50 bg-white text-[#1D1D1F]"
                  : "border-black/[0.06] bg-white/85 text-[#6E6E73]"
              }`}
            >
              Universal Discovery · Tavily Search
            </div>
          </div>

          <div
            className={`rounded-full border px-4 py-1.5 text-[12px] font-semibold backdrop-blur-md transition-colors ${
              activeStage === 1
                ? "border-[#0071E3] bg-[#0071E3] text-white"
                : "border-black/[0.08] bg-white/90 text-[#1D1D1F]"
            }`}
          >
            AI Matching · Groq
          </div>

          <div className="w-64" />
        </div>

        {/* Bottom 3-Stage Walkthrough Bar */}
        <div className="relative z-10 mx-auto w-full max-w-6xl">
          <div className="flex flex-col justify-between gap-4 rounded-[24px] border border-black/[0.06] bg-white/85 p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03),0_12px_32px_rgba(0,0,0,0.04)] backdrop-blur-xl sm:flex-row sm:items-center">
            <div className="max-w-xl">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#0071E3]">
                {currentStage.step} · {currentStage.name}
              </p>
              <h2 className="mt-0.5 text-[16px] font-semibold tracking-tight text-[#1D1D1F]">
                {currentStage.title}
              </h2>
              <p className="mt-1 text-[13px] text-[#6E6E73]">
                {currentStage.detail}
              </p>
            </div>

            <div className="inline-flex rounded-full bg-[#F5F5F7] p-1 self-start sm:self-center">
              {STAGES.map((stage) => (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => selectStage(stage.id)}
                  className={`rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-colors ${
                    activeStage === stage.id
                      ? "bg-[#0071E3] text-white"
                      : "text-[#6E6E73] hover:text-[#1D1D1F]"
                  }`}
                >
                  {stage.step} {stage.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
