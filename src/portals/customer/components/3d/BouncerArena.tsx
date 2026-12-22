"use client";

import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Sparkles, Stars } from "@react-three/drei";
import * as THREE from "three";
import BouncerCharacter from "./BouncerCharacter";

function MovingSpotlights() {
  const leftLight = useRef<THREE.SpotLight>(null);
  const rightLight = useRef<THREE.SpotLight>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;

    if (leftLight.current) {
      leftLight.current.position.x = -3 + Math.sin(t * 0.7) * 1.5;
    }

    if (rightLight.current) {
      rightLight.current.position.x = 3 + Math.sin(t * 0.7 + 2) * 1.5;
    }
  });

  return (
    <>
      <spotLight
        ref={leftLight}
        position={[-3, 5, 3]}
        angle={0.45}
        penumbra={0.8}
        intensity={90}
        color="#ff6a18"
        castShadow
      />

      <spotLight
        ref={rightLight}
        position={[3, 5, 2]}
        angle={0.45}
        penumbra={0.8}
        intensity={90}
        color="#ffc05b"
      />
    </>
  );
}

function ArenaPlatform() {
  return (
    <group position={[0, -1.65, 0]}>
      {/* Main circular stage */}
      <mesh>
        <cylinderGeometry args={[1.7, 1.85, 0.22, 64]} />
        <meshStandardMaterial
          color="#17100c"
          metalness={0.85}
          roughness={0.3}
        />
      </mesh>

      {/* Golden outer ring */}
      <mesh position={[0, 0.12, 0]}>
        <torusGeometry args={[1.65, 0.035, 12, 80]} />
        <meshStandardMaterial
          color="#ff9d2e"
          emissive="#ff5100"
          emissiveIntensity={2.5}
          metalness={0.8}
        />
      </mesh>

      {/* Inner glowing ring */}
      <mesh position={[0, 0.13, 0]}>
        <torusGeometry args={[1.25, 0.018, 12, 80]} />
        <meshStandardMaterial
          color="#ffd58a"
          emissive="#ff8b19"
          emissiveIntensity={2}
        />
      </mesh>

      <pointLight
        position={[0, 0.5, 0]}
        color="#ff6a16"
        intensity={4}
        distance={5}
      />
    </group>
  );
}

function ArenaFire() {
  const fireRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (fireRef.current) {
      fireRef.current.children.forEach((child, index) => {
        const wave =
          Math.sin(state.clock.elapsedTime * 5 + index * 1.7) * 0.12;

        child.scale.y = 1 + wave;
        child.rotation.y += 0.003;
      });
    }
  });

  const flames = Array.from({ length: 18 }, (_, i) => {
    const angle = (i / 18) * Math.PI * 2;

    return {
      x: Math.cos(angle) * 2.15,
      z: Math.sin(angle) * 1.5,
      scale: 0.7 + (i % 3) * 0.2,
    };
  });

  return (
    <group ref={fireRef} position={[0, -1.15, 0]}>
      {flames.map((flame, i) => (
        <mesh
          key={i}
          position={[flame.x, 0, flame.z]}
          scale={[0.12 * flame.scale, 0.55 * flame.scale, 0.12 * flame.scale]}
        >
          <coneGeometry args={[1, 2, 8]} />
          <meshBasicMaterial
            color={i % 2 === 0 ? "#ff4b08" : "#ffae26"}
            transparent
            opacity={0.75}
          />
        </mesh>
      ))}
    </group>
  );
}

function ArenaScene() {
  return (
    <>
      <color attach="background" args={["#050303"]} />

      <fog attach="fog" args={["#100704", 7, 18]} />

      <ambientLight intensity={0.8} color="#ffc18a" />

      <directionalLight
        position={[0, 5, 5]}
        intensity={2}
        color="#fff0d1"
      />

      <MovingSpotlights />

      {/* Rear arena lighting */}
      <pointLight
        position={[-4, 2, -3]}
        intensity={12}
        color="#ff4c0a"
      />

      <pointLight
        position={[4, 2, -3]}
        intensity={12}
        color="#ffb43d"
      />

      {/* Arena background stars and sparks */}
      <Stars
        radius={30}
        depth={15}
        count={350}
        factor={3}
        fade
        speed={0.5}
      />

      <Sparkles
        count={100}
        scale={[7, 5, 5]}
        size={3}
        speed={0.5}
        color="#ff9c35"
      />

      {/* Floor */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -1.8, 0]}
      >
        <circleGeometry args={[8, 64]} />
        <meshStandardMaterial
          color="#090707"
          roughness={0.4}
          metalness={0.6}
        />
      </mesh>

      <ArenaPlatform />

      <ArenaFire />

      {/* 3D Bouncer */}
      <BouncerCharacter animate={true} />

      {/* Backdrop */}
      <mesh position={[0, 2, -5]}>
        <planeGeometry args={[15, 8]} />
        <meshBasicMaterial color="#090403" />
      </mesh>
    </>
  );
}

export default function BouncerArena() {
  return (
    <div className="relative h-full w-full overflow-hidden bg-black">
      <Canvas
        camera={{
          position: [0, 0.9, 7],
          fov: 38,
        }}
        dpr={[1, 1.5]}
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: "high-performance",
        }}
      >
        <ArenaScene />
      </Canvas>

      {/* Cinematic title */}
      <div className="pointer-events-none absolute inset-x-0 top-8 z-10 text-center">
        <p className="text-xs font-black tracking-[0.5em] text-orange-400">
          SALEM BOUNCERS PRESENTS
        </p>

        <h1 className="mt-3 text-3xl font-black uppercase tracking-widest text-white md:text-5xl">
          THE POWER
        </h1>

        <p className="mt-2 text-sm font-bold tracking-[0.4em] text-amber-400">
          THE PROTECTION
        </p>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-7 z-10 text-center">
        <p className="text-xs font-bold tracking-[0.4em] text-orange-300">
          ENTERING THE ARENA
        </p>
      </div>
    </div>
  );
}
