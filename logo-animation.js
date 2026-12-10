(function initializeLogoAnimation() {
  const logo = document.querySelector('.sacrix > svg');
  const introduction = logo?.closest('.sacrix-introduction');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!logo || motion.matches || !logo.animate) return;

  const dot = logo.querySelector('#circleAnimation');
  const letters = [...logo.querySelectorAll('.sacrix-sa > path, .sacrix-crix > :is(path, rect, polygon)')];
  const [lead, ...custom] = logo.querySelectorAll('.sacrix-slogan > text');
  const home = { x: dot.cx.baseVal.value, y: dot.cy.baseVal.value };
  const radius = dot.r.baseVal.value;
  const tracks = [];
  const transforms = custom.map(letter => letter.getAttribute('transform'));
  const clamp = value => Math.max(0, Math.min(1, value));
  const ease = value => value * value * (3 - 2 * value);
  const mix = (from, to, progress) => from + (to - from) * progress;
  const introEnd = 5400;
  const scrollPlaybackRate = 4;
  let acceleratedAt;
  let frame;
  let clip;
  let cursorHeight;
  let finished = false;

  function resetLogoAnimation() {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(frame);
    tracks.forEach(track => track.cancel());
    dot.removeAttribute('transform');
    lead.removeAttribute('clip-path');
    clip?.remove();
    [lead, ...custom].forEach(letter => letter.style.removeProperty('visibility'));
    custom.forEach((letter, index) => letter.setAttribute('transform', transforms[index]));
    window.removeEventListener('scroll', accelerateOnScroll);
    introduction?.classList.remove('is-logo-playing');
    introduction?.dispatchEvent(new Event('sacrix-logo-finished'));
    window.removeEventListener('pagehide', resetLogoAnimation);
    motion.removeEventListener('change', resetLogoAnimation);
  }

  function accelerateOnScroll() {
    if (window.scrollY === 0 || acceleratedAt !== undefined) return;
    acceleratedAt = performance.now();
    tracks.forEach(track => track.updatePlaybackRate(scrollPlaybackRate));
  }

  function animateLogoLetters() {
    letters.forEach((letter, index) => {
      const shapes = letter.tagName === 'rect' ? [letter, dot] : [letter];
      shapes.forEach(shape => {
        const track = shape.animate([
          { opacity: 0, transform: 'translateY(3.8px)', clipPath: 'inset(100% -1px -1px)' },
          { opacity: 1, transform: 'translateY(0px)', clipPath: 'inset(-1px)' },
        ], {
          delay: 70 + index * 181,
          duration: 490,
          easing: 'cubic-bezier(.22,.71,.25,1)',
          fill: 'backwards',
        });
        tracks.push(track);
      });
    });
  }

  function placeDot(point, width = 1, height = 1) {
    dot.setAttribute('transform',
      `translate(${point.x} ${point.y}) scale(${width} ${height}) translate(${-home.x} ${-home.y})`);
  }

  function fly(from, to, control, progress, fromScale, toScale) {
    const t = ease(clamp(progress));
    placeDot({
      x: mix(mix(from.x, control.x, t), mix(control.x, to.x, t), t),
      y: mix(mix(from.y, control.y, t), mix(control.y, to.y, t), t),
    }, mix(fromScale[0], toScale[0], t), mix(fromScale[1], toScale[1], t));
  }

  function animateIDot(time) {
    const squash = Math.sin(Math.PI * clamp(time / 280));
    placeDot({ x: home.x, y: home.y - 0.65 * Math.sin(2 * Math.PI * time / 280) },
      1 + 0.17 * squash, 1 - 0.22 * squash);
  }

  function measureSlogan() {
    const box = lead.getBBox();
    const matrix = lead.transform.baseVal.getItem(0).matrix;
    const cursorY = box.y + box.height / 2;
    const start = { x: matrix.e + box.x - 0.85, y: matrix.f + cursorY };
    cursorHeight = box.height * 0.84 / (2 * radius);

    const ns = logo.namespaceURI;
    clip = document.createElementNS(ns, 'clipPath');
    clip.id = 'sacrix-intro-type';
    const windowRect = document.createElementNS(ns, 'rect');
    windowRect.setAttribute('x', box.x - 1);
    windowRect.setAttribute('y', box.y - 1);
    windowRect.setAttribute('height', box.height + 2);
    windowRect.setAttribute('width', 0);
    clip.append(windowRect);
    logo.prepend(clip);
    lead.setAttribute('clip-path', 'url(#sacrix-intro-type)');

    // Keep the original text run shaped as one unit. Measure each reveal in its local coordinates.
    const intervals = [0, 78, 168, 232, 308, 385, 430, 536, 606, 681, 745, 813, 900, 973, 1040];
    const stops = intervals.map((time, index) => {
      const ink = lead.getExtentOfChar(index);
      const next = index + 1;
      const edge = index === intervals.length - 1 ? box.x + box.width + 1
        : Math.max(ink.x + ink.width, lead.getStartPositionOfChar(next).x);
      return { time, edge };
    });

    const guides = custom.map(letter => {
      const bounds = letter.getBBox();
      const transform = Array.from(letter.transform.baseVal)
        .reduce((matrix, item) => matrix.multiply(item.matrix), new DOMMatrix());
      const tip = new DOMPoint(bounds.x + bounds.width * 0.5, bounds.y + bounds.height + 1.8);
      return tip.matrixTransform(transform);
    });
    return { start, windowRect, stops, guides, box, offset: matrix.e };
  }

  function startSequence() {
    const { start, windowRect, stops, guides, box, offset } = measureSlogan();
    const end = { x: stops.at(-1).edge + offset + 0.25, y: start.y };
    const origin = performance.now();

    function typeSmartSolutions(time) {
      let edge = box.x - 1;
      for (const stop of stops) {
        if (time < stop.time) break;
        edge = stop.edge;
      }
      windowRect.setAttribute('width', edge - box.x + 1);
      placeDot({ x: Math.min(end.x, offset + edge + 0.55), y: start.y }, 0.19, cursorHeight);
    }

    function revealMadeCustom(time) {
      const index = Math.min(custom.length - 1, Math.floor(time / 97));
      const next = guides[Math.min(index + 1, guides.length - 1)];
      const t = ease(clamp((time - index * 97) / 97));
      const point = { x: mix(guides[index].x, next.x, t), y: mix(guides[index].y, next.y, t) };
      placeDot(point, 0.19, cursorHeight * 0.46);

      custom.forEach((letter, i) => {
        const age = time - i * 97;
        if (age < 0) return;
        letter.style.removeProperty('visibility');
        const progress = clamp(age / 300);
        const settle = 1 - ease(progress);
        const scale = 1 - 0.21 * settle + 0.10 * Math.sin(2 * Math.PI * progress) * -settle;
        letter.setAttribute('transform',
          `${transforms[i]} translate(0 ${-1.65 * settle}) rotate(${(i % 2 ? 9 : -9) * settle}) scale(${scale})`);
      });
    }

    function render(now) {
      const acceleratedElapsed = acceleratedAt === undefined ? 0 : Math.max(0, now - acceleratedAt);
      const time = now - origin + acceleratedElapsed * (scrollPlaybackRate - 1);
      if (time >= introEnd) {
        resetLogoAnimation();
        return;
      }
      if (time >= 5160) {
        const t = clamp((time - 5160) / 240);
        placeDot({ x: home.x, y: home.y - 0.85 * Math.sin(Math.PI * t) }, 1 + 0.05 * Math.sin(Math.PI * t));
      } else if (time >= 4500) {
        const t = (time - 4500) / 660;
        const from = guides.at(-1);
        fly(from, home, { x: from.x + 5, y: home.y - 15 }, t,
          [0.19, cursorHeight * 0.46], [1, 1]);
      } else if (time >= 3310) {
        revealMadeCustom(time - 3310);
      } else if (time >= 3070) {
        const t = ease((time - 3070) / 240);
        placeDot({ x: mix(end.x, guides[0].x, t), y: mix(end.y, guides[0].y, t) },
          0.19, cursorHeight * mix(1, 0.46, t));
      } else if (time >= 2000) {
        lead.style.removeProperty('visibility');
        typeSmartSolutions(time - 2000);
      } else if (time >= 1630) {
        fly(home, start, { x: start.x - 12, y: home.y + 3 }, (time - 1630) / 370, [1, 1], [0.19, cursorHeight]);
      } else if (time >= 1350) {
        animateIDot(time - 1350);
      }
      frame = requestAnimationFrame(render);
    }

    animateLogoLetters();
    frame = requestAnimationFrame(render);
  }

  function play() {
    if (finished || motion.matches || window.scrollY !== 0) return;
    introduction?.classList.add('is-logo-playing');
    // Hide only while the intro owns the artwork.
    [lead, ...custom].forEach(letter => { letter.style.visibility = 'hidden'; });
    window.addEventListener('scroll', accelerateOnScroll, { passive: true });
    window.addEventListener('pagehide', resetLogoAnimation, { once: true });
    motion.addEventListener('change', resetLogoAnimation);
    startSequence();
  }

  if (window.scrollY !== 0 && performance.getEntriesByType('navigation')[0]?.type === 'reload') {
    // hero.js resets the reload position in its pageshow frame.
    window.addEventListener('pageshow', () => requestAnimationFrame(play), { once: true });
  } else {
    play();
  }
})();

