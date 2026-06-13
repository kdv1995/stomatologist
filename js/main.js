/* =================================================================
   ТИХИЙ УСМІХ — scroll choreography
   GSAP + ScrollTrigger + SplitText + Lenis
   The motion is the message: tension releasing into self-assurance.
   ================================================================= */

const REDUCE = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const FINE   = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
let booted = false;

/* If a CDN script failed to load, fall back gracefully (never a blank page). */
const HAS_LIBS  = typeof gsap !== "undefined" && typeof ScrollTrigger !== "undefined" && typeof SplitText !== "undefined";
const HAS_LENIS = typeof Lenis !== "undefined";
if (HAS_LIBS) gsap.registerPlugin(ScrollTrigger, SplitText);

/* ----------------------------------------------------------------
   Smooth scroll (Lenis) wired into the GSAP ticker + ScrollTrigger
   ---------------------------------------------------------------- */
let lenis = null;
if (HAS_LIBS && HAS_LENIS && !REDUCE) {
  lenis = new Lenis({
    duration: 1.15,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
  });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  window.lenis = lenis; // exposed for tooling / testing

}
function scrollTo(target) {
  if (lenis) lenis.scrollTo(target, { duration: 1.4 });
  else document.querySelector(target)?.scrollIntoView();
}
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener("click", (e) => {
    const id = a.getAttribute("href");
    if (id.length > 1 && document.querySelector(id)) { e.preventDefault(); scrollTo(id); }
  });
});

/* ----------------------------------------------------------------
   Helper: split into masked words / lines (after fonts are ready)
   ---------------------------------------------------------------- */
function splitWords(el) {
  try {
    const s = new SplitText(el, { type: "lines,words", linesClass: "line", wordsClass: "word" });
    el.classList.add("is-ready");
    return s;
  } catch (err) {
    el.classList.add("is-ready");
    return null;
  }
}

/* ----------------------------------------------------------------
   Global chrome: progress rail, nav colour, cursor, magnetic
   ---------------------------------------------------------------- */
function initChrome() {
  const fill = document.querySelector(".scroll-rail__fill");
  if (fill) gsap.to(fill, {
    scaleY: 1, ease: "none",
    scrollTrigger: { trigger: document.documentElement, start: "top top", end: "bottom bottom", scrub: true },
  });

  const nav = document.getElementById("nav");
  const darkActive = new Set();
  document.querySelectorAll(".testimony, .unguarded").forEach((sec) => {
    ScrollTrigger.create({
      trigger: sec, start: "top 8%", end: "bottom 8%",
      onToggle: (self) => {
        if (self.isActive) darkActive.add(sec); else darkActive.delete(sec);
        nav.classList.toggle("is-dark", darkActive.size > 0); // union of dark sections → no flash at the boundary
      },
    });
  });

  if (FINE && !REDUCE) {
    document.body.classList.add("cursor-on");
    const cur = document.querySelector(".cursor");
    const xTo = gsap.quickTo(cur, "x", { duration: 0.4, ease: "power3" });
    const yTo = gsap.quickTo(cur, "y", { duration: 0.4, ease: "power3" });
    window.addEventListener("pointermove", (e) => { xTo(e.clientX); yTo(e.clientY); });
    document.querySelectorAll("a, button, [data-magnetic], input").forEach((el) => {
      el.addEventListener("pointerenter", () => cur.classList.add("is-hover"));
      el.addEventListener("pointerleave", () => cur.classList.remove("is-hover"));
    });
    document.querySelectorAll("[data-magnetic]").forEach((el) => {
      const mx = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3" });
      const my = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3" });
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        mx((e.clientX - (r.left + r.width / 2)) * 0.35);
        my((e.clientY - (r.top + r.height / 2)) * 0.35);
      });
      el.addEventListener("pointerleave", () => { mx(0); my(0); });
    });
  }
}

/* ----------------------------------------------------------------
   Intro: loader out + hero reveal
   ---------------------------------------------------------------- */
