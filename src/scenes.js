import { gsap } from 'gsap';
import { movers } from './split.js';

/**
 * Сценарий истории. Время — в секундах видео (кадр = время × FPS).
 * Чтобы сдвинуть появление блока, меняйте числа здесь.
 */
export const FPS = 24;
export const FRAME_COUNT = 241;
export const VIDEO_DURATION = (FRAME_COUNT - 1) / FPS; // ≈ 10 с
export const END_HOLD = 1.2; // пауза на последнем кадре перед обычными секциями

export const SCENES = {
  hero:     { out: 0.1 },            // уходит на первом жесте
  reveal:   { from: 0.35, to: 1.9 }, // видео открывается через круглое окно
  original: { in: 1.55, out: 3.4 },
  up:       { in: 5.2, bottomIn: 7.5 }, // финальный экран: верх, затем низ; остаётся до конца
};

/** Остановки: сцена полностью видна. Один жест = переход к соседней остановке. */
/**
 * Последние кадры видео не проигрываются сами: автопереход останавливается раньше,
 * а «дотяжку» пользователь делает колесом/свайпом — небольшой эффект участия.
 */
export const SCRUB_TAIL_FRAMES = 14;
export const STOPS = [0, 2.75, (FRAME_COUNT - 1 - SCRUB_TAIL_FRAMES) / FPS];

const STAGGER = 0.12;

/* ---------- «Кирпичики» анимаций ---------- */

// Строка или буквы выезжают из-под маски
function lineIn(tl, el, at) {
  const m = movers(el);
  const isChars = m[0]?.classList.contains('char');
  // Со stagger GSAP сразу прячет только первую букву — прячем все явно
  gsap.set(m, { yPercent: 118, rotate: isChars ? 10 : 2.5 });
  tl.fromTo(m,
    { yPercent: 118, rotate: isChars ? 10 : 2.5 },
    { yPercent: 0, rotate: 0, duration: isChars ? 0.6 : 0.55, ease: isChars ? 'back.out(1.7)' : 'power3.out', stagger: isChars ? 0.035 : 0 },
    at);
}
function lineOut(tl, el, at) {
  tl.to(movers(el), { yPercent: -118, duration: 0.42, ease: 'power2.in', stagger: 0.015 }, at);
}

// Плашка: шторка слева направо, потом текст внутри
function tagIn(tl, tag, at) {
  tl.fromTo(tag, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.5, ease: 'power3.inOut' }, at);
  lineIn(tl, tag.querySelector('.display'), at + 0.2);
}
function tagOut(tl, tag, at) {
  lineOut(tl, tag.querySelector('.display'), at);
  tl.to(tag, { clipPath: 'inset(0% 0% 0% 100%)', duration: 0.45, ease: 'power3.inOut' }, at + 0.1);
}

// Кнопка «выпрыгивает»
function btnIn(tl, btn, at) {
  tl.fromTo(btn, { scale: 0.3, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.55, ease: 'back.out(2.4)' }, at);
}
function btnOut(tl, btn, at) {
  tl.to(btn, { scale: 0.6, autoAlpha: 0, duration: 0.3, ease: 'power2.in' }, at);
}

// Текст-вырез «Sanook it up»: шторка + удар
function koIn(tl, ko, at) {
  tl.fromTo(ko, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.45, ease: 'power3.inOut' }, at);
  tl.fromTo(ko, { scale: 0.86, rotate: 0 }, { scale: 1, rotate: -2, duration: 0.6, ease: 'back.out(3)' }, at + 0.3);
}
function koOut(tl, ko, at) {
  tl.to(ko, { clipPath: 'inset(0% 0% 0% 100%)', duration: 0.45, ease: 'power3.inOut' }, at);
}

/** Блоки сцены в порядке появления */
function units(scene) {
  return Array.from(scene.querySelectorAll('.tag, .display, .btn, .knockout'))
    .filter((el) => !(el.classList.contains('display') && el.closest('.tag')))
    .map((el) => ({
      el,
      kind: el.classList.contains('tag') ? 'tag' : el.classList.contains('btn') ? 'btn' : el.classList.contains('knockout') ? 'ko' : 'line',
    }));
}

const IN = { line: lineIn, tag: tagIn, btn: btnIn, ko: koIn };
const OUT = { line: lineOut, tag: tagOut, btn: btnOut, ko: koOut };

