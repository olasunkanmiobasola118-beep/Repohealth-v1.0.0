import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

gsap.registerPlugin(ScrollTrigger);

type ModalKey = 'security' | 'docs' | null;

interface LensWord {
  el: HTMLSpanElement;
  scale: number;
  lift: number;
  touched: boolean;
}

interface LensGroup {
  el: HTMLElement;
  maxScale: number;
  words: LensWord[];
  restorers: Array<() => void>;
}

const MODAL_TITLES: Record<Exclude<ModalKey, null>, string> = {
  security: 'Security & Zero Source Retention',
  docs: 'Documentation Quickstart',
};

function BrandEmblemSvg({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 120 100" fill="none" aria-hidden="true">
      <path className="logo-stroke-frame" d="M 30 31 L 11 50 L 30 69" strokeWidth="9.5" strokeLinecap="butt" strokeLinejoin="miter" />
      <path className="logo-stroke-frame" d="M 90 31 L 109 50 L 90 69" strokeWidth="9.5" strokeLinecap="butt" strokeLinejoin="miter" />
      <path className="logo-stroke-frame" d="M 39 42 L 39 28 L 60 15 L 81 28 L 81 42" strokeWidth="9.5" strokeLinecap="butt" strokeLinejoin="miter" />
      <path className="logo-stroke-frame" d="M 39 58 L 39 72 L 60 85 L 81 72 L 81 58" strokeWidth="9.5" strokeLinecap="butt" strokeLinejoin="miter" />
      <path className="logo-stroke-check" d="M 42 48 L 60 65 L 78 48" strokeWidth="9.5" strokeLinecap="butt" strokeLinejoin="miter" />
    </svg>
  );
}

function CornerTickSvg({ position }: { position: 'tl' | 'tr' | 'bl' | 'br' }) {
  return (
    <svg className={`corner-tick ${position}`} viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
      <path d="M6.5 0v13M0 6.5h13" />
    </svg>
  );
}

function prepareOpticalElement(el: HTMLElement): LensGroup | null {
  if (el.dataset.lensPrepared === 'true') return null;

  const maxScale = parseFloat(el.getAttribute('data-text-lens') || '') || 1.1;
  const rawText = (el.textContent || '').replace(/\s+/g, ' ').trim();
  const hadAriaLabel = el.hasAttribute('aria-label');
  if (rawText && !hadAriaLabel) {
    el.setAttribute('aria-label', rawText);
  }

  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
  const textNodes: Text[] = [];
  let currentNode = walker.nextNode();
  while (currentNode) {
    if (currentNode.nodeValue && currentNode.nodeValue.trim().length > 0) {
      textNodes.push(currentNode as Text);
    }
    currentNode = walker.nextNode();
  }

  const words: LensWord[] = [];
  const restorers: Array<() => void> = [];

  textNodes.forEach((node) => {
    const parent = node.parentNode;
    if (!parent) return;

    const originalValue = node.nodeValue || '';
    const tokens = originalValue.split(/(\s+)/);
    const frag = document.createDocumentFragment();
    const insertedNodes: Node[] = [];

    tokens.forEach((token) => {
      if (!token) return;
      if (/^\s+$/.test(token)) {
        const spaceNode = document.createTextNode(' ');
        frag.appendChild(spaceNode);
        insertedNodes.push(spaceNode);
      } else {
        const span = document.createElement('span');
        span.className = 'lens-word';
        span.setAttribute('aria-hidden', 'true');
        span.textContent = token;
        frag.appendChild(span);
        insertedNodes.push(span);
        words.push({
          el: span,
          scale: 1,
          lift: 0,
          touched: false,
        });
      }
    });

    parent.replaceChild(frag, node);

    restorers.push(() => {
      if (!parent.isConnected || insertedNodes.length === 0) return;
      const first = insertedNodes[0];
      if (first.parentNode === parent) {
        parent.insertBefore(document.createTextNode(originalValue), first);
      }
      insertedNodes.forEach((inserted) => {
        if (inserted.parentNode === parent) {
          parent.removeChild(inserted);
        }
      });
    });
  });

  el.dataset.lensPrepared = 'true';

  if (words.length === 0) {
    delete el.dataset.lensPrepared;
    if (!hadAriaLabel) el.removeAttribute('aria-label');
    return null;
  }

  return {
    el,
    maxScale,
    words,
    restorers: [
      ...restorers,
      () => {
        delete el.dataset.lensPrepared;
        if (!hadAriaLabel) el.removeAttribute('aria-label');
      },
    ],
  };
}

