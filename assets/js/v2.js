// ============================================================================
// Portfolio V2 — High-Performance Scroll, Cached Motion & Lazy Media Engine
// Zero forced reflows per frame, 0% idle CPU, native touch momentum on tablets
// ============================================================================

const isFineDesktop =
  window.matchMedia('(hover: hover) and (pointer: fine)').matches && window.innerWidth >= 1024;

let lenisInstance = null;

// 1. Initialize Lenis ONLY on fine-pointer desktop (tablets & phones keep 120Hz native momentum!)
if (isFineDesktop && typeof window.Lenis === 'function') {
  lenisInstance = new window.Lenis({
    duration: 1.2,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    orientation: 'vertical',
    gestureOrientation: 'vertical',
    smoothWheel: true,
    wheelMultiplier: 0.94,
  });
} else {
  document.documentElement.classList.add('v2-touch-lite');
}

// Unified Smooth Scroll Helper (always wakes motion loop on desktop Lenis, respects sticky offset on mobile)
function smoothScrollToEl(targetEl, offset = -88) {
  if (!targetEl) return;
  if (lenisInstance) {
    lenisInstance.start();
    lenisInstance.scrollTo(targetEl, {
      offset,
      duration: 1.15,
    });
    wakeMotionLoop();
  } else {
    const targetTop = Math.max(0, getUntransformedTop(targetEl) + offset);
    window.scrollTo({ top: targetTop, behavior: 'smooth' });
    wakeMotionLoop();
  }
}

// Smooth Anchor Navigation (desktop Lenis wake + zero-race mobile drawer history unwind)
document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
  anchor.addEventListener('click', (e) => {
    const targetId = anchor.getAttribute('href');
    if (!targetId || targetId === '#') return;
    const targetEl = document.querySelector(targetId);
    if (!targetEl) return;
    e.preventDefault();
    const offset = targetId === '#hero' ? 0 : (isFineDesktop ? -88 : -76);

    if (anchor.closest('#v2MobileMenu') && mobileMenuOpen) {
      closeMobileMenuDom();
      if (history.state && history.state.v2Overlay === 'mobile-menu') {
        let scrolled = false;
        const runScroll = () => {
          if (scrolled) return;
          scrolled = true;
          setTimeout(() => {
            requestAnimationFrame(() => smoothScrollToEl(targetEl, offset));
          }, 35);
        };
        window.addEventListener('popstate', runScroll, { once: true });
        history.back();
        setTimeout(runScroll, 150);
        return;
      }
    }

    smoothScrollToEl(targetEl, offset);
  });
});

// 2. Cached Layout Coordinates + Zero-Reflow Motion & Circuit Engine
const MOTION_PRESETS = {
  'from-left':         { x: -84,  y: 34, rot: -2.0, scale: 0.95 },
  'from-right':        { x:  84,  y: 34, rot:  2.0, scale: 0.95 },
  'from-left-deep':    { x: -130, y: 50, rot: -3.2, scale: 0.92 },
  'from-right-deep':   { x:  130, y: 50, rot:  3.2, scale: 0.92 },
  'from-bottom':       { x:  0,   y: 80, rot:  0,   scale: 0.94 },
  'from-bottom-left':  { x: -60,  y: 72, rot: -1.8, scale: 0.94 },
  'from-bottom-right': { x:  60,  y: 72, rot:  1.8, scale: 0.94 },
  'scale-up':          { x:  0,   y: 48, rot:  0,   scale: 0.92 },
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
    baseTop: 0,
    current: 0,
    settled: false,
  };
});

const parallaxItems = isFineDesktop
  ? Array.from(document.querySelectorAll('[data-parallax]')).map((el) => ({
      el,
      speed: parseFloat(el.getAttribute('data-parallax') || '0.1'),
      baseTop: 0,
      height: 400,
      currentY: 0,
    }))
  : [];

const tiltPhoneEl = isFineDesktop ? document.querySelector('[data-parallax-tilt]') : null;
let tiltBaseTop = 0;
let tiltHeight = 360;
let tiltCurrent = 14;

const timelineTrackEl = document.getElementById('v2TimelineTrack');
const timelineBeamEl = document.getElementById('v2TimelineProgress');
const connectorTrackEl = document.getElementById('v2ConnectorTrack');
const connectorBeamEl = document.getElementById('v2ConnectorProgress');
const timelineNodes = Array.from(document.querySelectorAll('.v2-timeline-node')).map((el) => ({
  el,
  top: 0,
  active: false,
}));

const contactShellEl = document.getElementById('v2ContactShell');
const contactSvgEl = document.getElementById('v2ContactBorderSvg');
const contactPathLeft = document.getElementById('v2ContactPathLeft');
const contactPathRight = document.getElementById('v2ContactPathRight');
const contactGlowLeft = document.getElementById('v2ContactGlowLeft');
const contactGlowRight = document.getElementById('v2ContactGlowRight');
const contactJunctionTop = document.getElementById('v2ContactJunctionTop');
const contactJunctionBottom = document.getElementById('v2ContactJunctionBottom');

