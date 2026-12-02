/* ==========================================================================
   SHAFRA · Luxury Barbershop — script.js
   --------------------------------------------------------------------------
   All motion is GSAP 3 + ScrollTrigger, with optional Lenis smooth scroll.
   Every timing value lives in CFG so delays can be tuned in one place.

   00 · CONFIG & HELPERS        09 · Parallax
   01 · Smooth scroll           10 · Service hover preview
   02 · Preloader               11 · Horizontal gallery
   03 · Cursor + magnetic       12 · Master card tilt
   04 · Navigation + menu       13 · Testimonials slider
   05 · Hero                    14 · Booking form
   06 · Marquees                15 · Opening hours
   07 · Reveal engine           16 · Scroll progress + misc
   08 · Counters                17 · Boot
   ========================================================================== */

(function () {
  'use strict';

  /* ======================== 00 · CONFIG & HELPERS ======================== */

  /** Central timing table — edit delays here, nowhere else. */
  const CFG = {
    preloader: {
      count: 1.25,         // counter 0 → 100
      fadeOut: 0.4,        // inner block leaves
      curtain: 0.9,        // curtain panels lift
      curtainStagger: 0.07,
      heroStartOffset: 0.12 // hero intro starts this far into the curtain
    },
    hero: {
      media: 2.2, line: 1.4, lineStagger: 0.1,
      char: 0.016, row: 1.0, frameStagger: 0.07
    },
    marquee: {
      speed: 95,           // px per second (fallback)
      boost: 2.4,          // max speed multiplier on fast scrolling
      settle: 1.1          // seconds to ease back to normal
    },
    slider: {
      autoplay: 5500, out: 0.5, in: 0.85, swipe: 45
    },
    toast: { in: 0.6, visible: 4, out: 0.5 },
    form: { feedback: 0.7 },
    scroll: { offset: -70, duration: 1.4 },
    reveal: { start: 'top 88%', y: 34, stagger: 0.09 },
    loaderGuard: 4500,     // hard fallback if the loader never finishes
    foundedYear: 1998      // ← used to compute years dynamically (NEW)
  };

  const MARQUEE_CONTENT = {
    mq1: ['The Royal Cut', 'Beard Sculpting', 'Straight Razor Shave', 'Skin Ritual',
          'Colour & Blending', 'Groom Package', 'Event Styling', 'Free Consultation'],
    mq2: ['Book your chair', 'Limited chairs daily', 'Arabic coffee on us', '7-day guarantee',
          'One master per chair', 'Always sterilised']
  };

  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
  const onReady = (fn) => (document.readyState === 'loading'
    ? document.addEventListener('DOMContentLoaded', fn) : fn());

  const hasGSAP = typeof window.gsap !== 'undefined';
  const hasST = typeof window.ScrollTrigger !== 'undefined';
  const hasLenis = typeof window.Lenis !== 'undefined';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = window.matchMedia('(hover: none), (pointer: coarse)').matches;

  if (hasGSAP && hasST) gsap.registerPlugin(ScrollTrigger);
  if (hasGSAP) {
    gsap.defaults({ ease: 'power3.out', duration: 1 });
    gsap.config({ nullTargetWarn: false });
  }

  /** English number formatting: 42000 → "42,000", 4.9 → "4.9". */
  function formatNum(n) {
    return n % 1 !== 0 ? n.toFixed(1) : Math.round(n).toLocaleString('en-US');
  }

  /** Split into word masks. Never splits individual characters — Arabic (and
   *  ligature-heavy faces) must keep their shaping, and words read cleaner. */
  function splitWords(el) {
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!text) return [];
    el.setAttribute('aria-label', text);
    const frag = document.createDocumentFragment();
    text.split(' ').forEach((word) => {
      const wrap = document.createElement('span');
      wrap.className = 'w-wrap';
      wrap.setAttribute('aria-hidden', 'true');
      const inner = document.createElement('span');
      inner.className = 'w';
      inner.textContent = word;
      wrap.appendChild(inner);
      frag.appendChild(wrap);
      frag.appendChild(document.createTextNode(' '));
    });
    el.textContent = '';
    el.appendChild(frag);
    return $$('.w', el);
  }

  /** Split into characters — used only for the Latin hero line. */
  function splitChars(el) {
    const text = (el.textContent || '').trim();
    el.setAttribute('aria-label', text);
    el.textContent = '';
    const frag = document.createDocumentFragment();
    text.split('').forEach((ch) => {
      const s = document.createElement('span');
      s.className = 'ch';
      s.textContent = ch === ' ' ? '\u00A0' : ch;
      frag.appendChild(s);
    });
    el.appendChild(frag);
    return $$('.ch', el);
  }

  /** Run once after webfonts settle — critical for anything width-based. */
  function afterFonts(fn) {
    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(fn).catch(fn);
    } else {
      window.addEventListener('load', fn, { once: true });
    }
  }

  const App = { lenis: null, menuOpen: false, heroIntro: null, marquees: [] };

  /* ======================== 01 · SMOOTH SCROLL =========================== */
  function initSmoothScroll() {
    if (!hasLenis || reduced) return;
    App.lenis = new Lenis({
      duration: 1.15,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.5,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t))
    });
    if (hasST) App.lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => App.lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  function scrollToTarget(target) {
    const el = typeof target === 'string' ? $(target) : target;
    if (!el) return;
    if (App.lenis) App.lenis.scrollTo(el, { offset: CFG.scroll.offset, duration: CFG.scroll.duration });
    else el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }

  /* ========================== 02 · PRELOADER ============================= */
  function initPreloader(onDone) {
    const pre = $('#preloader');
    const bar = $('#preBar');
    const count = $('#preCount');

    const finish = () => {
      if (pre) pre.style.display = 'none';
      document.body.classList.remove('is-locked');
      if (App.lenis) App.lenis.start();
      if (hasST) ScrollTrigger.refresh();
      onDone();
    };

    if (!pre) { finish(); return; }
    document.body.classList.add('is-locked');
    if (App.lenis) App.lenis.stop();

    if (!hasGSAP || reduced) { finish(); return; }

    const P = CFG.preloader;
    const state = { v: 0 };

    gsap.timeline({ onComplete: finish })
      .from('#preMono', { y: 40, opacity: 0, duration: .8, ease: 'expo.out' }, 0)
      .from('#preSub', { opacity: 0, duration: .7 }, .15)
      .to(state, {
        v: 100, duration: P.count, ease: 'power2.inOut',
        onUpdate: () => {
          const v = Math.round(state.v);
          if (count) count.textContent = String(v).padStart(2, '0');
          if (bar) bar.style.transform = 'scaleX(' + v / 100 + ')';
        }
      }, .05)
      .to('.preloader__inner', { opacity: 0, y: -30, duration: P.fadeOut, ease: 'power2.in' }, '>-0.1')
      .addLabel('curtain')
      .to('.preloader__curtains i', {
        yPercent: -101, duration: P.curtain, ease: 'expo.inOut', stagger: P.curtainStagger
      }, 'curtain')
      .call(() => { if (App.heroIntro) App.heroIntro.play(); }, null, 'curtain+=' + P.heroStartOffset);
  }

  /* =================== 03 · CURSOR + MAGNETIC ELEMENTS =================== */
  function initCursor() {
    if (touch || !hasGSAP) return;
    const dot = $('#cursorDot');
    const ring = $('#cursorRing');
    if (!dot || !ring) return;

    const ringLabel = $('span', ring);
    const LABELS = { drag: 'Drag', svc: 'Book', master: 'Book' };
    const HOT = 'a, button, [data-cursor], .svc, .gal__panel, .master';

    const xTo = gsap.quickTo(dot, 'x', { duration: .12, ease: 'power3' });
    const yTo = gsap.quickTo(dot, 'y', { duration: .12, ease: 'power3' });
    const rxTo = gsap.quickTo(ring, 'x', { duration: .55, ease: 'power3' });
    const ryTo = gsap.quickTo(ring, 'y', { duration: .55, ease: 'power3' });

    gsap.set([dot, ring], { xPercent: -50, yPercent: -50, opacity: 0 });

    window.addEventListener('mousemove', (e) => {
      gsap.to([dot, ring], { opacity: 1, duration: .4, overwrite: 'auto' });
      xTo(e.clientX); yTo(e.clientY); rxTo(e.clientX); ryTo(e.clientY);
    }, { passive: true });

    document.addEventListener('mouseleave', () => gsap.to([dot, ring], { opacity: 0, duration: .3 }));

    document.body.addEventListener('mouseover', (e) => {
      const t = e.target.closest(HOT);
      if (!t) return;
      ring.classList.add('is-active');
      const key = t.getAttribute('data-cursor') ||
        (t.classList.contains('svc') ? 'svc' : t.classList.contains('master') ? 'master' : '');
      if (LABELS[key]) {
        if (ringLabel) ringLabel.textContent = LABELS[key];
        ring.classList.add('is-label');
      }
    });
    document.body.addEventListener('mouseout', (e) => {
      if (e.target.closest(HOT)) ring.classList.remove('is-active', 'is-label');
    });
  }

  function initMagnetic() {
    if (touch || !hasGSAP) return;
    $$('[data-magnetic]').forEach((el) => {
      const xTo = gsap.quickTo(el, 'x', { duration: .7, ease: 'power3' });
      const yTo = gsap.quickTo(el, 'y', { duration: .7, ease: 'power3' });
      el.addEventListener('mousemove', (e) => {
        const r = el.getBoundingClientRect();
        xTo((e.clientX - (r.left + r.width / 2)) * .35);
        yTo((e.clientY - (r.top + r.height / 2)) * .45);
      });
      el.addEventListener('mouseleave', () => { xTo(0); yTo(0); });
    });
  }
  