function initIntro() {
  const loader = document.getElementById("loader");
  const header = document.querySelector("header.nav");
  const main = document.querySelector("main");
  const lockEls = [header, main].filter(Boolean);
  const unlock = () => lockEls.forEach((el) => el.removeAttribute("inert"));
  lockEls.forEach((el) => el.setAttribute("inert", "")); // can't tab to controls hidden behind the loader

  const split = splitWords(document.querySelector(".held__title"));
  const tl = gsap.timeline({ onInterrupt: unlock });

  tl.to(".loader__mark", { opacity: 1, y: 0, duration: 0.9, ease: "power3.out" })
    .to(".loader__line", { width: 130, duration: 0.8, ease: "power2.inOut" }, "-=0.5")
    .to(loader, { yPercent: -100, duration: 1.0, ease: "power4.inOut" }, "+=0.35")
    .set(loader, { display: "none" })
    .call(unlock);

  tl.from(".held .eyebrow", { y: 20, opacity: 0, duration: 0.8, ease: "power3.out" }, "-=0.5");
  if (split && split.words) tl.from(split.words, { yPercent: 115, duration: 1.05, stagger: 0.05, ease: "power4.out" }, "-=0.6");
  tl.from(".held__sub", { y: 20, opacity: 0, duration: 0.9, ease: "power3.out" }, "-=0.7")
    .to(".held__media", { opacity: 1, duration: 1.4, ease: "power2.out" }, "-=1.0")
    .to("[data-hair]", { scaleX: 1, duration: 1.2, ease: "power3.inOut" }, "-=1.0")
    .from(".scrollcue", { opacity: 0, y: 12, duration: 0.8 }, "-=0.6");
}

/* ----------------------------------------------------------------
   Section builds (responsive via matchMedia; REDUCE handled in boot)
   ---------------------------------------------------------------- */
