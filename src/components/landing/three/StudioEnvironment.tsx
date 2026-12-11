import { Component, useEffect, type ReactNode } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export function SoftwareGlPacer({
  isSoftwareGl,
  reducedMotion,
  triggerKey,
}: {
  isSoftwareGl: boolean;
  reducedMotion: boolean;
  triggerKey?: unknown;
}) {
  const { gl, invalidate } = useThree();

  useEffect(() => {
    invalidate();
  }, [invalidate, triggerKey]);

  useEffect(() => {
    if (!isSoftwareGl || reducedMotion) return;

    let cancelled = false;
    let timerId = 0;

    const scheduleNext = () => {
      if (cancelled) return;
      const context = gl.getContext() as WebGL2RenderingContext;
      if (typeof context.fenceSync === 'function') {
        const sync = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0);
        context.flush();
        const poll = () => {
          if (cancelled) {
            if (sync) context.deleteSync(sync);
            return;
          }
          const state = sync ? context.getSyncParameter(sync, context.SYNC_STATUS) : context.SIGNALED;
          if (state === context.UNSIGNALED) {
            timerId = window.setTimeout(poll, 8);
          } else {
            if (sync) context.deleteSync(sync);
            timerId = window.setTimeout(() => {
              if (!cancelled) {
                invalidate();
                scheduleNext();
              }
            }, 90);
          }
        };
        timerId = window.setTimeout(poll, 8);
      } else {
        timerId = window.setTimeout(() => {
          if (!cancelled) {
            invalidate();
            scheduleNext();
          }
        }, 100);
      }
    };

    invalidate();
    scheduleNext();

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [gl, invalidate, isSoftwareGl, reducedMotion]);

  return null;
}

export function StudioEnvironment({
  fogFar = 22,
  fogColor = '#070C14',
  isLight = false,
  isSoftwareGl = false,
  reducedMotion = false,
  triggerKey,
}: {
  fogFar?: number;
  fogColor?: string;
  isLight?: boolean;
  isSoftwareGl?: boolean;
  reducedMotion?: boolean;
  triggerKey?: unknown;
}) {
  const { gl, scene } = useThree();

  useEffect(() => {
    gl.outputColorSpace = THREE.SRGBColorSpace;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = isLight ? 1.05 : 1.15;

    const pmremGenerator = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const renderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    const prevEnv = scene.environment;
    scene.environment = renderTarget.texture;
    scene.fog = new THREE.Fog(fogColor, 8, fogFar);

    return () => {
      scene.environment = prevEnv;
      scene.fog = null;
      renderTarget.dispose();
      roomEnv.dispose();
      pmremGenerator.dispose();
    };
  }, [gl, scene, fogFar, fogColor, isLight]);

  return (
    <>
      <SoftwareGlPacer
        isSoftwareGl={isSoftwareGl}
        reducedMotion={reducedMotion}
        triggerKey={`${String(triggerKey)}-${fogColor}`}
      />
      <hemisphereLight args={[isLight ? '#E2ECF5' : '#94A3B8', isLight ? '#CBD5E1' : '#070C14', isLight ? 0.95 : 0.65]} />
      <directionalLight position={[6, 8, 5]} intensity={isLight ? 1.55 : 1.4} color="#F4F7FA" />
      <pointLight position={[-5, 3, 4]} intensity={1.8} distance={16} color={isLight ? '#165B43' : '#2EB67D'} />
      <pointLight position={[5, -2, 3]} intensity={1.4} distance={15} color={isLight ? '#0F766E' : '#5EEAD4'} />
    </>
  );
}

interface BoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface BoundaryState {
  hasError: boolean;
}

export class WebGLErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    // Graceful fallback handled by state
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}