let vh = window.innerHeight || 900;
let docHeight = document.documentElement.scrollHeight;
let cachedTrackTop = 0;
let cachedTrackHeight = 1;
let cachedBridgeHeight = 0;
let cachedContactTop = 0;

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

  const dRight = [
    `M ${cx.toFixed(2)} ${s}`,
    `H ${(w - r - s).toFixed(2)}`,
    `A ${r} ${r} 0 0 1 ${(w - s).toFixed(2)} ${(r + s).toFixed(2)}`,
    `V ${(h - r - s).toFixed(2)}`,
    `A ${r} ${r} 0 0 1 ${(w - r - s).toFixed(2)} ${(h - s).toFixed(2)}`,
    `H ${cx.toFixed(2)}`,
  ].join(' ');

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
  if (isFineDesktop) {
    if (contactGlowRight) contactGlowRight.setAttribute('d', dRight);
    if (contactGlowLeft) contactGlowLeft.setAttribute('d', dLeft);
  }

  contactHalfLen = contactPathRight.getTotalLength();
  const paths = isFineDesktop
    ? [contactPathRight, contactPathLeft, contactGlowRight, contactGlowLeft]
    : [contactPathRight, contactPathLeft];

  paths.forEach((p) => {
    if (!p) return;
    p.style.strokeDasharray = `${contactHalfLen}`;
    p.style.strokeDashoffset = `${contactHalfLen * (1 - borderProgressCurrent)}`;
  });
}

// Single batched read pass (ZERO layout reads happen inside requestAnimationFrame!)
function measureLayout() {
  vh = window.innerHeight || 900;
  docHeight = document.documentElement.scrollHeight;

  if (isFineDesktop) {
    for (let i = 0; i < motionItems.length; i++) {
      motionItems[i].baseTop = getUntransformedTop(motionItems[i].el);
    }
    for (let i = 0; i < parallaxItems.length; i++) {
      parallaxItems[i].baseTop = getUntransformedTop(parallaxItems[i].el);
      parallaxItems[i].height = parallaxItems[i].el.offsetHeight || 400;
    }
    if (tiltPhoneEl) {
      tiltBaseTop = getUntransformedTop(tiltPhoneEl);
      tiltHeight = tiltPhoneEl.offsetHeight || 360;
    }
  }

  if (timelineTrackEl) {
    cachedTrackTop = getUntransformedTop(timelineTrackEl);
    cachedTrackHeight = Math.max(1, timelineTrackEl.offsetHeight);
    cachedBridgeHeight = connectorTrackEl ? Math.max(0, connectorTrackEl.offsetHeight) : 0;
    cachedContactTop = contactShellEl
      ? getUntransformedTop(contactShellEl)
      : cachedTrackTop + cachedTrackHeight + cachedBridgeHeight;

    for (let i = 0; i < timelineNodes.length; i++) {
      timelineNodes[i].top = getUntransformedTop(timelineNodes[i].el);
    }
  }

  buildContactBorderPaths();
  wakeMotionLoop();
}

function easeOutQuart(t) {
  return 1 - Math.pow(1 - t, 4);
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

// Lightweight Touch / Tablet / Mobile Directional Card Reveals (IntersectionObserver + Fail-Safe)
function revealTouchVisibleOrAbove() {
  if (isFineDesktop) return;
  const winH = window.innerHeight || 900;
  for (let i = 0; i < motionItems.length; i++) {
    const item = motionItems[i];
    if (!item.settled) {
      const rect = item.el.getBoundingClientRect();
      if (rect.top <= winH * 0.94) {
        item.el.classList.add('is-revealed');
        item.settled = true;
      }
    }
  }
}

if (!isFineDesktop) {
  // Apply subtle capped stagger delay so mobile side-entries cascade smoothly
  motionItems.forEach((item) => {
    if (item.stagger > 0) {
      item.el.style.transitionDelay = `${Math.min(0.14, item.stagger * 0.45).toFixed(2)}s`;
    }
  });

  if ('IntersectionObserver' in window) {
    const revealObs = new IntersectionObserver(
      (entries) => {
        for (let i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) {
            entries[i].target.classList.add('is-revealed');
            revealObs.unobserve(entries[i].target);
          }
        }
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.08 }
    );
    motionItems.forEach((item) => {
      if (item.el.closest('.v2-mobile-carousel') && window.innerWidth < 768) {
        item.el.classList.add('is-revealed');
        item.settled = true;
      } else {
        revealObs.observe(item.el);
      }
    });
  } else {
    motionItems.forEach((item) => item.el.classList.add('is-revealed'));
  }

  // Fail-safe on scroll stop so rapid flings never leave visible/passed cards hidden
  let touchScrollTimer = null;
  window.addEventListener(
    'scroll',
    () => {
      if (touchScrollTimer) clearTimeout(touchScrollTimer);
      touchScrollTimer = setTimeout(revealTouchVisibleOrAbove, 160);
    },
    { passive: true }
  );
  window.addEventListener('load', revealTouchVisibleOrAbove);
  setTimeout(revealTouchVisibleOrAbove, 260);
}

// 2B. Mobile-Only Infinite Centered Snap Carousels (starts on center Card 2 with Card 1 left & Card 3 right)
let lazyVideoObs = null;

