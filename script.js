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
  const MIN_TIME = 1800; // ms — long enough to enjoy the intro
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

  // --- Contact form: sent through /api/contact (Resend runs on the server, the key never reaches the browser) ---
  const form = document.getElementById("contactForm");
  const status = document.getElementById("formStatus");
  const submitBtn = form.querySelector('button[type="submit"]');
  const submitLabel = submitBtn.textContent;
  const pageLoadedAt = Date.now();
  let sending = false;

  // Honeypot for bots: invisible to people (off-screen, not focusable); added here so the HTML stays unchanged.
  const trap = document.createElement("div");
  trap.setAttribute("aria-hidden", "true");
  trap.style.cssText = "position:absolute;left:-10000px;top:auto;width:1px;height:1px;overflow:hidden";
  trap.innerHTML = '<label>Website <input type="text" name="website" tabindex="-1" autocomplete="off"></label>';
  form.appendChild(trap);

  const say = (text, kind) => {
    status.textContent = text;
    status.className = "form-status" + (kind ? " " + kind : "");
  };
  const fieldOf = (name) => form.querySelector(`[name="${name}"]`).closest(".field");
  const SENT_KEY = "radcon-last-message";
  const signature = (v) => [v.name, v.email, v.message].join("\n").toLowerCase();

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (sending) return; // second click / Enter while a request is running

    let ok = true;
    form.querySelectorAll("[required]").forEach((input) => {
      const valid = input.value.trim() !== "" && (input.type !== "email" || /^\S+@\S+\.\S+$/.test(input.value));
      input.closest(".field").classList.toggle("invalid", !valid);
      if (!valid) ok = false;
    });
    if (!ok) return say("Lütfen işaretli alanları doldur.", "err");

    const data = {
      name: form.elements.name.value.trim(),
      email: form.elements.email.value.trim(),
      message: form.elements.message.value.trim(),
    };

    // Same message already delivered in this tab: do not send it again.
    try {
      if (sessionStorage.getItem(SENT_KEY) === signature(data)) return say("Bu mesajı zaten gönderdin, en kısa sürede dönüş yapacağız. ✦", "ok");
    } catch { /* storage can be blocked: the server de-duplicates as well */ }

    sending = true;
    submitBtn.disabled = true;
    submitBtn.setAttribute("aria-busy", "true");
    submitBtn.style.cursor = "progress";
    submitBtn.style.opacity = ".75";
    submitBtn.textContent = "Gönderiliyor…";
    say("Mesajın gönderiliyor…");

    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 15000);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, website: form.elements.website.value, elapsed: Date.now() - pageLoadedAt }),
        signal: ctl.signal,
      });
      const out = await res.json().catch(() => ({}));
      if (res.ok && out.ok) {
        say(out.duplicate ? "Bu mesaj zaten bize ulaşmıştı, en kısa sürede dönüş yapacağız. ✦" : "Mesajın ulaştı! En kısa sürede dönüş yapacağız. ✦", "ok");
        try { sessionStorage.setItem(SENT_KEY, signature(data)); } catch { /* ignore */ }
        form.reset();
        form.querySelectorAll(".field.invalid").forEach((f) => f.classList.remove("invalid"));
      } else if (res.status === 422 && out.errors) {
        Object.entries(out.errors).forEach(([name, msg]) => {
          if (form.elements[name]) fieldOf(name).classList.add("invalid");
          say(msg, "err");
        });
      } else {
        say(out.message || "Mesajın gönderilemedi. Lütfen biraz sonra tekrar dene.", "err");
      }
    } catch {
      say("Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene.", "err");
    } finally {
      clearTimeout(timer);
      sending = false;
      submitBtn.disabled = false;
      submitBtn.removeAttribute("aria-busy");
      submitBtn.style.cursor = "";
      submitBtn.style.opacity = "";
      submitBtn.textContent = submitLabel;
    }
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
    [document.querySelector(".hero-copy"), 0.08],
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

