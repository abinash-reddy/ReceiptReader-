"use client";

import React, { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, Html, RoundedBox, Sparkles } from "@react-three/drei";
import * as THREE from "three";

function FloatingAiProtectionShield() {
  const shieldRef = useRef<THREE.Mesh>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (shieldRef.current) {
      shieldRef.current.rotation.y = Math.sin(t * 0.55) * 0.35;
      shieldRef.current.position.y = 0.25 + Math.sin(t * 1.4) * 0.1;
    }
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z = t * 0.7;
      ring1Ref.current.rotation.x = Math.PI / 3 + Math.sin(t * 0.4) * 0.15;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z = -t * 0.5;
      ring2Ref.current.rotation.y = Math.PI / 4 + Math.cos(t * 0.35) * 0.2;
    }
  });

  return (
    <group position={[0, 0.25, 0]}>
      {/* AI Protection Shield Core */}
      <mesh ref={shieldRef}>
        <octahedronGeometry args={[0.78, 1]} />
        <meshStandardMaterial
          color="#131C31"
          emissive="#38BDF8"
          emissiveIntensity={0.4}
          roughness={0.2}
          metalness={0.8}
        />
      </mesh>
      {/* Pink AI Agent Highlight Ring */}
      <mesh ref={ring1Ref}>
        <torusGeometry args={[1.08, 0.032, 16, 64]} />
        <meshStandardMaterial
          color="#6366F1"
          emissive="#6366F1"
          emissiveIntensity={0.85}
          roughness={0.2}
        />
      </mesh>
      {/* Electric Cyan Orbit Ring */}
      <mesh ref={ring2Ref}>
        <torusGeometry args={[1.34, 0.022, 16, 64]} />
        <meshStandardMaterial
          color="#38BDF8"
          emissive="#38BDF8"
          emissiveIntensity={0.65}
          roughness={0.25}
        />
      </mesh>
    </group>
  );
}

function DocumentScanner() {
  const beamRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (beamRef.current) {
      beamRef.current.position.y = Math.sin(t * 1.9) * 0.65;
    }
  });

  return (
    <group position={[-1.95, -0.1, 0.2]} rotation={[0.08, 0.28, -0.04]}>
      <RoundedBox args={[1.55, 1.95, 0.12]} radius={0.08} smoothness={4}>
        <meshStandardMaterial color="#131C31" roughness={0.3} metalness={0.6} />
      </RoundedBox>

      {/* Receipt Paper inside Scanner */}
      <RoundedBox
        args={[1.2, 1.62, 0.04]}
        radius={0.04}
        smoothness={4}
        position={[0, 0, 0.08]}
      >
        <meshStandardMaterial color="#E6EEF9" roughness={0.45} />
      </RoundedBox>

      {/* Receipt text lines */}
      {[-0.45, -0.22, 0.0, 0.22, 0.44].map((y, idx) => (
        <mesh key={idx} position={[idx % 2 === 0 ? -0.12 : -0.04, y, 0.11]}>
          <boxGeometry args={[idx % 2 === 0 ? 0.65 : 0.8, 0.06, 0.01]} />
          <meshStandardMaterial
            color={idx === 4 ? "#6366F1" : "#475569"}
            roughness={0.4}
          />
        </mesh>
      ))}

      {/* Neon Cyan Scanning Beam */}
      <mesh ref={beamRef} position={[0, 0, 0.14]}>
        <boxGeometry args={[1.45, 0.055, 0.04]} />
        <meshStandardMaterial
          color="#38BDF8"
          emissive="#38BDF8"
          emissiveIntensity={2.0}
          transparent
          opacity={0.95}
        />
      </mesh>
    </group>
  );
}

function FloatingReceipt({
  position,
  rotation,
  accentColor,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  accentColor: string;
}) {
  return (
    <Float speed={2} rotationIntensity={0.35} floatIntensity={0.65}>
      <group position={position} rotation={rotation}>
        <RoundedBox args={[0.92, 1.25, 0.04]} radius={0.05} smoothness={4}>
          <meshStandardMaterial color="#131C31" roughness={0.35} metalness={0.3} />
        </RoundedBox>
        <mesh position={[0, 0.42, 0.025]}>
          <boxGeometry args={[0.58, 0.09, 0.01]} />
          <meshStandardMaterial
            color={accentColor}
            emissive={accentColor}
            emissiveIntensity={0.5}
          />
        </mesh>
        {[-0.25, -0.05, 0.15].map((y, i) => (
          <mesh key={i} position={[-0.08, y, 0.025]}>
            <boxGeometry args={[0.52 - i * 0.08, 0.05, 0.01]} />
            <meshStandardMaterial color="#A9B8CE" />
          </mesh>
        ))}
      </group>
    </Float>
  );
}