(function initMobileInfiniteCarousels() {
  const tracks = Array.from(document.querySelectorAll('[data-carousel-track]'));
  if (!tracks.length) return;

  const states = tracks.map((track) => ({
    track,
    originals: Array.from(track.children),
    mounted: false,
    isTouching: false,
    recenterTimer: null,
    suppressWrap: false,
  }));

  function centerSlideInstant(track, slideEl) {
    if (!slideEl) return;
    const targetLeft = Math.max(0, slideEl.offsetLeft - (track.clientWidth - slideEl.offsetWidth) / 2);
    track.scrollLeft = targetLeft;
  }

  function getSetWidth(track, count) {
    const firstOrig = track.children[count];
    const firstRightClone = track.children[count * 2];
    if (firstOrig && firstRightClone) {
      const span = firstRightClone.offsetLeft - firstOrig.offsetLeft;
      if (span > 0) return span;
    }
    return 0;
  }

  function recenterLoopIfNeeded(st) {
    if (!st.mounted || st.isTouching || st.suppressWrap) return;
    const { track, originals } = st;
    const count = originals.length;
    if (count < 2 || track.children.length < count * 3) return;

    const setWidth = getSetWidth(track, count);
    if (setWidth <= 0) return;

    const center = track.scrollLeft + track.clientWidth / 2;
    let closestIdx = count + Math.floor(count / 2);
    let closestDist = Infinity;
    for (let i = 0; i < track.children.length; i++) {
      const child = track.children[i];
      const childCenter = child.offsetLeft + child.offsetWidth / 2;
      const dist = Math.abs(childCenter - center);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = i;
      }
    }

    if (closestIdx < count) {
      st.suppressWrap = true;
      track.scrollLeft += setWidth;
      requestAnimationFrame(() => {
        st.suppressWrap = false;
      });
    } else if (closestIdx >= count * 2) {
      st.suppressWrap = true;
      track.scrollLeft -= setWidth;
      requestAnimationFrame(() => {
        st.suppressWrap = false;
      });
    }
  }

  function mountInfinite(st) {
    if (st.mounted) return;
    const { track, originals } = st;
    const count = originals.length;
    if (count < 2) return;

    const beforeFrag = document.createDocumentFragment();
    const afterFrag = document.createDocumentFragment();

    originals.forEach((node) => {
      const cloneBefore = node.cloneNode(true);
      cloneBefore.setAttribute('data-carousel-clone', '1');
      cloneBefore.setAttribute('aria-hidden', 'true');
      cloneBefore.classList.add('is-revealed');
      cloneBefore.querySelectorAll('video.v2-lazy-video').forEach((v) => delete v.dataset.v2Obs);
      beforeFrag.appendChild(cloneBefore);

      const cloneAfter = node.cloneNode(true);
      cloneAfter.setAttribute('data-carousel-clone', '1');
      cloneAfter.setAttribute('aria-hidden', 'true');
      cloneAfter.classList.add('is-revealed');
      cloneAfter.querySelectorAll('video.v2-lazy-video').forEach((v) => delete v.dataset.v2Obs);
      afterFrag.appendChild(cloneAfter);
    });

    track.insertBefore(beforeFrag, track.firstChild);
    track.appendChild(afterFrag);
    st.mounted = true;
    observeLazyVideos(track);

    // Position silently on the middle card of the center set (index = count + 1 for 3 cards)
    const middleIndex = count + Math.floor(count / 2);
    const positionCenter = () => {
      if (!st.mounted) return;
      centerSlideInstant(track, track.children[middleIndex]);
    };
    positionCenter();
    requestAnimationFrame(positionCenter);
  }

  function unmountInfinite(st) {
    if (!st.mounted) return;
    const { track } = st;
    track.querySelectorAll('[data-carousel-clone="1"]').forEach((el) => el.remove());
    track.scrollLeft = 0;
    st.mounted = false;
  }

  states.forEach((st) => {
    const { track } = st;

    const scheduleRecenter = (delay) => {
      if (st.recenterTimer) clearTimeout(st.recenterTimer);
      st.recenterTimer = setTimeout(() => recenterLoopIfNeeded(st), delay);
    };

    track.addEventListener(
      'touchstart',
      () => {
        st.isTouching = true;
        if (st.recenterTimer) clearTimeout(st.recenterTimer);
      },
      { passive: true }
    );

    track.addEventListener(
      'touchend',
      () => {
        st.isTouching = false;
        scheduleRecenter(180);
      },
      { passive: true }
    );

    track.addEventListener(
      'touchcancel',
      () => {
        st.isTouching = false;
        scheduleRecenter(180);
      },
      { passive: true }
    );

    track.addEventListener(
      'scroll',
      () => {
        if (!st.mounted || st.suppressWrap) return;
        const count = st.originals.length;
        const setWidth = getSetWidth(track, count);
        // Immediate edge-guard if a fast fling approaches either outer wall
        if (setWidth > 0 && !st.isTouching) {
          const maxLeft = track.scrollWidth - track.clientWidth;
          if (track.scrollLeft < 24) {
            st.suppressWrap = true;
            track.scrollLeft += setWidth;
            requestAnimationFrame(() => {
              st.suppressWrap = false;
            });
            return;
          }
          if (track.scrollLeft > maxLeft - 24) {
            st.suppressWrap = true;
            track.scrollLeft -= setWidth;
            requestAnimationFrame(() => {
              st.suppressWrap = false;
            });
            return;
          }
        }
        if (!st.isTouching) {
          scheduleRecenter(120);
        }
      },
      { passive: true }
    );

    if ('onscrollend' in window) {
      track.addEventListener(
        'scrollend',
        () => {
          if (!st.isTouching) recenterLoopIfNeeded(st);
        },
        { passive: true }
      );
    }
  });

  function syncAllCarousels() {
    const isMobileSlider = window.innerWidth < 768;
    states.forEach((st) => {
      if (isMobileSlider) {
        mountInfinite(st);
      } else {
        unmountInfinite(st);
      }
    });
  }

  syncAllCarousels();
  window.addEventListener('load', () => {
    if (window.innerWidth < 768) {
      states.forEach((st) => {
        if (st.mounted) {
          const middleIndex = st.originals.length + Math.floor(st.originals.length / 2);
          if (st.track.scrollLeft === 0) {
            centerSlideInstant(st.track, st.track.children[middleIndex]);
          }
        }
      });
    }
  });

  let carouselResizeTimer = null;
  window.addEventListener(
    'resize',
    () => {
      if (carouselResizeTimer) clearTimeout(carouselResizeTimer);
      carouselResizeTimer = setTimeout(syncAllCarousels, 150);
    },
    { passive: true }
  );
})();

