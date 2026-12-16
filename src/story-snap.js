/**
 * Переходы между сценами по жесту.
 *
 * Внутри истории колесо и свайп не крутят видео покадрово. Один жест запускает
 * плавную прокрутку до следующей (или предыдущей) остановки. Видео и тексты по-прежнему
 * привязаны к скроллу (scrub), поэтому они проигрываются вместе с этой прокруткой,
 * а scrub даёт мягкую «дотяжку» в конце.
 *
 * После последней остановки скролл снова обычный: дальше идут секции страницы.
 */
/*
 * Трапециевидный профиль скорости: короткий разгон, ровная середина, мягкое торможение.
 * В середине скорость постоянная и равна VMAX — по ней считаем длительность,
 * чтобы видео нигде не шло быстрее реального (speed = 1 → максимум 1×).
 * Обычный ease-in-out в середине разгоняется в ~1.6 раза — отсюда ощущение «ускорения».
 */
const RAMP_IN = 0.1;   // доля времени на разгон
const RAMP_OUT = 0.18; // доля времени на торможение
const VMAX = 1 / (1 - (RAMP_IN + RAMP_OUT) / 2);
const easeTrapezoid = (t) => {
  if (t < RAMP_IN) return 0.5 * (VMAX / RAMP_IN) * t * t;
  if (t < 1 - RAMP_OUT) return VMAX * (t - RAMP_IN / 2);
  const r = 1 - t;
  return 1 - 0.5 * (VMAX / RAMP_OUT) * r * r;
};

export function initStorySnap({ lenis, scrollTrigger, stops, total, speed = 1, minDuration = 0.9, maxDuration = 12 }) {
  let busy = false;
  let busyDir = 0;
  let lastEvent = 0;
  let streamStart = 0; // начало текущей «серии» событий (один жест = одна серия)
  let endedAt = 0;

  // Время сцены (с) → позиция скролла (px)
  const yOf = (t) => scrollTrigger.start + (scrollTrigger.end - scrollTrigger.start) * (t / total);
  const positions = () => stops.map(yOf);

  function go(dir) {
    const y = lenis.animatedScroll;
    const ys = positions();
    const i = dir > 0 ? ys.findIndex((p) => p > y + 2) : findLastIndex(ys, (p) => p < y - 2);
    if (i < 0) return false;

    const target = ys[i];
    // Длительность = отрезок видео в реальном времени (с учётом разгона и торможения):
    // в самой быстрой точке видео идёт ровно со скоростью speed (1 = как снято)
    const videoSeconds = Math.abs(target - y) / (scrollTrigger.end - scrollTrigger.start) * total;
    const duration = Math.min(maxDuration, Math.max(minDuration, (videoSeconds / speed) * VMAX));

    busy = true;
    busyDir = dir;
    lenis.scrollTo(target, {
      duration,
      easing: easeTrapezoid,
      lock: true,
      force: true,
      onComplete: () => { busy = false; busyDir = 0; endedAt = performance.now(); },
    });
    return true;
  }

  function handle({ deltaY, event }) {
    const now = performance.now();
    const sinceLast = now - lastEvent;
    lastEvent = now;
    if (sinceLast > 160) streamStart = now;
    if (Math.abs(deltaY) < 1) return true;

    const dir = deltaY > 0 ? 1 : -1;
    const y = lenis.animatedScroll;
    const lastY = yOf(stops[stops.length - 1]);
    const swallow = () => { if (event.cancelable) event.preventDefault(); return false; };

    // Во время перехода жесты глотаем. Жест в обратную сторону разворачивает переход.
    if (busy) {
      if (dir !== busyDir && sinceLast > 180) go(dir);
      return swallow();
    }
    // Хвост инерции трекпада: серия событий началась ещё во время перехода.
    // Глотаем и после последней остановки, иначе хвост сам «дотянет» последние кадры.
    if (streamStart <= endedAt) return swallow();

    // После последней остановки — обычный скролл: им пользователь сам дотягивает
    // последние кадры видео и уходит в секции. Вверх — обычный, пока не дошли до истории.
    const inStory = dir > 0 ? y < lastY - 2 : y <= lastY + 2;
    if (!inStory) return true;

    return go(dir) ? swallow() : true;
  }

  return handle;
}

function findLastIndex(arr, fn) {
  for (let i = arr.length - 1; i >= 0; i--) if (fn(arr[i])) return i;
  return -1;
}
