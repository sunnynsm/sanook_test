import '@fontsource/league-gothic/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-700.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/sections.css';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

import { createFrameSequence } from './scroll-video.js';
import { buildStory, FRAME_COUNT, STOPS, VIDEO_DURATION, END_HOLD } from './scenes.js';
import { initStorySnap } from './story-snap.js';
import { prepareText, movers } from './split.js';
import { prepareIntro, playIntro, skipIntro } from './intro.js';

gsap.registerPlugin(ScrollTrigger);

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Интро всегда начинается сверху страницы
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

// Маски строк и разбивка на буквы — до любых анимаций
prepareText();

/* ---------- Плавный скролл (Lenis) ---------- */
let lenis = null;
let snapHandler = null;
if (!reduceMotion) {
  lenis = new Lenis({
    lerp: 0.1,
    smoothWheel: true,
    syncTouch: true, // свайп тоже идёт через Lenis — иначе его не превратить в переход
    virtualScroll: (data) => (snapHandler ? snapHandler(data) : true),
  });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

/* ---------- Плейсхолдеры картинок ---------- */
document.querySelectorAll('.ph img').forEach((img) => {
  const mark = () => img.closest('.ph').classList.add('is-missing');
  if (img.complete && img.naturalWidth === 0) mark();
  img.addEventListener('error', mark, { once: true });
});

/* ---------- Бегущие строки ---------- */
document.querySelectorAll('.marquee__track').forEach((track) => {
  const text = track.dataset.text;
  const html = Array.from({ length: 12 }, () => `<span>${text}</span>`).join('');
  track.innerHTML = html + html; // две копии — для бесшовной анимации до -50%
});

/* ---------- История на видео ---------- */
const story = document.getElementById('story');
const canvas = document.getElementById('story-canvas');
const base = import.meta.env.BASE_URL;
let firstPass = 0;

const video = createFrameSequence({
  canvas,
  count: FRAME_COUNT,
  src: (i) => `${base}frames/${String(i + 1).padStart(4, '0')}.webp`,
  onFirstPass: (p) => { firstPass = p; },
});

const storyTl = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: story,
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduceMotion ? true : 0.35,
    invalidateOnRefresh: true,
  },
});
buildStory(storyTl, video, story);

// Один жест колесом/свайпом = плавный переход к следующей сцене
if (lenis) {
  snapHandler = initStorySnap({
    lenis,
    scrollTrigger: storyTl.scrollTrigger,
    stops: STOPS,
    total: VIDEO_DURATION + END_HOLD,
    speed: 1, // видео при переходах не быстрее реального; 1.2 — чуть живее
  });
}

/* ---------- Навигация: прозрачная над видео, красная дальше ---------- */
const nav = document.getElementById('nav');
ScrollTrigger.create({
  trigger: story,
  start: 'bottom top+=60',
  onEnter: () => nav.classList.add('nav--solid'),
  onLeaveBack: () => nav.classList.remove('nav--solid'),
});

/* ---------- Появление блоков в обычных секциях ---------- */
// Те же приёмы, что и в истории: строки из-под масок, шторки плашек, «прыгающие» кнопки
function revealIn(el) {
  const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
  if (el.classList.contains('tag')) {
    tl.fromTo(el, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.6, ease: 'power3.inOut' })
      .fromTo(movers(el), { yPercent: 118 }, { yPercent: 0, duration: 0.8, ease: 'expo.out' }, 0.25);
  } else if (el.classList.contains('display') || el.hasAttribute('data-chars')) {
    const m = movers(el);
    const isChars = m[0]?.classList.contains('char');
    gsap.set(m, { yPercent: 118, rotate: isChars ? 8 : 2 }); // stagger прячет только первый элемент
    tl.fromTo(m, { yPercent: 118, rotate: isChars ? 8 : 2 }, { yPercent: 0, rotate: 0, duration: isChars ? 0.9 : 0.85, ease: 'expo.out', stagger: isChars ? 0.03 : 0 });
  } else if (el.classList.contains('btn')) {
    tl.fromTo(el, { scale: 0.3, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.7, ease: 'back.out(2.4)' });
  } else if (el.classList.contains('knockout')) {
    tl.fromTo(el, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.55, ease: 'power3.inOut' })
      .fromTo(el, { scale: 0.86, rotate: 0 }, { scale: 1, rotate: -2, duration: 0.7, ease: 'back.out(3)' }, 0.35);
  } else {
    // Карточки и блоки: подъём + раскрытие снизу (скругление — только у карточек)
    const r = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    const round = r ? ` round ${r}px` : '';
    tl.fromTo(el,
      { y: 70, clipPath: `inset(18% 0% 0% 0%${round})`, autoAlpha: 0 },
      { y: 0, clipPath: `inset(0% 0% 0% 0%${round})`, autoAlpha: 1, duration: 1.1, ease: 'expo.out', clearProps: 'clipPath' });
  }
}

if (!reduceMotion) {
  document.querySelectorAll('.reveal').forEach(revealIn);

  // Плашки «Most chili crisp…» выпрыгивают по одной
  gsap.set('.know__pill', { scale: 0 });
  gsap.fromTo('.know__pill', { scale: 0, rotate: () => gsap.utils.random(-14, 14) }, {
    scale: 1, rotate: 0, duration: 0.7, ease: 'back.out(2.6)', stagger: 0.15,
    scrollTrigger: { trigger: '.know__media', start: 'top 75%', once: true },
  });

  // Галерея въезжает справа веером
  gsap.set('.hooked__item', { autoAlpha: 0 });
  gsap.fromTo('.hooked__item', { x: 120, rotate: 6, autoAlpha: 0 }, {
    x: 0, rotate: 0, autoAlpha: 1, duration: 1.1, ease: 'expo.out', stagger: 0.08,
    scrollTrigger: { trigger: '.hooked__rail', start: 'top 85%', once: true },
  });

  // Пакетики падают в карточку
  gsap.from('.pack', {
    yPercent: -140, rotate: '+=40', duration: 1.2, ease: 'bounce.out', stagger: 0.12,
    scrollTrigger: { trigger: '.share__packs', start: 'top 80%', once: true },
  });

  // Хэштег в футере — по буквам
  revealIn(document.querySelector('.footer__hashtag'));
}

/* ---------- Якоря через Lenis ---------- */
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    if (id.length < 2) { e.preventDefault(); return; }
    const target = document.querySelector(id);
    if (!target) { e.preventDefault(); return; }
    e.preventDefault();
    lenis ? lenis.scrollTo(target, { offset: -60 }) : target.scrollIntoView({ behavior: 'smooth' });
  });
});

// Пересчитать позиции после загрузки шрифтов (высоты заголовков меняются)
document.fonts?.ready.then(() => ScrollTrigger.refresh());

/* ---------- Интро ---------- */
if (reduceMotion) {
  skipIntro();
} else {
  prepareIntro();
  playIntro({ video, lenis, getProgress: () => firstPass });
}

// Отладка в режиме разработки: window.__story в консоли браузера
if (import.meta.env.DEV) window.__story = { video, lenis, storyTl, gsap };