function snapMotionToScroll(targetY) {
  const atPageBottom = targetY + vh >= docHeight - 40;
  if (isFineDesktop) {
    for (let i = 0; i < motionItems.length; i++) {
      const item = motionItems[i];
      const viewportTop = item.baseTop - targetY;
      const startY = vh * (1.06 + item.stagger * 0.14);
      const endY = vh * (0.70 - item.stagger * 0.14);
      const rawProgress =
        atPageBottom && viewportTop < vh * 1.15
          ? 1
          : clamp01((startY - viewportTop) / Math.max(150, startY - endY));
      const target = easeOutQuart(rawProgress);
      item.current = target;
      if (target >= 0.992) {
        item.el.style.transform = '';
        item.el.style.opacity = '1';
        item.settled = true;
      } else if (viewportTop <= vh * 1.45) {
        const inv = 1 - target;
        const tx = item.preset.x * inv;
        const ty = item.preset.y * inv;
        const rot = item.preset.rot * inv;
        const sc = item.preset.scale + (1 - item.preset.scale) * target;
        const op = 0.18 + 0.82 * clamp01(target * 1.3);
        item.el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
        item.el.style.opacity = op.toFixed(3);
        item.settled = false;
      }
    }
  } else {
    revealTouchVisibleOrAbove();
  }

  if (timelineTrackEl && timelineBeamEl) {
    const maxScroll = Math.max(1, docHeight - vh);
    const sStart = cachedTrackTop - vh * 0.65;
    const sHandoff = Math.min(maxScroll - 160, cachedContactTop - vh * 0.62);
    spineProgressCurrent = atPageBottom
      ? 1
      : clamp01((targetY - sStart) / Math.max(120, sHandoff - sStart));
    const rawBorder = atPageBottom
      ? 1
      : clamp01((targetY - sHandoff) / Math.max(120, maxScroll - sHandoff));
    borderProgressCurrent = spineProgressCurrent >= 0.96 || atPageBottom ? rawBorder : 0;
  }

  lastObservedScrollY = targetY;
  wakeMotionLoop();
}

// On-Demand Animation Loop (runs ONLY when scrolling/animating; 0% idle CPU!)
let motionRafId = null;
let lastFrameTime = performance.now();
let lastObservedScrollY = -1;

function wakeMotionLoop() {
  if (motionRafId !== null) return;
  lastFrameTime = performance.now();
  if (lenisInstance) {
    // Prevent stale multi-second deltaTime jump on first Lenis frame after idle sleep
    lenisInstance.time = 0;
  }
  motionRafId = requestAnimationFrame(updateMotionFrame);
}

