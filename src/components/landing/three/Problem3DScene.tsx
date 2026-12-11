import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { StudioEnvironment, WebGLErrorBoundary } from './StudioEnvironment';
import { useWebGLCapabilities } from './webglSupport';
import { useTheme } from '../../../context/ThemeContext';

export type ProblemKey = 'security' | 'dependency' | 'quality' | 'debt' | 'config';

const PROBLEM_COLORS: Record<ProblemKey, string> = {
  security: '#F43F5E',
  dependency: '#F59E0B',
  quality: '#2EB67D',
  debt: '#5EEAD4',
  config: '#0EA5E9',
};

const MODULE_SLOTS: Array<{ base: [number, number, number]; chaos: [number, number, number]; category: ProblemKey }> = [
  { base: [-1.8, 1.1, 0.2], chaos: [-2.3, 1.5, 0.9], category: 'security' },
  { base: [0, 1.35, 0], chaos: [0.4, 1.85, -0.7], category: 'dependency' },
  { base: [1.8, 1.1, -0.2], chaos: [2.2, 0.9, 1.1], category: 'quality' },
  { base: [-1.8, -0.1, 0], chaos: [-1.4, -0.8, -1.0], category: 'debt' },
  { base: [0, -0.1, 0.2], chaos: [-0.2, 0.2, 1.2], category: 'security' },
  { base: [1.8, -0.1, 0], chaos: [1.9, -1.1, -0.8], category: 'config' },
  { base: [-1.1, -1.3, 0.2], chaos: [-2.1, -1.5, 0.4], category: 'dependency' },
  { base: [1.1, -1.3, -0.2], chaos: [0.9, -1.7, 0.9], category: 'debt' },
  { base: [0, 0.65, -0.9], chaos: [-0.7, 1.1, -1.4], category: 'config' },
  { base: [0, -0.85, -0.9], chaos: [1.4, 0.3, -1.3], category: 'quality' },
];

const ENTANGLED_PAIRS: Array<[number, number, ProblemKey]> = [
  [0, 4, 'security'],
  [1, 6, 'dependency'],
  [2, 9, 'quality'],
  [3, 7, 'debt'],
  [5, 8, 'config'],
  [0, 2, 'security'],
  [1, 7, 'dependency'],
  [3, 4, 'debt'],
  [4, 5, 'config'],
  [2, 6, 'quality'],
  [0, 8, 'security'],
  [4, 9, 'quality'],
];

