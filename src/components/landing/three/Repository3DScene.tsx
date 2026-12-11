import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { StudioEnvironment, WebGLErrorBoundary } from './StudioEnvironment';
import { useWebGLCapabilities } from './webglSupport';
import { useTheme } from '../../../context/ThemeContext';

export interface RepoModuleNode {
  id: string;
  label: string;
  layer: string;
  status: 'healthy' | 'warning' | 'resolved';
  position: [number, number, number];
  summary: string;
  dependencies: string[];
  findingNote: string;
}

export const REPO_MODULES: RepoModuleNode[] = [
  {
    id: 'api-routes',
    label: 'api/routes.ts',
    layer: 'Edge API',
    status: 'healthy',
    position: [-2.4, 1.35, 0.7],
    summary: 'Validates incoming HTTP parameters, enforces role checks, and guards external endpoints.',
    dependencies: ['auth-session', 'db-orders', 'github-pr'],
    findingNote: 'Rate limits and input allowlists verified across workspace endpoints.',
  },
  {
    id: 'auth-session',
    label: 'auth/session.ts',
    layer: 'Identity',
    status: 'resolved',
    position: [-1.15, 2.05, -0.85],
    summary: 'HMAC-signed session verification paired with per-user scrypt password hashing.',
    dependencies: ['config-env', 'api-routes'],
    findingNote: 'Hardcoded fallback secret flagged during scan and replaced with runtime key derivation.',
  },
  {
    id: 'db-orders',
    label: 'db/orders.ts',
    layer: 'Persistence',
    status: 'warning',
    position: [2.25, 1.15, 0.85],
    summary: 'Transactional Drizzle ORM data layer handling order lookups and state updates.',
    dependencies: ['api-routes', 'ai-doctor'],
    findingNote: 'SQL string interpolation detected on line 42; parameterized patch staged for review.',
  },
  {
    id: 'scanner-ast',
    label: 'scanner/ast.ts',
    layer: 'Analysis',
    status: 'healthy',
    position: [1.55, 2.0, -1.1],
    summary: 'Deterministic rule engine inspecting secrets, complexity hotspots, and unsafe sinks.',
    dependencies: ['deps-osv', 'ai-doctor'],
    findingNote: 'Zero unhandled parser exceptions across 142 indexed source modules.',
  },
  {
    id: 'ai-doctor',
    label: 'ai/doctor.ts',
    layer: 'Intelligence',
    status: 'healthy',
    position: [2.55, -0.95, -0.45],
    summary: 'Synthesizes root-cause explanations and targeted diffs grounded in scanner evidence.',
    dependencies: ['scanner-ast', 'db-orders', 'github-pr'],
    findingNote: 'Untrusted source blocks isolated behind strict prompt boundaries.',
  },
  {
    id: 'deps-osv',
    label: 'deps/osv.ts',
    layer: 'Supply Chain',
    status: 'healthy',
    position: [0.95, -1.95, 1.05],
    summary: 'Queries OSV vulnerability advisories for lockfile dependencies and transitive packages.',
    dependencies: ['scanner-ast', 'config-env'],
    findingNote: 'Advisory check completed with constraint upgrade path ready.',
  },
  {
    id: 'github-pr',
    label: 'github/pr.ts',
    layer: 'Remediation',
    status: 'healthy',
    position: [-1.45, -1.75, 1.1],
    summary: 'Opens human-approved branches and pull requests only after explicit verification passes.',
    dependencies: ['api-routes', 'ai-doctor'],
    findingNote: 'Write access gated strictly behind explicit engineer patch approval.',
  },
  {
    id: 'config-env',
    label: 'config/env.ts',
    layer: 'Vault',
    status: 'healthy',
    position: [-2.65, -0.65, -0.9],
    summary: 'AES-256-GCM encryption wrapper keeping provider keys and tokens server-side.',
    dependencies: ['auth-session', 'deps-osv'],
    findingNote: 'Credential redaction active prior to log emission or AI prompt assembly.',
  },
];

