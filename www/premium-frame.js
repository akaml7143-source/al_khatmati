/* Reusable PremiumFrame UI helper for the exact silver/navy reference artwork. */
(function (global) {
  'use strict';

  const FRAME_WIDTH = 1536;
  const FRAME_HEIGHT = 801;
  const BORDER_SLICE = 90;
  const IMAGE = 'assets/Screenshot_٢٠٢٦١٢١٨_٠٠١٥٢٩_ChatGPT.jpg';
  const observers = new WeakMap();

  function updateBorder(target) {
    if (!target || !target.isConnected) return;
    const width = target.getBoundingClientRect().width;
    if (!Number.isFinite(width) || width <= 0) return;
    const borderWidth = (width * BORDER_SLICE) / FRAME_WIDTH;
    target.style.setProperty('--premium-frame-border', borderWidth.toFixed(3) + 'px');
  }

  function mount(target) {
    if (!(target instanceof Element)) {
      throw new TypeError('PremiumFrame.mount expects an HTML element.');
    }
    if (target.dataset.premiumFrameReady === 'true') return target;

    const variant = (target.dataset.premiumFrame || 'card').trim().toLowerCase();
    const content = document.createElement('div');
    content.className = 'premium-frame-content';
    while (target.firstChild) content.appendChild(target.firstChild);

    target.appendChild(content);
    target.classList.add('premium-frame', 'premium-frame--' + variant);
    target.dataset.premiumFrameReady = 'true';
    target.setAttribute('data-frame-ratio', FRAME_WIDTH + ':' + FRAME_HEIGHT);
    updateBorder(target);

    if (typeof global.ResizeObserver === 'function') {
      const observer = new global.ResizeObserver(function () { updateBorder(target); });
      observer.observe(target);
      observers.set(target, observer);
    } else {
      global.addEventListener('resize', function () { updateBorder(target); }, { passive: true });
    }
    return target;
  }

  function mountAll(root) {
    const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
    scope.querySelectorAll('[data-premium-frame]').forEach(mount);
    return scope;
  }

  function create(variant, contentNode) {
    const frame = document.createElement('section');
    frame.dataset.premiumFrame = typeof variant === 'string' ? variant : 'card';
    if (contentNode instanceof Node) frame.appendChild(contentNode);
    return mount(frame);
  }

  global.PremiumFrame = Object.freeze({
    image: IMAGE,
    width: FRAME_WIDTH,
    height: FRAME_HEIGHT,
    aspectRatio: FRAME_WIDTH / FRAME_HEIGHT,
    mount: mount,
    mountAll: mountAll,
    create: create
  });

  mountAll(document);
})(window);
