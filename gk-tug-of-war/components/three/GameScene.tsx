"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Environment } from "./Environment";
import { Character, type CharacterState } from "./Character";
import { Rope } from "./Rope";
import { CenterMarker } from "./CenterMarker";
import * as THREE from "three";


export interface GameSceneProps {
    playerA: { name: string; state: CharacterState };
    playerB: { name: string; state: CharacterState };
    ropePosition: number;
    pullIntensity?: number;
    /** debug page passes true to allow camera rotation */
    allowOrbit?: boolean;
}

export function GameScene({
    playerA,
    playerB,
    ropePosition,
    pullIntensity = 0,
    allowOrbit = false,
}: GameSceneProps) {
    return (
        <Canvas
            shadows={{ type: THREE.PCFShadowMap }}
            dpr={[1, 2]}
            camera={{ position: [0, 2.4, 7.4], fov: 45 }}
            gl={{ antialias: true }}
            style={{ width: "100%", height: "100%" }}
        >
            <Suspense fallback={null}>
                <Environment />

                <Character
                    side="A"
                    state={playerA.state}
                    playerName={playerA.name}
                    position={[-2.2, 0, 0]}
                />
                <Character
                    side="B"
                    state={playerB.state}
                    playerName={playerB.name}
                    position={[2.2, 0, 0]}
                />

                <Rope ropePosition={ropePosition} pullIntensity={pullIntensity} />
                <CenterMarker />

                {allowOrbit && (
                    <OrbitControls
                        enablePan={false}
                        minDistance={5}
                        maxDistance={13}
                        minPolarAngle={Math.PI / 5}
                        maxPolarAngle={Math.PI / 2.1}
                        target={[0, 0.8, 0]}
                    />
                )}
            </Suspense>
        </Canvas>
    );
}