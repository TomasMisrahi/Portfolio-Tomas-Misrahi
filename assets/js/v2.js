// ============================================================================
// Portfolio V2 — Silky Lenis Smooth Scroll & Scrubbed Card Choreography Engine
// ============================================================================

let lenisInstance = null;

// 1. Initialize Lenis Silky Inertial Smooth Scroll
if (typeof window.Lenis === 'function') {
  lenisInstance = new window.Lenis({
    duration: 1.25,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    orientation: 'vertical',
    gestureOrientation: 'vertical',
    smoothWheel: true,
    wheelMultiplier: 0.92,
    touchMultiplier: 1.35,
  });
}

// Smooth Anchor Navigation via Lenis (or native fallback)
document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
  anchor.addEventListener('click', (e) => {
    const targetId = anchor.getAttribute('href');
    if (!targetId || targetId === '#') return;
    const targetEl = document.querySelector(targetId);
    if (!targetEl) return;
    e.preventDefault();
    if (lenisInstance) {
      lenisInstance.scrollTo(targetEl, {
        offset: targetId === '#hero' ? 0 : -88,
        duration: 1.35,
      });
    } else {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
});

// 2. Scroll-Scrubbed Directional Motion Choreography Engine
// Uses live untransformed offsetTop coordinates (immune to Tailwind CDN / font / video layout shifts).
// Cards glide in smoothly from left, right, diagonal, or below as they enter the viewport
// and lock cleanly into 100% ordered alignment BEFORE the section reaches center-screen.
const MOTION_PRESETS = {
  'from-left':         { x: -86,  y: 36, rot: -2.2, scale: 0.95 },
  'from-right':        { x:  86,  y: 36, rot:  2.2, scale: 0.95 },
  'from-left-deep':    { x: -135, y: 54, rot: -3.5, scale: 0.92 },
  'from-right-deep':   { x:  135, y: 54, rot:  3.5, scale: 0.92 },
  'from-bottom':       { x:  0,   y: 86, rot:  0,   scale: 0.93 },
  'from-bottom-left':  { x: -64,  y: 78, rot: -2.0, scale: 0.93 },
  'from-bottom-right': { x:  64,  y: 78, rot:  2.0, scale: 0.93 },
  'scale-up':          { x:  0,   y: 52, rot:  0,   scale: 0.91 },
};

function getUntransformedTop(el) {
  let top = 0;
  let cur = el;
  while (cur) {
    top += cur.offsetTop;
    cur = cur.offsetParent;
  }
  return top;
}

const motionItems = Array.from(document.querySelectorAll('[data-motion]')).map((el) => {
  const type = el.getAttribute('data-motion') || 'from-bottom';
  const preset = MOTION_PRESETS[type] || MOTION_PRESETS['from-bottom'];
  const stagger = parseFloat(el.getAttribute('data-motion-stagger') || '0');
  return {
    el,
    preset,
    stagger,
    current: 0,
    settled: false,
  };
});

const parallaxItems = Array.from(document.querySelectorAll('[data-parallax]')).map((el) => ({
  el,
  speed: parseFloat(el.getAttribute('data-parallax') || '0.12'),
  currentY: 0,
}));

const tiltPhoneEl = document.querySelector('[data-parallax-tilt]');
let tiltCurrent = 14;

const timelineTrackEl = document.getElementById('v2TimelineTrack');
const timelineBeamEl = document.getElementById('v2TimelineProgress');
const connectorTrackEl = document.getElementById('v2ConnectorTrack');
const connectorBeamEl = document.getElementById('v2ConnectorProgress');
const timelineNodes = Array.from(document.querySelectorAll('.v2-timeline-node'));

const contactShellEl = document.getElementById('v2ContactShell');
const contactSvgEl = document.getElementById('v2ContactBorderSvg');
const contactPathLeft = document.getElementById('v2ContactPathLeft');
const contactPathRight = document.getElementById('v2ContactPathRight');
const contactGlowLeft = document.getElementById('v2ContactGlowLeft');
const contactGlowRight = document.getElementById('v2ContactGlowRight');
const contactJunctionTop = document.getElementById('v2ContactJunctionTop');
const contactJunctionBottom = document.getElementById('v2ContactJunctionBottom');

let spineProgressCurrent = 0;
let borderProgressCurrent = 0;
let contactHalfLen = 0;

function buildContactBorderPaths() {
  if (!contactShellEl || !contactSvgEl || !contactPathLeft || !contactPathRight) return;
  const w = contactShellEl.offsetWidth;
  const h = contactShellEl.offsetHeight;
  if (w < 20 || h < 20) return;

  const s = 1.5;
  const r = Math.min(29, w * 0.25, h * 0.25);
  const cx = w / 2;

  contactSvgEl.setAttribute('viewBox', `0 0 ${w} ${h}`);

  // Right branch: Top-Center -> Top-Right corner -> Right edge -> Bottom-Right corner -> Bottom-Center
  const dRight = [
    `M ${cx.toFixed(2)} ${s}`,
    `H ${(w - r - s).toFixed(2)}`,
    `A ${r} ${r} 0 0 1 ${(w - s).toFixed(2)} ${(r + s).toFixed(2)}`,
    `V ${(h - r - s).toFixed(2)}`,
    `A ${r} ${r} 0 0 1 ${(w - r - s).toFixed(2)} ${(h - s).toFixed(2)}`,
    `H ${cx.toFixed(2)}`,
  ].join(' ');

  // Left branch: exact mirror Top-Center -> Top-Left corner -> Left edge -> Bottom-Left corner -> Bottom-Center
  const dLeft = [
    `M ${cx.toFixed(2)} ${s}`,
    `H ${(r + s).toFixed(2)}`,
    `A ${r} ${r} 0 0 0 ${s} ${(r + s).toFixed(2)}`,
    `V ${(h - r - s).toFixed(2)}`,
    `A ${r} ${r} 0 0 0 ${(r + s).toFixed(2)} ${(h - s).toFixed(2)}`,
    `H ${cx.toFixed(2)}`,
  ].join(' ');

  contactPathRight.setAttribute('d', dRight);
  contactPathLeft.setAttribute('d', dLeft);
  if (contactGlowRight) contactGlowRight.setAttribute('d', dRight);
  if (contactGlowLeft) contactGlowLeft.setAttribute('d', dLeft);

  contactHalfLen = contactPathRight.getTotalLength();
  [contactPathRight, contactPathLeft, contactGlowRight, contactGlowLeft].forEach((p) => {
    if (!p) return;
    p.style.strokeDasharray = `${contactHalfLen}`;
    p.style.strokeDashoffset = `${contactHalfLen * (1 - borderProgressCurrent)}`;
  });
}

buildContactBorderPaths();
window.addEventListener('load', buildContactBorderPaths);
if (typeof ResizeObserver === 'function' && contactShellEl) {
  new ResizeObserver(buildContactBorderPaths).observe(contactShellEl);
} else {
  window.addEventListener('resize', buildContactBorderPaths);
}

function easeOutQuart(t) {
  return 1 - Math.pow(1 - t, 4);
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

let lastFrameTime = performance.now();

function updateMotionFrame(time) {
  if (lenisInstance) {
    lenisInstance.raf(time);
  }

  // Frame-rate-independent delta time (identical silky smoothness at 60Hz, 120Hz, 144Hz, or low-power/throttled tabs)
  const dt = Math.min(0.25, Math.max(0.004, (time - lastFrameTime) / 1000));
  lastFrameTime = time;
  const smoothAlpha = 1 - Math.exp(-dt * 11.5);
  const parallaxAlpha = 1 - Math.exp(-dt * 9.5);

  const scrollY = window.scrollY;
  const vh = window.innerHeight || 900;
  const docHeight = document.documentElement.scrollHeight;
  const atPageBottom = scrollY + vh >= docHeight - 40;
  const isMobile = window.innerWidth < 768;
  const xFactor = isMobile ? 0.24 : 1;
  const yFactor = isMobile ? 0.48 : 1;
  const rotFactor = isMobile ? 0.35 : 1;

  // Update scrubbed directional elements using live untransformed offsetTop
  for (let i = 0; i < motionItems.length; i++) {
    const item = motionItems[i];
    const baseTop = getUntransformedTop(item.el);
    const viewportTop = baseTop - scrollY;

    // Begins assembling as soon as element approaches bottom of viewport (1.06 * vh)
    // Finishes assembling EARLY (~0.70 * vh, staggered slightly left->right) so by the
    // time you arrive at a section, every card has smoothly glided into crisp order!
    const startY = vh * (1.06 + item.stagger * 0.14);
    const endY = vh * (0.70 - item.stagger * 0.14);
    const rawProgress = atPageBottom && viewportTop < vh * 1.15
      ? 1
      : clamp01((startY - viewportTop) / Math.max(150, startY - endY));
    const target = easeOutQuart(rawProgress);

    // Frame-rate-independent silky damping
    const diff = target - item.current;
    if (Math.abs(diff) > 0.004) {
      item.current += diff * smoothAlpha;
      item.settled = false;
    } else {
      item.current = target;
    }

    const inv = 1 - item.current;
    if (item.current >= 0.992 && target >= 0.999) {
      if (!item.settled) {
        item.el.style.transform = '';
        item.el.style.opacity = '1';
        item.el.style.willChange = 'auto';
        item.settled = true;
      }
    } else {
      const tx = item.preset.x * xFactor * inv;
      const ty = item.preset.y * yFactor * inv;
      const rot = item.preset.rot * rotFactor * inv;
      const sc = item.preset.scale + (1 - item.preset.scale) * item.current;
      const op = 0.18 + 0.82 * clamp01(item.current * 1.3);

      item.el.style.willChange = 'transform, opacity';
      item.el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
      item.el.style.opacity = op.toFixed(3);
    }
  }

  // Update subtle scroll parallax layers (hero portrait, floating card, ambient glows)
  for (let i = 0; i < parallaxItems.length; i++) {
    const item = parallaxItems[i];
    const baseTop = getUntransformedTop(item.el);
    const height = item.el.offsetHeight || 400;
    const centerOffset = baseTop + height * 0.5 - (scrollY + vh * 0.5);
    const targetY = Math.max(-75, Math.min(75, -centerOffset * item.speed));
    item.currentY += (targetY - item.currentY) * parallaxAlpha;
    item.el.style.transform = `translate3d(0, ${item.currentY.toFixed(2)}px, 0)`;
  }

  // Update About phone organic tilt rotation on scroll (16deg -> 4deg)
  if (tiltPhoneEl) {
    const baseTop = getUntransformedTop(tiltPhoneEl);
    const height = tiltPhoneEl.offsetHeight || 360;
    const progress = clamp01((vh - (baseTop - scrollY)) / (vh + height));
    const targetDeg = 16 - progress * 12;
    tiltCurrent += (targetDeg - tiltCurrent) * parallaxAlpha;
    tiltPhoneEl.style.transform = `rotate(${tiltCurrent.toFixed(2)}deg) translate3d(0, ${((0.5 - progress) * 16).toFixed(2)}px, 0)`;
  }

  // Update Continuous Experience Vertical Beam -> Connector Bridge -> Contact Dual-Side Perimeter Border
  if (timelineTrackEl && timelineBeamEl) {
    const trackTop = getUntransformedTop(timelineTrackEl);
    const trackHeight = Math.max(1, timelineTrackEl.offsetHeight);
    const bridgeHeight = connectorTrackEl ? Math.max(0, connectorTrackEl.offsetHeight) : 0;
    const totalVertical = trackHeight + bridgeHeight;

    const contactTop = contactShellEl
      ? getUntransformedTop(contactShellEl)
      : trackTop + totalVertical;

    const maxScroll = Math.max(1, docHeight - vh);
    const sStart = trackTop - vh * 0.65;
    // Handoff triggers right as Contact top arrives at lower-mid viewport (~62%), leaving full scroll room to draw the border to 100% at page bottom
    const sHandoff = Math.min(maxScroll - 160, contactTop - vh * 0.62);

    // Stage 1: Unified vertical progress (Experience spine + Connector bridge) from 0 -> 1
    const targetSpine = atPageBottom
      ? 1
      : clamp01((scrollY - sStart) / Math.max(120, sHandoff - sStart));
    spineProgressCurrent += (targetSpine - spineProgressCurrent) * smoothAlpha;
    if (targetSpine >= 0.999 && spineProgressCurrent >= 0.992) spineProgressCurrent = 1;
    if (targetSpine <= 0.001 && spineProgressCurrent <= 0.004) spineProgressCurrent = 0;

    const filledVerticalPx = spineProgressCurrent * totalVertical;
    const expScale = clamp01(filledVerticalPx / trackHeight);
    timelineBeamEl.style.transform = `scaleY(${expScale.toFixed(4)})`;

    if (connectorBeamEl && bridgeHeight > 0) {
      const bridgeScale = clamp01((filledVerticalPx - trackHeight) / bridgeHeight);
      connectorBeamEl.style.transform = `scaleY(${bridgeScale.toFixed(4)})`;
    }

    // Activate each Experience triangle pointer as the vertical orange beam reaches it
    const beamBottomDocY = trackTop + filledVerticalPx;
    for (let i = 0; i < timelineNodes.length; i++) {
      const nodeTop = getUntransformedTop(timelineNodes[i]);
      if (beamBottomDocY >= nodeTop - 16) {
        timelineNodes[i].classList.add('is-active');
      } else {
        timelineNodes[i].classList.remove('is-active');
      }
    }

    // Stage 2: Contact Dual-Branch Symmetric Perimeter Border (Top-Center -> Left & Right -> Bottom-Center)
    if (contactHalfLen > 0) {
      // Only begins splitting outward once vertical spine has finished loading into Contact top-center
      const rawBorder = atPageBottom
        ? 1
        : clamp01((scrollY - sHandoff) / Math.max(120, maxScroll - sHandoff));
      const targetBorder = spineProgressCurrent >= 0.96 || atPageBottom ? rawBorder : 0;

      borderProgressCurrent += (targetBorder - borderProgressCurrent) * smoothAlpha;
      if (targetBorder >= 0.999 && borderProgressCurrent >= 0.992) borderProgressCurrent = 1;
      if (targetBorder <= 0.001 && borderProgressCurrent <= 0.004) borderProgressCurrent = 0;

      const offset = contactHalfLen * (1 - borderProgressCurrent);
      const opacityStr = borderProgressCurrent > 0.004 ? '1' : '0';

      [contactPathRight, contactPathLeft, contactGlowRight, contactGlowLeft].forEach((p) => {
        if (!p) return;
        p.style.strokeDashoffset = `${offset.toFixed(2)}`;
        p.style.opacity = opacityStr;
      });

      if (contactJunctionTop) {
        if (spineProgressCurrent >= 0.97) {
          contactJunctionTop.classList.add('is-lit');
        } else {
          contactJunctionTop.classList.remove('is-lit');
        }
      }

      if (contactJunctionBottom) {
        if (borderProgressCurrent >= 0.985) {
          contactJunctionBottom.classList.add('is-lit');
        } else {
          contactJunctionBottom.classList.remove('is-lit');
        }
      }
    }
  }

  requestAnimationFrame(updateMotionFrame);
}

requestAnimationFrame(updateMotionFrame);

// 3. Floating Sticky Nav Bar & Back-to-Top Visibility
const stickyBar = document.getElementById('v2StickyNav');
const backToTopBtn = document.getElementById('v2BackToTop');

window.addEventListener(
  'scroll',
  () => {
    const y = window.scrollY;
    if (stickyBar) {
      if (y > 520) {
        stickyBar.classList.remove('-translate-y-24', 'opacity-0', 'pointer-events-none');
      } else {
        stickyBar.classList.add('-translate-y-24', 'opacity-0', 'pointer-events-none');
      }
    }
    if (backToTopBtn) {
      if (y > 400) {
        backToTopBtn.classList.remove('translate-y-20', 'opacity-0', 'pointer-events-none');
      } else {
        backToTopBtn.classList.add('translate-y-20', 'opacity-0', 'pointer-events-none');
      }
    }
  },
  { passive: true }
);

// Active Section Highlight for Sticky Nav Pills
const navLinks = document.querySelectorAll('.v2-section-link');
const sections = document.querySelectorAll('section[id]');

if ('IntersectionObserver' in window && navLinks.length && sections.length) {
  const sectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const id = entry.target.getAttribute('id');
          navLinks.forEach((link) => {
            const href = link.getAttribute('href');
            if (href === `#${id}`) {
              link.classList.add('bg-white', 'text-[#120D0B]');
              link.classList.remove('text-white/75', 'hover:text-white');
            } else {
              link.classList.remove('bg-white', 'text-[#120D0B]');
              link.classList.add('text-white/75', 'hover:text-white');
            }
          });
        }
      });
    },
    { rootMargin: '-35% 0px -55% 0px' }
  );
  sections.forEach((sec) => sectionObserver.observe(sec));
}

