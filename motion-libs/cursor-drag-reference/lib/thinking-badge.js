(function (root) {
  'use strict';

  const defaults = (typeof module === 'object' && module.exports
    ? require('../data/typing-params.js')
    : root.CursorTypingParams).badge;

  function smooth(t) {
    const u = Math.max(0, Math.min(1, t));
    return u * u * (3 - 2 * u);
  }

  // Critically damped step, normalized to land exactly on the last frame.
  function settle(t) {
    const u = 7 * Math.max(0, Math.min(1, t));
    return (1 - (1 + u) * Math.exp(-u)) / (1 - 8 * Math.exp(-7));
  }

  function glassAt(time, arrival, finished) {
    const { switchDuration, shinePeriod } = defaults;
    const returning = time >= finished;
    const t = (time - (returning ? finished : arrival)) / switchDuration;
    const exit = t / .48;
    const enter = (t - .2) / .8;
    const growth = settle(enter);
    const outgoing = { y: -46 * settle(exit), scale: 1, opacity: 1 - smooth(exit) };
    const incoming = { y: 36 * (1 - growth), scale: .76 + .24 * growth,
      opacity: smooth(enter * 1.6) };
    const elapsed = Math.max(0, time - arrival - switchDuration * .55);
    return {
      name: returning ? incoming : outgoing,
      thinking: returning ? outgoing : incoming,
      expansion: returning ? 1 - settle(t) : settle(t),
      // Both labels pass behind the same pane as they cross.
      frost: smooth(t / .25) * (1 - smooth((t - .25) / .67)),
      shine: (elapsed % shinePeriod) / shinePeriod,
    };
  }

  // A damped unit step. Ease the remaining vibration to zero at the end.
  function springScale(progress, spring, damping) {
    if (progress <= 0) return 0;
    if (progress >= 1) return 1;
    const t = Math.sqrt(spring) * progress;
    const w = Math.sqrt(1 - damping * damping);
    const wave = w ? Math.cos(w * t) + damping * Math.sin(w * t) / w : 1 + t;
    return 1 - Math.exp(-damping * t) * wave * (1 - smooth((progress - .65) / .35));
  }

  const fadeIn = .18;
  const fadeOut = .14;

  function popAt(time, arrival, finished, pop) {
    const { enterDuration, exitDuration, spring, damping, textDelay } = pop;
    const elapsed = time - arrival;
    const leaving = time - finished;
    const scale = leaving >= 0
      ? 1 - smooth((leaving - fadeOut) / exitDuration)
      : springScale(elapsed / enterDuration, spring, damping);
    const opacity = leaving >= 0 ? 1 - smooth(leaving / fadeOut) : smooth((elapsed - textDelay) / fadeIn);
    const shineTime = Math.max(0, elapsed - textDelay - fadeIn / 2);
    return {
      scale, expansion: 1, frost: 0,
      name: { y: 0, scale: 1, opacity: 0 },
      thinking: { y: 0, scale: 1, opacity },
      shine: (shineTime % defaults.shinePeriod) / defaults.shinePeriod,
    };
  }

  function create({ badgeStyle, initialBadge = badgeStyle
    ? badgeStyle.visible !== false && badgeStyle.label !== '' : defaults.initialBadge, pop: overrides } = {}) {
    const pop = { ...defaults.pop, ...overrides };
    if (!initialBadge && (![pop.enterDuration, pop.exitDuration, pop.spring, pop.damping]
      .every(value => Number.isFinite(value) && value > 0) || pop.damping > 1 ||
      !Number.isFinite(pop.textDelay) || pop.textDelay < 0)) {
      throw new RangeError('Use positive durations and spring, damping in (0, 1] and nonnegative textDelay.');
    }
    const enterDuration = initialBadge ? defaults.switchDuration : Math.max(pop.enterDuration, pop.textDelay + fadeIn);
    const exitDuration = initialBadge ? defaults.switchDuration : fadeOut + pop.exitDuration;
    function at(time, start = 0, end = Infinity) {
      // Fit the entrance into short cues without interrupting the transition.
      if (end <= start) return at(-1);
      if (end - start < enterDuration && time >= start) {
        time = time < end ? (time - start) * enterDuration / (end - start) : enterDuration + (time - end);
        start = 0;
        end = enterDuration;
      }
      return initialBadge ? glassAt(time, start, end) : popAt(time, start, end, pop);
    }
    return {
      enterDuration, exitDuration, at,
      enter: seconds => at(seconds),
      hold: seconds => at(enterDuration + seconds),
      exit(seconds, heldFor = 0) {
        const end = enterDuration + heldFor;
        return at(end + seconds, 0, end);
      },
    };
  }

  let instance = 0;
  function createContent(doc) {
    const prefix = 'thinking-' + (++instance) + '-';
    const element = doc.createElementNS('http://www.w3.org/2000/svg', 'g');
    element.innerHTML = `
      <defs>
        <linearGradient id="${prefix}thinking-shine" x1="0" x2="1" y1="0" y2="0">
          <stop offset=".18" stop-color="#a7ceff"/>
          <stop offset=".32" stop-color="#bddcff"/>
          <stop offset=".46" stop-color="#f9fcff"/>
          <stop offset=".5" stop-color="#ffffff"/>
          <stop offset=".54" stop-color="#f9fcff"/>
          <stop offset=".68" stop-color="#bddcff"/>
          <stop offset=".82" stop-color="#a7ceff"/>
        </linearGradient>
        <clipPath id="${prefix}badge-clip">
          <path id="${prefix}badge-bounds"/>
        </clipPath>
        <linearGradient id="${prefix}glass-light" x1="0" y1="0" x2=".35" y2="1">
          <stop stop-color="#ffffff"/>
          <stop offset="1" stop-color="#c2e2ff" stop-opacity=".35"/>
        </linearGradient>
        <filter id="${prefix}frosted-glass" filterUnits="userSpaceOnUse" x="-156" y="-92" width="312" height="184"
          color-interpolation-filters="sRGB">
          <feGaussianBlur id="${prefix}glass-blur" in="SourceGraphic" stdDeviation="0" result="soft"/>
          <feTurbulence type="fractalNoise" baseFrequency=".58" numOctaves="2" seed="17" result="noise"/>
          <feDisplacementMap id="${prefix}glass-refraction" in="soft" in2="noise" xChannelSelector="R"
            yChannelSelector="G" scale="0" result="refracted"/>
          <feColorMatrix in="noise" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  1 0 0 0 -.42"/>
          <feComponentTransfer result="grain">
            <feFuncA id="${prefix}glass-grain" type="linear" slope="0"/>
          </feComponentTransfer>
          <feMerge>
            <feMergeNode in="refracted"/>
            <feMergeNode in="grain"/>
          </feMerge>
        </filter>
      </defs>
      <g id="${prefix}badge-content" clip-path="url(#${prefix}badge-clip)" text-anchor="middle">
          <g id="${prefix}glass-labels">
            <text id="${prefix}badge-name"></text>
            <text id="${prefix}badge-thinking" fill="url(#${prefix}thinking-shine)">Thinking</text>
          </g>
          <use id="${prefix}glass-haze" href="#${prefix}badge-bounds" fill="url(#${prefix}glass-light)" stroke="white" stroke-width="3" opacity="0"/>
        </g>`;
    const byId = id => element.querySelector('#' + prefix + id);
    const badgeBounds = byId('badge-bounds');
    const name = byId('badge-name');
    const thinking = byId('badge-thinking');
    const shine = byId('thinking-shine');
    const glassLabels = byId('glass-labels');
    const glassBlur = byId('glass-blur');
    const glassRefraction = byId('glass-refraction');
    const glassGrain = byId('glass-grain');
    const glassHaze = byId('glass-haze');
    function renderLabel(node, { y, scale, opacity }, center) {
      node.setAttribute('transform', `translate(0 ${y}) scale(${scale}) translate(${center.x} ${center.y})`);
      node.setAttribute('opacity', opacity);
    }

    function renderGlass(frost, glass) {
      glassHaze.setAttribute('opacity', frost * glass.haze / 100);
      if (!frost || !(glass.blur || glass.grain)) {
        glassLabels.removeAttribute('filter');
        return;
      }
      const grain = frost * glass.grain / 100;
      glassBlur.setAttribute('stdDeviation', frost * glass.blur);
      glassRefraction.setAttribute('scale', 22 * grain);
      glassGrain.setAttribute('slope', grain);
      glassLabels.setAttribute('filter', 'url(#' + prefix + 'frosted-glass)');
    }

    function update(badge, label, glass = defaults.glass, type, dims, path) {

      const { width, height, cx, cy, nameFit, wordFit } = dims;
      for (const [key,value] of Object.entries(type)) name.setAttribute(key,value);
      const wordColor=dims.wordColor??type.fill;
      if (shine.dataset.ink !== wordColor) {
        shine.dataset.ink=wordColor;
        for (const stop of shine.children) {
          const distance=Math.abs(stop.offset.baseVal-.5);
          const tint=distance>.25 ? 34 : distance>.1 ? 25 : distance>.01 ? 3 : 0;
          stop.style.stopColor='color-mix(in srgb, '+wordColor+', #006fff '+tint+'%)';
        }
      }
      badgeBounds.setAttribute('d', path);
      const filter = byId('frosted-glass');
      filter.setAttribute('x', -cx-64);
      filter.setAttribute('y', -cy-64);
      filter.setAttribute('width', width+128);
      filter.setAttribute('height', height+128);
      renderLabel(name, { ...badge.name, scale: badge.name.scale * nameFit }, dims.normal);
      renderLabel(thinking, { ...badge.thinking, scale: badge.thinking.scale * wordFit }, dims.word);
      renderGlass(badge.frost, glass);
      // Wrap only once the highlight has cleared the entire word.
      shine.setAttribute('gradientTransform', `translate(${1.7 * badge.shine - .85} 0)`);
    }
    return { element, update, name, word:thinking };
  }

  const api = { create, createContent };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CursorThinkingBadge = api;
})(globalThis);