export function LandingPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const rootRef = useRef<HTMLDivElement>(null);
  const mouseTrackerRef = useRef<HTMLDivElement>(null);
  const focusFrameRef = useRef<HTMLDivElement>(null);
  const modalBodyRef = useRef<HTMLDivElement>(null);
  const modalLensGroupsRef = useRef<LensGroup[]>([]);
  const scheduleLensUpdateRef = useRef<() => void>(() => {});
  const releaseFocusRef = useRef<() => void>(() => {});

  const [isScrolled, setIsScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<ModalKey>(null);

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
  }, []);

  const closeModal = useCallback(() => {
    releaseFocusRef.current();
    setActiveModal(null);
  }, []);

  const openModal = useCallback(
    (key: Exclude<ModalKey, null>) => {
      closeDrawer();
      releaseFocusRef.current();
      setActiveModal(key);
    },
    [closeDrawer]
  );

  const handleGetStarted = useCallback(() => {
    closeDrawer();
    releaseFocusRef.current();
    setActiveModal(null);
    navigate(isAuthenticated ? '/app/dashboard' : '/register');
  }, [closeDrawer, isAuthenticated, navigate]);

  const handleSignIn = useCallback(() => {
    closeDrawer();
    releaseFocusRef.current();
    setActiveModal(null);
    navigate(isAuthenticated ? '/app/dashboard' : '/login');
  }, [closeDrawer, isAuthenticated, navigate]);

  // Navbar scroll state
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Escape key closes open modal
  useEffect(() => {
    if (!activeModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeModal();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [activeModal, closeModal]);

  // GSAP entrance & ScrollTrigger animations
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      const heroTl = gsap.timeline({ defaults: { ease: 'power3.out' } });

      heroTl
        .from('.hero-word', { y: 20, opacity: 0, duration: 0.58, stagger: 0.08, clearProps: 'transform,opacity' })
        .from('.hero-desc', { y: 14, opacity: 0, duration: 0.55, clearProps: 'transform,opacity' }, '-=0.3')
        .from('.hero-ctas', { y: 14, opacity: 0, duration: 0.52, clearProps: 'transform,opacity' }, '-=0.3')
        .from('.hero-caption', { y: 10, opacity: 0, duration: 0.45, clearProps: 'transform,opacity' }, '-=0.3')
        .from('.pillar-cell', { y: 10, opacity: 0, duration: 0.45, stagger: 0.07, clearProps: 'transform,opacity' }, '-=0.25');

      gsap.from('.features-header', {
        scrollTrigger: { trigger: '#features', start: 'top 82%', once: true },
        y: 16,
        opacity: 0,
        duration: 0.55,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      gsap.from('.feature-card', {
        scrollTrigger: { trigger: '#features', start: 'top 76%', once: true },
        y: 20,
        opacity: 0,
        duration: 0.6,
        stagger: 0.12,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      const hiwTl = gsap.timeline({
        scrollTrigger: { trigger: '#how-it-works', start: 'top 78%', once: true },
      });

      hiwTl
        .from('.hiw-header', { y: 16, opacity: 0, duration: 0.55, ease: 'power3.out', clearProps: 'transform,opacity' })
        .to('#hiw-progress-line', { scaleX: 1, duration: 0.85, ease: 'power2.inOut' }, '-=0.2')
        .from('.hiw-step', { y: 18, opacity: 0, duration: 0.58, stagger: 0.14, ease: 'power3.out', clearProps: 'transform,opacity' }, '-=0.65');

      gsap.from('.final-cta-box', {
        scrollTrigger: { trigger: '.final-cta-box', start: 'top 90%', once: true },
        y: 18,
        opacity: 0,
        duration: 0.6,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      ScrollTrigger.refresh();
    }, root);

    return () => {
      ctx.revert();
    };
  }, []);

  // Optical Text Lens, Mouse Tracker, Precision Focus Frame & Surface Spotlight
  useEffect(() => {
    const root = rootRef.current;
    const mouseTracker = mouseTrackerRef.current;
    const focusFrame = focusFrameRef.current;
    if (!root) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (prefersReducedMotion || !isFinePointer) return;

    const baseLensGroups: LensGroup[] = [];
    root.querySelectorAll<HTMLElement>('[data-text-lens]').forEach((el) => {
      if (modalBodyRef.current?.contains(el)) return;
      const group = prepareOpticalElement(el);
      if (group) baseLensGroups.push(group);
    });

    let latestPointerX = -9999;
    let latestPointerY = -9999;
    let lensRafId: number | null = null;
    let activeFocusTarget: Element | null = null;
    let isKeyboardFocused = false;
    let trackerInitialized = false;

    const updateOpticalTextLens = () => {
      lensRafId = null;
      const LENS_RADIUS = 108;
      const allGroups = [...baseLensGroups, ...modalLensGroupsRef.current];

      for (let i = 0; i < allGroups.length; i++) {
        const group = allGroups[i];
        const rect = group.el.getBoundingClientRect();

        const isNearGroup =
          latestPointerX >= rect.left - LENS_RADIUS &&
          latestPointerX <= rect.right + LENS_RADIUS &&
          latestPointerY >= rect.top - LENS_RADIUS &&
          latestPointerY <= rect.bottom + LENS_RADIUS;

        for (let j = 0; j < group.words.length; j++) {
          const word = group.words[j];
          let targetScale = 1;
          let targetLift = 0;
          let isTouched = false;

          if (isNearGroup) {
            const wRect = word.el.getBoundingClientRect();
            const cx = wRect.left + wRect.width * 0.5;
            const cy = wRect.top + wRect.height * 0.5;
            const dx = latestPointerX - cx;
            const dy = latestPointerY - cy;
            const dist = Math.hypot(dx, dy);

            if (dist < LENS_RADIUS) {
              const norm = 1 - dist / LENS_RADIUS;
              const ease = 0.5 - 0.5 * Math.cos(norm * Math.PI);
              targetScale = 1 + (group.maxScale - 1) * ease;
              targetLift = -1.5 * ease;
              isTouched = ease > 0.35;
            }
          }

          if (Math.abs(word.scale - targetScale) > 0.0015 || Math.abs(word.lift - targetLift) > 0.02) {
            word.scale = targetScale;
            word.lift = targetLift;
            if (targetScale === 1 && targetLift === 0) {
              word.el.style.transform = '';
            } else {
              word.el.style.transform = `translate3d(0, ${targetLift.toFixed(2)}px, 0) scale(${targetScale.toFixed(3)})`;
            }
          }

          if (word.touched !== isTouched) {
            word.touched = isTouched;
            word.el.classList.toggle('is-touched', isTouched);
          }
        }
      }
    };

    const scheduleLensUpdate = () => {
      if (lensRafId === null) {
        lensRafId = window.requestAnimationFrame(updateOpticalTextLens);
      }
    };
    scheduleLensUpdateRef.current = scheduleLensUpdate;

    const CONTROL_SURFACE_SELECTOR = 'a, button, input, [role="button"], [data-focus]';
    const EDITORIAL_TEXT_SELECTOR = '[data-text-lens], h1, h2, h3, p, span';

    const getFocusGeometry = (el: Element) => {
      const rect = el.getBoundingClientRect();
      const mode = el.getAttribute('data-focus');
      const isSurface = mode === 'surface';
      const pad = isSurface ? 0 : 4;
      const computedRadius = parseFloat(window.getComputedStyle(el).borderRadius) || 0;
      const radius = isSurface ? computedRadius : computedRadius > 0 ? computedRadius + 3 : 6;

      return {
        x: rect.left - pad,
        y: rect.top - pad,
        width: rect.width + pad * 2,
        height: rect.height + pad * 2,
        borderRadius: `${radius}px`,
      };
    };

    const lockFocusOnto = (el: Element, instant: boolean) => {
      if (!focusFrame) return;
      const geo = getFocusGeometry(el);
      const wasHidden = activeFocusTarget === null;
      activeFocusTarget = el;

      if (wasHidden || instant) {
        gsap.set(focusFrame, {
          x: geo.x,
          y: geo.y,
          width: geo.width,
          height: geo.height,
          borderRadius: geo.borderRadius,
        });
        gsap.to(focusFrame, {
          opacity: 1,
          duration: 0.2,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      } else {
        gsap.to(focusFrame, {
          x: geo.x,
          y: geo.y,
          width: geo.width,
          height: geo.height,
          borderRadius: geo.borderRadius,
          opacity: 1,
          duration: 0.26,
          ease: 'power3.out',
          overwrite: 'auto',
        });
      }
    };

    const releaseFocus = () => {
      if (!focusFrame || !activeFocusTarget) return;
      activeFocusTarget = null;
      gsap.to(focusFrame, {
        opacity: 0,
        duration: 0.18,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    };
    releaseFocusRef.current = releaseFocus;

    const cleanups: Array<() => void> = [];

    if (mouseTracker) {
      const trackX = gsap.quickTo(mouseTracker, 'x', { duration: 0.22, ease: 'power3.out' });
      const trackY = gsap.quickTo(mouseTracker, 'y', { duration: 0.22, ease: 'power3.out' });

      const onPointerMove = (e: PointerEvent) => {
        if (e.pointerType && e.pointerType !== 'mouse') return;

        latestPointerX = e.clientX;
        latestPointerY = e.clientY;
        scheduleLensUpdate();

        if (!trackerInitialized) {
          trackerInitialized = true;
          gsap.set(mouseTracker, { x: e.clientX, y: e.clientY, scale: 1 });
          gsap.to(mouseTracker, { opacity: 1, duration: 0.22, ease: 'power2.out' });
        } else {
          trackX(e.clientX);
          trackY(e.clientY);
        }

        const targetEl = e.target instanceof Element ? e.target : null;
        if (!targetEl) return;

        if (targetEl.closest(CONTROL_SURFACE_SELECTOR)) {
          mouseTracker.classList.add('is-control-hover');
          mouseTracker.classList.remove('is-text-hover');
          gsap.to(mouseTracker, { scale: 1.41, duration: 0.26, ease: 'power3.out', overwrite: 'auto' });
        } else if (targetEl.closest(EDITORIAL_TEXT_SELECTOR)) {
          mouseTracker.classList.add('is-text-hover');
          mouseTracker.classList.remove('is-control-hover');
          gsap.to(mouseTracker, { scale: 1.41, duration: 0.26, ease: 'power3.out', overwrite: 'auto' });
        } else {
          mouseTracker.classList.remove('is-control-hover', 'is-text-hover');
          gsap.to(mouseTracker, { scale: 1, duration: 0.26, ease: 'power3.out', overwrite: 'auto' });
        }
      };

      const onDocMouseLeave = () => {
        latestPointerX = -9999;
        latestPointerY = -9999;
        scheduleLensUpdate();
        if (trackerInitialized) {
          gsap.to(mouseTracker, { opacity: 0, duration: 0.18, ease: 'power2.out' });
        }
      };

      const onDocMouseEnter = () => {
        if (trackerInitialized) {
          gsap.to(mouseTracker, { opacity: 1, duration: 0.2, ease: 'power2.out' });
        }
      };

      document.addEventListener('pointermove', onPointerMove, { passive: true });
      document.documentElement.addEventListener('mouseleave', onDocMouseLeave);
      document.documentElement.addEventListener('mouseenter', onDocMouseEnter);

      cleanups.push(() => {
        document.removeEventListener('pointermove', onPointerMove);
        document.documentElement.removeEventListener('mouseleave', onDocMouseLeave);
        document.documentElement.removeEventListener('mouseenter', onDocMouseEnter);
      });
    }

    if (focusFrame) {
      const onMouseOver = (e: MouseEvent) => {
        if (isKeyboardFocused) return;
        const target = e.target instanceof Element ? e.target.closest('[data-focus]') : null;
        if (target) {
          if (target !== activeFocusTarget) {
            lockFocusOnto(target, false);
          }
        } else if (activeFocusTarget) {
          releaseFocus();
        }
      };

      const onFocusMouseLeave = () => {
        if (!isKeyboardFocused) {
          releaseFocus();
        }
      };

      const onFocusIn = (e: FocusEvent) => {
        const target = e.target instanceof Element ? e.target.closest('[data-focus]') : null;
        if (target && target.matches(':focus-visible')) {
          isKeyboardFocused = true;
          lockFocusOnto(target, false);
        }
      };

      const onFocusOut = () => {
        if (isKeyboardFocused) {
          isKeyboardFocused = false;
          releaseFocus();
        }
      };

      const syncActiveGeometry = () => {
        scheduleLensUpdate();
        if (!activeFocusTarget) return;
        if (!document.body.contains(activeFocusTarget)) {
          releaseFocus();
          return;
        }
        const geo = getFocusGeometry(activeFocusTarget);
        gsap.set(focusFrame, {
          x: geo.x,
          y: geo.y,
          width: geo.width,
          height: geo.height,
          borderRadius: geo.borderRadius,
        });
      };

      document.addEventListener('mouseover', onMouseOver, { passive: true });
      document.addEventListener('mouseleave', onFocusMouseLeave);
      document.addEventListener('focusin', onFocusIn);
      document.addEventListener('focusout', onFocusOut);
      window.addEventListener('scroll', syncActiveGeometry, { passive: true });
      window.addEventListener('resize', syncActiveGeometry, { passive: true });

      cleanups.push(() => {
        document.removeEventListener('mouseover', onMouseOver);
        document.removeEventListener('mouseleave', onFocusMouseLeave);
        document.removeEventListener('focusin', onFocusIn);
        document.removeEventListener('focusout', onFocusOut);
        window.removeEventListener('scroll', syncActiveGeometry);
        window.removeEventListener('resize', syncActiveGeometry);
      });
    }

    root.querySelectorAll<HTMLElement>('#hero-frame, .feature-card').forEach((surface) => {
      const onSurfaceMove = (e: MouseEvent) => {
        const rect = surface.getBoundingClientRect();
        surface.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
        surface.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
      };
      surface.addEventListener('mousemove', onSurfaceMove, { passive: true });
      cleanups.push(() => surface.removeEventListener('mousemove', onSurfaceMove));
    });

    return () => {
      if (lensRafId !== null) {
        window.cancelAnimationFrame(lensRafId);
      }
      cleanups.forEach((fn) => fn());
      baseLensGroups.forEach((group) => group.restorers.forEach((restore) => restore()));
      scheduleLensUpdateRef.current = () => {};
      releaseFocusRef.current = () => {};
    };
  }, []);

  // Prepare optical text lens inside active modal body
  useEffect(() => {
    const bodyEl = modalBodyRef.current;
    if (!activeModal || !bodyEl) {
      modalLensGroupsRef.current = [];
      return;
    }
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (prefersReducedMotion || !isFinePointer) return;

    const groups: LensGroup[] = [];
    bodyEl.querySelectorAll<HTMLElement>('[data-text-lens]').forEach((el) => {
      const group = prepareOpticalElement(el);
      if (group) groups.push(group);
    });
    modalLensGroupsRef.current = groups;
    scheduleLensUpdateRef.current();

    return () => {
      groups.forEach((group) => group.restorers.forEach((restore) => restore()));
      modalLensGroupsRef.current = [];
    };
  }, [activeModal]);

  const ThemeIcon = () =>
    theme === 'dark' ? (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
      </svg>
    ) : (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
      </svg>
    );

  return (
    <div ref={rootRef} className="rh-landing-root">
      {/* A. Clean Circle Optical Mouse Tracker */}
      <div ref={mouseTrackerRef} id="mouse-tracker" className="optical-mouse-tracker" aria-hidden="true" />

      {/* B. Precision Optical Focus Frame */}
      <div ref={focusFrameRef} id="focus-frame" className="optical-focus-frame" aria-hidden="true">
        <span className="focus-corner tl" />
        <span className="focus-corner tr" />
        <span className="focus-corner bl" />
        <span className="focus-corner br" />
      </div>

      {/* Fixed Navigation Bar */}
      <header id="navbar" className={`navbar${isScrolled ? ' is-scrolled' : ''}`}>
        <div className="container navbar-inner">
          <a href="#platform" className="brand-lockup" data-focus="control" aria-label="RepoHealth Home">
            <BrandEmblemSvg className="brand-mark" />
            <span className="brand-wordmark">
              <span className="word-repo">Repo</span>
              <span className="word-health">Health</span>
            </span>
          </a>

          <nav className="nav-links" aria-label="Primary Navigation">
            <a href="#platform" className="nav-link" data-focus="control">
              <span className="nav-link-label">Platform</span>
            </a>
            <a href="#features" className="nav-link" data-focus="control">
              <span className="nav-link-label">Features</span>
            </a>
            <a href="#how-it-works" className="nav-link" data-focus="control">
              <span className="nav-link-label">How it works</span>
            </a>
            <button type="button" className="nav-link" onClick={() => openModal('security')} data-focus="control">
              <span className="nav-link-label">Security</span>
            </button>
            <button type="button" className="nav-link" onClick={() => openModal('docs')} data-focus="control">
              <span className="nav-link-label">Documentation</span>
            </button>
          </nav>

          <div className="nav-actions">
            <button
              id="theme-toggle"
              type="button"
              className="theme-btn"
              onClick={toggleTheme}
              data-focus="control"
              aria-label="Toggle color theme"
            >
              <ThemeIcon />
            </button>
            {isAuthenticated ? (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleGetStarted}
                data-focus="control"
              >
                <span className="btn-label">Open workspace</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleSignIn}
                  data-focus="control"
                >
                  <span className="btn-label">Sign in</span>
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleGetStarted}
                  data-focus="control"
                >
                  <span className="btn-label">Get started</span>
                </button>
              </>
            )}
          </div>

          <div className="mobile-controls">
            <button
              id="theme-toggle-mobile"
              type="button"
              className="theme-btn"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
            >
              <ThemeIcon />
            </button>
            <button
              id="mobile-menu-btn"
              type="button"
              className="theme-btn"
              onClick={() => setDrawerOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              aria-expanded={drawerOpen}
              aria-controls="mobile-drawer"
            >
              {drawerOpen ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                  <line x1="6" y1="6" x2="18" y2="18" />
                  <line x1="18" y1="6" x2="6" y2="18" />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                  <line x1="4" y1="7" x2="20" y2="7" />
                  <line x1="4" y1="12" x2="20" y2="12" />
                  <line x1="4" y1="17" x2="20" y2="17" />
                </svg>
              )}
            </button>
          </div>
        </div>

        <div id="mobile-drawer" className={`mobile-drawer${drawerOpen ? ' is-open' : ''}`}>
          <div className="mobile-drawer-links">
            <a href="#platform" className="mobile-drawer-link" onClick={closeDrawer}>
              Platform
            </a>
            <a href="#features" className="mobile-drawer-link" onClick={closeDrawer}>
              Features
            </a>
            <a href="#how-it-works" className="mobile-drawer-link" onClick={closeDrawer}>
              How it works
            </a>
            <button type="button" className="mobile-drawer-link" onClick={() => openModal('security')}>
              Security
            </button>
            <button type="button" className="mobile-drawer-link" onClick={() => openModal('docs')}>
              Documentation
            </button>
          </div>
          <div className="mobile-drawer-actions">
            {isAuthenticated ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={handleGetStarted}>
                <span className="btn-label">Open workspace</span>
              </button>
            ) : (
              <>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleSignIn}>
                  <span className="btn-label">Sign in</span>
                </button>
                <button type="button" className="btn btn-primary btn-sm" onClick={handleGetStarted}>
                  <span className="btn-label">Get started</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* SECTION A — ARCHITECTURAL EDITORIAL HERO */}
        <section id="platform" className="hero-section">
          <div className="container">
            <div id="hero-frame" className="architectural-frame">
              <div className="surface-spotlight" aria-hidden="true" />
              <div className="hero-ambient-glow" aria-hidden="true" />
              <div className="hero-grid-overlay" aria-hidden="true" />

              <CornerTickSvg position="tl" />
              <CornerTickSvg position="tr" />
              <CornerTickSvg position="bl" />
              <CornerTickSvg position="br" />

              <div className="hero-body">
                <h1 className="hero-headline" data-text-lens="1.13">
                  <span className="hero-word">Your</span>{' '}
                  <span className="hero-word">codebase</span>{' '}
                  <span className="hero-word">deserves</span>{' '}
                  <span className="hero-word hero-highlight">better.</span>
                </h1>

                <p className="hero-sub hero-desc" data-text-lens="1.10">
                  Understand your repository, uncover hidden problems, identify security risks, and get intelligent recommendations to keep your code healthy.
                </p>

                <div className="hero-cta-group hero-ctas">
                  <button
                    type="button"
                    className="btn btn-primary btn-lg"
                    onClick={handleGetStarted}
                    data-focus="control"
                  >
                    <span className="btn-label">{isAuthenticated ? 'Open workspace' : 'Get started'}</span>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12h14" />
                      <path d="m12 5 7 7-7 7" />
                    </svg>
                  </button>
                  {isAuthenticated ? (
                    <a href="#features" className="btn btn-secondary btn-lg" data-focus="control">
                      <span className="btn-label">Explore the platform</span>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M5 12h14" />
                        <path d="m12 5 7 7-7 7" />
                      </svg>
                    </a>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-secondary btn-lg"
                      onClick={handleSignIn}
                      data-focus="control"
                    >
                      <span className="btn-label">Sign in</span>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M5 12h14" />
                        <path d="m12 5 7 7-7 7" />
                      </svg>
                    </button>
                  )}
                </div>

                <p className="hero-caption" data-text-lens="1.08">
                  Built for developers who take code quality seriously.
                </p>
              </div>

              {/* 4-Column Hairline-Divided Hero Foundation Bar */}
              <div className="foundation-bar" role="list">
                <div className="pillar-cell" role="listitem" data-focus="surface">
                  <div className="pillar-header">
                    <svg className="pillar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                      <path d="m9 12 2 2 4-4" />
                    </svg>
                    <span>Read-Only Repository Access</span>
                  </div>
                  <span className="pillar-desc" data-text-lens="1.08">
                    Scoped analysis with zero unapproved writes
                  </span>
                </div>

                <div className="pillar-cell" role="listitem" data-focus="surface">
                  <div className="pillar-header">
                    <svg className="pillar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                    <span>Zero Source Retention</span>
                  </div>
                  <span className="pillar-desc" data-text-lens="1.08">
                    Ephemeral analysis purged after every run
                  </span>
                </div>

                <div className="pillar-cell" role="listitem" data-focus="surface">
                  <div className="pillar-header">
                    <svg className="pillar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <circle cx="18" cy="18" r="3" />
                      <circle cx="6" cy="6" r="3" />
                      <path d="M13 6h3a2 2 0 0 1 2 2v7" />
                      <line x1="6" y1="9" x2="6" y2="21" />
                    </svg>
                    <span>Automated PR Context</span>
                  </div>
                  <span className="pillar-desc" data-text-lens="1.08">
                    Inline findings surfaced before every merge
                  </span>
                </div>

                <div className="pillar-cell" role="listitem" data-focus="surface">
                  <div className="pillar-header">
                    <svg className="pillar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                      <line x1="16" y1="13" x2="8" y2="13" />
                      <line x1="16" y1="17" x2="8" y2="17" />
                    </svg>
                    <span>Plain-English Guidance</span>
                  </div>
                  <span className="pillar-desc" data-text-lens="1.08">
                    Clear remediation rationale without noise
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION B — FEATURES */}
        <section id="features" className="section-block">
          <div className="container">
            <div className="section-header features-header">
              <div className="section-eyebrow" data-text-lens="1.08">
                CAPABILITIES
              </div>
              <h2 className="section-title" data-text-lens="1.12">
                Everything your repository needs to <span className="editorial-italic">stay healthy.</span>
              </h2>
            </div>

            <div className="features-grid">
              <article className="feature-card" data-focus="surface">
                <div className="surface-spotlight" aria-hidden="true" />
                <div className="feature-card-top">
                  <div className="feature-icon-box" aria-hidden="true">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="16 18 22 12 16 6" />
                      <polyline points="8 6 2 12 8 18" />
                    </svg>
                  </div>
                  <span className="feature-index">
                    01 <span className="mono-italic">· architecture</span>
                  </span>
                </div>
                <h3 className="feature-title" data-text-lens="1.09">
                  Intelligent Code Analysis
                </h3>
                <p className="feature-thesis" data-text-lens="1.08">
                  Clarity across complex modules before fragility compounds.
                </p>
                <p className="feature-desc" data-text-lens="1.08">
                  Understand your codebase, identify bugs, detect code smells, and uncover potential problems.
                </p>
              </article>

              <article className="feature-card" data-focus="surface">
                <div className="surface-spotlight" aria-hidden="true" />
                <div className="feature-card-top">
                  <div className="feature-icon-box" aria-hidden="true">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    </svg>
                  </div>
                  <span className="feature-index">
                    02 <span className="mono-italic">· posture</span>
                  </span>
                </div>
                <h3 className="feature-title" data-text-lens="1.09">
                  Security Intelligence
                </h3>
                <p className="feature-thesis" data-text-lens="1.08">
                  Continuous posture verification on every pull request.
                </p>
                <p className="feature-desc" data-text-lens="1.08">
                  Discover potential vulnerabilities and understand security-related findings in your repository.
                </p>
              </article>

              <article className="feature-card" data-focus="surface">
                <div className="surface-spotlight" aria-hidden="true" />
                <div className="feature-card-top">
                  <div className="feature-icon-box" aria-hidden="true">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
                    </svg>
                  </div>
                  <span className="feature-index">
                    03 <span className="mono-italic">· remediation</span>
                  </span>
                </div>
                <h3 className="feature-title" data-text-lens="1.09">
                  Actionable AI Recommendations
                </h3>
                <p className="feature-thesis" data-text-lens="1.08">
                  Remediation guidance grounded in architectural context.
                </p>
                <p className="feature-desc" data-text-lens="1.08">
                  Understand why an issue matters and receive practical suggestions for resolving it.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* SECTION C — HOW IT WORKS */}
        <section id="how-it-works" className="section-block">
          <div className="container">
            <div className="section-header hiw-header">
              <div className="section-eyebrow" data-text-lens="1.08">
                WORKFLOW
              </div>
              <h2 className="section-title" data-text-lens="1.12">
                From repository <span className="editorial-italic">to clarity.</span>
              </h2>
            </div>

            <div className="workflow-wrapper">
              <div className="workflow-track" aria-hidden="true">
                <div id="hiw-progress-line" className="workflow-progress" />
              </div>

              <div className="workflow-grid">
                <div className="step-card hiw-step">
                  <div className="step-badge-row">
                    <span className="step-num">
                      <span className="step-num-text">01</span>
                    </span>
                    <span className="step-label">
                      01 — Connect <span className="mono-italic">· read-only</span>
                    </span>
                  </div>
                  <h3 className="step-title" data-text-lens="1.09">
                    Import
                  </h3>
                  <p className="step-primary-copy" data-text-lens="1.08">
                    Add your repository URL.
                  </p>
                  <p className="step-desc" data-text-lens="1.08">
                    Import any public repository by name or configure scoped read-only access inside your workspace.
                  </p>
                </div>

                <div className="step-card hiw-step">
                  <div className="step-badge-row">
                    <span className="step-num">
                      <span className="step-num-text">02</span>
                    </span>
                    <span className="step-label">
                      02 — Analyze <span className="mono-italic">· ephemeral</span>
                    </span>
                  </div>
                  <h3 className="step-title" data-text-lens="1.09">
                    Analyze
                  </h3>
                  <p className="step-primary-copy" data-text-lens="1.08">
                    Let RepoHealth examine your codebase and identify potential issues.
                  </p>
                  <p className="step-desc" data-text-lens="1.08">
                    Static analysis and security intelligence evaluate architecture, dependencies, and pull requests.
                  </p>
                </div>

                <div className="step-card hiw-step">
                  <div className="step-badge-row">
                    <span className="step-num">
                      <span className="step-num-text">03</span>
                    </span>
                    <span className="step-label">
                      03 — Improve <span className="mono-italic">· actionable</span>
                    </span>
                  </div>
                  <h3 className="step-title" data-text-lens="1.09">
                    Improve
                  </h3>
                  <p className="step-primary-copy" data-text-lens="1.08">
                    Review findings, understand the problems, and explore recommended fixes.
                  </p>
                  <p className="step-desc" data-text-lens="1.08">
                    Resolve risks with clear, plain-English explanations before changes reach production.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION D — FINAL CTA */}
        <section className="cta-section">
          <div className="container">
            <div className="cta-frame final-cta-box">
              <div className="cta-glow" aria-hidden="true" />
              <div className="cta-content">
                <h2 className="cta-title" data-text-lens="1.12">
                  Build with confidence. <span className="editorial-italic">Keep your code healthy.</span>
                </h2>
                <p className="cta-desc" data-text-lens="1.10">
                  Get a clearer understanding of your codebase and make better engineering decisions.
                </p>
              </div>
              <div className="cta-action">
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={handleGetStarted}
                  data-focus="control"
                >
                  <span className="btn-label">Start analyzing your repository</span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12h14" />
                    <path d="m12 5 7 7-7 7" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* SECTION E — MINIMAL FOOTER */}
      <footer className="footer">
        <div className="container footer-inner">
          <div className="footer-brand-stack">
            <a href="#platform" className="footer-lockup" data-focus="control" aria-label="RepoHealth">
              <BrandEmblemSvg className="footer-mark" />
              <span className="footer-wordmark-col">
                <span className="footer-wordmark">
                  <span className="word-repo">Repo</span>
                  <span className="word-health">Health</span>
                </span>
                <span className="footer-tagline">CODE SECURITY &amp; REPOSITORY SAFETY</span>
              </span>
            </a>

            <span className="footer-divider" aria-hidden="true" />
            <span className="footer-copy">© {new Date().getFullYear()} RepoHealth. All rights reserved.</span>
          </div>

          <nav className="footer-links" aria-label="Footer Navigation">
            <a href="#platform" className="footer-link" data-focus="control">
              <span className="footer-link-label">Platform</span>
            </a>
            <a href="#features" className="footer-link" data-focus="control">
              <span className="footer-link-label">Features</span>
            </a>
            <button type="button" className="footer-link" onClick={() => openModal('security')} data-focus="control">
              <span className="footer-link-label">Security</span>
            </button>
            <button type="button" className="footer-link" onClick={() => openModal('docs')} data-focus="control">
              <span className="footer-link-label">Documentation</span>
            </button>
          </nav>
        </div>
      </footer>

      {/* INTERACTIVE MODAL OVERLAY */}
      <div
        id="modal-overlay"
        className={`modal-backdrop${activeModal ? ' is-open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) closeModal();
        }}
      >
        <div className="modal-panel">
          <div className="modal-header">
            <div className="modal-brand">
              <svg className="modal-app-icon" viewBox="0 0 120 120" fill="none" aria-hidden="true">
                <rect width="120" height="120" rx="28" fill="#0D1420" />
                <g transform="translate(0, 10)" strokeWidth="9.5" strokeLinecap="butt" strokeLinejoin="miter">
                  <path d="M 30 31 L 11 50 L 30 69" stroke="#FFFFFF" />
                  <path d="M 90 31 L 109 50 L 90 69" stroke="#FFFFFF" />
                  <path d="M 39 42 L 39 28 L 60 15 L 81 28 L 81 42" stroke="#FFFFFF" />
                  <path d="M 39 58 L 39 72 L 60 85 L 81 72 L 81 58" stroke="#FFFFFF" />
                  <path d="M 42 48 L 60 65 L 78 48" stroke="#2E8B68" />
                </g>
              </svg>
              <div>
                <div id="modal-title" className="modal-title">
                  {activeModal ? MODAL_TITLES[activeModal] : MODAL_TITLES.security}
                </div>
                <div className="modal-subtitle">CODE SECURITY &amp; REPOSITORY SAFETY</div>
              </div>
            </div>

            <button
              id="modal-close-btn"
              type="button"
              className="modal-close"
              onClick={closeModal}
              data-focus="control"
              aria-label="Close modal"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          <div ref={modalBodyRef} id="modal-body" className="modal-body">
            {activeModal === 'security' && (
              <div className="modal-stack">
                <div className="modal-info-box">
                  <div className="modal-info-title" data-text-lens="1.09">
                    Encrypted Secret &amp; Credential Storage
                  </div>
                  <div className="modal-info-desc" data-text-lens="1.08">
                    All workspace credentials and AI provider keys are encrypted server-side and never exposed to browser clients.
                  </div>
                </div>
                <div className="modal-info-box">
                  <div className="modal-info-title" data-text-lens="1.09">
                    Zero Source Retention
                  </div>
                  <div className="modal-info-desc" data-text-lens="1.08">
                    Repository contents are purged from memory immediately after analysis completes and are never used to train models.
                  </div>
                </div>
                <div className="modal-info-box">
                  <div className="modal-info-title" data-text-lens="1.09">
                    Read-Only Repository Access
                  </div>
                  <div className="modal-info-desc" data-text-lens="1.08">
                    RepoHealth operates strictly read-only during scans and requires explicit human approval before any patch or pull request.
                  </div>
                </div>
              </div>
            )}

            {activeModal === 'docs' && (
              <div className="modal-stack">
                <div className="modal-info-box">
                  <div className="modal-info-title" data-text-lens="1.09">
                    01 — Repository Import
                  </div>
                  <div className="modal-info-desc" data-text-lens="1.08">
                    Import any public repository by URL or owner/name inside your workspace in under a minute.
                  </div>
                </div>
                <div className="modal-info-box">
                  <div className="modal-info-title" data-text-lens="1.09">
                    02 — Automated Code &amp; Security Audits
                  </div>
                  <div className="modal-info-desc" data-text-lens="1.08">
                    Run full, security, quality, dependency, or architecture scans with clear, plain-English findings.
                  </div>
                </div>
                <div className="modal-info-box">
                  <div className="modal-info-title" data-text-lens="1.09">
                    03 — Human-Approved Fixes
                  </div>
                  <div className="modal-info-desc" data-text-lens="1.08">
                    Inspect structured AI diagnoses and approve verified patch diffs before any changes reach your codebase.
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
