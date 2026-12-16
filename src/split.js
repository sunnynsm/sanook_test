/**
 * Подготовка текста к анимациям.
 *
 * Каждый `.display` оборачивается в маску строки:
 *   <span class="line"><span class="line__in">текст</span></span>
 * Строка «выезжает» из-под маски (yPercent 110 → 0) — приём из шоурила.
 *
 * Элементы с `data-chars` дополнительно режутся на буквы (.char),
 * чтобы буквы поднимались по одной.
 */
export function prepareText(root = document) {
  root.querySelectorAll('.display, [data-chars]').forEach((el) => {
    if (el.querySelector(':scope > .line')) return;
    const html = el.innerHTML;
    el.innerHTML = `<span class="line"><span class="line__in">${html}</span></span>`;
    if (el.hasAttribute('data-chars')) splitChars(el.querySelector('.line__in'));
  });
}

function splitChars(el) {
  const text = el.textContent;
  el.setAttribute('aria-label', text);
  el.innerHTML = Array.from(text)
    .map((ch) => (ch === ' ' ? ' ' : `<span class="char" aria-hidden="true">${ch}</span>`))
    .join('');
}

/** Буквы или строка внутри элемента — то, что анимируем */
export function movers(el) {
  const chars = el.querySelectorAll('.char');
  return chars.length ? Array.from(chars) : Array.from(el.querySelectorAll('.line__in'));
}