/* ====================== 04 · NAVIGATION + MENU ========================= */
function initNav() {
  const nav = $('#nav');
  const burger = $('#burger');
  const menu = $('#menu');
  if (!nav) return;

  const onScroll = () => nav.classList.toggle('is-stuck', window.scrollY > 40);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  let menuTl = null;
  if (hasGSAP && menu) {
    menuTl = gsap.timeline({ paused: true });
    menuTl
      .set(menu, { visibility: 'visible' })
      .fromTo(menu, { clipPath: 'inset(0% 0% 100% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: .85, ease: 'expo.inOut' })
      .fromTo('.menu__link', { yPercent: 130 }, { yPercent: 0, duration: .9, stagger: .06, ease: 'expo.out' }, '-=0.42')
      .fromTo('.menu__foot > div', { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: .7, stagger: .09 }, '-=0.6')
      .fromTo('.menu__pane--media img', { scale: 1.3 }, { scale: 1.06, duration: 1.5, ease: 'expo.out' }, '<');
  }

  const toggleMenu = (open) => {
    App.menuOpen = open;
    if (burger) {
      burger.classList.toggle('is-open', open);
      burger.setAttribute('aria-expanded', String(open));
    }
    if (menu) menu.setAttribute('aria-hidden', String(!open));
    if (menuTl) { open ? menuTl.play() : menuTl.timeScale(1.7).reverse(); }
    else if (menu) menu.style.visibility = open ? 'visible' : 'hidden';
    document.body.classList.toggle('is-locked', open);
    if (App.lenis) { open ? App.lenis.stop() : App.lenis.start(); }
  };

  if (burger) burger.addEventListener('click', () => toggleMenu(!App.menuOpen));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && App.menuOpen) toggleMenu(false); });

  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      const target = id && id.length > 1 ? $(id) : null;
      if (!target) return;
      e.preventDefault();
      if (App.menuOpen) { toggleMenu(false); setTimeout(() => scrollToTarget(target), 620); }
      else scrollToTarget(target);
    });
  });

  if (hasST) {
    ['about', 'services', 'gallery', 'masters', 'reviews', 'booking'].forEach((id) => {
      const link = $('.nav__link[href="#' + id + '"]');
      const sec = $('#' + id);
      if (!link || !sec) return;
      ScrollTrigger.create({
        trigger: sec, start: 'top 45%', end: 'bottom 45%',
        onToggle: (self) => { link.style.color = self.isActive ? 'var(--c-gold)' : ''; }
      });
    });
  }
}