function updateMotionFrame(time) {
  motionRafId = null;

  if (lenisInstance) {
    lenisInstance.raf(time);
  }

  const dt = Math.min(0.2, Math.max(0.004, (time - lastFrameTime) / 1000));
  lastFrameTime = time;
  const smoothAlpha = 1 - Math.exp(-dt * 12);
  const parallaxAlpha = 1 - Math.exp(-dt * 10);

  const scrollY = window.scrollY;
  const scrollChanged = Math.abs(scrollY - lastObservedScrollY) > 0.25;
  lastObservedScrollY = scrollY;

  const atPageBottom = scrollY + vh >= docHeight - 40;
  const lenisActive = Boolean(
    lenisInstance &&
      (lenisInstance.isScrolling ||
        Math.abs((lenisInstance.targetScroll || 0) - (lenisInstance.animatedScroll || 0)) > 0.5)
  );
  let needsNextFrame = scrollChanged || lenisActive;

  // Desktop-only scrubbed card directional motion & parallax (reads ONLY cached baseTop!)
  if (isFineDesktop) {
    for (let i = 0; i < motionItems.length; i++) {
      const item = motionItems[i];
      const viewportTop = item.baseTop - scrollY;

      // Skip far off-screen items
      if (viewportTop > vh * 1.45 && item.current <= 0.004) continue;
      if (viewportTop < -vh * 1.2 && item.settled) continue;

      const startY = vh * (1.06 + item.stagger * 0.14);
      const endY = vh * (0.70 - item.stagger * 0.14);
      const rawProgress =
        atPageBottom && viewportTop < vh * 1.15
          ? 1
          : clamp01((startY - viewportTop) / Math.max(150, startY - endY));
      const target = easeOutQuart(rawProgress);

      const diff = target - item.current;
      if (Math.abs(diff) > 0.003) {
        item.current += diff * smoothAlpha;
        item.settled = false;
        needsNextFrame = true;
      } else {
        item.current = target;
      }

      const inv = 1 - item.current;
      if (item.current >= 0.992 && target >= 0.999) {
        if (!item.settled) {
          item.el.style.transform = '';
          item.el.style.opacity = '1';
          item.settled = true;
        }
      } else {
        const tx = item.preset.x * inv;
        const ty = item.preset.y * inv;
        const rot = item.preset.rot * inv;
        const sc = item.preset.scale + (1 - item.preset.scale) * item.current;
        const op = 0.18 + 0.82 * clamp01(item.current * 1.3);
        item.el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
        item.el.style.opacity = op.toFixed(3);
      }
    }

    // Parallax only for elements currently near viewport
    for (let i = 0; i < parallaxItems.length; i++) {
      const item = parallaxItems[i];
      const topRel = item.baseTop - scrollY;
      if (topRel > vh * 1.4 || topRel + item.height < -vh * 0.6) continue;
      const centerOffset = topRel + item.height * 0.5 - vh * 0.5;
      const targetY = Math.max(-70, Math.min(70, -centerOffset * item.speed));
      const diff = targetY - item.currentY;
      if (Math.abs(diff) > 0.15) {
        item.currentY += diff * parallaxAlpha;
        needsNextFrame = true;
      } else {
        item.currentY = targetY;
      }
      item.el.style.transform = `translate3d(0, ${item.currentY.toFixed(1)}px, 0)`;
    }

    // About phone tilt only when near viewport
    if (tiltPhoneEl) {
      const topRel = tiltBaseTop - scrollY;
      if (topRel < vh * 1.2 && topRel + tiltHeight > -vh * 0.3) {
        const progress = clamp01((vh - topRel) / (vh + tiltHeight));
        const targetDeg = 16 - progress * 12;
        const diff = targetDeg - tiltCurrent;
        if (Math.abs(diff) > 0.05) {
          tiltCurrent += diff * parallaxAlpha;
          needsNextFrame = true;
        } else {
          tiltCurrent = targetDeg;
        }
        tiltPhoneEl.style.transform = `rotate(${tiltCurrent.toFixed(2)}deg) translate3d(0, ${((0.5 - progress) * 14).toFixed(1)}px, 0)`;
      }
    }
  }

  // Continuous Experience Spine -> Connector -> Contact Dual-Side Perimeter Border (cached coords!)
  if (timelineTrackEl && timelineBeamEl) {
    const totalVertical = cachedTrackHeight + cachedBridgeHeight;
    const maxScroll = Math.max(1, docHeight - vh);
    const sStart = cachedTrackTop - vh * 0.65;
    const sHandoff = Math.min(maxScroll - 160, cachedContactTop - vh * 0.62);

    const targetSpine = atPageBottom
      ? 1
      : clamp01((scrollY - sStart) / Math.max(120, sHandoff - sStart));
    const spineDiff = targetSpine - spineProgressCurrent;

    if (Math.abs(spineDiff) > 0.002) {
      spineProgressCurrent += spineDiff * (isFineDesktop ? smoothAlpha : 0.35);
      needsNextFrame = true;
    } else {
      spineProgressCurrent = targetSpine;
    }
    if (targetSpine >= 0.999 && spineProgressCurrent >= 0.99) spineProgressCurrent = 1;
    if (targetSpine <= 0.001 && spineProgressCurrent <= 0.005) spineProgressCurrent = 0;

    const filledVerticalPx = spineProgressCurrent * totalVertical;
    const expScale = clamp01(filledVerticalPx / cachedTrackHeight);
    timelineBeamEl.style.transform = `scaleY(${expScale.toFixed(4)})`;

    if (connectorBeamEl && cachedBridgeHeight > 0) {
      const bridgeScale = clamp01((filledVerticalPx - cachedTrackHeight) / cachedBridgeHeight);
      connectorBeamEl.style.transform = `scaleY(${bridgeScale.toFixed(4)})`;
    }

    const beamBottomDocY = cachedTrackTop + filledVerticalPx;
    for (let i = 0; i < timelineNodes.length; i++) {
      const shouldBeActive = beamBottomDocY >= timelineNodes[i].top - 16;
      if (shouldBeActive !== timelineNodes[i].active) {
        timelineNodes[i].active = shouldBeActive;
        timelineNodes[i].el.classList.toggle('is-active', shouldBeActive);
      }
    }

    if (contactHalfLen > 0) {
      const rawBorder = atPageBottom
        ? 1
        : clamp01((scrollY - sHandoff) / Math.max(120, maxScroll - sHandoff));
      const targetBorder = spineProgressCurrent >= 0.96 || atPageBottom ? rawBorder : 0;
      const borderDiff = targetBorder - borderProgressCurrent;

      if (Math.abs(borderDiff) > 0.002) {
        borderProgressCurrent += borderDiff * (isFineDesktop ? smoothAlpha : 0.35);
        needsNextFrame = true;
      } else {
        borderProgressCurrent = targetBorder;
      }
      if (targetBorder >= 0.999 && borderProgressCurrent >= 0.99) borderProgressCurrent = 1;
      if (targetBorder <= 0.001 && borderProgressCurrent <= 0.005) borderProgressCurrent = 0;

      const offset = contactHalfLen * (1 - borderProgressCurrent);
      const opacityStr = borderProgressCurrent > 0.004 ? '1' : '0';

      const paths = isFineDesktop
        ? [contactPathRight, contactPathLeft, contactGlowRight, contactGlowLeft]
        : [contactPathRight, contactPathLeft];
      for (let i = 0; i < paths.length; i++) {
        if (!paths[i]) continue;
        paths[i].style.strokeDashoffset = `${offset.toFixed(2)}`;
        paths[i].style.opacity = opacityStr;
      }

      if (contactJunctionTop) {
        contactJunctionTop.classList.toggle('is-lit', spineProgressCurrent >= 0.97);
      }
      if (contactJunctionBottom) {
        contactJunctionBottom.classList.toggle('is-lit', borderProgressCurrent >= 0.985);
      }
    }
  }

  if (needsNextFrame) {
    motionRafId = requestAnimationFrame(updateMotionFrame);
  }
}

// Re-measure cleanly on resize / font load / layout settle (debounced)
let resizeTimer = null;
function scheduleMeasure() {
  if (resizeTimer) clearTimeout(resizeTimer);
  resizeTimer = setTimeout(measureLayout, 120);
}

measureLayout();
window.addEventListener('load', measureLayout);
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(measureLayout);
}
window.addEventListener('resize', scheduleMeasure, { passive: true });
if (typeof ResizeObserver === 'function' && contactShellEl) {
  new ResizeObserver(scheduleMeasure).observe(contactShellEl);
}

window.addEventListener('scroll', wakeMotionLoop, { passive: true });
if (lenisInstance) {
  window.addEventListener('wheel', wakeMotionLoop, { passive: true });
}

// 3. Floating Sticky Nav Bar & Back-to-Top Visibility
const stickyBar = document.getElementById('v2StickyNav');
const backToTopBtn = document.getElementById('v2BackToTop');
let stickyVisible = false;
let topBtnVisible = false;