export const REPO_EDGES: Array<[number, number]> = [
  [0, 1],
  [0, 2],
  [0, 6],
  [1, 7],
  [2, 4],
  [3, 4],
  [3, 5],
  [4, 6],
  [5, 7],
  [0, 3],
  [2, 5],
  [1, 3],
];

// Reusable math temporaries at module scope (zero GC in useFrame)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vPos = new THREE.Vector3();
const _dummy = new THREE.Object3D();

interface SceneContentProps {
  selectedId: string | null;
  hoveredId: string | null;
  onSelect: (id: string | null) => void;
  onHover: (id: string | null) => void;
  scanTriggerCount: number;
  scrollProgressRef: React.MutableRefObject<number>;
  isMobile: boolean;
  isLight: boolean;
  reducedMotion: boolean;
  onPhaseChange?: (phase: 'assembling' | 'scanning' | 'diagnosing' | 'healthy') => void;
}

function LivingRepositoryRig({
  selectedId,
  hoveredId,
  onSelect,
  onHover,
  scanTriggerCount,
  scrollProgressRef,
  isMobile,
  isLight,
  reducedMotion,
  onPhaseChange,
}: SceneContentProps) {
  const { camera, pointer } = useThree();
  const rootGroupRef = useRef<THREE.Group>(null);
  const coreRingARef = useRef<THREE.Mesh>(null);
  const coreRingBRef = useRef<THREE.Mesh>(null);
  const scanRingRef = useRef<THREE.Mesh>(null);
  const particleMeshRef = useRef<THREE.InstancedMesh>(null);
  const nodeGroupRefs = useRef<Array<THREE.Group | null>>([]);
  const elapsedRef = useRef(0);
  const lastPhaseRef = useRef<string>('');
  const lastScanTriggerRef = useRef(scanTriggerCount);

  const activeId = hoveredId || selectedId;
  const activeModule = useMemo(
    () => REPO_MODULES.find((m) => m.id === activeId) || null,
    [activeId]
  );

  const connectedIndices = useMemo(() => {
    if (!activeId) return new Set<number>();
    const idx = REPO_MODULES.findIndex((m) => m.id === activeId);
    if (idx < 0) return new Set<number>();
    const set = new Set<number>([idx]);
    REPO_EDGES.forEach(([a, b]) => {
      if (a === idx) set.add(b);
      if (b === idx) set.add(a);
    });
    return set;
  }, [activeId]);

  const particleCount = isMobile ? 12 : 24;
  const particleOffsets = useMemo(
    () =>
      Array.from({ length: particleCount }, (_, i) => ({
        edgeIndex: i % REPO_EDGES.length,
        offset: (i / particleCount) % 1,
        speed: 0.22 + (i % 5) * 0.045,
      })),
    [particleCount]
  );

  useEffect(() => {
    if (scanTriggerCount !== lastScanTriggerRef.current) {
      lastScanTriggerRef.current = scanTriggerCount;
      elapsedRef.current = 1.1; // Jump right to scan-wave sweep
    }
  }, [scanTriggerCount]);

  useEffect(() => {
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    elapsedRef.current += dt;
    const t = reducedMotion ? 10 : elapsedRef.current;

    // Determine lifecycle phase for subtle UI readout
    let phase: 'assembling' | 'scanning' | 'diagnosing' | 'healthy' = 'healthy';
    if (t < 1.15) phase = 'assembling';
    else if (t < 2.65) phase = 'scanning';
    else if (t < 4.1) phase = 'diagnosing';

    if (lastPhaseRef.current !== phase) {
      lastPhaseRef.current = phase;
      onPhaseChange?.(phase);
    }

    // Offset right on desktop so left editorial column sits cleanly over dark negative space
    const targetOffsetX = isMobile ? 0 : 2.25;
    const targetOffsetY = isMobile ? -0.35 : 0.08;
    const scrollShift = scrollProgressRef.current;

    // Smooth camera parallax + scroll elevation
    const targetCamX = pointer.x * 0.48;
    const targetCamY = 0.35 + pointer.y * 0.32 + scrollShift * 1.25;
    const targetCamZ = (isMobile ? 10.6 : 8.2) - scrollShift * 0.7;

    camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 3.2, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 3.2, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 3.2, dt);
    camera.lookAt(isMobile ? 0 : 1.05, 0, 0);

    if (rootGroupRef.current) {
      rootGroupRef.current.position.x = THREE.MathUtils.damp(
        rootGroupRef.current.position.x,
        targetOffsetX,
        4,
        dt
      );
      rootGroupRef.current.position.y = THREE.MathUtils.damp(
        rootGroupRef.current.position.y,
        targetOffsetY,
        4,
        dt
      );
      if (!reducedMotion) {
        rootGroupRef.current.rotation.y += dt * 0.11;
      }
      rootGroupRef.current.rotation.x = THREE.MathUtils.damp(
        rootGroupRef.current.rotation.x,
        -pointer.y * 0.08 + scrollShift * 0.18,
        3.5,
        dt
      );
    }

    if (coreRingARef.current && !reducedMotion) {
      coreRingARef.current.rotation.z += dt * 0.32;
    }
    if (coreRingBRef.current && !reducedMotion) {
      coreRingBRef.current.rotation.x -= dt * 0.24;
    }

    // Scan wave sweep during t in [1.1, 2.9]
    if (scanRingRef.current) {
      const scanProgress = THREE.MathUtils.clamp((t - 1.1) / 1.8, 0, 1);
      const scanningNow = t >= 1.1 && t <= 2.9 && !reducedMotion;
      scanRingRef.current.visible = scanningNow;
      if (scanningNow) {
        scanRingRef.current.position.y = THREE.MathUtils.lerp(-2.5, 2.5, scanProgress);
        const pulseScale = 1 + Math.sin(scanProgress * Math.PI) * 0.22;
        scanRingRef.current.scale.set(pulseScale, pulseScale, 1);
      }
    }

    // Assembly scale-in & subtle breathing on module nodes
    REPO_MODULES.forEach((mod, i) => {
      const grp = nodeGroupRefs.current[i];
      if (!grp) return;
      const appearAt = i * 0.11;
      const appearProgress = reducedMotion ? 1 : THREE.MathUtils.clamp((t - appearAt) / 0.65, 0, 1);
      const isHighlighted = connectedIndices.has(i);
      const targetScale =
        appearProgress * (activeId ? (mod.id === activeId ? 1.24 : isHighlighted ? 1.08 : 0.88) : 1);
      grp.scale.x = THREE.MathUtils.damp(grp.scale.x, targetScale, 6, dt);
      grp.scale.y = grp.scale.x;
      grp.scale.z = grp.scale.x;
      if (!reducedMotion) {
        grp.position.y = mod.position[1] + Math.sin(t * 1.15 + i * 0.9) * 0.08;
      }
    });

    // Update instanced traveling particles along dependency edges
    if (particleMeshRef.current) {
      const showParticles = reducedMotion || t > 1.0;
      for (let i = 0; i < particleCount; i++) {
        const meta = particleOffsets[i];
        const [aIdx, bIdx] = REPO_EDGES[meta.edgeIndex];
        const modA = REPO_MODULES[aIdx];
        const modB = REPO_MODULES[bIdx];
        _vA.set(modA.position[0], modA.position[1], modA.position[2]);
        _vB.set(modB.position[0], modB.position[1], modB.position[2]);
        const frac = (meta.offset + t * meta.speed) % 1;
        _vPos.lerpVectors(_vA, _vB, frac);

        const edgeIsActive =
          !activeId || (connectedIndices.has(aIdx) && connectedIndices.has(bIdx));
        const s = showParticles ? (edgeIsActive ? 0.042 : 0.018) : 0.0001;
        _dummy.position.copy(_vPos);
        _dummy.scale.set(s, s, s);
        _dummy.updateMatrix();
        particleMeshRef.current.setMatrixAt(i, _dummy.matrix);
      }
      particleMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group ref={rootGroupRef}>
      {/* Central Composite Repository Core (5-part architectural assembly) */}
      <group>
        {/* Inner brushed dark navy icosahedron core */}
        <mesh>
          <icosahedronGeometry args={[0.72, 1]} />
          <meshStandardMaterial
            color="#0B1320"
            metalness={0.88}
            roughness={0.22}
            emissive="#165B43"
            emissiveIntensity={0.42}
          />
        </mesh>

        {/* Outer geodesic lattice cage */}
        <mesh>
          <octahedronGeometry args={[1.04, 1]} />
          <meshStandardMaterial
            color="#2EB67D"
            wireframe
            metalness={0.6}
            roughness={0.3}
            emissive="#1E7A5A"
            emissiveIntensity={0.45}
          />
        </mesh>

        {/* Equatorial precision gimbal ring */}
        <mesh ref={coreRingARef} rotation={[Math.PI / 2.6, 0.25, 0]}>
          <torusGeometry args={[1.38, 0.022, 12, 64]} />
          <meshStandardMaterial
            color="#5EEAD4"
            metalness={0.9}
            roughness={0.18}
            emissive="#2DD4BF"
            emissiveIntensity={0.48}
          />
        </mesh>

        {/* Orthogonal telemetry gimbal ring */}
        <mesh ref={coreRingBRef} rotation={[0.45, Math.PI / 3, 0]}>
          <torusGeometry args={[1.65, 0.016, 10, 64]} />
          <meshStandardMaterial
            color="#34D399"
            metalness={0.85}
            roughness={0.24}
            emissive="#1E7A5A"
            emissiveIntensity={0.38}
          />
        </mesh>

        {/* Axial telemetry spindle */}
        <mesh>
          <cylinderGeometry args={[0.04, 0.04, 2.3, 12]} />
          <meshStandardMaterial color="#5EEAD4" metalness={0.7} roughness={0.2} emissive="#2DD4BF" emissiveIntensity={0.45} />
        </mesh>
      </group>

      {/* Animated Scan Wave Plane Ring */}
      <mesh ref={scanRingRef} rotation={[Math.PI / 2, 0, 0]} visible={false}>
        <torusGeometry args={[3.15, 0.028, 12, 72]} />
        <meshBasicMaterial color="#34D399" transparent opacity={0.78} />
      </mesh>

      {/* Dependency Edge Connections (Core + Inter-Module) */}
      {REPO_MODULES.map((mod, idx) => {
        const isHighlighted = !activeId || connectedIndices.has(idx);
        return (
          <Line
            key={`core-link-${mod.id}`}
            points={[
              [0, 0, 0],
              mod.position,
            ]}
            color={isHighlighted ? (isLight ? '#0F766E' : '#5EEAD4') : (isLight ? '#CBD5E1' : '#1E293B')}
            lineWidth={isHighlighted && activeId ? 1.5 : 0.85}
            transparent
            opacity={isHighlighted ? (isLight ? 0.52 : 0.36) : 0.14}
          />
        );
      })}

      {REPO_EDGES.map(([aIdx, bIdx], idx) => {
        const modA = REPO_MODULES[aIdx];
        const modB = REPO_MODULES[bIdx];
        const edgeFocused =
          activeModule &&
          (modA.id === activeModule.id || modB.id === activeModule.id);
        const dimEdge = Boolean(activeId && !edgeFocused);

        return (
          <Line
            key={`edge-${idx}`}
            points={[modA.position, modB.position]}
            color={edgeFocused ? (isLight ? '#0F766E' : '#5EEAD4') : (isLight ? '#165B43' : '#2EB67D')}
            lineWidth={edgeFocused ? 2.1 : 1.05}
            transparent
            opacity={edgeFocused ? 0.9 : dimEdge ? 0.14 : isLight ? 0.45 : 0.42}
          />
        );
      })}

      {/* Instanced Data Particles */}
      <instancedMesh
        ref={particleMeshRef}
        args={[undefined, undefined, particleCount]}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 8, 8]} />
        <meshBasicMaterial color="#5EEAD4" />
      </instancedMesh>

      {/* 8 Interactive Composite Module Nodes */}
      {REPO_MODULES.map((mod, idx) => {
        const isSelected = selectedId === mod.id;
        const isHovered = hoveredId === mod.id;
        const isConnected = connectedIndices.has(idx);
        const isDiagnosing = lastPhaseRef.current === 'diagnosing' && mod.status !== 'healthy';

        const coreColor =
          isDiagnosing || (mod.status === 'warning' && isSelected)
            ? '#F59E0B'
            : mod.status === 'resolved'
            ? '#5EEAD4'
            : isSelected || isHovered
            ? '#5EEAD4'
            : '#2EB67D';

        return (
          <group
            key={mod.id}
            position={mod.position}
            ref={(el) => {
              nodeGroupRefs.current[idx] = el;
            }}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(selectedId === mod.id ? null : mod.id);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'pointer';
              onHover(mod.id);
            }}
            onPointerOut={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'auto';
              onHover(null);
            }}
          >
            {/* Outer brushed metallic hexagonal bezel */}
            <mesh rotation={[Math.PI / 4, 0, 0]}>
              <cylinderGeometry args={[0.24, 0.24, 0.14, 6]} />
              <meshStandardMaterial
                color={isSelected || isHovered ? '#1B2A42' : '#0E1726'}
                metalness={0.85}
                roughness={0.22}
              />
            </mesh>

            {/* Inner glowing crystalline module core */}
            <mesh>
              <octahedronGeometry args={[0.16, 0]} />
              <meshStandardMaterial
                color={coreColor}
                emissive={coreColor}
                emissiveIntensity={isSelected || isHovered || isConnected ? 1.15 : 0.55}
                metalness={0.3}
                roughness={0.18}
              />
            </mesh>

            {/* Precision collar ring */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.31, 0.015, 8, 28]} />
              <meshStandardMaterial
                color={isSelected || isHovered ? '#5EEAD4' : '#34D399'}
                emissive={isSelected || isHovered ? '#2DD4BF' : '#1E7A5A'}
                emissiveIntensity={isSelected || isHovered ? 0.9 : 0.28}
                metalness={0.75}
                roughness={0.25}
                transparent
                opacity={isSelected || isHovered || isConnected ? 0.95 : 0.45}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

export function RepositoryFallbackVisual({
  selectedId,
  onSelect,
}: {
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}) {
  const { theme } = useTheme();
  const isLight = theme === 'light';
  return (
    <div className="relative w-full h-full flex items-center justify-center p-6">
      <svg
        viewBox="0 0 640 480"
        className="w-full max-w-[600px] h-auto"
        role="img"
        aria-label="Interactive architectural map of connected repository modules"
      >
        <defs>
          <radialGradient id="repoCoreGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={isLight ? '#165B43' : '#2EB67D'} stopOpacity={isLight ? '0.18' : '0.3'} />
            <stop offset="65%" stopColor={isLight ? '#0F766E' : '#5EEAD4'} stopOpacity="0.08" />
            <stop offset="100%" stopColor={isLight ? '#F5F7FA' : '#070C14'} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="320" cy="240" r="190" fill="url(#repoCoreGlow)" />
        <circle cx="320" cy="240" r="145" fill="none" stroke={isLight ? 'rgba(22,91,67,0.22)' : 'rgba(52,211,153,0.18)'} strokeDasharray="4 6" />
        <circle cx="320" cy="240" r="95" fill="none" stroke={isLight ? 'rgba(15,118,110,0.24)' : 'rgba(94,234,212,0.2)'} />
        {REPO_MODULES.map((m, idx) => {
          const angle = (idx / REPO_MODULES.length) * Math.PI * 2 - Math.PI / 2;
          const x = 320 + Math.cos(angle) * 165;
          const y = 240 + Math.sin(angle) * 135;
          const active = selectedId === m.id;
          return (
            <g key={m.id} onClick={() => onSelect(active ? null : m.id)} style={{ cursor: 'pointer' }}>
              <line x1="320" y1="240" x2={x} y2={y} stroke={active ? (isLight ? '#0F766E' : '#5EEAD4') : (isLight ? 'rgba(22,91,67,0.45)' : 'rgba(46,182,125,0.42)')} strokeWidth={active ? 2 : 1.1} />
              <circle cx={x} cy={y} r={active ? 16 : 12} fill={isLight ? '#FFFFFF' : '#0F1828'} stroke={active ? (isLight ? '#0F766E' : '#5EEAD4') : (isLight ? '#165B43' : '#2EB67D')} strokeWidth="2" />
              <circle cx={x} cy={y} r="4" fill={m.status === 'warning' ? '#F59E0B' : (isLight ? '#0F766E' : '#5EEAD4')} />
              <text
                x={x}
                y={y + 28}
                textAnchor="middle"
                fill={active ? (isLight ? '#0B1320' : '#F4F7FA') : (isLight ? '#475569' : '#8A99AD')}
                fontSize="11"
                fontFamily="JetBrains Mono, monospace"
              >
                {m.label}
              </text>
            </g>
          );
        })}
        <polygon points="320,204 352,222 352,258 320,276 288,258 288,222" fill={isLight ? '#FFFFFF' : '#0F1828'} stroke={isLight ? '#0F766E' : '#5EEAD4'} strokeWidth="1.8" />
        <text x="320" y="244" textAnchor="middle" fill={isLight ? '#0B1320' : '#F4F7FA'} fontSize="11" fontFamily="JetBrains Mono, monospace">
          CORE
        </text>
      </svg>
    </div>
  );
}

interface Repository3DSceneProps {
  selectedId: string | null;
  hoveredId: string | null;
  onSelect: (id: string | null) => void;
  onHover: (id: string | null) => void;
  scanTriggerCount: number;
  scrollProgressRef: React.MutableRefObject<number>;
  onPhaseChange?: (phase: 'assembling' | 'scanning' | 'diagnosing' | 'healthy') => void;
}

export function Repository3DScene({
  selectedId,
  hoveredId,
  onSelect,
  onHover,
  scanTriggerCount,
  scrollProgressRef,
  onPhaseChange,
}: Repository3DSceneProps) {
  const caps = useWebGLCapabilities();
  const { theme } = useTheme();
  const isLight = theme === 'light';
  const bgColor = isLight ? '#F5F7FA' : '#070C14';

  if (!caps.supported) {
    return <RepositoryFallbackVisual selectedId={selectedId} onSelect={onSelect} />;
  }

  return (
    <WebGLErrorBoundary fallback={<RepositoryFallbackVisual selectedId={selectedId} onSelect={onSelect} />}>
      <Canvas
        frameloop={caps.isSoftwareGl ? 'demand' : 'always'}
        dpr={caps.isSoftwareGl ? 1 : [1, 1.75]}
        gl={{
          antialias: !caps.isSoftwareGl && !caps.isMobile,
          powerPreference: 'high-performance',
          alpha: true,
        }}
        camera={{ position: [0, 0.4, caps.isMobile ? 9.4 : 7.8], fov: 44 }}
        onPointerMissed={() => onSelect(null)}
        className="w-full h-full"
      >
        <color attach="background" args={[bgColor]} />
        <StudioEnvironment
          fogFar={20}
          fogColor={bgColor}
          isLight={isLight}
          isSoftwareGl={caps.isSoftwareGl}
          reducedMotion={caps.reducedMotion}
          triggerKey={`${selectedId}-${hoveredId}-${scanTriggerCount}-${theme}`}
        />
        <LivingRepositoryRig
          selectedId={selectedId}
          hoveredId={hoveredId}
          onSelect={onSelect}
          onHover={onHover}
          scanTriggerCount={scanTriggerCount}
          scrollProgressRef={scrollProgressRef}
          isMobile={caps.isMobile}
          isLight={isLight}
          reducedMotion={caps.reducedMotion}
          onPhaseChange={onPhaseChange}
        />
      </Canvas>
    </WebGLErrorBoundary>
  );
}
