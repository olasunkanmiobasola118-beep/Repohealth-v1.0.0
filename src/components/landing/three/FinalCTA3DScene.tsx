import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { StudioEnvironment, WebGLErrorBoundary } from './StudioEnvironment';
import { useWebGLCapabilities } from './webglSupport';
import { useTheme } from '../../../context/ThemeContext';

const _dummy = new THREE.Object3D();

function LatticeField({ isMobile, reducedMotion }: { isMobile: boolean; reducedMotion: boolean }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const ringRef = useRef<THREE.Group>(null);
  const count = isMobile ? 28 : 54;

  const points = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const theta = (i / count) * Math.PI * 2;
        const radius = 3.2 + (i % 4) * 0.65;
        const y = ((i % 7) - 3) * 0.55;
        return { theta, radius, y, speed: 0.08 + (i % 3) * 0.03 };
      }),
    [count]
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = reducedMotion ? 0 : state.clock.elapsedTime;
    if (ringRef.current && !reducedMotion) {
      ringRef.current.rotation.y += dt * 0.06;
    }
    if (meshRef.current) {
      for (let i = 0; i < count; i++) {
        const p = points[i];
        const a = p.theta + t * p.speed;
        _dummy.position.set(Math.cos(a) * p.radius, p.y + Math.sin(t + i) * 0.08, Math.sin(a) * p.radius);
        _dummy.scale.setScalar(0.035);
        _dummy.updateMatrix();
        meshRef.current.setMatrixAt(i, _dummy.matrix);
      }
      meshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group ref={ringRef}>
      <mesh rotation={[Math.PI / 2.4, 0.2, 0]}>
        <torusGeometry args={[3.1, 0.012, 8, 84]} />
        <meshBasicMaterial color="#2EB67D" transparent opacity={0.35} />
      </mesh>
      <mesh rotation={[-Math.PI / 3, 0.4, 0]}>
        <torusGeometry args={[2.5, 0.01, 8, 72]} />
        <meshBasicMaterial color="#5EEAD4" transparent opacity={0.28} />
      </mesh>
      <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#34D399" />
      </instancedMesh>
    </group>
  );
}

function FinalCTAFallback() {
  return (
    <div
      className="absolute inset-0 pointer-events-none opacity-40"
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 50%, rgba(46,182,125,0.18), rgba(94,234,212,0.06) 45%, transparent 72%)',
      }}
    />
  );
}

export function FinalCTA3DScene() {
  const caps = useWebGLCapabilities();
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const bgColor = isLight ? '#F5F7FA' : '#070C14';

  if (!caps.supported) return <FinalCTAFallback />;

  return (
    <WebGLErrorBoundary fallback={<FinalCTAFallback />}>
      <Canvas
        frameloop={caps.isSoftwareGl ? 'demand' : 'always'}
        dpr={caps.isSoftwareGl ? 1 : [1, 1.5]}
        gl={{ antialias: !caps.isSoftwareGl && !caps.isMobile, alpha: true }}
        camera={{ position: [0, 0.4, 6.2], fov: 45 }}
        className="w-full h-full pointer-events-none"
      >
        <color attach="background" args={[bgColor]} />
        <StudioEnvironment
          fogFar={18}
          fogColor={bgColor}
          isLight={isLight}
          isSoftwareGl={caps.isSoftwareGl}
          reducedMotion={caps.reducedMotion}
          triggerKey={theme}
        />
        <LatticeField isMobile={caps.isMobile} reducedMotion={caps.reducedMotion} />
      </Canvas>
    </WebGLErrorBoundary>
  );
}