// --- Hero: night skatepark ---
// One SVG (viewBox 1600 x 670): city, a billboard with the big mascot, floodlights, a halfpipe
// with bunting, a mini mascot that skates non-stop, a camera frame chasing him and a crowd with
// light sticks and phone flashes. The animation loop pauses whenever the hero is off screen.
(() => {
  const svg = document.getElementById("park");
  const hero = document.getElementById("home");
  const shutter = document.getElementById("shutter");
  if (!svg || !hero) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NS = "http://www.w3.org/2000/svg";

  // seeded random so the skyline looks the same on every visit
  let seed = 27;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // ---- halfpipe geometry ----
  const GROUND = 580, FLAT = 560, LIP = 340, R = 180, CY = 380;
  const LX = 380, RX = 1220, CLX = 560, CRX = 1040;
  const VERT = CY - LIP, ARC = (Math.PI / 2) * R;
  const S1 = VERT, S2 = S1 + ARC, S3 = S2 + (CRX - CLX), S4 = S3 + ARC, L = S4 + VERT;

  // ---- city skyline (wide, so very wide screens never reach its edge) ----
  let city = "";
  for (let x = -1500; x < 3100; ) {
    const w = 60 + rand() * 90, h = 90 + rand() * 220, top = GROUND - h;
    city += `<rect class="bld" x="${x | 0}" y="${top | 0}" width="${w | 0}" height="${h | 0}"/>`;
    for (let wy = top + 14; wy < GROUND - 24; wy += 22)
      for (let wx = x + 10; wx < x + w - 14; wx += 18) {
        const r = rand();
        if (r < 0.2) city += `<rect class="win${r < 0.05 ? " b" : ""}" x="${wx | 0}" y="${wy | 0}" width="7" height="10"/>`;
      }
    x += w + 6 + rand() * 18;
  }

  // ---- billboard with the big mascot ----
  const billboard = `
    <g class="billboard">
      <rect class="bld roof" x="1150" y="388" width="390" height="200"/>
      <path class="bb-leg" d="M1210 330 V390 M1480 330 V390"/>
      <rect class="bb-frame" x="1180" y="70" width="330" height="262" rx="6"/>
      <rect class="bb-face" x="1192" y="82" width="306" height="238"/>
      <g clip-path="url(#bbClip)">
        <circle class="bb-sun" cx="1345" cy="230" r="150"/>
        <image href="assets/art-grin.webp" x="1205" y="62" width="290" height="290"/>
      </g>
      <path class="bb-lampbar" d="M1196 66 H1494"/>
      <path class="bb-lamp" d="M1240 66 v-10 M1345 66 v-10 M1450 66 v-10"/>
      <path class="bb-light" d="M1230 66 L1200 200 L1290 200 Z M1335 66 L1300 200 L1390 200 Z M1440 66 L1400 200 L1490 200 Z"/>
      <g class="bb-sticker" transform="translate(1200 300) rotate(-9)">
        <rect x="-6" y="-24" width="118" height="40" rx="4"/>
        <text x="53" y="4" text-anchor="middle">RADCON</text>
      </g>
    </g>`;

  // ---- floodlights: a soft wide cone + a brighter core, no blur filter (cheap to rotate) ----
  const pole = (x) => `
    <g class="pole">
      <rect class="pole-bar" x="${x - 5}" y="104" width="10" height="${GROUND - 104}"/>
      <path class="pole-arm" d="M${x - 36} 104 H${x + 36}"/>
      ${[-24, 0, 24].map((o) => `<rect class="pole-lamp" x="${x + o - 9}" y="88" width="18" height="16" rx="3"/><rect class="pole-lens" x="${x + o - 6}" y="102" width="12" height="4" rx="2"/>`).join("")}
    </g>`;
  const beam = (x) => `<g class="flood" data-x="${x}" data-y="112" transform="translate(${x} 112)"><g class="aim"><polygon class="beam-soft" points="-60,0 60,0 380,600 -380,600"/><polygon class="beam" points="-24,0 24,0 220,600 -220,600"/></g></g>`;

  // ---- bunting across the pipe + hanging banner ----
  const P0 = [300, 292], C = [800, 392], P1 = [1300, 292];
  const bz = (t, i) => (1 - t) * (1 - t) * P0[i] + 2 * (1 - t) * t * C[i] + t * t * P1[i];
  const flagColors = ["#ec5a1e", "#f8c66a", "#7ea6f4", "#f4ece2"];
  let flags = "";
  for (let i = 1; i < 26; i++) {
    const t = i / 26, x = bz(t, 0), y = bz(t, 1);
    if (Math.abs(x - 800) < 46) continue;
    flags += `<path class="flag" style="fill:${flagColors[i % 4]};animation-delay:${(-i * 0.21).toFixed(2)}s" d="M${(x - 11).toFixed(1)} ${y.toFixed(1)} L${(x + 11).toFixed(1)} ${y.toFixed(1)} L${x.toFixed(1)} ${(y + 24).toFixed(1)} Z"/>`;
  }

  // ---- halfpipe ----
  const body = `M290 ${GROUND} V${LIP} H${LX} V${CY} A${R} ${R} 0 0 0 ${CLX} ${FLAT} H${CRX} A${R} ${R} 0 0 0 ${RX} ${CY} V${LIP} H1310 V${GROUND} Z`;
  const surf = `M${LX} ${LIP} V${CY} A${R} ${R} 0 0 0 ${CLX} ${FLAT} H${CRX} A${R} ${R} 0 0 0 ${RX} ${CY} V${LIP}`;

  // ---- skater: a tiny version of the mascot ----
  const skater = `
    <g id="skater"><g class="sk">
      <path class="sk-leg" d="M-10 -9 L-6 -23 L-1 -35"/>
      <path class="sk-leg" d="M10 -9 L8 -23 L2 -35"/>
      <path class="sk-arm" d="M2 -52 L-15 -44 M3 -53 L18 -60"/>
      <path class="sk-torso" d="M0 -35 L3 -56"/>
      <path class="sk-horn" d="M-3 -70 L-8 -84 L2 -72 Z M8 -71 L13 -85 L5 -72 Z"/>
      <circle class="sk-head" cx="3" cy="-65" r="8"/>
      <path class="sk-hair" d="M-6 -65 Q-5 -76 4 -75 Q12 -75 12 -65 Q8 -71 3 -70 Q-2 -70 -6 -65 Z"/>
      <rect class="sk-glasses" x="0" y="-67" width="12" height="4" rx="1"/>
      <rect class="sk-board" x="-24" y="-9" width="48" height="6" rx="3"/>
      <circle class="sk-wheel" cx="-15" cy="-2" r="3.5"/><circle class="sk-wheel" cx="15" cy="-2" r="3.5"/>
    </g></g>`;

  // ---- camera frame chasing the skater (label sits inside the frame) ----
  const cam = `
    <g id="cam" class="cam">
      <path d="M-80 -54 V-80 H-54 M54 -80 H80 V-54 M80 54 V80 H54 M-54 80 H-80 V54"/>
      <circle cx="-64" cy="-64" r="4"/>
      <text x="-54" y="-60">REC · SKATE CAM</text>
    </g>`;

  svg.innerHTML = `
    <defs>
      <linearGradient id="beamGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff1cc" stop-opacity=".42"/>
        <stop offset=".55" stop-color="#fff1cc" stop-opacity=".1"/>
        <stop offset="1" stop-color="#fff1cc" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="beamSoft" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff1cc" stop-opacity=".16"/>
        <stop offset="1" stop-color="#fff1cc" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#3d2b20"/><stop offset="1" stop-color="#1f150e"/>
      </linearGradient>
      <pattern id="planks" width="26" height="40" patternUnits="userSpaceOnUse">
        <path d="M0 0 V40" stroke="rgba(0,0,0,.45)" stroke-width="2"/>
        <circle cx="6" cy="8" r="1.3" fill="rgba(0,0,0,.5)"/>
      </pattern>
      <radialGradient id="bbBack" cx=".5" cy=".7" r=".7">
        <stop offset="0" stop-color="#f39a2b"/><stop offset=".55" stop-color="#ec5a1e"/><stop offset="1" stop-color="#34489a"/>
      </radialGradient>
      <radialGradient id="flashGrad">
        <stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset=".3" stop-color="#fff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
      </radialGradient>
      <clipPath id="bbClip"><rect x="1192" y="82" width="306" height="238"/></clipPath>
    </defs>
    <g id="far">${city}${billboard}</g>
    <g id="mid">
      ${beam(150)}${beam(1450)}
      ${pole(150)}${pole(1450)}
      <path class="ramp-body" d="${body}"/>
      <path class="ramp-planks" d="${body}"/>
      <path class="brace" d="M300 352 L372 572 M372 352 L300 572 M1228 352 L1300 572 M1300 352 L1228 572"/>
      <text class="tag t1" x="304" y="545">RAD</text>
      <text class="tag t2" x="1296" y="545" text-anchor="end">CON</text>
      <text class="base-label" x="800" y="575" text-anchor="middle">RADCON SKATE PARK · GECE OTURUMU</text>
      <path class="ramp-surf" d="${surf}"/>
      <path class="ramp-shine" d="${surf}"/>
      <rect class="deck" x="286" y="${LIP - 6}" width="98" height="8"/>
      <rect class="deck" x="1216" y="${LIP - 6}" width="98" height="8"/>
      <path class="rail" d="M300 ${LIP - 6} V292 M344 ${LIP - 6} V292 M296 292 H348 M1256 ${LIP - 6} V292 M1300 ${LIP - 6} V292 M1252 292 H1304"/>
      <circle class="coping" cx="${LX}" cy="${LIP}" r="7"/><circle class="coping" cx="${RX}" cy="${LIP}" r="7"/>
      <path class="rope" d="M${P0} Q${C} ${P1}"/>
      ${flags}
      <g class="banner">
        <path d="M800 342 V354"/>
        <rect x="712" y="354" width="176" height="50" rx="4"/>
        <text x="800" y="389" text-anchor="middle">RADCON</text>
      </g>
      <rect class="ground" x="-2000" y="${GROUND}" width="5600" height="200"/>
      <path class="ground-line" d="M-2000 ${GROUND} H3600"/>
      ${cam}
      ${skater}
      <g id="crowd"></g>
      <g id="flashes"></g>
    </g>`;

  const far = svg.querySelector("#far");
  const mid = svg.querySelector("#mid");
  const sk = svg.querySelector("#skater");
  const camEl = svg.querySelector("#cam");
  const crowdG = svg.querySelector("#crowd");
  const flashG = svg.querySelector("#flashes");
  const floods = [...svg.querySelectorAll(".flood")].map((g) => ({ aim: g.querySelector(".aim"), x: +g.dataset.x, y: +g.dataset.y, a: 0 }));

  // ---- crowd on the ground strip, only as wide as what is on screen ----
  const STICKS = ["#ec5a1e", "#f8c66a", "#7ea6f4", "#f4ece2"];
  let phones = [];
  function buildCrowd() {
    const vb = svg.viewBox.baseVal, box = svg.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const s = Math.min(box.width / vb.width, box.height / vb.height);
    const half = box.width / s / 2, cx = vb.x + vb.width / 2;
    const x0 = cx - half - 30, x1 = cx + half + 30;
    const rows = [
      { y: 612, sc: 0.55, gap: 27, fill: "#10101a", rim: "rgba(236,90,30,.42)", arms: 0.45 },
      { y: 634, sc: 0.72, gap: 35, fill: "#09090f", rim: "rgba(126,166,244,.28)", arms: 0.35 },
      { y: 658, sc: 0.92, gap: 46, fill: "#030304", rim: "rgba(255,255,255,.08)", arms: 0.25 },
    ];
    let out = "", anims = 0;
    phones = [];
    for (const r of rows) {
      for (let x = x0 + Math.random() * r.gap; x < x1; x += r.gap * (0.82 + Math.random() * 0.36)) {
        const y = r.y + (Math.random() - 0.5) * 10;
        out += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${r.sc})">`;
        if (Math.random() < r.arms) {
          const sx = Math.random() < 0.5 ? -1 : 1, ox = sx * 14, phone = Math.random() < 0.35;
          out += `<g style="color:${STICKS[(Math.random() * 4) | 0]}">`;
          if (!reduce && !phone && anims < (innerWidth < 700 ? 22 : 56)) {
            anims++;
            out += `<animateTransform attributeName="transform" type="rotate" values="-12 ${ox} 38;12 ${ox} 38;-12 ${ox} 38" dur="${(1.2 + Math.random() * 1.2).toFixed(2)}s" begin="${(-Math.random() * 2).toFixed(2)}s" repeatCount="indefinite"/>`;
          }
          out += `<path d="M${ox} 40 L${sx * 26} -8" stroke="${r.fill}" stroke-width="9" stroke-linecap="round" fill="none"/>`;
          if (phone) {
            out += `<rect class="phone-glow" x="${sx * 26 - 11}" y="-40" width="22" height="32" rx="5"/><rect class="phone" x="${sx * 26 - 7}" y="-36" width="14" height="24" rx="3"/>`;
            phones.push([x + sx * 26 * r.sc, y - 24 * r.sc]);
          } else {
            out += `<path class="stick-glow" d="M${sx * 26} -8 L${sx * 31} -48"/><path class="stick" d="M${sx * 26} -8 L${sx * 31} -48"/>`;
          }
          out += `</g>`;
        }
        out += `<path d="M-24 64 C-24 22 -13 14 0 14 C13 14 24 22 24 64 Z" fill="${r.fill}" stroke="${r.rim}" stroke-width="1.6"/><circle r="13" fill="${r.fill}" stroke="${r.rim}" stroke-width="1.6"/></g>`;
      }
    }
    crowdG.innerHTML = out;
    if (!phones.length) phones.push([800, 610]);
  }

  // ---- camera flashes (drawn inside the SVG) ----
  function flashAt(x, y, big) {
    const g = document.createElementNS(NS, "g");
    g.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    const r = big ? 34 : 18, arm = big ? 70 : 40;
    g.innerHTML = `<g class="flash"><circle r="${r}" fill="url(#flashGrad)"/><circle r="${big ? 6 : 3.5}" fill="#fff"/><path class="flash-star" d="M-${arm} 0 H${arm} M0 -${arm} V${arm}"/></g>`;
    flashG.appendChild(g);
    setTimeout(() => g.remove(), 480);
  }

  // ---- where the skater is for a distance s along the ramp ----
  function at(s) {
    if (s < S1) return { x: LX, y: LIP + s, th: 90 };
    if (s < S2) { const ph = Math.PI - (s - S1) / R; return { x: CLX + R * Math.cos(ph), y: CY + R * Math.sin(ph), th: (ph * 180) / Math.PI - 90 }; }
    if (s < S3) return { x: CLX + (s - S2), y: FLAT, th: 0 };
    if (s < S4) { const ph = Math.PI / 2 - (s - S3) / R; return { x: CRX + R * Math.cos(ph), y: CY + R * Math.sin(ph), th: (ph * 180) / Math.PI - 90 }; }
    return { x: RX, y: CY - (s - S4), th: -90 };
  }
  const mid0 = L / 2, AIR = 74, amp = mid0 + AIR;
  const kAir = Math.asin((L - mid0) / amp), airSpan = Math.PI - 2 * kAir;
  const PERIOD = 5.4;

  let camX = 800, camY = 500, px = 0, py = 0, lastMove = -1e9, parX = 0;
  const toSvg = (cx, cy) => {
    const m = svg.getScreenCTM();
    return m ? new DOMPoint(cx, cy).matrixTransform(m.inverse()) : null;
  };
  hero.addEventListener("pointermove", (e) => {
    const p = toSvg(e.clientX, e.clientY);
    if (p) { px = p.x; py = p.y; lastMove = performance.now(); }
  }, { passive: true });

  function draw(now) {
    const ph = (((now / 1000) * 2 * Math.PI) / PERIOD - Math.PI / 2) % (2 * Math.PI);
    const p = ph < 0 ? ph + 2 * Math.PI : ph;
    const s = mid0 + amp * Math.sin(p);
    const f = at(s);
    const dir = Math.cos(p) >= 0 ? 1 : -1;
    const spin = s > L ? -360 * Math.min(1, Math.max(0, (p - kAir) / airSpan)) : 0;
    sk.setAttribute("transform",
      `translate(${f.x.toFixed(1)} ${f.y.toFixed(1)}) rotate(${f.th.toFixed(1)}) translate(0 -56) rotate(${spin.toFixed(1)}) translate(0 56) scale(${dir * 1.6} 1.6)`);

    const rad = (f.th * Math.PI) / 180;
    const bx = f.x + Math.sin(rad) * 62, by = f.y - Math.cos(rad) * 62;
    camX += (bx - camX) * 0.22; camY += (by - camY) * 0.22;
    camEl.setAttribute("transform", `translate(${camX.toFixed(1)} ${camY.toFixed(1)})`);

    const following = now - lastMove < 2600;
    const tx = following ? px : bx, ty = following ? py : by;
    for (const fl of floods) {
      const target = Math.max(-75, Math.min(75, (-Math.atan2(tx - fl.x, Math.max(ty - fl.y, 30)) * 180) / Math.PI));
      fl.a += (target - fl.a) * 0.07;
      fl.aim.setAttribute("transform", `rotate(${fl.a.toFixed(2)})`);
    }

    const goal = following ? px / 1600 - 0.5 : 0;
    parX += (goal - parX) * 0.05;
    far.setAttribute("transform", `translate(${(-parX * 26).toFixed(1)} 0)`);
    mid.setAttribute("transform", `translate(${(-parX * 10).toFixed(1)} 0)`);
  }

  // ---- phones get a cropped view of the whole pipe ----
  const fit = () => {
    const small = innerWidth < 900;
    svg.setAttribute("viewBox", small ? "70 40 1460 640" : "0 0 1600 670");
  };
  fit();
  buildCrowd();
  let rt;
  addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { fit(); buildCrowd(); }, 200); });

  // click anywhere on the hero = you take a photo
  hero.addEventListener("click", (e) => {
    if (e.target.closest("a, button")) return;
    if (shutter) { shutter.classList.remove("go"); void shutter.offsetWidth; shutter.classList.add("go"); }
    const p = toSvg(e.clientX, e.clientY);
    if (p) flashAt(p.x, p.y, true);
  });

  if (reduce) {
    draw((PERIOD * 1000) / 4);
    svg.pauseAnimations?.();
    return;
  }

  // ---- run only while the hero is on screen and the tab is visible ----
  let raf = 0, onScreen = true, popTimer = 0;
  const loop = (now) => { draw(now); raf = requestAnimationFrame(loop); };
  const pop = () => {
    const [x, y] = phones[(Math.random() * phones.length) | 0];
    flashAt(x, y, false);
    if (Math.random() < 0.35) setTimeout(() => { const [x2, y2] = phones[(Math.random() * phones.length) | 0]; flashAt(x2, y2, false); }, 80 + Math.random() * 180);
    popTimer = setTimeout(pop, 450 + Math.random() * 1050);
  };
  const start = () => {
    if (raf || document.hidden || !onScreen) return;
    raf = requestAnimationFrame(loop);
    popTimer = setTimeout(pop, 1200);
    svg.unpauseAnimations?.();
  };
  const stop = () => {
    cancelAnimationFrame(raf); raf = 0;
    clearTimeout(popTimer);
    svg.pauseAnimations?.();
  };
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; onScreen ? start() : stop(); }).observe(hero);
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  start();
})();
