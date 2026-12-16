import { gsap } from 'gsap';

/**
 * Интро: всё начинается с чистого красного экрана.
 *  1. В центре по буквам поднимается SANOOK, внизу — счётчик загрузки кадров.
 *  2. Когда первый проход кадров загружен, логотип улетает на своё место в навигации.
 *  3. Собирается hero: буквы заголовка, шторка плашки «Boring food» с упругим наклоном,
 *     подзаголовок, кнопка, вращающийся бейдж, подсказка «Scroll».
 * Видео на стартовом экране не видно: оно открывается на первом жесте (см. scenes.js).
 */
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function prepareIntro() {
  const logo = document.querySelector('.nav__logo');
  const hero = document.querySelector('[data-scene="hero"]');
  const tag = hero.querySelector('.hero__tag-wrap .tag');

  // Логотип — в центр экрана, крупно
  const r = logo.getBoundingClientRect();
  const dx = window.innerWidth / 2 - (r.left + r.width / 2);
  const dy = window.innerHeight / 2 - (r.top + r.height / 2) - 24;
  gsap.set(logo, { x: dx, y: dy, scale: 2.8 });
  gsap.set(logo.querySelectorAll('.char'), { yPercent: 120 });

  gsap.set(['.nav__menu', '.nav__cart'], { autoAlpha: 0, y: -18 });
  gsap.set(hero.querySelectorAll('.hero__title > .display .char'), { yPercent: 120, rotate: 8 });
  gsap.set(tag, { clipPath: 'inset(0% 100% 0% 0%)', rotate: 0 });
  gsap.set(tag.querySelectorAll('.char'), { yPercent: 120 });
  gsap.set(hero.querySelectorAll('.hero__sub .line__in'), { yPercent: 118 });
  gsap.set(hero.querySelector('.hero__cta .btn'), { scale: 0.3, autoAlpha: 0 });
  gsap.set(hero.querySelector('.badge'), { scale: 0, rotate: -160 });
  gsap.set('.story__hint', { autoAlpha: 0, y: 10 });

  document.documentElement.classList.remove('is-intro');
}

export async function playIntro({ video, lenis, getProgress, minDuration = 1300 }) {
  const logo = document.querySelector('.nav__logo');
  const hero = document.querySelector('[data-scene="hero"]');
  const tag = hero.querySelector('.hero__tag-wrap .tag');
  const loader = document.getElementById('loader');
  const num = loader.querySelector('.loader__num');
  const bar = loader.querySelector('.loader__bar i');

  lenis?.stop();

  // 1. Логотип по буквам + счётчик
  gsap.to(logo.querySelectorAll('.char'), { yPercent: 0, duration: 0.9, ease: 'expo.out', stagger: 0.06, delay: 0.15 });
  gsap.fromTo(loader, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.5, delay: 0.4 });

  // Счётчик плавно догоняет реальный прогресс первого прохода
  const shown = { v: 0 };
  let target = 0;
  const tick = () => {
    if (target < 100) target = getProgress() * 100;
    shown.v += (target - shown.v) * 0.12;
    num.textContent = Math.min(100, Math.round(shown.v));
    bar.style.transform = `scaleX(${Math.min(1, shown.v / 100)})`;
  };
  gsap.ticker.add(tick);

  await Promise.all([video.ready, wait(minDuration)]);
  target = 100;
  await new Promise((res) => gsap.to(shown, { v: 100, duration: 0.35, ease: 'power2.out', onComplete: res }));
  gsap.ticker.remove(tick);

  // 2–3. Логотип в навигацию, сборка hero
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.to(loader, { autoAlpha: 0, y: 16, duration: 0.4, ease: 'power2.in' }, 0)
    .to(logo, { x: 0, y: 0, scale: 1, duration: 1.15, ease: 'expo.inOut' }, 0.05)
    .to(['.nav__menu', '.nav__cart'], { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.08 }, 0.75)

    .to(hero.querySelectorAll('.hero__title > .display .char'), { yPercent: 0, rotate: 0, duration: 1, stagger: 0.028 }, 0.55)
    .to(tag, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.65, ease: 'power3.inOut' }, 0.95)
    .to(tag.querySelectorAll('.char'), { yPercent: 0, duration: 0.8, stagger: 0.03 }, 1.15)
    .to(tag, { rotate: -3.72, duration: 0.9, ease: 'back.out(3.2)' }, 1.5)
    .to(hero.querySelectorAll('.hero__sub .line__in'), { yPercent: 0, duration: 0.9, stagger: 0.1 }, 1.4)
    .to(hero.querySelector('.hero__cta .btn'), { scale: 1, autoAlpha: 1, duration: 0.7, ease: 'back.out(2.4)' }, 1.7)
    .to(hero.querySelector('.badge'), { scale: 1, rotate: 0, duration: 1.4, ease: 'expo.out' }, 1.55)
    .to('.story__hint', { autoAlpha: 0.85, y: 0, duration: 0.6 }, 2.1);

  // Скролл открываем чуть раньше конца, чтобы не ждать хвостов анимации
  await wait(2100);
  lenis?.start();
  await tl;
}

/** Без интро (prefers-reduced-motion): всё сразу на месте */
export function skipIntro() {
  document.documentElement.classList.remove('is-intro');
  gsap.set('#loader', { autoAlpha: 0 });
}
