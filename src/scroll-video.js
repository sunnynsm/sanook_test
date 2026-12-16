/**
 * Секвенция кадров на canvas — «видео», которое крутится скроллом.
 *
 * Кадры грузятся прогрессивно: сначала каждый 16-й, потом 8-й, 4-й, 2-й и все
 * остальные. Пока нужный кадр не загружен, рисуется ближайший загруженный,
 * поэтому скролл работает сразу, а качество «доезжает» по мере загрузки.
 */
export function createFrameSequence({ canvas, count, src, concurrency = 6, onProgress, onFirstPass }) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const images = new Array(count);
  const ready = new Uint8Array(count);
  let loadedCount = 0;
  let current = 0;     // кадр, который нужно показать (может быть дробным)
  let drawn = -1;      // кадр, который реально нарисован

  // ---- порядок загрузки ----
  const order = [];
  const seen = new Uint8Array(count);
  for (const step of [16, 8, 4, 2, 1]) {
    for (let i = 0; i < count; i += step) {
      if (!seen[i]) { seen[i] = 1; order.push(i); }
    }
  }
  if (!seen[count - 1]) order.splice(1, 0, count - 1);

  // «Первый проход» — каждый 16-й кадр: с ним видео уже можно показывать.
  // Прелоадер ждёт именно его, остальное догружается в фоне.
  const firstPassSize = Math.ceil(count / 16) + 1;
  const inFirstPass = new Uint8Array(count);
  order.slice(0, firstPassSize).forEach((i) => { inFirstPass[i] = 1; });
  let firstLoaded = 0;
  let resolveReady;
  const firstPassReady = new Promise((r) => { resolveReady = r; });

  let cursor = 0;
  function next() {
    if (cursor >= order.length) return;
    const i = order[cursor++];
    const img = new Image();
    img.decoding = 'async';
    img.src = src(i);
    const done = () => {
      images[i] = img;
      ready[i] = 1;
      loadedCount++;
      onProgress?.(loadedCount / count);
      if (inFirstPass[i]) {
        firstLoaded++;
        onFirstPass?.(firstLoaded / firstPassSize);
        if (firstLoaded === firstPassSize) resolveReady();
      }
      // Перерисовать, если загрузился кадр ближе к нужному, чем нарисованный
      const target = Math.round(current);
      if (Math.abs(i - target) < Math.abs(drawn - target) || drawn === -1) draw(true);
      next();
    };
    img.decode().then(done, () => {
      if (img.complete && img.naturalWidth) return done();
      // кадр не загрузился — не блокируем прелоадер
      if (inFirstPass[i] && ++firstLoaded === firstPassSize) resolveReady();
      next();
    });
  }
  for (let k = 0; k < concurrency; k++) next();

  // ---- размеры ----
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      draw(true);
    }
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  // ---- отрисовка (object-fit: cover) ----
  function nearestReady(target) {
    if (ready[target]) return target;
    for (let d = 1; d < count; d++) {
      if (target - d >= 0 && ready[target - d]) return target - d;
      if (target + d < count && ready[target + d]) return target + d;
    }
    return -1;
  }

  function paint(img, alpha) {
    const cw = canvas.width, ch = canvas.height;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const scale = Math.max(cw / iw, ch / ih);
    const dw = iw * scale, dh = ih * scale;
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
    ctx.globalAlpha = 1;
  }

  // Между двумя соседними кадрами рисуем полупрозрачное смешивание:
  // медленная прокрутка не «щёлкает» кадрами, а плавно перетекает.
  let drawnKey = -1;
  function draw(force = false) {
    const pos = Math.max(0, Math.min(count - 1, current));
    const a = Math.floor(pos);
    const b = Math.min(count - 1, a + 1);
    const mix = Math.round((pos - a) * 8) / 8; // 8 ступеней смешивания достаточно

    if (ready[a] && ready[b] && mix > 0) {
      const key = a + mix;
      if (!force && key === drawnKey) return;
      paint(images[a], 1);
      paint(images[b], mix);
      drawn = mix >= 0.5 ? b : a;
      drawnKey = key;
      return;
    }

    const i = nearestReady(Math.round(pos));
    if (i < 0 || (!force && i === drawnKey)) return;
    paint(images[i], 1);
    drawn = i;
    drawnKey = i;
  }

  resize();

  return {
    count,
    /** Промис: загружен первый проход кадров */
    ready: firstPassReady,
    /** Показать кадр (0 … count-1, можно дробный) */
    set frame(v) { current = v; draw(); },
    get frame() { return current; },
    destroy() { ro.disconnect(); },
  };
}
