"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import * as THREE from "three";

interface RopeProps {
  ropePosition: number; // -3 .. +3
  pullIntensity?: number; // 0..1 — set to 1 during a pull
}

const END_A = new THREE.Vector3(-1.62, 1.0, 0);
const END_B = new THREE.Vector3(1.62, 1.0, 0);
const SAG_Y = 0.72;
const SHIFT_PER_STEP = 0.3; // how far the sag point moves per rope step
const SEGMENTS = 32;

export function Rope({ ropePosition, pullIntensity = 0 }: RopeProps) {
  const lineRef = useRef<any>(null);
  const smoothed = useRef(ropePosition);

  /* Seed geometry so the line renders before the first useFrame */
  const initialPoints = useMemo(() => {
    const curve = new THREE.QuadraticBezierCurve3(
      END_A.clone(),
      new THREE.Vector3(0, SAG_Y, 0),
      END_B.clone(),
    );
    return curve.getPoints(SEGMENTS).map((p) => [p.x, p.y, p.z] as [number, number, number]);
  }, []);

  useFrame((_, dt) => {
    // Smooth the rope position so jumps (0 → +1) look like a real pull
    smoothed.current = THREE.MathUtils.lerp(
      smoothed.current,
      ropePosition,
      1 - Math.pow(0.0001, dt),
    );

    const t = performance.now() / 1000;
    const vibration = pullIntensity * Math.sin(t * 30) * 0.05;

    const ctrl = new THREE.Vector3(
      -smoothed.current * SHIFT_PER_STEP,
      SAG_Y + vibration,
      0,
    );

    const curve = new THREE.QuadraticBezierCurve3(END_A.clone(), ctrl, END_B.clone());
    const pts = curve.getPoints(SEGMENTS);

    const geom = lineRef.current?.geometry;
    if (geom?.setPositions) {
      const flat: number[] = [];
      for (const p of pts) flat.push(p.x, p.y, p.z);
      geom.setPositions(flat);
    }
  });

  return (
    <Line
      ref={lineRef}
      points={initialPoints}
      color="#8b5a2b"
      lineWidth={4}
      dashed={false}
    />
  );
}