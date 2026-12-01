"use client";

export function Environment() {
  return (
    <>
      {/* Lighting — warm key + cool fill */}
      <ambientLight intensity={0.75} />
      <directionalLight
        position={[4, 8, 6]}
        intensity={1.4}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
      />
      <directionalLight position={[-5, 4, -4]} intensity={0.4} color="#a8dadc" />

      {/* Ground — green field */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[30, 30]} />
        <meshStandardMaterial color="#7cb342" />
      </mesh>

      {/* Ground center stripe for depth */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <planeGeometry args={[12, 0.6]} />
        <meshStandardMaterial color="#689f38" />
      </mesh>

      <color attach="background" args={["#a8dadc"]} />
      <fog attach="fog" args={["#a8dadc", 14, 28]} />
    </>
  );
}