/* SACRIX — interaktivni hero canvas (Faza 2)
 *
 * Lagani vanilla particle sustav: čestice u brand-cyan boji (#92F6F0, ista
 * kao kuglica u logu) lebde po teal pozadini i reagiraju na kursor/dodir.
 * Bez biblioteka (bez Three.js/GSAP). Canvas je fiksni pozadinski sloj
 * (z-index:-1, pointer-events:none) pa NE dira logo ni njegovu animaciju.
 *
 * A11y/perf: prefers-reduced-motion → statičan prikaz bez petlje;
 * rAF se pauzira kad tab nije vidljiv; DPR skaliranje za retina ekrane.
 */
(function () {
  // Start reloads at the introduction while preserving history navigation.
  if (performance.getEntriesByType('navigation')[0]?.type === 'reload') {
    history.scrollRestoration = 'manual';
    window.addEventListener('pageshow', () => {
      requestAnimationFrame(() => {
        window.scrollTo(0, 0);
        history.scrollRestoration = 'auto';
      });
    }, { once: true });
  }

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const introduction = document.querySelector('.sacrix-introduction');

  if (introduction) {
    const stage = introduction.querySelector('.sacrix-stage');
    const logo = stage.querySelector('.sacrix > svg');
    const groups = [...logo.querySelectorAll('.sacrix-sa, .sacrix-crix')];
    const slogan = logo.querySelector('.sacrix-slogan');
    const opening = stage.querySelector('.sacrix-opening');
    const extension = opening.querySelector('.sacrix-extension');
    const continuation = stage.querySelector('.sacrix-continuation');
    const words = [...opening.querySelectorAll('.sacrix-word')];
    const textMetrics = document.createElement('canvas').getContext('2d');
    const targets = [];
    let pendingFrame = null;
    let progress = 0;
    let lastFrame;

    const heading = stage.querySelector('.sacrix-personal h2');
    heading.setAttribute('aria-label', heading.textContent.replace(/\s+/g, ' ').trim());
    const characters = [extension, continuation].flatMap(part => {
      const letters = Array.from(part.textContent, letter => {
        const character = document.createElement('span');
        character.className = 'sacrix-character';
        character.textContent = letter;
        return character;
      });
      part.replaceChildren(...letters);
      return letters;
    });
    let typedCount = 0;

    function typeIntroduction(count) {
      if (count === typedCount) return;
      characters[typedCount - 1]?.classList.remove('is-cursor');
      for (let index = Math.min(typedCount, count); index < Math.max(typedCount, count); index++) {
        characters[index].classList.toggle('is-typed', index < count);
      }
      if (count < characters.length) characters[count - 1]?.classList.add('is-cursor');
      typedCount = count;
    }

    function measureHandoff(group, word, screenToSvg) {
      const range = document.createRange();
      range.selectNodeContents(word.firstChild);
      const text = range.getBoundingClientRect();
      const baseline = word.querySelector('.sacrix-baseline').getBoundingClientRect().top;

      const style = getComputedStyle(word);
      textMetrics.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      textMetrics.fontKerning = style.fontKerning;
      textMetrics.letterSpacing = style.letterSpacing;
      const ink = textMetrics.measureText(range.toString());
      const top = baseline - ink.actualBoundingBoxAscent;
      const bottom = baseline + ink.actualBoundingBoxDescent;
      const inkCenterX = text.left + (ink.actualBoundingBoxRight - ink.actualBoundingBoxLeft) / 2;
      const center = new DOMPoint(inkCenterX, (top + bottom) / 2).matrixTransform(screenToSvg);

      // Align the letterforms while the turquoise dot stays with the SVG artwork.
      const bounds = [...group.querySelectorAll('path, rect, polygon')].map(shape => shape.getBBox());
      const left = Math.min(...bounds.map(box => box.x));
      const right = Math.max(...bounds.map(box => box.x + box.width));
      const upper = Math.min(...bounds.map(box => box.y));
      const lower = Math.max(...bounds.map(box => box.y + box.height));
      const inkHeight = Math.hypot(screenToSvg.c, screenToSvg.d) * (bottom - top);
      const scale = inkHeight / (lower - upper);

      return {
        scale,
        x: center.x - scale * (left + right) / 2,
        y: center.y - scale * (upper + lower) / 2,
      };
    }

    function easeBetween(progress, start, end) {
      const t = Math.max(0, Math.min(1, (progress - start) / (end - start)));
      return t * t * (3 - 2 * t);
    }

    function updateIntroduction(now) {
      pendingFrame = null;
      const travel = introduction.offsetHeight - stage.offsetHeight;
      const scrollProgress = travel > 0 ? -introduction.getBoundingClientRect().top / travel : 0;
      const introPlaying = introduction.classList.contains('is-logo-playing');
      const target = introPlaying ? 0 : Math.max(0, Math.min(1, scrollProgress));
      const elapsed = lastFrame === undefined ? 1000 / 60 : Math.min(now - lastFrame, 50);
      lastFrame = now;

      // Keep tracking the scroll position smoothly after a quick swipe or the intro's release.
      progress += (target - progress) * (1 - Math.exp(-elapsed / 85));
      if (Math.abs(target - progress) > 0.001) {
        queueIntroductionUpdate();
      } else {
        progress = target;
        lastFrame = undefined;
      }

      const movement = easeBetween(progress, 0, 0.68);
      const openingOpacity = easeBetween(progress, 0.47, 0.74);
      const artworkOpacity = 1 - openingOpacity;

      groups.forEach((group, index) => {
        const { scale, x, y } = targets[index];
        const size = 1 + (scale - 1) * movement;
        group.setAttribute('transform', `matrix(${size} 0 0 ${size} ${x * movement} ${y * movement})`);
        group.style.opacity = artworkOpacity;
      });
      slogan.style.opacity = 1 - easeBetween(progress, 0.02, 0.45);
      opening.style.opacity = openingOpacity;
      const typingProgress = Math.max(0, Math.min(1, (progress - 0.61) / 0.37));
      typeIntroduction(Math.floor(typingProgress * characters.length));
      introduction.classList.toggle('is-personal-visible', progress >= 0.82);
    }

    function queueIntroductionUpdate() {
      if (pendingFrame === null) pendingFrame = requestAnimationFrame(updateIntroduction);
    }

    function measureIntroduction() {
      if (motion.matches || !textMetrics) return;
      const matrix = logo.getScreenCTM();
      if (!matrix) return;
      const screenToSvg = matrix.inverse();
      groups.forEach((group, index) => {
        targets[index] = measureHandoff(group, words[index], screenToSvg);
      });
      queueIntroductionUpdate();
    }

    function setIntroductionMotion() {
      const enabled = !motion.matches && Boolean(textMetrics);
      introduction.classList.toggle('is-scroll-linked', enabled);
      if (enabled) {
        measureIntroduction();
        return;
      }

      if (pendingFrame !== null) cancelAnimationFrame(pendingFrame);
      pendingFrame = null;
      targets.length = 0;
      progress = 0;
      lastFrame = undefined;
      typeIntroduction(0);
      introduction.classList.remove('is-personal-visible');
      groups.forEach(group => group.removeAttribute('transform'));
      [...groups, slogan, opening].forEach(element => {
        element.style.removeProperty('opacity');
      });
    }

    window.addEventListener('scroll', () => {
      if (targets.length) queueIntroductionUpdate();
    }, { passive: true });
    introduction.addEventListener('sacrix-logo-finished', () => {
      if (!targets.length || motion.matches) return;
      queueIntroductionUpdate();
    });
    window.addEventListener('resize', measureIntroduction);
    motion.addEventListener('change', setIntroductionMotion);
    setIntroductionMotion();
    document.fonts?.ready.then(measureIntroduction);
  }

  const canvas = document.getElementById('hero-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const CYAN = '#92F6F0';
  const reduceMotion = motion.matches;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let particles = [];
  let rafId = null;

  // Pointer (kursor ili dodir). active=false → nema odbijanja.
  const pointer = { x: 0, y: 0, active: false };
  const REPEL_RADIUS = 130;
  const LINK_DIST = 120;

  function particleCount() {
    // Skaliraj s površinom, ali drži skromno (čitljivost + perf, i na mobitelu).
    const target = Math.round((width * height) / 22000);
    return Math.max(24, Math.min(70, target));
  }

  function makeParticle() {
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      r: 1 + Math.random() * 2,
    };
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2); // cap DPR radi performansi
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    particles = [];
    const n = particleCount();
    for (let i = 0; i < n; i++) particles.push(makeParticle());
  }

  function step() {
    for (const p of particles) {
      // Odbijanje od kursora.
      if (pointer.active) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < REPEL_RADIUS) {
          const force = (REPEL_RADIUS - dist) / REPEL_RADIUS;
          p.vx += (dx / dist) * force * 0.6;
          p.vy += (dy / dist) * force * 0.6;
        }
      }

      p.x += p.vx;
      p.y += p.vy;

      // Blago trenje da se brzine smire nakon "guranja".
      p.vx *= 0.96;
      p.vy *= 0.96;

      // Lagani drift da nikad ne stanu skroz.
      p.vx += (Math.random() - 0.5) * 0.02;
      p.vy += (Math.random() - 0.5) * 0.02;

      // Omotaj rubove.
      if (p.x < -10) p.x = width + 10;
      else if (p.x > width + 10) p.x = -10;
      if (p.y < -10) p.y = height + 10;
      else if (p.y > height + 10) p.y = -10;
    }
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);

    // Suptilne veze između bliskih čestica ("constellation").
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 1;
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const a = particles[i];
        const b = particles[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < LINK_DIST) {
          ctx.globalAlpha = (1 - d / LINK_DIST) * 0.12;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }

    // Čestice.
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = CYAN;
    for (const p of particles) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function loop() {
    step();
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function start() {
    if (rafId == null) rafId = requestAnimationFrame(loop);
  }

  function stop() {
    if (rafId != null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  // ── Eventi ──
  window.addEventListener('resize', () => {
    resize();
    if (reduceMotion) draw(); // statičan re-render na novu veličinu
  });

  if (!reduceMotion) {
    window.addEventListener('mousemove', (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    });
    window.addEventListener('mouseout', () => { pointer.active = false; });

    window.addEventListener('touchmove', (e) => {
      if (e.touches.length) {
        pointer.x = e.touches[0].clientX;
        pointer.y = e.touches[0].clientY;
        pointer.active = true;
      }
    }, { passive: true });
    window.addEventListener('touchend', () => { pointer.active = false; });

    // Pauziraj kad tab nije vidljiv (perf/baterija).
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else start();
    });
  }

  // ── Init ──
  resize();
  if (reduceMotion) {
    draw(); // jedan statičan kadar, bez animacije
  } else {
    start();
  }
})();