function FloatingPurchaseCard({
  position,
  title,
  value,
  badgeColor,
}: {
  position: [number, number, number];
  title: string;
  value: string;
  badgeColor: string;
}) {
  return (
    <Float speed={1.7} rotationIntensity={0.2} floatIntensity={0.5}>
      <group position={position}>
        <RoundedBox args={[1.65, 0.7, 0.08]} radius={0.1} smoothness={4}>
          <meshStandardMaterial
            color="#131C31"
            roughness={0.25}
            metalness={0.4}
          />
        </RoundedBox>
        <Html
          transform
          distanceFactor={5.2}
          position={[0, 0, 0.06]}
          style={{ pointerEvents: "none" }}
        >
          <div className="w-44 select-none rounded-xl px-3 py-1.5 text-left">
            <div className="flex items-center gap-1.5">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: badgeColor }}
              />
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                {title}
              </span>
            </div>
            <div className="mt-0.5 text-xs font-bold text-[#F8FAFC]">
              {value}
            </div>
          </div>
        </Html>
      </group>
    </Float>
  );
}

function AnimatedCalendarElement({
  position,
}: {
  position: [number, number, number];
}) {
  const calRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (calRef.current) {
      calRef.current.rotation.y = Math.sin(t * 0.7) * 0.25 - 0.2;
      calRef.current.position.y = position[1] + Math.sin(t * 1.4) * 0.12;
    }
  });

  return (
    <group ref={calRef} position={position}>
      <RoundedBox args={[0.95, 0.95, 0.1]} radius={0.1} smoothness={4}>
        <meshStandardMaterial color="#131C31" roughness={0.3} metalness={0.4} />
      </RoundedBox>
      <RoundedBox
        args={[0.95, 0.28, 0.11]}
        radius={0.06}
        smoothness={4}
        position={[0, 0.34, 0.01]}
      >
        <meshStandardMaterial
          color="#6366F1"
          emissive="#6366F1"
          emissiveIntensity={0.45}
          roughness={0.25}
        />
      </RoundedBox>
      {[-0.22, 0, 0.22].map((x) =>
        [-0.02, -0.24].map((y) => (
          <mesh key={`${x}-${y}`} position={[x, y, 0.06]}>
            <boxGeometry args={[0.14, 0.12, 0.02]} />
            <meshStandardMaterial
              color={x === 0.22 && y === -0.02 ? "#34D399" : "#38BDF8"}
              emissive={x === 0.22 && y === -0.02 ? "#34D399" : "#38BDF8"}
              emissiveIntensity={0.35}
            />
          </mesh>
        ))
      )}
    </group>
  );
}

export default function HeroScene3D() {
  return (
    <div className="h-full w-full">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0.3, 6.2], fov: 42 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <ambientLight intensity={0.9} />
        <directionalLight position={[5, 6, 5]} intensity={1.2} color="#F8FAFC" />
        <pointLight position={[-4, 2, 4]} intensity={1.5} color="#38BDF8" />
        <pointLight position={[4, -2, 3]} intensity={1.4} color="#6366F1" />

        <Sparkles
          count={36}
          scale={[7.5, 4.5, 3]}
          size={2.2}
          speed={0.35}
          color="#38BDF8"
        />

        <FloatingAiProtectionShield />
        <DocumentScanner />

        <FloatingReceipt
          position={[1.95, 1.15, -0.5]}
          rotation={[0.1, -0.35, 0.12]}
          accentColor="#6366F1"
        />
        <FloatingReceipt
          position={[-1.4, 1.45, -1.1]}
          rotation={[-0.1, 0.3, -0.18]}
          accentColor="#38BDF8"
        />

        <FloatingPurchaseCard
          position={[1.85, -0.35, 0.55]}
          title="Return Monitor"
          value="Daily Cron Active"
          badgeColor="#34D399"
        />
        <FloatingPurchaseCard
          position={[0.15, -1.55, 0.7]}
          title="Protection Shield"
          value="Email Alerts Ready"
          badgeColor="#FBBF24"
        />

        <AnimatedCalendarElement position={[2.2, -1.35, -0.35]} />
      </Canvas>
    </div>
  );
}
