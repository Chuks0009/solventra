import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, MeshDistortMaterial, Sparkles } from "@react-three/drei";
import * as THREE from "three";

/** Small liquid-metal orb used as a decorative accent inside the dashboard. */
function Orb({ positive }: { positive: boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((state, dt) => {
    if (!ref.current) return;
    ref.current.rotation.y += dt * 0.25;
    ref.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.4) * 0.2;
  });
  return (
    <Float speed={2} rotationIntensity={0.4} floatIntensity={0.8}>
      <mesh ref={ref}>
        <icosahedronGeometry args={[1.15, 24]} />
        <MeshDistortMaterial
          color={positive ? "#6d4dff" : "#ff5d73"}
          emissive={positive ? "#2a1a7a" : "#5a1020"}
          emissiveIntensity={0.6}
          roughness={0.12}
          metalness={0.85}
          distort={0.38}
          speed={1.8}
        />
      </mesh>
      <mesh rotation={[Math.PI / 2.3, 0, 0]}>
        <torusGeometry args={[1.75, 0.012, 12, 160]} />
        <meshBasicMaterial color="#5ee0a8" transparent opacity={0.55} />
      </mesh>
    </Float>
  );
}

export default function OrbScene({ positive = true }: { positive?: boolean }) {
  return (
    <Canvas dpr={[1, 1.75]} camera={{ position: [0, 0, 4.6], fov: 40 }} gl={{ alpha: true, antialias: true }}>
      <ambientLight intensity={0.4} />
      <directionalLight position={[3, 3, 4]} intensity={2.2} />
      <pointLight position={[-3, -2, 2]} intensity={25} color="#5ee0a8" />
      <pointLight position={[3, -1, -2]} intensity={25} color="#9b7bff" />
      <Orb positive={positive} />
      <Sparkles count={30} scale={[4, 4, 2]} size={2} speed={0.4} color="#c8b9ff" />
    </Canvas>
  );
}
