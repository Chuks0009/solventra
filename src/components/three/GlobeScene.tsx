import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, QuadraticBezierLine, Sparkles, Stars } from "@react-three/drei";
import * as THREE from "three";

/* ─────────────────────────────────────────────────────────────
   Solventra hero scene: a dotted globe with an atmosphere glow,
   trade-route arcs, orbit rings with satellites, and floating
   asset coins. Pure procedural geometry — no external assets.
   ───────────────────────────────────────────────────────────── */

const PURPLE = new THREE.Color("hsl(258, 92%, 68%)");
const MINT = new THREE.Color("hsl(155, 68%, 58%)");

function fibonacciSphere(n: number, r: number) {
  const pts: THREE.Vector3[] = [];
  const phi = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const rad = Math.sqrt(1 - y * y);
    const th = phi * i;
    pts.push(new THREE.Vector3(Math.cos(th) * rad * r, y * r, Math.sin(th) * rad * r));
  }
  return pts;
}

/** Pseudo-landmass mask so the globe reads as Earth-like without texture files */
function landMask(v: THREE.Vector3) {
  const n = v.clone().normalize();
  const s =
    Math.sin(n.x * 3.1 + 0.4) * Math.cos(n.y * 2.7) +
    Math.sin(n.z * 4.3 + n.y * 1.9) * 0.6 +
    Math.cos(n.x * 6.1 - n.z * 2.2) * 0.35;
  return s > 0.15;
}

function Atmosphere({ radius }: { radius: number }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        uniforms: { c1: { value: PURPLE }, c2: { value: MINT } },
        vertexShader: `varying vec3 vN; varying vec3 vP;
          void main(){ vN = normalize(normalMatrix * normal); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 c1; uniform vec3 c2; varying vec3 vN; varying vec3 vP;
          void main(){ float i = pow(0.72 - dot(vN, vec3(0.0,0.0,1.0)), 3.0);
            vec3 col = mix(c1, c2, smoothstep(-1.0, 1.0, vP.y)); gl_FragColor = vec4(col, 1.0) * i * 1.6; }`,
      }),
    [],
  );
  return (
    <mesh material={mat} scale={1.18}>
      <sphereGeometry args={[radius, 64, 64]} />
    </mesh>
  );
}

function Arcs({ points, radius }: { points: THREE.Vector3[]; radius: number }) {
  const arcs = useMemo(() => {
    const out: { a: THREE.Vector3; b: THREE.Vector3; m: THREE.Vector3; color: THREE.Color }[] = [];
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 14; i++) {
      const a = points[Math.floor(rnd() * points.length)];
      const b = points[Math.floor(rnd() * points.length)];
      if (a.distanceTo(b) < radius * 0.6) continue;
      const m = a.clone().add(b).multiplyScalar(0.5).normalize().multiplyScalar(radius * (1.25 + a.distanceTo(b) / radius * 0.18));
      out.push({ a, b, m, color: i % 2 ? PURPLE : MINT });
    }
    return out;
  }, [points, radius]);
  const refs = useRef<any[]>([]);
  useFrame((_, dt) => {
    refs.current.forEach((l, i) => {
      if (l?.material) l.material.dashOffset -= dt * (0.35 + (i % 3) * 0.12);
    });
  });
  return (
    <>
      {arcs.map((arc, i) => (
        <QuadraticBezierLine
          key={i}
          ref={(el) => (refs.current[i] = el)}
          start={arc.a}
          end={arc.b}
          mid={arc.m}
          color={arc.color}
          lineWidth={1.4}
          dashed
          dashScale={6}
          dashSize={0.6}
          gapSize={0.9}
          transparent
          opacity={0.85}
        />
      ))}
    </>
  );
}

function Globe({ radius = 2 }: { radius?: number }) {
  const group = useRef<THREE.Group>(null);
  const { positions, colors, land } = useMemo(() => {
    const all = fibonacciSphere(5200, radius);
    const land = all.filter(landMask);
    const positions = new Float32Array(land.length * 3);
    const colors = new Float32Array(land.length * 3);
    land.forEach((p, i) => {
      positions.set([p.x, p.y, p.z], i * 3);
      const c = PURPLE.clone().lerp(MINT, (p.y / radius + 1) / 2);
      colors.set([c.r, c.g, c.b], i * 3);
    });
    return { positions, colors, land };
  }, [radius]);

  useFrame((state, dt) => {
    if (!group.current) return;
    group.current.rotation.y += dt * 0.08;
    const tx = state.pointer.y * 0.25;
    group.current.rotation.x += (tx - group.current.rotation.x) * 0.04;
  });

  return (
    <group ref={group} rotation={[0.25, 0, 0.12]}>
      <mesh>
        <sphereGeometry args={[radius * 0.985, 64, 64]} />
        <meshStandardMaterial color="#0c0b14" roughness={0.85} metalness={0.2} emissive="#120d2a" emissiveIntensity={0.4} />
      </mesh>
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[colors, 3]} />
        </bufferGeometry>
        <pointsMaterial size={0.028} vertexColors sizeAttenuation transparent opacity={0.95} depthWrite={false} />
      </points>
      <Arcs points={land} radius={radius} />
      <Atmosphere radius={radius} />
    </group>
  );
}