/**
 * Добавляет в таймлайн смену кадров, открытие видео и сцены.
 * @param {gsap.core.Timeline} tl — таймлайн, привязанный к скроллу
 * @param {{frame:number}} video — объект секвенции кадров
 * @param {HTMLElement} root — секция истории
 */
export function buildStory(tl, video, root) {
  const q = (s) => root.querySelector(s);
  const scene = (name) => q(`[data-scene="${name}"]`);

  // 1. Видео: кадры идут линейно по всей длине истории
  tl.to(video, { frame: FRAME_COUNT - 1, duration: VIDEO_DURATION, ease: 'none' }, 0);
  tl.to({}, { duration: END_HOLD }, VIDEO_DURATION);

  // 2. Hero уходит: строки вверх из-под масок, плашка стирается, бейдж улетает
  const hero = scene('hero');
  const h = SCENES.hero.out;
  tl.to(q('.story__hint'), { autoAlpha: 0, duration: 0.25 }, 0);
  hero.querySelectorAll('.hero__title > .display, .hero__sub .display').forEach((el, i) => lineOut(tl, el, h + i * 0.05));
  tl.fromTo(q('.hero__tag-wrap'),
    { clipPath: 'inset(-30% -10% -30% -10%)' },
    { clipPath: 'inset(-30% -10% -30% 110%)', duration: 0.5, ease: 'power3.inOut', immediateRender: false }, h + 0.12);
  tl.to(q('.hero__cta'), { autoAlpha: 0, y: -24, duration: 0.35, ease: 'power2.in' }, h + 0.2);
  tl.to(q('.hero__badge-wrap'), { scale: 0, rotate: 120, autoAlpha: 0, duration: 0.5, ease: 'back.in(1.6)' }, h);
  tl.set(hero, { autoAlpha: 0 }, h + 0.9);

  // 3. Первое проявление видео: круглое окно растёт из центра до полного экрана
  const media = q('.story__media');
  const ring = q('.story__ring');
  const canvas = q('.story__canvas');
  const r = SCENES.reveal;
  const diameter = () => Math.hypot(root.clientWidth, window.innerHeight) * 1.02; // описанный круг
  tl.fromTo(media,
    { clipPath: 'circle(0% at 50% 50%)' },
    { clipPath: 'circle(72% at 50% 50%)', duration: r.to - r.from, ease: 'power2.inOut' }, r.from);
  tl.fromTo(ring,
    { width: 0, height: 0 },
    { width: () => diameter() + 40, height: () => diameter() + 40, duration: r.to - r.from, ease: 'power2.inOut' }, r.from);
  tl.fromTo(ring, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.15, immediateRender: false }, r.from);
  tl.to(ring, { autoAlpha: 0, duration: 0.4 }, r.to - 0.4);
  tl.fromTo(canvas, { scale: 1.4 }, { scale: 1, duration: r.to - r.from + 0.5, ease: 'power2.out' }, r.from);

  // 4. Сцены 2–5
  for (const name of ['original', 'up']) {
    const el = scene(name);
    const cfg = SCENES[name];
    const list = units(el);

    tl.set(el, { autoAlpha: 1 }, cfg.in - 0.01);
    if (cfg.bottomIn != null) {
      // Финальный экран: верхний блок по строкам, нижний — следом, без смены экрана
      const top = list.filter((u) => u.el.closest('.scene__top'));
      const bottom = list.filter((u) => u.el.closest('.scene__bottom'));
      top.forEach((u, i) => IN[u.kind](tl, u.el, cfg.in + i * 0.42));
      bottom.forEach((u, i) => IN[u.kind](tl, u.el, cfg.bottomIn + i * 0.3));
    } else {
      list.forEach((u, i) => IN[u.kind](tl, u.el, cfg.in + i * STAGGER));
    }

    if (cfg.out != null) {
      list.forEach((u, i) => OUT[u.kind](tl, u.el, cfg.out + i * 0.04));
      tl.set(el, { autoAlpha: 0 }, cfg.out + 0.8);
    }
  }

  // 5. «Turn it up»: прошедшие строки уходят в контур, активная залита
  const upLines = Array.from(scene('up').querySelectorAll('.up__line .line__in'));
  upLines.forEach((line, i) => {
    tl.to(line, { color: 'rgba(243, 234, 219, 0)', duration: 0.3, ease: 'none' }, SCENES.up.in + (i + 1) * 0.42 + 0.1);
  });

  return tl;
}