function syncScrollBars(y) {
  if (stickyBar) {
    const showSticky = y > 520;
    if (showSticky !== stickyVisible) {
      stickyVisible = showSticky;
      stickyBar.classList.toggle('-translate-y-24', !showSticky);
      stickyBar.classList.toggle('opacity-0', !showSticky);
      stickyBar.classList.toggle('pointer-events-none', !showSticky);
    }
  }
  if (backToTopBtn) {
    const showTop = y > 400;
    if (showTop !== topBtnVisible) {
      topBtnVisible = showTop;
      backToTopBtn.classList.toggle('translate-y-20', !showTop);
      backToTopBtn.classList.toggle('opacity-0', !showTop);
      backToTopBtn.classList.toggle('pointer-events-none', !showTop);
    }
  }
}

window.addEventListener(
  'scroll',
  () => {
    syncScrollBars(window.scrollY);
  },
  { passive: true }
);
syncScrollBars(window.scrollY);

// Active Section Highlight for Sticky Nav Pills
const navLinks = document.querySelectorAll('.v2-section-link');
const sections = document.querySelectorAll('section[id]');

function setActiveSectionLink(id) {
  if (!navLinks.length) return;
  navLinks.forEach((link) => {
    link.classList.toggle('is-current', link.getAttribute('href') === `#${id}`);
  });
}

if ('IntersectionObserver' in window && navLinks.length && sections.length) {
  const sectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          setActiveSectionLink(entry.target.getAttribute('id'));
        }
      });
    },
    { rootMargin: '-35% 0px -55% 0px' }
  );
  sections.forEach((sec) => sectionObserver.observe(sec));
}

// 3B. Seamless Scroll Position Preservation across ES <-> EN Language Switch
const LANG_SCROLL_KEY = 'v2LangScroll';

function saveLangScrollPosition() {
  try {
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const curVh = window.innerHeight || 900;
    const curDocH = document.documentElement.scrollHeight || 1;
    const atBottom = scrollY > 100 && scrollY + curVh >= curDocH - 36;
    const anchorY = scrollY + 120;
    let sectionId = 'hero';
    let sectionOffsetRatio = 0;

    for (let i = 0; i < sections.length; i++) {
      const sec = sections[i];
      const top = getUntransformedTop(sec);
      if (top <= anchorY) {
        sectionId = sec.id;
        const h = Math.max(1, sec.offsetHeight);
        sectionOffsetRatio = clamp01((anchorY - top) / h);
      }
    }

    sessionStorage.setItem(
      LANG_SCROLL_KEY,
      JSON.stringify({
        sectionId,
        sectionOffsetRatio,
        scrollY,
        atBottom,
        ts: Date.now(),
      })
    );
  } catch (_) {}
}

const supportsCrossDocVT = 'onpagereveal' in window;

document.querySelectorAll('a[hreflang]').forEach((langLink) => {
  langLink.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    saveLangScrollPosition();
    if (!supportsCrossDocVT) {
      e.preventDefault();
      document.documentElement.classList.add('v2-lang-leaving');
      setTimeout(() => {
        window.location.href = langLink.href;
      }, 170);
    }
  });
});

window.addEventListener('pageshow', () => {
  document.documentElement.classList.remove('v2-lang-leaving', 'v2-lang-entering', 'v2-lang-snap');
});

function computeTargetYFromLangData(data) {
  const curVh = window.innerHeight || 900;
  const curDocH = document.documentElement.scrollHeight;
  const maxScroll = Math.max(0, curDocH - curVh);
  let targetY = data.atBottom ? maxScroll : (data.scrollY || 0);
  if (!data.atBottom && data.sectionId) {
    const targetSec = document.getElementById(data.sectionId);
    if (targetSec) {
      const secTop = getUntransformedTop(targetSec);
      const secH = Math.max(1, targetSec.offsetHeight);
      targetY = Math.round(secTop + (data.sectionOffsetRatio || 0) * secH - 120);
    }
  }
  return Math.max(0, Math.min(maxScroll, targetY));
}

function applyLangScrollTarget(targetY, sectionId) {
  window.scrollTo(0, targetY);
  if (lenisInstance) {
    lenisInstance.scrollTo(targetY, { immediate: true, force: true });
  }
  syncScrollBars(targetY);
  if (sectionId) {
    setActiveSectionLink(sectionId);
  }
  snapMotionToScroll(targetY);
}

function restoreLangScrollPosition() {
  if (document.prerendering) return;
  let data = null;
  try {
    const raw = sessionStorage.getItem(LANG_SCROLL_KEY);
    if (!raw) return;
    sessionStorage.removeItem(LANG_SCROLL_KEY);
    data = JSON.parse(raw);
  } catch (_) {
    return;
  }

  if (!data || Date.now() - data.ts > 10000) {
    document.documentElement.classList.remove('v2-lang-entering', 'v2-lang-snap');
    return;
  }

  document.documentElement.classList.add('v2-hero-settled');

  if (data.scrollY < 20 && !data.atBottom) {
    if ('scrollRestoration' in history) history.scrollRestoration = 'auto';
    document.documentElement.classList.remove('v2-lang-snap');
    if (document.documentElement.classList.contains('v2-lang-entering')) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          document.documentElement.classList.remove('v2-lang-entering');
        });
      });
    }
    return;
  }

  measureLayout();
  const initialTargetY = computeTargetYFromLangData(data);
  applyLangScrollTarget(initialTargetY, data.sectionId);

  requestAnimationFrame(() => {
    document.documentElement.classList.remove('v2-lang-snap');
    if (document.documentElement.classList.contains('v2-lang-entering')) {
      requestAnimationFrame(() => {
        document.documentElement.classList.remove('v2-lang-entering');
      });
    }
  });

  setTimeout(() => {
    document.documentElement.classList.remove('v2-lang-entering', 'v2-lang-snap', 'v2-lang-leaving');
  }, 500);

  let userMoved = false;
  const markMoved = () => {
    userMoved = true;
  };
  window.addEventListener('wheel', markMoved, { passive: true, once: true });
  window.addEventListener('touchstart', markMoved, { passive: true, once: true });
  window.addEventListener('keydown', markMoved, { passive: true, once: true });

  const refineAfterFonts = () => {
    if (!userMoved) {
      measureLayout();
      const refinedY = computeTargetYFromLangData(data);
      if (Math.abs(refinedY - window.scrollY) > 16) {
        applyLangScrollTarget(refinedY, data.sectionId);
      }
    }
    if ('scrollRestoration' in history) {
      history.scrollRestoration = 'auto';
    }
  };

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => setTimeout(refineAfterFonts, 40));
  } else {
    setTimeout(refineAfterFonts, 120);
  }
}

