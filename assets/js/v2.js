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
const timelineNodes = Array.from(document.querySelectorAll('.v2-timeline-node'));
let timelineProgressCurrent = 0;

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

  // Update Experience vertical timeline orange beam & triangle pointer activation
  if (timelineTrackEl && timelineBeamEl) {
    const trackTop = getUntransformedTop(timelineTrackEl);
    const trackHeight = Math.max(1, timelineTrackEl.offsetHeight);
    const triggerLine = scrollY + vh * 0.62;
    const targetFill = atPageBottom ? 1 : clamp01((triggerLine - trackTop) / trackHeight);
    timelineProgressCurrent += (targetFill - timelineProgressCurrent) * smoothAlpha;
    timelineBeamEl.style.transform = `scaleY(${timelineProgressCurrent.toFixed(4)})`;

    const beamBottomDocY = trackTop + trackHeight * timelineProgressCurrent;
    for (let i = 0; i < timelineNodes.length; i++) {
      const nodeTop = getUntransformedTop(timelineNodes[i]);
      if (beamBottomDocY >= nodeTop - 16) {
        timelineNodes[i].classList.add('is-active');
      } else {
        timelineNodes[i].classList.remove('is-active');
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

// 7. Netlify Form AJAX Submit Handler
const v2Form = document.querySelector('form[name="contacto"]');
if (v2Form) {
  v2Form.addEventListener('submit', function (e) {
    e.preventDefault();
    const submitBtn = v2Form.querySelector('button[type="submit"]');
    const labelSpan = submitBtn.querySelector('.v2-submit-label');
    const originalText = labelSpan ? labelSpan.textContent : submitBtn.textContent;

    if (labelSpan) labelSpan.textContent = 'ENVIANDO...';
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
            event_category: 'Contacto',
            event_label: 'Envio Formulario Portfolio V2',
            form_name: 'contacto',
            language: 'es',
          });
        }
        if (labelSpan) labelSpan.textContent = '¡MENSAJE ENVIADO!';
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
        if (labelSpan) labelSpan.textContent = 'ERROR AL ENVIAR — REINTENTAR';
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