function OrbitRing({ radius, tilt, speed, color }: { radius: number; tilt: [number, number, number]; speed: number; color: string }) {
  const sat = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const t = state.clock.elapsedTime * speed;
    sat.current?.position.set(Math.cos(t) * radius, 0, Math.sin(t) * radius);
  });
  return (
    <group rotation={tilt}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radius, 0.004, 8, 200]} />
        <meshBasicMaterial color={color} transparent opacity={0.35} />
      </mesh>
      <mesh ref={sat}>
        <sphereGeometry args={[0.045, 16, 16]} />
        <meshBasicMaterial color={color} />
        <pointLight color={color} intensity={1.5} distance={1.2} />
      </mesh>
    </group>
  );
}

function Coin({ position, color, rim, scale = 1, speed = 1 }: { position: [number, number, number]; color: string; rim: string; scale?: number; speed?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.6 * speed;
  });
  return (
    <Float speed={1.6 * speed} rotationIntensity={0.5} floatIntensity={1.2}>
      <group ref={ref} position={position} scale={scale} rotation={[Math.PI / 2.4, 0, 0.3]}>
        <mesh>
          <cylinderGeometry args={[0.42, 0.42, 0.08, 64]} />
          <meshStandardMaterial color={color} metalness={0.95} roughness={0.22} emissive={color} emissiveIntensity={0.18} />
        </mesh>
        <mesh position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.26, 0.34, 64]} />
          <meshStandardMaterial color={rim} metalness={1} roughness={0.15} emissive={rim} emissiveIntensity={0.35} />
        </mesh>
        <mesh position={[0, -0.045, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.26, 0.34, 64]} />
          <meshStandardMaterial color={rim} metalness={1} roughness={0.15} emissive={rim} emissiveIntensity={0.35} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.42, 0.018, 12, 64]} />
          <meshStandardMaterial color={rim} metalness={1} roughness={0.1} />
        </mesh>
      </group>
    </Float>
  );
}

function Rig() {
  useFrame((state) => {
    state.camera.position.x += (state.pointer.x * 0.6 - state.camera.position.x) * 0.03;
    state.camera.lookAt(0, 0, 0);
  });
  return null;
}

export default function GlobeScene({ variant = "hero" }: { variant?: "hero" | "auth" }) {
  const hero = variant === "hero";
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, hero ? 6.4 : 7.2], fov: 42 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      style={{ background: "transparent" }}
    >
      <ambientLight intensity={0.35} />
      <directionalLight position={[4, 3, 5]} intensity={1.6} color="#ffffff" />
      <pointLight position={[-5, -2, 2]} intensity={30} color={PURPLE} />
      <pointLight position={[4, -3, -2]} intensity={20} color={MINT} />
      <Stars radius={60} depth={40} count={1800} factor={3} saturation={0} fade speed={0.6} />
      <Sparkles count={60} scale={[9, 6, 4]} size={2.2} speed={0.35} color="#b9a4ff" opacity={0.6} />
      <Globe radius={2} />
      <OrbitRing radius={2.75} tilt={[0.5, 0, 0.35]} speed={0.45} color="#9b7bff" />
      <OrbitRing radius={3.15} tilt={[-0.35, 0.4, -0.2]} speed={-0.3} color="#5ee0a8" />
      <Coin position={[2.9, 1.25, 0.6]} color="#7c5cff" rim="#c9b8ff" scale={0.9} />
      <Coin position={[-2.9, -1.1, 0.8]} color="#1e8f66" rim="#8ff0c6" scale={0.75} speed={0.8} />
      <Coin position={[-2.2, 1.7, -0.6]} color="#b8913a" rim="#f3d892" scale={0.55} speed={1.2} />
      <Rig />
    </Canvas>
  );
}