if (document.prerendering) {
  document.addEventListener('prerenderingchange', restoreLangScrollPosition, { once: true });
} else {
  restoreLangScrollPosition();
}

// 4. Smart Lazy Video Streaming (0 KB on initial load; auto-plays visible cards on both Desktop & Mobile, pausing offscreen ones)
const pendingAutoplayVideos = new Set();

function ensureSilentInline(video) {
  if (!video) return;
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');
}

function hydrateVideo(video) {
  if (!video) return;
  ensureSilentInline(video);
  if (video.dataset.hydrated === '1') return;
  const sources = video.querySelectorAll('source[data-src]');
  let updated = false;
  sources.forEach((srcEl) => {
    srcEl.src = srcEl.dataset.src;
    srcEl.removeAttribute('data-src');
    updated = true;
  });
  if (updated) {
    video.dataset.hydrated = '1';
    video.load();
  }
}

function tryPlayVideo(video) {
  if (!video) return;
  ensureSilentInline(video);
  const p = video.play();
  if (p && typeof p.catch === 'function') {
    p.catch(() => {
      pendingAutoplayVideos.add(video);
    });
  }
}

function resumePendingVideos() {
  if (!pendingAutoplayVideos.size) return;
  pendingAutoplayVideos.forEach((video) => {
    if (document.body.contains(video)) {
      ensureSilentInline(video);
      video.play().then(() => pendingAutoplayVideos.delete(video)).catch(() => {});
    } else {
      pendingAutoplayVideos.delete(video);
    }
  });
}

window.addEventListener('touchstart', resumePendingVideos, { passive: true });
window.addEventListener('pointerdown', resumePendingVideos, { passive: true });

if ('IntersectionObserver' in window) {
  lazyVideoObs = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const video = entry.target;
        if (entry.isIntersecting) {
          hydrateVideo(video);
          tryPlayVideo(video);
        } else {
          pendingAutoplayVideos.delete(video);
          if (video.dataset.hydrated === '1' && !video.paused) {
            video.pause();
          }
        }
      });
    },
    isFineDesktop
      ? { rootMargin: '220px 0px', threshold: 0.05 }
      : { rootMargin: '40px 0px', threshold: 0.35 }
  );
}

function observeLazyVideos(scopeEl = document) {
  if (!lazyVideoObs || !scopeEl) return;
  scopeEl.querySelectorAll('video.v2-lazy-video').forEach((v) => {
    ensureSilentInline(v);
    if (v.dataset.v2Obs === '1') return;
    v.dataset.v2Obs = '1';
    lazyVideoObs.observe(v);
  });
}

observeLazyVideos(document);

// 5. Mobile Menu & Modals Logic with Browser/Phone Back-Button Support (History API)
const mobileMenuBtns = document.querySelectorAll('#v2MobileMenuBtn, #v2StickyMenuBtn');
const mobileMenuClose = document.getElementById('v2MobileMenuClose');
const mobileMenu = document.getElementById('v2MobileMenu');

let activeModalId = null;
let mobileMenuOpen = false;

function openMobileMenu() {
  if (!mobileMenu || mobileMenuOpen) return;
  mobileMenuOpen = true;
  mobileMenu.classList.remove('opacity-0', 'pointer-events-none');
  document.body.style.overflow = 'hidden';
  if (lenisInstance) lenisInstance.stop();
  try {
    history.pushState({ v2Overlay: 'mobile-menu' }, '', window.location.pathname + window.location.search);
  } catch (_) {}
}

function closeMobileMenuDom() {
  if (!mobileMenu || !mobileMenuOpen) return;
  mobileMenuOpen = false;
  mobileMenu.classList.add('opacity-0', 'pointer-events-none');
  document.body.style.overflow = '';
  if (lenisInstance) lenisInstance.start();
}

function closeMobileMenu(fromPopState = false) {
  if (!mobileMenuOpen) return;
  closeMobileMenuDom();
  if (!fromPopState && history.state && history.state.v2Overlay === 'mobile-menu') {
    history.back();
  }
}

mobileMenuBtns.forEach((btn) => {
  btn.addEventListener('click', openMobileMenu);
});

if (mobileMenuClose) {
  mobileMenuClose.addEventListener('click', () => closeMobileMenu(false));
}

// 6. Modals Logic (On-demand video loading + Phone Back button closes modal cleanly)
function closeModalDom(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  const modalVideo = modal.querySelector('video');
  if (modalVideo && !modalVideo.paused) {
    modalVideo.pause();
  }
  modal.classList.add('opacity-0', 'pointer-events-none');
  const inner = modal.querySelector('.v2-modal-panel');
  if (inner) inner.classList.add('scale-95');
  document.body.style.overflow = '';
  if (lenisInstance) lenisInstance.start();
  if (activeModalId === id) activeModalId = null;
}

