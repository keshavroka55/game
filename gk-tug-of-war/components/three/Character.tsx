"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard, Text } from "@react-three/drei";
import * as THREE from "three";

export type CharacterState =
  | "idle"
  | "pulling"
  | "struggling"
  | "recovering"
  | "winning"
  | "losing";

export interface CharacterProps {
  side: "A" | "B";
  state: CharacterState;
  playerName: string;
  position?: [number, number, number];
}

const BODY_BASE_Y = 0.9;

interface Pose {
  bodyLean: number;   // rotation.z — + leans away from rope
  bodyY: number;
  bodyZ: number;      // position.z — slide back/forward
  scaleX: number;
  scaleY: number;
  lArm: number;
  rArm: number;
  lArmY: number;
  rArmY: number;
  lLeg: number;
  rLeg: number;
  headTilt: number;
  headBob: number;
}

/* How fast the character transitions INTO this state.
   (0..1 per second — higher = snappier) */
const TRANSITION_SPEED: Record<CharacterState, number> = {
  idle: 3,
  pulling: 12,
  struggling: 14,
  recovering: 10,
  winning: 8,
  losing: 6,
};

function getTargetPose(state: CharacterState, t: number): Pose {
  switch (state) {
    case "idle":
      return {
        bodyLean: Math.sin(t * 1.5) * 0.04,
        bodyY: Math.sin(t * 2) * 0.025,
        bodyZ: 0,
        scaleX: 1,
        scaleY: 1,
        lArm: 1.15 + Math.sin(t * 2) * 0.04,
        rArm: 1.15 + Math.sin(t * 2 + 0.5) * 0.04,
        lArmY: 0.15,
        rArmY: -0.15,
        lLeg: 0.02,
        rLeg: -0.02,
        headTilt: Math.sin(t * 1.2) * 0.05,
        headBob: Math.sin(t * 2.2) * 0.02,
      };

    case "pulling":
      return {
        bodyLean: 0.55,          // deep lean back
        bodyY: -0.06,            // crouch slightly
        bodyZ: -0.08,            // drag backward
        scaleX: 1.06, scaleY: 0.94, // squash
        lArm: 1.55,
        rArm: 1.55,
        lArmY: 0.05,
        rArmY: -0.05,
        lLeg: 0.42,              // front leg dug in
        rLeg: -0.28,             // back leg braced
        headTilt: -0.18,         // chin down
        headBob: -0.04,
      };

    case "struggling":
      return {
        bodyLean: -0.42,
        bodyY: -0.1 + Math.sin(t * 22) * 0.025, // fast tremble
        bodyZ: 0.14,             // pulled forward
        scaleX: 1.04, scaleY: 0.96,
        lArm: 0.7,
        rArm: 0.7,
        lArmY: 0.35,
        rArmY: -0.35,
        lLeg: 0.55,              // feet dragged
        rLeg: 0.55,
        headTilt: 0.25,
        headBob: Math.sin(t * 20) * 0.03,
      };

    case "recovering":
      return {
        bodyLean: 0.3,
        bodyY: 0,
        bodyZ: -0.02,
        scaleX: 1.03, scaleY: 0.97,
        lArm: 1.7, rArm: 1.7,
        lArmY: 0.1, rArmY: -0.1,
        lLeg: -0.15, rLeg: 0.15,
        headTilt: -0.08,
        headBob: 0,
      };

    case "winning":
      return {
        bodyLean: 0,
        bodyY: 0.12 + Math.abs(Math.sin(t * 5)) * 0.22, // real jump
        bodyZ: 0,
        scaleX: 1 - Math.sin(t * 5) * 0.04,
        scaleY: 1 + Math.sin(t * 5) * 0.06,
        lArm: 2.8, rArm: 2.8,   // arms overhead
        lArmY: 0.4, rArmY: -0.4,
        lLeg: Math.sin(t * 5) * 0.15,
        rLeg: -Math.sin(t * 5) * 0.15,
        headTilt: 0,
        headBob: 0.02,
      };

    case "losing":
      return {
        bodyLean: -0.9,         // topple forward
        bodyY: -0.25,
        bodyZ: 0.12,
        scaleX: 1.1, scaleY: 0.86, // big squash
        lArm: 0.15, rArm: 0.15,
        lArmY: 0.2, rArmY: -0.2,
        lLeg: 0.7, rLeg: 0.7,
        headTilt: 0.4,
        headBob: Math.sin(t * 6) * 0.03,
      };
  }
}