/* ============================= 05 · HERO ============================== */
function initHero() {
  if (!hasGSAP) return;
  const hero = $('#hero');
  if (!hero) return;

  const H = CFG.hero;
  const lines = $$('.hero__line', hero).reduce((acc, el) => acc.concat(splitWords(el)), []);
  const latin = $('#heroLatin');
  const latinChars = latin ? splitChars(latin) : [];

  /* initial states — the loader still covers the screen */
  gsap.set(lines, { yPercent: 118, opacity: 0, rotate: 4 });
  gsap.set(latinChars, { opacity: 0, y: 14 });
  gsap.set('[data-hero="eyebrow"], [data-hero="badge"], [data-hero="badge2"]', { opacity: 0, y: 18 });
  gsap.set('[data-hero="note"]', { opacity: 0, y: 22 });
  gsap.set('.hero__cta .btn', { opacity: 0, y: 26 });
  gsap.set('.hero__stats .stat', { opacity: 0, y: 30 });
  gsap.set('[data-hero="scroll"]', { opacity: 0 });
  gsap.set('.hero__frame i', { opacity: 0, scale: .5 });
  gsap.set('#heroGhost', { opacity: 0, yPercent: 30 });
  gsap.set('.hero__media video, .hero__media img', { scale: 1.28, filter: 'grayscale(.85) brightness(.32)' });

  const intro = gsap.timeline({ defaults: { ease: 'expo.out' }, paused: true });
  App.heroIntro = intro;

  intro
    .to('.hero__media video, .hero__media img', {
      scale: 1, filter: 'grayscale(.45) contrast(1.08) brightness(.52)', duration: H.media
    }, 0)
    .to('[data-hero="eyebrow"], [data-hero="badge"], [data-hero="badge2"]', { opacity: 1, y: 0, duration: .9, stagger: .1 }, .2)
    .to(lines, { yPercent: 0, opacity: 1, rotate: 0, duration: H.line, stagger: H.lineStagger }, .3)
    .to(latinChars, { opacity: 1, y: 0, duration: .7, stagger: H.char }, '-=0.8')
    .to('[data-hero="note"]', { opacity: 1, y: 0, duration: H.row }, '-=0.7')
    .to('.hero__cta .btn', { opacity: 1, y: 0, duration: H.row, stagger: .12 }, '-=0.8')
    .to('.hero__stats .stat', { opacity: 1, y: 0, duration: H.row, stagger: .1 }, '-=0.8')
    .to('.hero__frame i', { opacity: .7, scale: 1, duration: 1, stagger: H.frameStagger }, '-=1')
    .to('#heroGhost', { opacity: 1, yPercent: 0, duration: 1.6 }, '-=1.2')
    .to('[data-hero="scroll"]', { opacity: 1, duration: .8 }, '-=0.8');

  if (reduced) intro.progress(1);

  if (hasST) {
    const MEDIA = '.hero__media video, .hero__media img';
    const REST = 'grayscale(.45) contrast(1.08) brightness(.52)';

    gsap.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } })
      .to('.hero__inner', { y: -140, opacity: 0, ease: 'none' }, 0)
      /* fromTo + immediateRender:false keeps the intro timeline authoritative */
      .fromTo(MEDIA, { scale: 1, filter: REST },
        { scale: 1.16, ease: 'none', immediateRender: false }, 0)
      .fromTo('#heroGhost', { xPercent: 0, opacity: 1 },
        { xPercent: -12, opacity: .1, ease: 'none', immediateRender: false }, 0)
      .to('.hero__scrim', { opacity: 1, ease: 'none' }, 0)
      .to('.hero__frame', { opacity: 0, ease: 'none' }, 0);
  }
}