// 4. Mobile Menu Toggle
const mobileMenuBtn = document.getElementById('v2MobileMenuBtn');
const mobileMenuClose = document.getElementById('v2MobileMenuClose');
const mobileMenu = document.getElementById('v2MobileMenu');

function closeMobileMenu() {
  if (!mobileMenu) return;
  mobileMenu.classList.add('opacity-0', 'pointer-events-none');
  document.body.style.overflow = '';
  if (lenisInstance) lenisInstance.start();
}

if (mobileMenuBtn && mobileMenu) {
  mobileMenuBtn.addEventListener('click', () => {
    mobileMenu.classList.remove('opacity-0', 'pointer-events-none');
    document.body.style.overflow = 'hidden';
    if (lenisInstance) lenisInstance.stop();
  });
}

if (mobileMenuClose) {
  mobileMenuClose.addEventListener('click', closeMobileMenu);
}

document.querySelectorAll('#v2MobileMenu a[href^="#"]').forEach((link) => {
  link.addEventListener('click', closeMobileMenu);
});

// 5. Modals Logic (pauses Lenis so modal inner scroll stays native)
window.openModal = function (id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.classList.remove('opacity-0', 'pointer-events-none');
    const inner = modal.querySelector('.v2-modal-panel');
    if (inner) inner.classList.remove('scale-95');
    document.body.style.overflow = 'hidden';
    if (lenisInstance) lenisInstance.stop();
  }
};