export function Character({
  side,
  state,
  playerName,
  position = [0, 0, 0],
}: CharacterProps) {
  const bodyGroup = useRef<THREE.Group>(null);
  const headGroup = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);
  const leftLeg = useRef<THREE.Group>(null);
  const rightLeg = useRef<THREE.Group>(null);

  const facing = side === "A" ? 0 : Math.PI;
  // Phase-offset idle so the two characters don't breathe in lockstep
  const phaseOffset = side === "A" ? 0 : Math.PI * 0.37;

  useFrame((_, dt) => {
    const t = performance.now() / 1000 + phaseOffset;
    const target = getTargetPose(state, t);

    const speed = TRANSITION_SPEED[state];
    const k = 1 - Math.exp(-speed * dt); // frame-rate-independent lerp

    const lerp = (cur: number, tgt: number) => THREE.MathUtils.lerp(cur, tgt, k);

    if (bodyGroup.current) {
      const b = bodyGroup.current;
      b.rotation.z = lerp(b.rotation.z, target.bodyLean);
      b.position.y = lerp(b.position.y, BODY_BASE_Y + target.bodyY);
      b.position.z = lerp(b.position.z, target.bodyZ);
      b.scale.x = lerp(b.scale.x, target.scaleX);
      b.scale.y = lerp(b.scale.y, target.scaleY);
    }
    if (leftArm.current) {
      leftArm.current.rotation.z = lerp(leftArm.current.rotation.z, target.lArm);
      leftArm.current.rotation.y = lerp(leftArm.current.rotation.y, target.lArmY);
    }
    if (rightArm.current) {
      rightArm.current.rotation.z = lerp(rightArm.current.rotation.z, target.rArm);
      rightArm.current.rotation.y = lerp(rightArm.current.rotation.y, target.rArmY);
    }
    if (leftLeg.current)
      leftLeg.current.rotation.x = lerp(leftLeg.current.rotation.x, target.lLeg);
    if (rightLeg.current)
      rightLeg.current.rotation.x = lerp(rightLeg.current.rotation.x, target.rLeg);
    if (headGroup.current) {
      headGroup.current.rotation.z = lerp(headGroup.current.rotation.z, target.headTilt);
      headGroup.current.position.y = lerp(headGroup.current.position.y, 0.55 + target.headBob);
    }
  });

  return (
    <group position={position} rotation={[0, facing, 0]}>
      {/* Shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <circleGeometry args={[0.5, 32]} />
        <meshBasicMaterial color="#000" transparent opacity={0.18} />
      </mesh>

      {/* Legs (fixed to ground) */}
      <group ref={leftLeg} position={[-0.15, 0.35, 0]}>
        <mesh position={[0, -0.3, 0]} castShadow>
          <capsuleGeometry args={[0.1, 0.5, 4, 8]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0, -0.6, 0.06]} castShadow>
          <boxGeometry args={[0.18, 0.1, 0.28]} />
          <meshStandardMaterial color="#333333" />
        </mesh>
      </group>
      <group ref={rightLeg} position={[0.15, 0.35, 0]}>
        <mesh position={[0, -0.3, 0]} castShadow>
          <capsuleGeometry args={[0.1, 0.5, 4, 8]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0, -0.6, 0.06]} castShadow>
          <boxGeometry args={[0.18, 0.1, 0.28]} />
          <meshStandardMaterial color="#333333" />
        </mesh>
      </group>

      {/* Body */}
      <group ref={bodyGroup} position={[0, BODY_BASE_Y, 0]}>
        <mesh castShadow>
          <capsuleGeometry args={[0.28, 0.5, 6, 16]} />
          <meshStandardMaterial color="#e63946" roughness={0.65} />
        </mesh>

        <group ref={headGroup} position={[0, 0.55, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.24, 24, 24]} />
            <meshStandardMaterial color="#ffd1a0" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.24, 0.035, 12, 24]} />
            <meshStandardMaterial color="#c1121f" />
          </mesh>
          <mesh position={[0.18, 0.02, 0.08]}>
            <sphereGeometry args={[0.04, 12, 12]} />
            <meshStandardMaterial color="#111" />
          </mesh>
          <mesh position={[0.18, 0.02, -0.08]}>
            <sphereGeometry args={[0.04, 12, 12]} />
            <meshStandardMaterial color="#111" />
          </mesh>
          <mesh position={[0.22, -0.08, 0]}>
            <boxGeometry args={[0.02, 0.04, 0.1]} />
            <meshStandardMaterial color="#5c2c1f" />
          </mesh>
        </group>

        <group ref={leftArm} position={[0.1, 0.25, 0.18]}>
          <mesh position={[0, -0.25, 0]} castShadow>
            <capsuleGeometry args={[0.07, 0.4, 4, 8]} />
            <meshStandardMaterial color="#ffd1a0" />
          </mesh>
          <mesh position={[0, -0.5, 0]}>
            <sphereGeometry args={[0.09, 12, 12]} />
            <meshStandardMaterial color="#ffd1a0" />
          </mesh>
        </group>
        <group ref={rightArm} position={[0.1, 0.25, -0.18]}>
          <mesh position={[0, -0.25, 0]} castShadow>
            <capsuleGeometry args={[0.07, 0.4, 4, 8]} />
            <meshStandardMaterial color="#ffd1a0" />
          </mesh>
          <mesh position={[0, -0.5, 0]}>
            <sphereGeometry args={[0.09, 12, 12]} />
            <meshStandardMaterial color="#ffd1a0" />
          </mesh>
        </group>
      </group>

      <Billboard position={[0, 1.85, 0]}>
        <Text
          fontSize={0.26}
          color="#111"
          outlineWidth={0.012}
          outlineColor="#ffffff"
          anchorX="center"
          anchorY="middle"
        >
          {playerName || "Player"}
        </Text>
      </Billboard>
    </group>
  );
}