/* =========================== 06 · MARQUEES ============================
   Widths are measured with the real typeface: we build immediately with a
   first guess, then re-measure once webfonts settle (fonts.ready) and on
   resize — otherwise the loop distance is wrong and the marquee drifts. */
function initMarquees() {
  if (!hasGSAP) return;

  $$('[data-speed]').forEach((host) => {
    const items = MARQUEE_CONTENT[host.id];
    if (!items) return;

    const track = document.createElement('div');
    track.className = 'marquee__track';
    const sep = '<svg viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><path d="M6 0l1.6 4.4L12 6 7.6 7.6 6 12 4.4 7.6 0 6l4.4-1.6z"/></svg>';
    const groupHTML = '<div class="marquee__group">' +
      items.map((t) => '<span>' + t + '</span>' + sep).join('') + '</div>';
    /* 4 copies instead of 6 — enough for seamless loop, lighter DOM */
    track.innerHTML = new Array(4).fill(groupHTML).join('');
    host.appendChild(track);

    const pxPerSec = parseFloat(host.getAttribute('data-speed')) || CFG.marquee.speed;
    const entry = { tween: null };
    App.marquees.push(entry);

    const start = () => {
      const group = track.firstElementChild;
      const w = group ? group.getBoundingClientRect().width : 0;
      if (!w || !isFinite(w)) return;
      if (entry.tween) entry.tween.kill();
      gsap.set(track, { x: 0 });
      entry.tween = gsap.to(track, { x: -w, duration: w / pxPerSec, ease: 'none', repeat: -1 });
    };

    start();
    afterFonts(start);                       // re-measure with the real typeface
    window.addEventListener('resize', () => {
      clearTimeout(track._r);
      track._r = setTimeout(start, 250);
    });
  });

  /* speed reacts to scroll velocity */
  if (hasST && !reduced && App.marquees.length) {
    const live = () => App.marquees.map((e) => e.tween).filter(Boolean);
    ScrollTrigger.create({
      trigger: document.body, start: 0, end: 'max',
      onUpdate: (self) => {
        const boost = clamp(Math.abs(self.getVelocity()) / 2600, 0, CFG.marquee.boost - 1);
        live().forEach((tw) => gsap.to(tw, { timeScale: 1 + boost, duration: .3, overwrite: true }));
        gsap.to(live(), { timeScale: 1, duration: CFG.marquee.settle, delay: .35, overwrite: false });
      }
    });
  }
}

/* ========================= 07 · REVEAL ENGINE ========================== */
function initReveals() {
  if (!hasGSAP || !hasST) return;
  const R = CFG.reveal;

  $$('[data-split="words"]').forEach((el) => {
    if (el.closest('#hero')) return;
    const words = splitWords(el);
    if (!words.length) return;
    gsap.set(words, { yPercent: 115 });
    gsap.to(words, {
      yPercent: 0, duration: 1.1, ease: 'expo.out', stagger: .04,
      scrollTrigger: { trigger: el, start: R.start, once: true }
    });
  });

  const revealables = $$('[data-reveal]');
  if (revealables.length) {
    gsap.set(revealables, { y: R.y, opacity: 0 });
    ScrollTrigger.batch(revealables, {
      start: R.start, once: true,
      onEnter: (batch) => gsap.to(batch, { y: 0, opacity: 1, duration: 1, stagger: R.stagger, overwrite: true })
    });
  }

  $$('.sec-head').forEach((head) => {
    const line = document.createElement('div');
    line.className = 'reveal-line';
    head.appendChild(line);
    gsap.from(line, {
      scaleX: 0, transformOrigin: 'left center', duration: 1.2, ease: 'expo.out',
      scrollTrigger: { trigger: head, start: 'top 85%', once: true }
    });
  });
}

