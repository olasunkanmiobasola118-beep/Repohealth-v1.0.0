import { useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { StudioEnvironment, WebGLErrorBoundary } from './StudioEnvironment';
import { useWebGLCapabilities } from './webglSupport';
import { useTheme } from '../../../context/ThemeContext';

const STAGE_ANGLES = Array.from({ length: 7 }, (_, i) => (i / 7) * Math.PI * 2 - Math.PI / 2);

function WorkflowOrbitalRig({
  activeIndex,
  reducedMotion,
}: {
  activeIndex: number;
  reducedMotion: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (groupRef.current) {
      const targetRotY = -(activeIndex / 7) * Math.PI * 2;
      groupRef.current.rotation.y = THREE.MathUtils.damp(groupRef.current.rotation.y, targetRotY, 4.5, dt);
    }
    if (coreRef.current && !reducedMotion) {
      coreRef.current.rotation.x += dt * 0.35;
      coreRef.current.rotation.z += dt * 0.22;
    }
  });

  return (
    <group rotation={[0.35, 0, 0]}>
      {/* Central precision scanner prism */}
      <mesh ref={coreRef}>
        <octahedronGeometry args={[0.72, 0]} />
        <meshStandardMaterial
          color="#0F1828"
          metalness={0.9}
          roughness={0.2}
          emissive="#1E7A5A"
          emissiveIntensity={0.5}
        />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.65, 0.018, 10, 56]} />
        <meshStandardMaterial color="#1E2D45" metalness={0.85} roughness={0.25} />
      </mesh>

      <group ref={groupRef}>
        {STAGE_ANGLES.map((angle, i) => {
          const x = Math.cos(angle) * 1.65;
          const z = Math.sin(angle) * 1.65;
          const isCurrent = i === activeIndex;
          const isDone = i < activeIndex;
          const color = isCurrent ? '#5EEAD4' : isDone ? '#2EB67D' : '#1E293B';
          return (
            <group key={i} position={[x, 0, z]} scale={isCurrent ? 1.35 : 0.92}>
              <mesh>
                <cylinderGeometry args={[0.16, 0.16, 0.14, 6]} />
                <meshStandardMaterial
                  color="#0E1726"
                  metalness={0.85}
                  roughness={0.22}
                />
              </mesh>
              <mesh position={[0, 0.1, 0]}>
                <octahedronGeometry args={[0.1, 0]} />
                <meshStandardMaterial
                  color={color}
                  emissive={color}
                  emissiveIntensity={isCurrent ? 1.25 : isDone ? 0.65 : 0.15}
                  roughness={0.18}
                />
              </mesh>
            </group>
          );
        })}
      </group>
    </group>
  );
}

function WorkflowFallback({ activeIndex }: { activeIndex: number }) {
  const { theme } = useTheme();
  const isLight = theme === 'light';
  return (
    <div className="w-full h-full flex items-center justify-center">
      <svg viewBox="0 0 240 240" className="w-48 h-48" role="img" aria-label="7-stage workflow orbital indicator">
        <circle cx="120" cy="120" r="78" fill="none" stroke={isLight ? 'rgba(22,91,67,0.32)' : 'rgba(46,182,125,0.28)'} strokeWidth="1.5" />
        <polygon points="120,94 142,107 142,133 120,146 98,133 98,107" fill={isLight ? '#FFFFFF' : '#0F1828'} stroke={isLight ? '#165B43' : '#2EB67D'} strokeWidth="1.5" />
        {STAGE_ANGLES.map((angle, i) => {
          const x = 120 + Math.cos(angle) * 78;
          const y = 120 + Math.sin(angle) * 78;
          const active = i === activeIndex;
          return (
            <circle
              key={i}
              cx={x}
              cy={y}
              r={active ? 8 : 5}
              fill={active ? (isLight ? '#0F766E' : '#5EEAD4') : i < activeIndex ? (isLight ? '#165B43' : '#2EB67D') : (isLight ? '#CBD5E1' : '#1E293B')}
            />
          );
        })}
      </svg>
    </div>
  );
}

export function Workflow3DScene({ activeIndex }: { activeIndex: number }) {
  const caps = useWebGLCapabilities();
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const bgColor = isLight ? '#EEF2F7' : '#0B1320';

  if (!caps.supported) {
    return <WorkflowFallback activeIndex={activeIndex} />;
  }

  return (
    <WebGLErrorBoundary fallback={<WorkflowFallback activeIndex={activeIndex} />}>
      <Canvas
        frameloop={caps.isSoftwareGl ? 'demand' : 'always'}
        dpr={caps.isSoftwareGl ? 1 : [1, 1.5]}
        gl={{ antialias: !caps.isSoftwareGl && !caps.isMobile, alpha: true }}
        camera={{ position: [0, 1.8, 4.4], fov: 42 }}
        className="w-full h-full"
      >
        <color attach="background" args={[bgColor]} />
        <StudioEnvironment
          fogFar={14}
          fogColor={bgColor}
          isLight={isLight}
          isSoftwareGl={caps.isSoftwareGl}
          reducedMotion={caps.reducedMotion}
          triggerKey={`${activeIndex}-${theme}`}
        />
        <WorkflowOrbitalRig activeIndex={activeIndex} reducedMotion={caps.reducedMotion} />
      </Canvas>
    </WebGLErrorBoundary>
  );
}
