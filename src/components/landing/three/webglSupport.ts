import { useEffect, useState } from 'react';

export interface WebGLCapabilities {
  checked: boolean;
  supported: boolean;
  isSoftwareGl: boolean;
  isMobile: boolean;
  reducedMotion: boolean;
}

let cachedProbe: { supported: boolean; isSoftwareGl: boolean } | null = null;

export function probeWebGL(): { supported: boolean; isSoftwareGl: boolean } {
  if (cachedProbe) return cachedProbe;
  if (typeof document === 'undefined') {
    return { supported: false, isSoftwareGl: true };
  }

  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) as WebGLRenderingContext | null);

    if (!gl) {
      cachedProbe = { supported: false, isSoftwareGl: true };
      return cachedProbe;
    }

    let rendererName = '';
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      rendererName = String(gl.getParameter(param) || '');
    } catch {
      rendererName = '';
    }

    try {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      // ignore context cleanup errors
    }

    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererName);
    cachedProbe = { supported: true, isSoftwareGl };
    return cachedProbe;
  } catch {
    cachedProbe = { supported: false, isSoftwareGl: true };
    return cachedProbe;
  }
}

export function useWebGLCapabilities(): WebGLCapabilities {
  const [caps, setCaps] = useState<WebGLCapabilities>(() => {
    if (typeof window === 'undefined') {
      return {
        checked: false,
        supported: true,
        isSoftwareGl: false,
        isMobile: false,
        reducedMotion: false,
      };
    }
    const probe = probeWebGL();
    return {
      checked: true,
      supported: probe.supported,
      isSoftwareGl: probe.isSoftwareGl,
      isMobile: window.innerWidth < 768,
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    };
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const probe = probeWebGL();
    const motionMedia = window.matchMedia('(prefers-reduced-motion: reduce)');

    const update = () => {
      setCaps({
        checked: true,
        supported: probe.supported,
        isSoftwareGl: probe.isSoftwareGl,
        isMobile: window.innerWidth < 768,
        reducedMotion: motionMedia.matches,
      });
    };

    update();
    window.addEventListener('resize', update, { passive: true });
    motionMedia.addEventListener('change', update);
    return () => {
      window.removeEventListener('resize', update);
      motionMedia.removeEventListener('change', update);
    };
  }, []);

  return caps;
}