function buildSections() {
  const mm = gsap.matchMedia();

  mm.add(
    { isDesktop: "(min-width: 901px)", isMobile: "(max-width: 900px)" },
    (ctx) => {
      const full = !!ctx.conditions.isDesktop; // full pinned choreography (desktop, non-reduce)
      const splits = [];        // SplitText instances to revert on breakpoint change
      const tiltCleanups = [];  // raw DOM listeners to remove on breakpoint change

      /* ---- 01 hero parallax drift ---- */
      if (full) {
        const st = { trigger: ".held", start: "top top", end: "bottom top", scrub: true };
        gsap.to(".held__inner", { scale: 0.86, yPercent: -6, transformOrigin: "left center", ease: "none", scrollTrigger: st });
        gsap.to(".held__media img", { scale: 1, ease: "none", scrollTrigger: st });
        gsap.to(".held__media", { opacity: 0.5, ease: "none", scrollTrigger: st });
      }

      /* ---- 02 exhale: the page breathes ---- */
      const exhale = document.querySelector(".exhale");
      if (exhale) {
        const reveal = exhale.querySelector(".exhale__reveal");
        if (full) {
          gsap.timeline({ scrollTrigger: { trigger: exhale, start: "top top", end: "+=120%", scrub: 1, pin: ".exhale__pin", anticipatePin: 1 } })
            .fromTo(reveal, { clipPath: "circle(0% at 50% 50%)" }, { clipPath: "circle(78% at 50% 50%)", ease: "power2.inOut", duration: 1 }, 0)
            .fromTo(".exhale__title", { lineHeight: 1.06 }, { lineHeight: 1.5, ease: "none", duration: 1 }, 0)
            .fromTo(".exhale__sub", { clipPath: "inset(0 100% 0 0)", opacity: 0.2 }, { clipPath: "inset(0 0% 0 0)", opacity: 1, ease: "power2.out", duration: 0.6 }, 0.3)
            .fromTo("body", { backgroundColor: "#F4F1EA" }, { backgroundColor: "#FBFAF6", ease: "none", duration: 1 }, 0);
        } else {
          gsap.fromTo(reveal, { clipPath: "circle(0% at 50% 50%)" }, {
            clipPath: "circle(80% at 50% 50%)", ease: "power2.inOut", duration: 1.6,
            scrollTrigger: { trigger: exhale, start: "top 60%" },
          });
        }
      }

      /* ---- 03 craft: horizontal pin (desktop) / scroll row (mobile via CSS) ---- */
      const craft = document.querySelector(".craft");
      const track = document.querySelector(".craft__track");
      if (craft && track && full) {
        const getDist = () => track.scrollWidth - window.innerWidth + 1;
        const tween = gsap.to(track, {
          x: () => -getDist(), ease: "none",
          scrollTrigger: { trigger: craft, start: "top top", end: () => "+=" + getDist(), pin: ".craft__pin", scrub: 1, invalidateOnRefresh: true, anticipatePin: 1 },
        });
        document.querySelectorAll(".plate").forEach((plate, i) => {
          gsap.to(plate.querySelector(".plate__cap"), {
            opacity: 1, y: 0, duration: 0.6, ease: "power2.out",
            scrollTrigger: { trigger: plate, containerAnimation: tween, start: "left 72%", toggleActions: "play none none reverse" },
          });
          const tick = document.querySelectorAll(".craft__ticks i")[i];
          if (tick) ScrollTrigger.create({
            trigger: plate, containerAnimation: tween, start: "left 60%", end: "right 40%",
            onToggle: (self) => tick.classList.toggle("is-active", self.isActive),
          });
        });
        initCaliper(tween);
      } else if (craft) {
        document.querySelectorAll(".plate__cap").forEach((c) => gsap.set(c, { opacity: 1, y: 0 }));
        initCaliper(null);
      }

      /* ---- 04 transformation: amber before/after wipe ---- */
      const stage = document.querySelector(".trans__stage");
      if (stage) {
        if (full) {
          gsap.to(stage, { "--p": 100, ease: "none", scrollTrigger: { trigger: ".trans", start: "top top", end: "+=120%", scrub: 1, pin: ".trans__pin", anticipatePin: 1 } });
          gsap.from(".trans__head > *", { y: 24, opacity: 0, stagger: 0.12, duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: ".trans", start: "top 70%" } });
        } else {
          gsap.fromTo(stage, { "--p": 0 }, { "--p": 100, duration: 2.2, ease: "power2.inOut", scrollTrigger: { trigger: stage, start: "top 70%" } });
        }
      }

      /* ---- 05 measured: counters + parallax ---- */
      document.querySelectorAll("[data-stat]").forEach((stat) => {
        ScrollTrigger.create({
          trigger: stat, start: "top 82%", once: true,
          onEnter: () => {
            stat.classList.add("is-in");
            const el = stat.querySelector("[data-count]");
            const end = parseInt(el.dataset.count, 10);
            const suffix = el.dataset.suffix || "";
            const obj = { v: 0 };
            gsap.to(obj, { v: end, duration: 1.8, ease: "power2.out", onUpdate: () => { el.textContent = Math.round(obj.v).toLocaleString("uk-UA") + suffix; } });
          },
        });
      });
      document.querySelectorAll("[data-parallax]").forEach((img) => {
        gsap.fromTo(img, { yPercent: -8 }, { yPercent: 8, ease: "none", scrollTrigger: { trigger: img.closest("[data-parallax-wrap]"), start: "top bottom", end: "bottom top", scrub: true } });
      });

      /* ---- 06 people: masked reveals + tilt ---- */
      document.querySelectorAll(".people [data-reveal]").forEach((el, i) => {
        gsap.from(el, { y: 40, opacity: 0, duration: 1, ease: "power3.out", delay: (i % 2) * 0.08, scrollTrigger: { trigger: el, start: "top 85%" } });
      });
      const peopleTitle = document.querySelector(".people__title[data-split]");
      if (peopleTitle) {
        const s = splitWords(peopleTitle);
        if (s) splits.push(s);
        if (s && s.words) gsap.from(s.words, { yPercent: 115, duration: 0.9, stagger: 0.04, ease: "power4.out", scrollTrigger: { trigger: peopleTitle, start: "top 82%" } });
      }
      if (full) document.querySelectorAll("[data-magnetic-tilt]").forEach((card) => {
        const rx = gsap.quickTo(card, "rotationX", { duration: 0.6, ease: "power3" });
        const ry = gsap.quickTo(card, "rotationY", { duration: 0.6, ease: "power3" });
        const move = (e) => {
          const r = card.getBoundingClientRect();
          ry(((e.clientX - (r.left + r.width / 2)) / r.width) * 6);
          rx(((e.clientY - (r.top + r.height / 2)) / r.height) * -6);
        };
        const leave = () => { rx(0); ry(0); };
        card.addEventListener("pointermove", move);
        card.addEventListener("pointerleave", leave);
        tiltCleanups.push(() => { card.removeEventListener("pointermove", move); card.removeEventListener("pointerleave", leave); gsap.set(card, { clearProps: "transform" }); });
      });

      /* ---- 07 testimony: line-by-line ---- */
      const testi = document.querySelector(".testimony");
      const quote = document.querySelector("[data-testi-quote]");
      if (testi && quote) {
        const s = splitWords(quote);
        if (s) splits.push(s);
        const lines = s && s.lines ? s.lines : [];
        if (full) {
          gsap.timeline({ scrollTrigger: { trigger: testi, start: "top top", end: "+=140%", scrub: 1, pin: ".testimony__pin", anticipatePin: 1 } })
            .from(lines, { yPercent: 110, opacity: 0.15, stagger: 0.5, ease: "none", duration: 1 }, 0)
            .fromTo(".testimony__bg img", { filter: "grayscale(0.8) brightness(0.55)", scale: 1.2 }, { filter: "grayscale(0) brightness(0.85)", scale: 1.05, ease: "none", duration: 1 }, 0)
            .to("[data-testi-cite]", { opacity: 1, duration: 0.3 }, 0.85);
        } else {
          if (lines.length) gsap.from(lines, { yPercent: 110, opacity: 0, stagger: 0.18, duration: 0.8, ease: "power3.out", scrollTrigger: { trigger: testi, start: "top 65%" } });
          gsap.to("[data-testi-cite]", { opacity: 1, duration: 0.4, scrollTrigger: { trigger: testi, start: "top 45%" } });
        }
      }

      /* ---- 08 unguarded: callback bloom ---- */
      const ung = document.querySelector(".unguarded");
      if (ung) {
        const title = ung.querySelector(".unguarded__title[data-split]");
        const s = title ? splitWords(title) : null;
        if (s) splits.push(s);
        const words = s && s.words ? s.words : [];
        if (full) {
          const tl = gsap.timeline({ scrollTrigger: { trigger: ung, start: "top top", end: "+=130%", scrub: 1, pin: ".unguarded__pin", anticipatePin: 1 } });
          tl.fromTo(".unguarded__media", { clipPath: "circle(0% at 50% 50%)" }, { clipPath: "circle(80% at 50% 50%)", ease: "power2.inOut", duration: 1 }, 0)
            .to("[data-ung-hair]", { scaleX: 1, ease: "power2.inOut", duration: 0.8 }, 0.2);
          if (words.length) tl.from(words, { yPercent: 115, opacity: 0, stagger: 0.05, ease: "power3.out", duration: 0.8 }, 0.15);
        } else {
          gsap.fromTo(".unguarded__media", { clipPath: "circle(0% at 50% 50%)" }, { clipPath: "circle(82% at 50% 50%)", ease: "power2.inOut", duration: 1.6, scrollTrigger: { trigger: ung, start: "top 60%" } });
          gsap.to("[data-ung-hair]", { scaleX: 1, duration: 1, scrollTrigger: { trigger: ung, start: "top 50%" } });
          if (words.length) gsap.from(words, { yPercent: 115, opacity: 0, stagger: 0.05, ease: "power3.out", duration: 0.8, scrollTrigger: { trigger: ung, start: "top 60%" } });
        }
      }

      /* ---- 09 begin: title + form + footer mark ---- */
      const beginTitle = document.querySelector(".begin__title[data-split]");
      if (beginTitle) {
        const s = splitWords(beginTitle);
        if (s) splits.push(s);
        if (s && s.words) gsap.from(s.words, { yPercent: 115, duration: 0.9, stagger: 0.05, ease: "power4.out", scrollTrigger: { trigger: beginTitle, start: "top 82%" } });
      }
      gsap.from(".begin__sub, .begin__form", { y: 28, opacity: 0, stagger: 0.12, duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: ".begin__form", start: "top 88%" } });
      ScrollTrigger.create({ trigger: ".footer__mark", start: "top 88%", once: true, onEnter: () => document.querySelector(".footer__mark").classList.add("is-in") });

      /* cleanup when this breakpoint stops matching: revert SplitText DOM + remove raw listeners */
      return () => {
        splits.forEach((s) => { try { s.revert(); } catch (e) {} });
        tiltCleanups.forEach((fn) => fn());
      };
    }
  );
}