/* ============================ 08 · COUNTERS ============================
   Two important fixes vs the original:
     1. `data-count="dynamic-years"` is resolved at runtime from CFG.foundedYear,
        so "Est. 1998" and "Years of craft" can never drift apart again.
     2. A hard 3-second safety net fills the final number if the scroll
        trigger never fires (user scrolled too fast, headless screenshot,
        reduced motion, etc.). The counter can never sit on "0" forever. */
function computeYears() {
  return Math.max(1, new Date().getFullYear() - CFG.foundedYear);
}

function numberToWord(n) {
  const ones = ['zero','one','two','three','four','five','six','seven','eight','nine',
    'ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen',
    'eighteen','nineteen','twenty'];
  if (n < 21) return ones[n];
  if (n < 30) return 'twenty-' + ones[n - 20];
  if (n < 40) return 'thirty-' + ones[n - 30];
  return String(n);
}

function initCounters() {
  const years = computeYears();

  /* Fill static year nodes BEFORE GSAP touches anything, so even a failed
     script load leaves correct numbers in the DOM. */
  $$('[data-years-num]').forEach((el) => { el.textContent = String(years); });
  $$('[data-years-text]').forEach((el) => {
    const w = numberToWord(years);
    el.textContent = w.charAt(0).toUpperCase() + w.slice(1);
  });

  /* Fallback: no GSAP → show final values immediately */
  if (!hasGSAP || !hasST) {
    $$('[data-count]').forEach((el) => {
      const raw = el.getAttribute('data-count');
      const end = raw === 'dynamic-years' ? years : parseFloat(raw);
      el.textContent = formatNum(isFinite(end) ? end : 0);
    });
    return;
  }

  $$('[data-count]').forEach((el) => {
    const raw = el.getAttribute('data-count');
    const end = raw === 'dynamic-years' ? years : parseFloat(raw);
    if (!isFinite(end)) return;

    const obj = { v: 0 };
    el.textContent = formatNum(0);

    ScrollTrigger.create({
      trigger: el, start: 'top 95%', once: true,
      onEnter: () => gsap.to(obj, {
        v: end, duration: 2, ease: 'power2.out',
        onUpdate: () => { el.textContent = formatNum(obj.v); }
      })
    });

    /* Safety net — never leave the counter on "0". */
    setTimeout(() => {
      if (el.textContent === '0' || el.textContent === '0.0') {
        el.textContent = formatNum(end);
      }
    }, 3000);
  });
}

  /* ============================ 09 · PARALLAX ============================ */
  function initParallax() {
    if (!hasGSAP || !hasST || reduced) return;

    $$('[data-parallax]').forEach((el) => {
      gsap.to(el, {
        y: parseFloat(el.getAttribute('data-parallax')) || -80, ease: 'none',
        scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });

    const aboutImg = $('#aboutImg');
    if (aboutImg) {
      gsap.fromTo(aboutImg, { scale: 1.25, y: 40 }, {
        scale: 1, y: 0, ease: 'none',
        scrollTrigger: { trigger: aboutImg.parentNode, start: 'top bottom', end: 'top 25%', scrub: true }
      });
    }

    const footerWord = $('#footerWord');
    if (footerWord) {
      gsap.fromTo(footerWord, { yPercent: 30, letterSpacing: '.14em' }, {
        yPercent: 0, letterSpacing: '.01em', ease: 'none',
        scrollTrigger: { trigger: footerWord, start: 'top bottom', end: 'bottom 85%', scrub: true }
      });
    }
  }

  /* ===================== 10 · SERVICE HOVER PREVIEW ====================== */
  function initServicePreview() {
    const preview = $('#svcPreview');
    const list = $('#svcList');
    if (!preview || !list || touch || !hasGSAP) return;

    const imgs = $$('img', preview);
    const xTo = gsap.quickTo(preview, 'x', { duration: .55, ease: 'power3' });
    const yTo = gsap.quickTo(preview, 'y', { duration: .55, ease: 'power3' });

    gsap.set(preview, { xPercent: -50, yPercent: -50, scale: .85, opacity: 0, rotate: -3 });
    list.addEventListener('mousemove', (e) => { xTo(e.clientX); yTo(e.clientY); }, { passive: true });

    $$('.svc', list).forEach((row) => {
      const idx = parseInt(row.getAttribute('data-img'), 10);

      row.addEventListener('mouseenter', () => {
        imgs.forEach((img, i) => gsap.to(img, {
          opacity: i === idx ? 1 : 0, scale: i === idx ? 1 : 1.15,
          duration: .55, ease: 'power3.out', overwrite: true
        }));
        gsap.to(preview, { opacity: 1, scale: 1, rotate: 0, duration: .65, ease: 'expo.out' });
      });
      row.addEventListener('mouseleave', () => {
        gsap.to(preview, { opacity: 0, scale: .85, rotate: -3, duration: .45, ease: 'power3.out' });
      });
      row.addEventListener('click', () => {
        const sel = $('#fService');
        if (sel && sel.options[idx + 1]) {
          sel.selectedIndex = idx + 1;
          flashField(sel);
          scrollToTarget('#booking');
        }
      });
    });
  }

  function flashField(el) {
    if (!hasGSAP) return;
    gsap.fromTo(el, { borderColor: '#c9a86a' },
      { borderColor: 'rgba(236,230,219,.14)', duration: 2, ease: 'power2.out' });
  }

  /* ======================= 11 · HORIZONTAL GALLERY ======================= */
  function initGallery() {
    const track = $('#galTrack');
    const viewport = $('#galViewport');
    const bar = $('#galBar');
    if (!track || !viewport || !hasGSAP || !hasST) return;

    const panels = $$('.gal__panel', track);
    panels.filter((p) => !p.classList.contains('gal__panel--text'))
      .forEach((p) => p.setAttribute('data-cursor', 'drag'));

    /* touch / small screens: native horizontal scrolling, no pinning */
    if (reduced || window.innerWidth < 861) {
      viewport.classList.add('is-native');
      if (bar) bar.style.display = 'none';
      return;
    }

    /* captions are revealed against the real viewport — robust in both directions */
    const shown = new Set();
    const revealVisible = () => {
      panels.forEach((p, i) => {
        if (shown.has(i)) return;
        const r = p.getBoundingClientRect();
        if (r.right > -20 && r.left < window.innerWidth * .92) {
          shown.add(i);
          const targets = p.classList.contains('gal__panel--text')
            ? Array.prototype.slice.call(p.children)
            : $$('.gal__cap', p).reduce((a, c) => a.concat(Array.prototype.slice.call(c.children)), []);
          if (targets.length) {
            gsap.fromTo(targets, { y: 30, opacity: 0 },
              { y: 0, opacity: 1, duration: .9, stagger: .07, ease: 'power3.out' });
          }
        }
      });
    };

    const distance = () => Math.max(0, track.scrollWidth - viewport.clientWidth);
    revealVisible();

    gsap.to(track, {
      x: () => -distance(),
      ease: 'none',
      scrollTrigger: {
        trigger: viewport,
        start: 'top 12%',
        end: () => '+=' + (distance() + window.innerHeight * .35),
        pin: true,
        scrub: 1,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          revealVisible();
          if (bar) gsap.to(bar, { scaleX: self.progress, duration: .25, overwrite: true });
        }
      }
    });
  }

  /* ======================= 12 · MASTER CARD TILT ========================= */
  function initTilt() {
    if (touch || !hasGSAP || reduced) return;
    $$('[data-tilt]').forEach((card) => {
      gsap.set(card, { transformPerspective: 900, transformOrigin: 'center' });
      const rx = gsap.quickTo(card, 'rotationX', { duration: .9, ease: 'power3' });
      const ry = gsap.quickTo(card, 'rotationY', { duration: .9, ease: 'power3' });

      card.addEventListener('mousemove', (e) => {
        const r = card.getBoundingClientRect();
        ry(((e.clientX - (r.left + r.width / 2)) / r.width) * 9);
        rx((-((e.clientY - (r.top + r.height / 2)) / r.height)) * 9);
      });
      card.addEventListener('mouseleave', () => { rx(0); ry(0); });
    });
  }

  /* ===================== 13 · TESTIMONIALS SLIDER ======================= */
  function initQuotes() {
    const stage = $('#quoteStage');
    if (!stage) return;
    const items = $$('.quote', stage);
    const dotsWrap = $('#quoteDots');
    if (!items.length) return;

    let idx = 0, timer = null, busy = false;

    const dots = items.map((_, i) => {
      const d = document.createElement('i');
      d.setAttribute('role', 'button');
      d.setAttribute('tabindex', '0');
      d.setAttribute('aria-label', 'Review ' + (i + 1));
      d.addEventListener('click', () => go(i));
      d.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(i); } });
      if (dotsWrap) dotsWrap.appendChild(d);
      return d;
    });

    const render = (n) => {
      items.forEach((q, i) => q.classList.toggle('is-active', i === n));
      dots.forEach((d, i) => d.classList.toggle('is-active', i === n));
    };

    const restart = () => {
      clearInterval(timer);
      timer = setInterval(() => go(idx + 1), CFG.slider.autoplay);
    };

    function go(n) {
      const next = ((n % items.length) + items.length) % items.length;
      if (busy || next === idx) { render(idx); return; }
      busy = true;
      const out = items[idx], inc = items[next];
      idx = next;
      render(idx);

      if (hasGSAP) {
        gsap.timeline({ onComplete: () => { busy = false; } })
          .to(out.children, { y: -26, opacity: 0, duration: CFG.slider.out, stagger: .04, ease: 'power2.in' })
          .set(out, { visibility: 'hidden' })
          .fromTo(inc.children, { y: 32, opacity: 0 },
            { y: 0, opacity: 1, duration: CFG.slider.in, stagger: .06, ease: 'power3.out' });
      } else {
        out.style.visibility = 'hidden';
        busy = false;
      }
      restart();
    }

    const prev = $('#quotePrev'), nextBtn = $('#quoteNext');
    if (prev) prev.addEventListener('click', () => go(idx - 1));
    if (nextBtn) nextBtn.addEventListener('click', () => go(idx + 1));

    stage.addEventListener('mouseenter', () => clearInterval(timer));
    stage.addEventListener('mouseleave', restart);

    let startX = 0;
    stage.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
    stage.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > CFG.slider.swipe) go(idx + (dx > 0 ? -1 : 1));
    }, { passive: true });

    render(0);
    if (hasST) ScrollTrigger.create({ trigger: stage, start: 'top 80%', once: true, onEnter: restart });
    else restart();
  }

  /* ========================= 14 · BOOKING FORM ===========================
     Fixes in this version:
       · Inputs longer than their maxlength are rejected (defence in depth
         against paste / autofill).
       · The success toast explicitly says "Demo" — no visitor can mistake
         the confirmation for a real booking.
       · The phone regex accepts +9665…, 05…, 5… uniformly. */
  function initForm() {
    const form = $('#bookForm');
    if (!form) return;

    const toast = $('#toast');
    const toastTitle = $('#toastTitle');
    const toastBody = $('#toastBody');
    const dateInput = $('#fDate');
    const todayISO = new Date().toISOString().split('T')[0];

    if (dateInput) { dateInput.min = todayISO; dateInput.value = todayISO; }

    const setBad = (field, bad) => {
      const wrap = field.closest('.field');
      if (wrap) wrap.classList.toggle('is-bad', bad);
    };

    function showToast(title, body) {
      if (!toast) return;
      if (toastTitle) toastTitle.textContent = title;
      if (toastBody) toastBody.textContent = body;
      if (hasGSAP) {
        gsap.timeline()
          .set(toast, { visibility: 'visible' })
          .fromTo(toast, { y: 40, opacity: 0 },
            { y: 0, opacity: 1, duration: CFG.toast.in, ease: 'expo.out' })
          .to(toast, { y: 20, opacity: 0, duration: CFG.toast.out, ease: 'power2.in', delay: CFG.toast.visible })
          .set(toast, { visibility: 'hidden' });
      } else {
        toast.style.visibility = 'visible';
        toast.style.opacity = 1;
        setTimeout(() => { toast.style.visibility = 'hidden'; toast.style.opacity = 0; }, CFG.toast.visible * 1000);
      }
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();

      const name = $('#fName'), phone = $('#fPhone'), service = $('#fService');
      const date = $('#fDate'), time = $('#fTime');
      const phoneClean = (phone.value || '').replace(/[\s\-()]/g, '');

      const checks = [
        [name, name.value.trim().length >= 2 && name.value.length <= 60],
        [phone, /^(?:\+?966|0)?5\d{8}$/.test(phoneClean) && phone.value.length <= 20],
        [service, !!service.value],
        [date, !!date.value && date.value >= todayISO],
        [time, !!time.value]
      ];

      let valid = true;
      checks.forEach(([field, ok]) => { setBad(field, !ok); if (!ok) valid = false; });

      if (!valid) {
        const first = $('.field.is-bad');
        if (first) {
          first.scrollIntoView({ behavior: 'smooth', block: 'center' });
          if (hasGSAP) gsap.fromTo(first, { x: -10 }, { x: 0, duration: .6, ease: 'elastic.out(1,.45)' });
        }
        showToast('Some details are missing', 'Check the highlighted fields and try again.');
        return;
      }

      const submit = $('#bookSubmit');
      if (submit && hasGSAP) gsap.to(submit, { opacity: .55, pointerEvents: 'none', duration: .3 });

      const master = $('#fMaster');

      setTimeout(() => {
        showToast('Demo reservation — ' + name.value.trim(),
          service.value + ' · ' + (master.value || 'any available master') +
          ' · ' + date.value + ' at ' + (time.options[time.selectedIndex].text) +
          ' · This is a portfolio demo; no real booking was made.');
        form.reset();
        if (dateInput) dateInput.value = todayISO;
        if (submit && hasGSAP) gsap.to(submit, { opacity: 1, pointerEvents: 'auto', duration: .4 });
      }, CFG.form.feedback * 1000);
    });

    $$('input, select, textarea', form).forEach((f) => {
      f.addEventListener('input', () => setBad(f, false));
      f.addEventListener('change', () => setBad(f, false));
    });

    /* master cards pre-select the barber, then glide to the form */
    $$('.master').forEach((m, i) => {
      const btn = $('.master__book', m);
      if (!btn) return;
      btn.addEventListener('click', () => {
        const sel = $('#fMaster');
        if (sel && sel.options[i + 1]) {
          sel.selectedIndex = i + 1;
          flashField(sel);
          scrollToTarget('#booking');
        }
      });
    });
  }

  /* ========================= 15 · OPENING HOURS ==========================
     Source of truth for the shop hours. The HTML list mirrors these values
     so the "open now" pill and the printed schedule can never disagree. */
  function initHours() {
    const HOURS = { 0: [10, 21], 1: [10, 21], 2: [10, 21], 3: [10, 21], 4: [10, 21], 5: [16, 23], 6: [10, 21] };
    const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    const now = new Date();
    const day = now.getDay();
    const hour = now.getHours() + now.getMinutes() / 60;
    const open = HOURS[day][0], close = HOURS[day][1];
    const isOpen = hour >= open && hour < close;

    const fmt = (h) => (h % 12 === 0 ? 12 : h % 12) + ' ' + (h >= 12 ? 'PM' : 'AM');

    $$('#hoursList li').forEach((li) => {
      li.classList.toggle('is-today', Number(li.getAttribute('data-day')) === day);
    });

    const badge = $('#openNow');
    if (badge) {
      badge.textContent = isOpen ? 'Open now · until ' + fmt(close) : 'Closed · opens ' + fmt(open);
      const pill = badge.closest('.hero__badge');
      if (pill) pill.classList.toggle('is-closed', !isOpen);
    }

    const statusText = $('#statusText');
    const statusPill = $('#statusPill');
    if (statusText) statusText.textContent = isOpen
      ? 'Open now · closes ' + fmt(close) + ' · ' + DAYS[day]
      : 'Closed now · opens ' + fmt(open) + ' · ' + DAYS[day];
    if (statusPill) statusPill.classList.toggle('is-closed', !isOpen);
  }

  /* ==================== 16 · PROGRESS + HOUSEKEEPING ===================== */
  function initProgress() {
    const bar = $('#progress');
    if (!bar || !hasGSAP || !hasST) return;
    ScrollTrigger.create({
      trigger: document.body, start: 'top top', end: 'max',
      onUpdate: (self) => gsap.to(bar, { scaleX: self.progress, duration: .2, overwrite: true })
    });
  }

  /* ==================== 16b · DEMO LINKS (portfolio) =====================
     All social links and any other "fake" link carry data-demo-link. We
     neutralise them here so visitors never land on a 404 or scroll to top
     by accident. */
  function initDemoLinks() {
    $$('[data-demo-link]').forEach((a) => {
      a.addEventListener('click', (e) => { e.preventDefault(); });
      a.setAttribute('aria-disabled', 'true');
      a.setAttribute('tabindex', '-1');
    });
  }

  function initMisc() {
    const year = $('#year');
    if (year) year.textContent = new Date().getFullYear();

    /* webfonts change layout → refresh every trigger measurement */
    afterFonts(() => { if (hasST) ScrollTrigger.refresh(); });
    window.addEventListener('load', () => { if (hasST) ScrollTrigger.refresh(); });

    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { if (hasST) ScrollTrigger.refresh(); }, 220);
    });

    /* pause the hero video once it is off-screen */
    const video = $('#heroVideo');
    if (video && hasST) {
      ScrollTrigger.create({
        trigger: '#hero', start: 'top bottom', end: 'bottom top',
        onLeave: () => { if (video.pause) video.pause(); },
        onEnterBack: () => { if (video.play) video.play().catch(() => {}); }
      });
    }
  }

  /* ============================== 17 · BOOT ============================== */
  function boot() {
    initSmoothScroll();
    initHero();
    initDemoLinks();       /* neutralise demo-only links first */
    initNav();
    initCursor();
    initMagnetic();
    initMarquees();
    initReveals();
    initCounters();
    initParallax();
    initServicePreview();
    initGallery();
    initTilt();
    initQuotes();
    initForm();
    initHours();
    initProgress();
    initMisc();
    initPreloader(() => { if (hasST) ScrollTrigger.refresh(); });

    /* hard guard: nobody should ever be stuck behind the loader */
    setTimeout(() => {
      const pre = $('#preloader');
      if (pre && pre.style.display !== 'none') {
        pre.style.display = 'none';
        document.body.classList.remove('is-locked');
        if (App.lenis) App.lenis.start();
        if (hasST) ScrollTrigger.refresh();
      }
      if (App.heroIntro && App.heroIntro.paused()) App.heroIntro.play();
    }, CFG.loaderGuard);
  }

  onReady(boot);
})();