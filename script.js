// RADCON — site interactions

// --- Loader: fake-but-honest progress (holds at 92% until the page has really loaded) ---
(() => {
  const loader = document.getElementById("loader");
  if (!loader) return;
  const fill = document.getElementById("loaderFill");
  const pctEl = document.getElementById("loaderPct");
  const msgEl = document.getElementById("loaderMsg");
  const clock = document.getElementById("loaderClock");

  const messages = [
    "Boynuzlar takılıyor…",
    "Peruklar taranıyor…",
    "Gözlükler parlatılıyor…",
    "Sprey boyalar sallanıyor…",
    "Pist ışıkları kırmızıya çekiliyor…",
    "Azizler kapıdan çevriliyor…",
  ];
  let mi = 0;
  const msgTimer = setInterval(() => {
    mi = (mi + 1) % messages.length;
    msgEl.textContent = messages[mi];
    msgEl.classList.remove("swap"); void msgEl.offsetWidth; msgEl.classList.add("swap");
  }, 700);

  const pad = (n) => String(n).padStart(2, "0");
  const tickClock = () => { const d = new Date(); clock.textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
  tickClock();
  const clockTimer = setInterval(tickClock, 1000);

  let pageLoaded = document.readyState === "complete";
  window.addEventListener("load", () => (pageLoaded = true));
  const started = performance.now();
  const MIN_TIME = 2600; // ms — long enough to enjoy the intro
  let pct = 0;

  const step = () => {
    const elapsed = performance.now() - started;
    const cap = pageLoaded && elapsed > MIN_TIME ? 100 : 92;
    // ease toward the cap with a little street-level jitter
    pct = Math.min(cap, pct + Math.max(0.4, (cap - pct) * (0.03 + Math.random() * 0.05)));
    // never lag behind elapsed time (background tabs throttle timers to ~1/s)
    pct = Math.max(pct, Math.min(cap, (elapsed / MIN_TIME) * 100));
    const shown = Math.floor(pct);
    fill.style.width = shown + "%";
    pctEl.textContent = pad(shown) + "%";
    if (shown >= 100) return ready();
    setTimeout(step, 30);
  };
  setTimeout(step, 30);

  function ready() {
    pctEl.textContent = "100%";
    clearInterval(msgTimer);
    msgEl.textContent = "Hazır. Kapılar açık.";
    loader.classList.add("ready");
    setTimeout(leave, 550); // brief beat on 100%, then straight in
  }

  function leave() {
    if (loader.classList.contains("leaving")) return;
    loader.classList.add("leaving");
    document.body.classList.remove("is-loading");
    setTimeout(() => {
      loader.classList.add("gone");
      clearInterval(clockTimer);
    }, 1400);
  }
})();

(() => {
  const nav = document.getElementById("nav");
  const burger = document.getElementById("burger");
  const navLinks = document.getElementById("navLinks");
  const links = [...navLinks.querySelectorAll("a")];

  // --- Nav background on scroll ---
  const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > 20);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  // --- Mobile menu ---
  const setMenu = (open) => {
    navLinks.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", String(open));
    burger.setAttribute("aria-label", open ? "Menüyü kapat" : "Menüyü aç");
  };
  burger.addEventListener("click", () => setMenu(!navLinks.classList.contains("open")));
  links.forEach((a) => a.addEventListener("click", () => setMenu(false)));

  // --- Active link follows the section in view ---
  const sections = links.map((a) => document.querySelector(a.getAttribute("href")));
  const spy = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id));
      });
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );
  sections.forEach((s) => s && spy.observe(s));

  // --- Reveal on scroll ---
  const revealTargets = document.querySelectorAll(
    ".section-head, .soon, .activity, .faq, .about-copy, .about-visual, .contact-form, .contact-info"
  );
  revealTargets.forEach((el) => el.classList.add("reveal"));
  const revealer = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          revealer.unobserve(e.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  revealTargets.forEach((el) => revealer.observe(el));

  // --- Count-up stats ---
  const fmt = new Intl.NumberFormat("tr-TR");
  const counter = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target;
        const end = +el.dataset.count;
        const start = performance.now();
        const dur = 1400;
        const step = (now) => {
          const p = Math.min(1, (now - start) / dur);
          const eased = 1 - Math.pow(1 - p, 3);
          el.textContent = fmt.format(Math.round(end * eased)) + (p === 1 && end >= 100 ? "+" : "");
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
        counter.unobserve(el);
      });
    },
    { threshold: 0.6 }
  );
  document.querySelectorAll("[data-count]").forEach((el) => counter.observe(el));

  // --- Contact form (front-end only for now) ---
  const form = document.getElementById("contactForm");
  const status = document.getElementById("formStatus");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    let ok = true;
    form.querySelectorAll("[required]").forEach((input) => {
      const valid = input.value.trim() !== "" && (input.type !== "email" || /^\S+@\S+\.\S+$/.test(input.value));
      input.closest(".field").classList.toggle("invalid", !valid);
      if (!valid) ok = false;
    });
    if (!ok) {
      status.textContent = "Lütfen işaretli alanları doldur.";
      status.className = "form-status err";
      return;
    }
    status.textContent = "Mesajın ulaştı! En kısa sürede dönüş yapacağız. ✦";
    status.className = "form-status ok";
    form.reset();
  });

  document.getElementById("year").textContent = new Date().getFullYear();
})();