/* ----------------------------------------------------------------
   Craft precision readout — caliper closes from 2.00 → 0.02 мм
   ---------------------------------------------------------------- */
function initCaliper(containerAnim) {
  const readout = document.querySelector("[data-readout]");
  const lineL = document.querySelector(".caliper__line--l");
  const lineR = document.querySelector(".caliper__line--r");
  const plate = document.querySelector("[data-precision]");
  if (!readout || !plate) return;

  const obj = { v: 2.0, gap: 62 };
  const apply = () => {
    readout.textContent = obj.v.toFixed(2);
    if (lineL) lineL.style.left = (40 - obj.gap / 2) + "%";
    if (lineR) lineR.style.left = (40 + obj.gap / 2) + "%";
  };
  apply();

  const st = containerAnim
    ? { trigger: plate, containerAnimation: containerAnim, start: "left 65%", end: "center 40%", scrub: true }
    : { trigger: plate, start: "top 75%" };
  gsap.to(obj, { v: 0.02, gap: 2, ease: "power2.out", onUpdate: apply, scrollTrigger: st });
}

/* ----------------------------------------------------------------
   Booking form (deterministic confirm — no backend)
   ---------------------------------------------------------------- */
function initForm() {
  const form = document.querySelector("[data-form]");
  if (!form) return;
  const nameEl = form.querySelector("#name");
  const phoneEl = form.querySelector("#phone");
  [nameEl, phoneEl].forEach((el) => el && el.addEventListener("input", () => el.setAttribute("aria-invalid", "false")));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const emptyName = !nameEl.value.trim();
    const emptyPhone = !phoneEl.value.trim();
    nameEl.setAttribute("aria-invalid", emptyName ? "true" : "false");
    phoneEl.setAttribute("aria-invalid", emptyPhone ? "true" : "false");
    if (emptyName || emptyPhone) { (emptyName ? nameEl : phoneEl).focus(); return; }
    const ok = form.querySelector("[data-form-ok]");
    const btn = form.querySelector(".btn__label");
    if (btn) btn.textContent = "Заброньовано";
    if (ok) { ok.hidden = false; if (typeof gsap !== "undefined") gsap.from(ok, { opacity: 0, y: 8, duration: 0.6 }); }
    form.querySelectorAll("input").forEach((i) => (i.disabled = true));
  });
}