(function initializeLogoShowcase() {
  const section = document.querySelector('.logo-showcase');
  if (!section) return;

  const scene = section.querySelector('.logo-scene');
  const question = section.querySelector('#logo-showcase-title');
  const wall = section.querySelector('.logo-wall');
  const tiles = [...wall.children];
  const motion = window.matchMedia('(prefers-reduced-motion: no-preference) and (min-height: 580px)');
  const offsets = [0.2, -0.55, 0.38, -0.7, 0.48, -0.4, 0.52];
  const clamp = value => Math.max(0, Math.min(1, value));
  let frame = 0;

  function render() {
    frame = 0;
    if (!motion.matches) return;

    const travel = section.clientHeight - scene.offsetHeight;
    const stickyTop = parseFloat(getComputedStyle(scene).top) || 0;
    const progress = clamp((stickyTop - section.getBoundingClientRect().top) / (travel || 1));
    const entrance = clamp((progress - 0.16) / 0.34);
    const questionDrop = scene.clientHeight / 2 - question.offsetTop - question.offsetHeight / 2;
    const questionLift = entrance * entrance * (3 - 2 * entrance);
    section.style.setProperty('--question-shift', `${questionDrop * (1 - questionLift)}px`);
    section.style.setProperty('--question-opacity', clamp(1 - (progress - 0.42) / 0.26));
    section.style.setProperty('--answer-opacity', clamp((progress - 0.78) / 0.18));
    section.style.setProperty('--actions-opacity', clamp((progress - 0.86) / 0.14));

    const reach = Math.min(140, wall.clientWidth * 0.22);
    const center = wall.clientWidth / 2;
    tiles.forEach((tile, index) => {
      const sway = offsets[index % offsets.length];
      const side = tile.offsetLeft + tile.offsetWidth / 2 < center ? -1 : 1;
      const delay = 0.18 + (index / (tiles.length - 1)) * 0.21;
      const phase = clamp((progress - delay) / 0.52);
      const unsettled = (1 - phase) ** 2;
      const arc = Math.sin(Math.PI * phase) * (1 - phase);
      const x = side * reach * (-0.56 * unsettled + 0.7 * arc);
      const y = reach * ((0.72 + sway * 0.25) * unsettled - 0.48 * arc);
      tile.style.transform = `translate(${x}px, ${y}px) rotate(${sway * 24 * unsettled}deg) scale(${1 - 0.35 * unsettled})`;
      tile.style.opacity = clamp(phase / 0.3);
    });
  }

  function scheduleRender() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  function syncMotion() {
    section.classList.toggle('is-animated', motion.matches);
    if (motion.matches) {
      window.addEventListener('scroll', scheduleRender, { passive: true });
      window.addEventListener('resize', scheduleRender);
      scheduleRender();
    } else {
      window.removeEventListener('scroll', scheduleRender);
      window.removeEventListener('resize', scheduleRender);
      tiles.forEach(tile => {
        tile.style.removeProperty('transform');
        tile.style.removeProperty('opacity');
      });
    }
  }

  motion.addEventListener('change', syncMotion);
  syncMotion();
})();