window.closeModal = function (id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.classList.add('opacity-0', 'pointer-events-none');
    const inner = modal.querySelector('.v2-modal-panel');
    if (inner) inner.classList.add('scale-95');
    document.body.style.overflow = '';
    if (lenisInstance) lenisInstance.start();
  }
};

window.closeModalOutside = function (event, id) {
  if (event.target.id === id) {
    window.closeModal(id);
  }
};

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeMobileMenu();
    document.querySelectorAll('.v2-modal-backdrop:not(.opacity-0)').forEach((modal) => {
      window.closeModal(modal.id);
    });
  }
});

// 6. Service Card Click -> Pre-select Checkbox & Smooth Scroll to Contact
window.selectServiceAndScroll = function (serviceValue) {
  const checkbox = document.querySelector(`input[name="servicios"][value="${serviceValue}"]`);
  if (checkbox) {
    checkbox.checked = true;
  }
  const contact = document.getElementById('contact');
  if (contact) {
    if (lenisInstance) {
      lenisInstance.scrollTo(contact, { offset: -80, duration: 1.4 });
    } else {
      contact.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
};

// 7. Netlify Form AJAX Submit Handler (Bilingual ES / EN)
const v2Form = document.querySelector('form[name="contacto"]');
if (v2Form) {
  const isEnPage = (document.documentElement.lang || '').toLowerCase().startsWith('en');
  v2Form.addEventListener('submit', function (e) {
    e.preventDefault();
    const submitBtn = v2Form.querySelector('button[type="submit"]');
    const labelSpan = submitBtn.querySelector('.v2-submit-label');
    const originalText = labelSpan ? labelSpan.textContent : submitBtn.textContent;

    if (labelSpan) labelSpan.textContent = isEnPage ? 'SENDING...' : 'ENVIANDO...';
    submitBtn.disabled = true;
    submitBtn.classList.add('opacity-80', 'cursor-not-allowed');

    const formData = new FormData(v2Form);

    fetch('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(formData).toString(),
    })
      .then(() => {
        if (typeof window.gtag === 'function') {
          window.gtag('event', 'generate_lead', {
            event_category: isEnPage ? 'Contact' : 'Contacto',
            event_label: isEnPage ? 'Portfolio Contact Form EN' : 'Envio Formulario Portfolio ES',
            form_name: 'contacto',
            language: isEnPage ? 'en' : 'es',
          });
        }
        if (labelSpan) labelSpan.textContent = isEnPage ? 'MESSAGE SENT!' : '¡MENSAJE ENVIADO!';
        submitBtn.classList.remove('v2-btn-orange');
        submitBtn.style.backgroundColor = '#16A34A';
        v2Form.reset();

        setTimeout(() => {
          if (labelSpan) labelSpan.textContent = originalText;
          submitBtn.style.backgroundColor = '';
          submitBtn.classList.add('v2-btn-orange');
          submitBtn.disabled = false;
          submitBtn.classList.remove('opacity-80', 'cursor-not-allowed');
        }, 4500);
      })
      .catch(() => {
        if (labelSpan) labelSpan.textContent = isEnPage ? 'ERROR SENDING — RETRY' : 'ERROR AL ENVIAR — REINTENTAR';
        submitBtn.style.backgroundColor = '#DC2626';
        setTimeout(() => {
          if (labelSpan) labelSpan.textContent = originalText;
          submitBtn.style.backgroundColor = '';
          submitBtn.disabled = false;
          submitBtn.classList.remove('opacity-80', 'cursor-not-allowed');
        }, 4500);
      });
  });
}

// 8. Custom Glowing Orange Comet-Dot Pointer (Desktop fine-pointer only)
(function initCometCursor() {
  const canvas = document.getElementById('v2CursorCanvas');
  if (!canvas) return;

  const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
  if (!finePointerQuery.matches) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resizeCanvas() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeCanvas();

  // State
  let hasPointer = false;
  let isInsideWindow = false;
  let isHoveringInteractive = false;
  let isPointerDown = false;

  let targetX = -100;
  let targetY = -100;
  let headX = -100;
  let headY = -100;

  let visibilityAlpha = 0;
  let currentRadius = 4.6;
  let currentHoverMix = 0;

  const TRAIL_LIFE_MS = 360;
  const MAX_TRAIL_POINTS = 72;
  const FOLLOW_SPEED = 14.5; // Smooth exponential follow slightly behind native cursor
  const trail = [];

  let rafId = null;
  let lastFrameTime = performance.now();

  const INTERACTIVE_SELECTOR = 'a, button, input, textarea, select, label, [role="button"], .v2-service-card';

  function startLoop() {
    if (rafId !== null) return;
    lastFrameTime = performance.now();
    rafId = requestAnimationFrame(renderFrame);
  }

  function onPointerMove(e) {
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;

    targetX = e.clientX;
    targetY = e.clientY;

    if (!hasPointer || visibilityAlpha < 0.04) {
      headX = targetX;
      headY = targetY;
      trail.length = 0;
      hasPointer = true;
    }

    isInsideWindow = true;
    const el = e.target && e.target.closest ? e.target.closest(INTERACTIVE_SELECTOR) : null;
    isHoveringInteractive = Boolean(el);
    startLoop();
  }

  function onMouseLeave() {
    isInsideWindow = false;
    isHoveringInteractive = false;
    isPointerDown = false;
    startLoop();
  }

  function onPointerDown(e) {
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    isPointerDown = true;
    startLoop();
  }

  function onPointerUp() {
    isPointerDown = false;
    startLoop();
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('pointerup', onPointerUp, { passive: true });
  document.documentElement.addEventListener('mouseleave', onMouseLeave, { passive: true });
  window.addEventListener('blur', onMouseLeave, { passive: true });
  window.addEventListener('resize', () => {
    resizeCanvas();
    if (hasPointer) startLoop();
  }, { passive: true });

  function renderFrame(now) {
    const dt = Math.min(Math.max((now - lastFrameTime) / 1000, 0.001), 0.05);
    lastFrameTime = now;

    // Smooth exponential follow (frame-rate independent)
    const followAlpha = 1 - Math.exp(-dt * FOLLOW_SPEED);
    headX += (targetX - headX) * followAlpha;
    headY += (targetY - headY) * followAlpha;

    // Visibility & hover transitions
    const targetVisibility = hasPointer && isInsideWindow ? 1 : 0;
    const visStep = 1 - Math.exp(-dt * (targetVisibility > visibilityAlpha ? 18 : 12));
    visibilityAlpha += (targetVisibility - visibilityAlpha) * visStep;
    if (Math.abs(targetVisibility - visibilityAlpha) < 0.004) {
      visibilityAlpha = targetVisibility;
    }

    const targetHoverMix = isHoveringInteractive ? 1 : 0;
    currentHoverMix += (targetHoverMix - currentHoverMix) * (1 - Math.exp(-dt * 14));

    const baseRadius = isPointerDown ? 3.5 : (4.6 + currentHoverMix * 1.9);
    currentRadius += (baseRadius - currentRadius) * (1 - Math.exp(-dt * 18));

    // Append current head position into trail when moving
    if (visibilityAlpha > 0.02) {
      const lastPoint = trail[trail.length - 1];
      const dx = lastPoint ? headX - lastPoint.x : 999;
      const dy = lastPoint ? headY - lastPoint.y : 999;
      if (dx * dx + dy * dy >= 0.64) {
        trail.push({ x: headX, y: headY, t: now });
        if (trail.length > MAX_TRAIL_POINTS) {
          trail.shift();
        }
      }
    }

    // Prune expired points so the comet tail retracts smoothly into the dot on stop
    while (trail.length > 0 && now - trail[0].t > TRAIL_LIFE_MS) {
      trail.shift();
    }

    // Clear viewport
    ctx.clearRect(0, 0, width, height);

    if (visibilityAlpha > 0.005) {
      // Build full live curve ending precisely at (headX, headY)
      const pts = trail.length > 0 ? trail.concat([{ x: headX, y: headY, t: now }]) : [];

      // Draw smooth curved tapering comet flare behind the dot
      if (pts.length >= 2) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        for (let i = 1; i < pts.length; i++) {
          const p0 = pts[Math.max(0, i - 2)];
          const p1 = pts[i - 1];
          const p2 = pts[i];

          const startX = i === 1 ? p1.x : (p0.x + p1.x) * 0.5;
          const startY = i === 1 ? p1.y : (p0.y + p1.y) * 0.5;
          const endX = i === pts.length - 1 ? p2.x : (p1.x + p2.x) * 0.5;
          const endY = i === pts.length - 1 ? p2.y : (p1.y + p2.y) * 0.5;

          const age = Math.min(Math.max((now - p2.t) / TRAIL_LIFE_MS, 0), 1);
          const posFactor = i / (pts.length - 1);
          // Combine time decay and positional taper for a luminous, razor-sharp shooting-star tail
          const strength = Math.pow(1 - age, 0.85) * Math.pow(posFactor, 0.95);
          if (strength <= 0.01) continue;

          // Pass 1: Soft burnt-orange outer reflection / halo along the curve
          ctx.beginPath();
          ctx.moveTo(startX, startY);
          ctx.quadraticCurveTo(p1.x, p1.y, endX, endY);
          ctx.strokeStyle = `rgba(243, 91, 26, ${(strength * 0.44 * visibilityAlpha).toFixed(3)})`;
          ctx.lineWidth = 1.0 + strength * 8.0;
          ctx.stroke();

          // Pass 2: Crisp luminous fiery-orange core filament
          const greenChannel = Math.round(108 + strength * 88); // #F36C1A -> #FFC45E near head
          const blueChannel = Math.round(32 + strength * 80);
          ctx.beginPath();
          ctx.moveTo(startX, startY);
          ctx.quadraticCurveTo(p1.x, p1.y, endX, endY);
          ctx.strokeStyle = `rgba(255, ${greenChannel}, ${blueChannel}, ${(strength * 0.98 * visibilityAlpha).toFixed(3)})`;
          ctx.lineWidth = 0.4 + strength * 3.0;
          ctx.stroke();
        }
      }

      // Outer ambient orange bloom around the dot
      const haloRadius = (isPointerDown ? 26 : 20) + currentHoverMix * 8;
      const haloGrad = ctx.createRadialGradient(headX, headY, 0, headX, headY, haloRadius);
      haloGrad.addColorStop(0, `rgba(255, 138, 56, ${(0.48 * visibilityAlpha).toFixed(3)})`);
      haloGrad.addColorStop(0.42, `rgba(243, 91, 26, ${(0.20 * visibilityAlpha).toFixed(3)})`);
      haloGrad.addColorStop(1, 'rgba(243, 91, 26, 0)');
      ctx.beginPath();
      ctx.arc(headX, headY, haloRadius, 0, Math.PI * 2);
      ctx.fillStyle = haloGrad;
      ctx.fill();

      // Subtle tactile focus ring when hovering interactive targets
      if (currentHoverMix > 0.03) {
        ctx.beginPath();
        ctx.arc(headX, headY, currentRadius + 5.5, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 146, 62, ${(currentHoverMix * 0.55 * visibilityAlpha).toFixed(3)})`;
        ctx.lineWidth = 1.15;
        ctx.stroke();
      }

      // Main crisp circular luminous orange dot
      const dotGrad = ctx.createRadialGradient(
        headX - currentRadius * 0.22,
        headY - currentRadius * 0.22,
        currentRadius * 0.1,
        headX,
        headY,
        currentRadius
      );
      dotGrad.addColorStop(0, `rgba(255, 224, 186, ${visibilityAlpha.toFixed(3)})`);
      dotGrad.addColorStop(0.45, `rgba(255, 128, 44, ${visibilityAlpha.toFixed(3)})`);
      dotGrad.addColorStop(1, `rgba(243, 91, 26, ${visibilityAlpha.toFixed(3)})`);

      ctx.beginPath();
      ctx.arc(headX, headY, currentRadius, 0, Math.PI * 2);
      ctx.fillStyle = dotGrad;
      ctx.fill();
    }

    // Check if settled at rest so we avoid burning idle CPU
    const distToTarget = Math.hypot(targetX - headX, targetY - headY);
    const isSettled =
      trail.length === 0 &&
      distToTarget < 0.15 &&
      Math.abs(targetVisibility - visibilityAlpha) < 0.005 &&
      Math.abs(targetHoverMix - currentHoverMix) < 0.008 &&
      Math.abs(baseRadius - currentRadius) < 0.02;

    if (isSettled) {
      rafId = null;
      if (targetVisibility === 0) {
        ctx.clearRect(0, 0, width, height);
      }
    } else {
      rafId = requestAnimationFrame(renderFrame);
    }
  }
})();