window.openModal = function (id) {
  const modal = document.getElementById(id);
  if (!modal) return;

  // Close any already-open modal cleanly first
  if (activeModalId && activeModalId !== id) {
    closeModalDom(activeModalId);
  }

  activeModalId = id;
  modal.classList.remove('opacity-0', 'pointer-events-none');
  const inner = modal.querySelector('.v2-modal-panel');
  if (inner) {
    inner.classList.remove('scale-95');
    inner.scrollTop = 0;
  }
  document.body.style.overflow = 'hidden';
  if (lenisInstance) lenisInstance.stop();

  const modalVideo = modal.querySelector('video');
  if (modalVideo) {
    hydrateVideo(modalVideo);
    modalVideo.play().catch(() => {});
  }

  // Push history entry so mobile hardware/gesture Back button closes the modal instead of leaving the site
  if (!history.state || history.state.v2Overlay !== id) {
    try {
      history.pushState({ v2Overlay: id }, '', window.location.pathname + window.location.search);
    } catch (_) {}
  }
};

window.closeModal = function (id, fromPopState = false) {
  closeModalDom(id);
  if (!fromPopState && history.state && history.state.v2Overlay === id) {
    history.back();
  }
};

window.closeModalOutside = function (event, id) {
  if (event.target.id === id) {
    window.closeModal(id, false);
  }
};

// Intercept phone/browser Back button when a modal or mobile drawer is open
window.addEventListener('popstate', () => {
  if (activeModalId) {
    closeModalDom(activeModalId);
  } else if (mobileMenuOpen) {
    closeMobileMenuDom();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (activeModalId) {
      window.closeModal(activeModalId, false);
    } else if (mobileMenuOpen) {
      closeMobileMenu(false);
    }
  }
});

// 7. Service Card Click -> Pre-select Checkbox & Smooth Scroll to Contact
window.selectServiceAndScroll = function (serviceValue) {
  const checkbox = document.querySelector(`input[name="servicios"][value="${serviceValue}"]`);
  if (checkbox) {
    checkbox.checked = true;
  }
  const contact = document.getElementById('contact');
  if (contact) {
    smoothScrollToEl(contact, -80);
  }
};

// 8. Netlify Form AJAX Submit Handler (Bilingual ES / EN)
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
      .then((res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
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

// 9. Custom Glowing Orange Comet-Dot Pointer (Desktop fine-pointer only)
(function initCometCursor() {
  const canvas = document.getElementById('v2CursorCanvas');
  if (!canvas || !isFineDesktop) return;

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
  const FOLLOW_SPEED = 14.5;
  const trail = [];

  let rafId = null;
  let lastCursorTime = performance.now();

  const INTERACTIVE_SELECTOR = 'a, button, input, textarea, select, label, [role="button"], .v2-service-card';

  function startLoop() {
    if (rafId !== null) return;
    lastCursorTime = performance.now();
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
    const dt = Math.min(Math.max((now - lastCursorTime) / 1000, 0.001), 0.05);
    lastCursorTime = now;

    const followAlpha = 1 - Math.exp(-dt * FOLLOW_SPEED);
    headX += (targetX - headX) * followAlpha;
    headY += (targetY - headY) * followAlpha;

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

    while (trail.length > 0 && now - trail[0].t > TRAIL_LIFE_MS) {
      trail.shift();
    }

    ctx.clearRect(0, 0, width, height);

    if (visibilityAlpha > 0.005) {
      const pts = trail.length > 0 ? trail.concat([{ x: headX, y: headY, t: now }]) : [];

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
          const strength = Math.pow(1 - age, 0.85) * Math.pow(posFactor, 0.95);
          if (strength <= 0.01) continue;

          ctx.beginPath();
          ctx.moveTo(startX, startY);
          ctx.quadraticCurveTo(p1.x, p1.y, endX, endY);
          ctx.strokeStyle = `rgba(243, 91, 26, ${(strength * 0.44 * visibilityAlpha).toFixed(3)})`;
          ctx.lineWidth = 1.0 + strength * 8.0;
          ctx.stroke();

          const greenChannel = Math.round(108 + strength * 88);
          const blueChannel = Math.round(32 + strength * 80);
          ctx.beginPath();
          ctx.moveTo(startX, startY);
          ctx.quadraticCurveTo(p1.x, p1.y, endX, endY);
          ctx.strokeStyle = `rgba(255, ${greenChannel}, ${blueChannel}, ${(strength * 0.98 * visibilityAlpha).toFixed(3)})`;
          ctx.lineWidth = 0.4 + strength * 3.0;
          ctx.stroke();
        }
      }

      const haloRadius = (isPointerDown ? 26 : 20) + currentHoverMix * 8;
      const haloGrad = ctx.createRadialGradient(headX, headY, 0, headX, headY, haloRadius);
      haloGrad.addColorStop(0, `rgba(255, 138, 56, ${(0.48 * visibilityAlpha).toFixed(3)})`);
      haloGrad.addColorStop(0.42, `rgba(243, 91, 26, ${(0.20 * visibilityAlpha).toFixed(3)})`);
      haloGrad.addColorStop(1, 'rgba(243, 91, 26, 0)');
      ctx.beginPath();
      ctx.arc(headX, headY, haloRadius, 0, Math.PI * 2);
      ctx.fillStyle = haloGrad;
      ctx.fill();

      if (currentHoverMix > 0.03) {
        ctx.beginPath();
        ctx.arc(headX, headY, currentRadius + 5.5, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 146, 62, ${(currentHoverMix * 0.55 * visibilityAlpha).toFixed(3)})`;
        ctx.lineWidth = 1.15;
        ctx.stroke();
      }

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

// 10. Dynamic Copyright Year (auto-updates to 2027, 2028, ... on Jan 1 at 00:00)
const currentYear = new Date().getFullYear();
if (currentYear >= 2026) {
  document.querySelectorAll('.v2-year').forEach((el) => {
    el.textContent = String(currentYear);
  });
}