function ProblemClusterRig({
  activeCategory,
  scrollProgressRef,
  reducedMotion,
}: {
  activeCategory: ProblemKey | null;
  scrollProgressRef: React.MutableRefObject<number>;
  reducedMotion: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const meshRefs = useRef<Array<THREE.Group | null>>([]);
  const smoothProgressRef = useRef(0.35);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const targetProgress = activeCategory ? 0.95 : Math.max(0.25, scrollProgressRef.current);
    smoothProgressRef.current = THREE.MathUtils.damp(smoothProgressRef.current, targetProgress, 4, dt);
    const p = reducedMotion ? 0.85 : smoothProgressRef.current;

    if (groupRef.current && !reducedMotion) {
      groupRef.current.rotation.y += dt * (0.14 + p * 0.08);
      groupRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.4) * 0.04 * p;
    }

    MODULE_SLOTS.forEach((slot, i) => {
      const grp = meshRefs.current[i];
      if (!grp) return;
      grp.position.x = THREE.MathUtils.lerp(slot.base[0], slot.chaos[0], p);
      grp.position.y = THREE.MathUtils.lerp(slot.base[1], slot.chaos[1], p);
      grp.position.z = THREE.MathUtils.lerp(slot.base[2], slot.chaos[2], p);
      const focused = activeCategory === slot.category;
      const targetScale = focused ? 1.25 : activeCategory ? 0.85 : 1;
      grp.scale.setScalar(THREE.MathUtils.damp(grp.scale.x, targetScale, 5, dt));
    });
  });

  const activeColor = useMemo(
    () => (activeCategory ? PROBLEM_COLORS[activeCategory] : '#F59E0B'),
    [activeCategory]
  );

  return (
    <group ref={groupRef}>
      {ENTANGLED_PAIRS.map(([a, b, cat], idx) => {
        const isCatActive = !activeCategory || activeCategory === cat;
        return (
          <Line
            key={`tangle-${idx}`}
            points={[MODULE_SLOTS[a].chaos, MODULE_SLOTS[b].chaos]}
            color={isCatActive ? PROBLEM_COLORS[cat] : '#24283B'}
            lineWidth={isCatActive && activeCategory ? 1.8 : 0.95}
            transparent
            opacity={isCatActive ? (activeCategory ? 0.8 : 0.45) : 0.14}
          />
        );
      })}

      {MODULE_SLOTS.map((slot, idx) => {
        const isHighlighted = activeCategory === slot.category || (!activeCategory && idx % 2 === 0);
        const color = PROBLEM_COLORS[slot.category];
        return (
          <group
            key={idx}
            position={slot.base}
            ref={(el) => {
              meshRefs.current[idx] = el;
            }}
          >
            {/* Outer module frame */}
            <mesh>
              <boxGeometry args={[0.38, 0.38, 0.38]} />
              <meshStandardMaterial
                color="#0E1726"
                metalness={0.82}
                roughness={0.28}
              />
            </mesh>
            {/* Core diagnostic beacon */}
            <mesh>
              <octahedronGeometry args={[0.16, 0]} />
              <meshStandardMaterial
                color={isHighlighted ? color : activeColor}
                emissive={color}
                emissiveIntensity={isHighlighted ? 1.05 : 0.35}
                roughness={0.2}
                metalness={0.35}
              />
            </mesh>
            {/* Corner collar ring */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.32, 0.014, 8, 24]} />
              <meshBasicMaterial color={color} transparent opacity={isHighlighted ? 0.85 : 0.25} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function ProblemFallback({ activeCategory }: { activeCategory: ProblemKey | null }) {
  const { theme } = useTheme();
  const isLight = theme === 'light';
  return (
    <div className="w-full h-full flex items-center justify-center p-6">
      <svg viewBox="0 0 420 320" className="w-full max-w-[380px] h-auto" role="img" aria-label="Tangled repository modules diagram">
        {ENTANGLED_PAIRS.map(([a, b, cat], i) => {
          const sA = MODULE_SLOTS[a].chaos;
          const sB = MODULE_SLOTS[b].chaos;
          const x1 = 210 + sA[0] * 65;
          const y1 = 160 - sA[1] * 65;
          const x2 = 210 + sB[0] * 65;
          const y2 = 160 - sB[1] * 65;
          const active = !activeCategory || activeCategory === cat;
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={active ? PROBLEM_COLORS[cat] : (isLight ? '#CBD5E1' : '#262A3C')}
              strokeWidth={active ? 1.6 : 0.8}
              strokeOpacity={active ? 0.8 : 0.35}
            />
          );
        })}
        {MODULE_SLOTS.map((slot, i) => {
          const x = 210 + slot.chaos[0] * 65;
          const y = 160 - slot.chaos[1] * 65;
          const active = !activeCategory || activeCategory === slot.category;
          return (
            <g key={i}>
              <rect x={x - 10} y={y - 10} width="20" height="20" rx="4" fill={isLight ? '#FFFFFF' : '#10121A'} stroke={PROBLEM_COLORS[slot.category]} strokeOpacity={active ? 0.95 : 0.35} />
              <circle cx={x} cy={y} r="3.5" fill={PROBLEM_COLORS[slot.category]} fillOpacity={active ? 1 : 0.35} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function Problem3DScene({
  activeCategory,
  scrollProgressRef,
}: {
  activeCategory: ProblemKey | null;
  scrollProgressRef: React.MutableRefObject<number>;
}) {
  const caps = useWebGLCapabilities();
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const bgColor = isLight ? '#EEF2F7' : '#0B1320';

  if (!caps.supported) {
    return <ProblemFallback activeCategory={activeCategory} />;
  }

  return (
    <WebGLErrorBoundary fallback={<ProblemFallback activeCategory={activeCategory} />}>
      <Canvas
        frameloop={caps.isSoftwareGl ? 'demand' : 'always'}
        dpr={caps.isSoftwareGl ? 1 : [1, 1.5]}
        gl={{ antialias: !caps.isSoftwareGl && !caps.isMobile, alpha: true }}
        camera={{ position: [0, 0.15, 7.3], fov: 44 }}
        className="w-full h-full"
      >
        <color attach="background" args={[bgColor]} />
        <StudioEnvironment
          fogFar={16}
          fogColor={bgColor}
          isLight={isLight}
          isSoftwareGl={caps.isSoftwareGl}
          reducedMotion={caps.reducedMotion}
          triggerKey={`${activeCategory}-${theme}`}
        />
        <ProblemClusterRig
          activeCategory={activeCategory}
          scrollProgressRef={scrollProgressRef}
          reducedMotion={caps.reducedMotion}
        />
      </Canvas>
    </WebGLErrorBoundary>
  );
}
