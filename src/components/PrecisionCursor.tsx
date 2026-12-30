import React, { useEffect, useRef } from 'react';

const INTERACTIVE_SELECTOR =
  'a, button, summary, [role="button"], label, .truva-card-interactive';
const TEXT_INPUT_SELECTOR =
  'input[type="text"], input[type="email"], input[type="password"], input[type="number"], input[type="search"], textarea, select';

export const PrecisionCursor: React.FC = () => {
  const cursorRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLSpanElement>(null);
  const dotRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const cursorEl = cursorRef.current;
    const ringEl = ringRef.current;
    const dotEl = dotRef.current;
    if (!cursorEl || !ringEl || !dotEl) return;

    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reducedMotion) return;

    let targetX = -100;
    let targetY = -100;
    let ringX = -100;
    let ringY = -100;
    let rafId: number | null = null;
    let active = false;

    const animateRing = () => {
      ringX += (targetX - ringX) * 0.24;
      ringY += (targetY - ringY) * 0.24;
      ringEl.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;

      if (Math.abs(targetX - ringX) > 0.15 || Math.abs(targetY - ringY) > 0.15) {
        rafId = requestAnimationFrame(animateRing);
      } else {
        ringEl.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;
        rafId = null;
      }
    };

    const updateState = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return;
      const isText = Boolean(target.closest(TEXT_INPUT_SELECTOR));
      const isHovering = !isText && Boolean(target.closest(INTERACTIVE_SELECTOR));
      cursorEl.classList.toggle('is-text', isText);
      cursorEl.classList.toggle('is-hovering', isHovering);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      targetX = e.clientX;
      targetY = e.clientY;
      dotEl.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;

      if (!active) {
        active = true;
        ringX = targetX;
        ringY = targetY;
        document.body.classList.add('has-truva-cursor');
        cursorEl.classList.add('is-visible');
      }

      updateState(e.target);
      if (!rafId) {
        rafId = requestAnimationFrame(animateRing);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || !active) return;
      cursorEl.classList.add('is-pressed');

      const ripple = document.createElement('span');
      ripple.className = 'truva-cursor-ripple';
      ripple.style.setProperty('--rx', `${e.clientX}px`);
      ripple.style.setProperty('--ry', `${e.clientY}px`);
      document.body.appendChild(ripple);
      ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
    };

    const onPointerUp = () => {
      cursorEl.classList.remove('is-pressed');
    };

    const onMouseLeave = () => {
      cursorEl.classList.remove('is-visible');
    };

    const onMouseEnter = () => {
      if (active) cursorEl.classList.add('is-visible');
    };

    const onTouchStart = () => {
      active = false;
      document.body.classList.remove('has-truva-cursor');
      cursorEl.classList.remove('is-visible');
    };

    document.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('pointerup', onPointerUp);
    document.addEventListener('mouseleave', onMouseLeave);
    document.addEventListener('mouseenter', onMouseEnter);
    document.addEventListener('touchstart', onTouchStart, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      document.body.classList.remove('has-truva-cursor');
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('mouseleave', onMouseLeave);
      document.removeEventListener('mouseenter', onMouseEnter);
      document.removeEventListener('touchstart', onTouchStart);
    };
  }, []);

  return (
    <div ref={cursorRef} className="truva-cursor" aria-hidden="true">
      <span ref={ringRef} className="truva-cursor-ring" />
      <span ref={dotRef} className="truva-cursor-dot" />
    </div>
  );
};