// --- Night sky, parallax, scroll progress, heading letters ---
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // split section headings into letters (words kept whole; accent spans like .scrawl left as-is)
  document.querySelectorAll('.section-head h2').forEach((h2) => {
    h2.setAttribute('aria-label', h2.textContent.replace(/\s+/g, ' ').trim());
    let d = 0;
    [...h2.childNodes].forEach((node) => {
      if (node.nodeType !== 3) { if (node.nodeType === 1) node.setAttribute('aria-hidden', 'true'); return; }
      const frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
        const word = document.createElement('span');
        word.className = 'word';
        word.setAttribute('aria-hidden', 'true');
        Array.from(part).forEach((ch) => {
          const c = document.createElement('span');
          c.className = 'ch';
          c.style.setProperty('--d', d++);
          c.textContent = ch;
          word.appendChild(c);
        });
        frag.appendChild(word);
      });
      node.replaceWith(frag);
    });
  });

  // stagger cards inside grids
  document.querySelectorAll(".activities, .faq").forEach((grid) => {
    [...grid.children].forEach((el, i) => el.style.setProperty("--i", i));
  });

  // starfield
  const hero = document.getElementById("home");
  const cv = document.getElementById("stars");
  if (cv) {
    const ctx = cv.getContext("2d");
    let stars = [], w = 0, h = 0, running = true;
    const palette = ["255,255,255", "255,255,255", "200,215,255", "248,198,106"];
    const build = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = w * dpr; cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(380, Math.round((w * h) / 4200));
      stars = Array.from({ length: n }, () => ({
        x: Math.random() * w,
        y: h * 0.78 * Math.pow(Math.random(), 1.5),
        r: Math.random() < 0.08 ? 1.6 + Math.random() : 0.4 + Math.random() * 0.9,
        ph: Math.random() * Math.PI * 2,
        sp: 0.6 + Math.random() * 1.8,
        c: palette[(Math.random() * palette.length) | 0],
      }));
    };
    const draw = (t) => {
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        const a = reduce ? 0.8 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t / 1000 * s.sp + s.ph));
        ctx.fillStyle = `rgba(${s.c},${a})`;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
        if (s.r > 1.5) { // little cross glint on bright stars
          ctx.fillRect(s.x - s.r * 2.5, s.y - 0.3, s.r * 5, 0.6);
          ctx.fillRect(s.x - 0.3, s.y - s.r * 2.5, 0.6, s.r * 5);
        }
      }
    };
    const loop = (t) => { if (running) { draw(t); requestAnimationFrame(loop); } };
    build();
    if (reduce) draw(0); else requestAnimationFrame(loop);
    addEventListener("resize", () => { build(); if (reduce) draw(0); });
    new IntersectionObserver(([e]) => {
      const was = running; running = e.isIntersecting && !reduce;
      if (running && !was) requestAnimationFrame(loop);
    }).observe(hero);
  }

  // parallax + progress bar
  const bar = document.getElementById("scrollProgress");
  const layers = [
    [document.querySelector(".hero-art"), 0.18],
    [document.querySelector(".hero-copy"), 0.08],
    [document.querySelector(".moon-wrap"), 0.38],
    [document.querySelector(".planet"), 0.28],
    [cv, 0.12],
    [document.querySelector(".nebula"), 0.22],
  ].filter(([el]) => el);
  let ticking = false;
  const update = () => {
    const y = scrollY;
    const max = document.documentElement.scrollHeight - innerHeight;
    if (bar) bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    if (!reduce && y < innerHeight * 1.5) layers.forEach(([el, k]) => (el.style.translate = `0 ${(y * k).toFixed(1)}px`));
    ticking = false;
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();
})();