/* ----------------------------------------------------------------
   Reduced-motion: reveal final states, no animation
   ---------------------------------------------------------------- */
function revealStatic() {
  document.body.classList.add("is-reduced");
  document.querySelectorAll("[data-count]").forEach((el) => {
    el.textContent = parseInt(el.dataset.count, 10).toLocaleString("uk-UA") + (el.dataset.suffix || "");
  });
  document.querySelector(".trans__stage")?.style.setProperty("--p", 100);
  const r = document.querySelector("[data-readout]"); if (r) r.textContent = "0.02";
  gsap.set("[data-testi-cite]", { opacity: 1 });
}

/* ----------------------------------------------------------------
   Boot — wait for fonts so SplitText measures real glyph metrics
   ---------------------------------------------------------------- */
/* No-library fallback: reveal every section's final state without animation. */
function staticRevealPlain() {
  document.documentElement.classList.add("no-anim");
  const loader = document.getElementById("loader");
  if (loader) loader.style.display = "none";
  document.querySelectorAll("[data-split]").forEach((e) => e.classList.add("is-ready"));
  document.querySelectorAll("[data-count]").forEach((el) => {
    el.textContent = parseInt(el.dataset.count, 10).toLocaleString("uk-UA") + (el.dataset.suffix || "");
  });
  document.querySelector(".trans__stage")?.style.setProperty("--p", 100);
  const r = document.querySelector("[data-readout]"); if (r) r.textContent = "0.02";
  const cite = document.querySelector("[data-testi-cite]"); if (cite) cite.style.opacity = 1;
  initForm();
}

function boot() {
  if (booted) return;
  booted = true;
  if (!HAS_LIBS) { staticRevealPlain(); return; }
  const loader = document.getElementById("loader");
  initChrome();
  if (REDUCE) {
    if (loader) loader.style.display = "none";
    revealStatic();
    initForm();
    ScrollTrigger.refresh();
    return;
  }
  initIntro();
  buildSections();
  initForm();
  ScrollTrigger.refresh();
}

if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(boot);
  setTimeout(boot, 4000); // safety net if fonts hang (above typical swap time)
} else {
  window.addEventListener("load", boot);
}
