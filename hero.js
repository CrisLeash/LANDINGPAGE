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
    const header = document.querySelector('.site-header');
    const headerLogo = header.querySelector('.site-header-brand');
    const typing = header.querySelector('.sacrix-typing');
    const logoBox = logo.viewBox.baseVal;
    const morph = logo.querySelector('.sacrix-morph');
    const word = morph.querySelector('.sacrix-morph-word');
    const originalDot = logo.querySelector('#circleAnimation');
    const squashDot = logo.querySelector('.sacrix-squash-dot');
    const h = word.querySelector('.sacrix-morph-h');
    const outlines = logo.querySelectorAll('.sacrix-sa path, .sacrix-crix path, .sacrix-crix rect');
    const letters = [...outlines, outlines[0]].map(outline => outline.cloneNode());
    letters.push(h);
    const typedDot = originalDot.cloneNode();
    typedDot.removeAttribute('id');
    word.replaceChildren(...letters, typedDot);
    const offsets = [0, 0, 0, 0, 0, 88, 3];
    const spacing = [-6, -6, 6, 6, 6, 6, 2];
    const cross = morph.querySelector('.sacrix-morph-cross');
    const strokes = [...cross.children];
    const cursor = morph.querySelector('.sacrix-morph-cursor');
    const figures = [...morph.querySelectorAll('.sacrix-morph-figure')];
    let pendingFrame = null;
    let progress = 0;
    let lastFrame;

    const copy = header.querySelector('.site-header-intro');
    const accessibleCopy = document.createElement('span');
    accessibleCopy.className = 'site-header-intro-accessible';
    accessibleCopy.textContent = copy.textContent;
    copy.prepend(accessibleCopy);
    typing.setAttribute('aria-hidden', 'true');
    const characters = Array.from(typing.textContent, letter => {
      const character = document.createElement('span');
      character.className = 'sacrix-character';
      character.textContent = letter;
      return character;
    });
    typing.replaceChildren(...characters);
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

    function easeBetween(progress, start, end) {
      const t = Math.max(0, Math.min(1, (progress - start) / (end - start)));
      return t * t * (3 - 2 * t);
    }

    function updateIntroduction(now) {
      pendingFrame = null;
      const travel = introduction.offsetHeight - stage.offsetHeight;
      const scrollProgress = travel > 0 ? -introduction.getBoundingClientRect().top / travel : 0;
      // Keep the original 95 viewport units of motion and add 30 for the name to hold.
      const holdAt = 0.86;
      const holdLength = 30 / 95;
      const timeline = scrollProgress * (1 + holdLength);
      const timeAfterHold = Math.max(0, timeline - holdAt - holdLength);
      const introPlaying = introduction.classList.contains('is-logo-playing');
      const target = introPlaying ? 0 : Math.max(0, Math.min(1, Math.min(timeline, holdAt) + timeAfterHold));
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

      const rise = easeBetween(progress, 0, 0.075);
      const drop = easeBetween(progress, 0.075, 0.15);
      const squash = easeBetween(progress, 0.135, 0.19);
      const flatten = 1 - 0.92 * squash;
      const wordmarkBottom = 63.5;
      const dotY = 35 - 12 * rise + (wordmarkBottom - 23) * drop;
      const dotWidth = 1 + 4.5 * squash;
      const dotHeight = 1 - 0.84 * squash;
      originalDot.style.opacity = Number(progress === 0);
      squashDot.style.opacity = Number(progress > 0) * (1 - easeBetween(progress, 0.18, 0.23));
      squashDot.setAttribute('transform', `translate(121.2 ${dotY}) scale(${dotWidth} ${dotHeight}) translate(-121.2 -35)`);
      groups.forEach(group => {
        group.setAttribute('transform', `translate(0 ${wordmarkBottom * (1 - flatten)}) scale(1 ${flatten})`);
        group.style.opacity = 1 - easeBetween(progress, 0.19, 0.26);
      });
      slogan.style.opacity = 1 - easeBetween(progress, 0.02, 0.19);

      const typed = Math.min(5, Math.max(0, Math.floor((progress - 0.24) / 0.029) + 1));
      const split = easeBetween(progress, 0.40, 0.48);
      const stand = easeBetween(progress, 0.46, 0.52);
      const approach = easeBetween(progress, 0.51, 0.59);
      const gap = easeBetween(progress, 0.59, 0.71);
      const brace = Math.sin(gap * Math.PI);
      const walk = easeBetween(progress, 0.71, 0.83);
      const finish = easeBetween(progress, 0.81, 0.86);
      const step = Math.sin(walk * Math.PI * 8) * Math.sin(walk * Math.PI);

      letters.forEach((letter, index) => {
        const lateLetter = index >= 5;
        const origin = index === 5 ? 138 : 161;
        letter.style.opacity = lateLetter ? finish : Number(index < typed);
        const shift = offsets[index] + spacing[index] * gap;
        const stretch = lateLetter ? 0.18 + 0.82 * finish : 1;
        letter.setAttribute('transform', `translate(${shift + (origin - shift) * (1 - stretch)} 0) scale(${stretch} 1)`);
      });
      typedDot.style.opacity = Number(typed === 5);
      typedDot.setAttribute('transform', `translate(${spacing[4] * gap} 0)`);
      cursor.style.opacity = Number(progress >= 0.22 && progress < 0.39);
      cursor.setAttribute('transform', `translate(${[40, 59, 80, 102, 117, 126][typed]} 0)`);
      cross.style.opacity = easeBetween(progress, 0.39, 0.415) * (1 - stand);
      strokes.forEach((stroke, index) => {
        const side = index === 0 ? -1 : 1;
        stroke.setAttribute('transform', `translate(${136 + side * 6 * split} 48) rotate(${side * 38 * (1 - split)})`);
      });
      figures.forEach((figure, index) => {
        const side = index === 0 ? -1 : 1;
        const start = 136 + side * 6;
        const insideGap = 79.5 + side * (1.5 + 6 * gap);
        const end = index === 0 ? 143 : 163;
        const besideGap = start + (insideGap - start) * approach;
        const x = besideGap + (end - besideGap) * walk;
        const approachStep = Math.sin(approach * Math.PI * 8) * Math.sin(approach * Math.PI);
        const y = 50 + 11 * Math.sin(approach * Math.PI)
          + 11 * Math.sin(walk * Math.PI) - Math.abs(step) * 1.4;
        figure.style.opacity = stand * (1 - finish);
        figure.setAttribute('transform', `translate(${x} ${y}) rotate(${side * brace * 17})`);
        [...figure.querySelectorAll('.sacrix-figure-leg')].forEach((leg, legIndex) => {
          const stride = (legIndex === 0 ? -1 : 1) * (step + approachStep) * 28;
          leg.setAttribute('transform', `rotate(${stride + side * brace * 12} 0 1)`);
        });
      });

      const movement = easeBetween(progress, holdAt, 0.94);
      const close = easeBetween(progress, 0.94, 0.965);
      const reopen = easeBetween(progress, 0.965, 0.99);
      const headerOpacity = easeBetween(progress, 0.86, 0.95);
      const source = logo.getBoundingClientRect();
      const destination = headerLogo.getBoundingClientRect();
      const unit = source.width / logoBox.width;
      const scale = destination.width / (139 * unit);
      const size = 1 + (scale - 1) * movement;
      const height = size * (1 - 0.94 * close);
      const x = (logoBox.x + (destination.left + destination.width / 2 - source.left) / unit - 103.5 * scale) * movement;
      const y = (logoBox.y + (destination.top + destination.height / 2 - source.top) / unit - 48 * scale) * movement;
      morph.setAttribute('transform', `matrix(${size} 0 0 ${height} ${x} ${y + 48 * (size - height)})`);
      // Swap the two outlines only once they share the same flattened silhouette.
      morph.style.opacity = progress < 0.965 ? easeBetween(progress, 0.22, 0.24) : 0;
      header.style.setProperty('--header-opacity', headerOpacity);
      header.style.setProperty('--header-logo-opacity', Number(progress >= 0.965));
      header.style.setProperty('--header-logo-scale', 0.06 + 0.94 * reopen);
      header.inert = headerOpacity === 0;
      const continuation = Math.max(0, Math.min(1, (progress - 0.93) / 0.07));
      typeIntroduction(Math.floor(continuation * characters.length));
      const copyOpacity = 1 - easeBetween(scrollProgress, 1.13, 1.48);
      copy.style.opacity = copyOpacity;
      copy.setAttribute('aria-hidden', String(copyOpacity === 0));
    }

    function queueIntroductionUpdate() {
      if (pendingFrame === null) pendingFrame = requestAnimationFrame(updateIntroduction);
    }

    function setIntroductionMotion() {
      introduction.classList.toggle('is-scroll-linked', !motion.matches);
      header.classList.toggle('is-scroll-linked', !motion.matches);
      if (!motion.matches) {
        header.inert = true;
        queueIntroductionUpdate();
        return;
      }

      if (pendingFrame !== null) cancelAnimationFrame(pendingFrame);
      pendingFrame = null;
      progress = 0;
      lastFrame = undefined;
      typeIntroduction(0);
      copy.style.removeProperty('opacity');
      copy.removeAttribute('aria-hidden');
      groups.forEach(group => group.removeAttribute('transform'));
      [...groups, slogan].forEach(element => element.style.removeProperty('opacity'));
      morph.removeAttribute('transform');
      morph.removeAttribute('style');
      originalDot.style.removeProperty('opacity');
      squashDot.removeAttribute('transform');
      squashDot.removeAttribute('style');
      header.style.removeProperty('--header-opacity');
      header.style.removeProperty('--header-logo-opacity');
      header.style.removeProperty('--header-logo-scale');
      header.inert = false;
    }

    function updateOnScrollOrResize() {
      if (!motion.matches) queueIntroductionUpdate();
    }

    window.addEventListener('scroll', updateOnScrollOrResize, { passive: true });
    introduction.addEventListener('sacrix-logo-finished', updateOnScrollOrResize);
    window.addEventListener('resize', updateOnScrollOrResize);
    motion.addEventListener('change', setIntroductionMotion);
    setIntroductionMotion();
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
