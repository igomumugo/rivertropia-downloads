'use strict';
// 머리의 바탕, 휴대폰의 메뉴, 설명서의 차례, 첫 화면에서 고르는 곳, 소개 영상, 배경 고르기, 하루의 빛, 옆으로 넘기는 줄, 이 페이지에 켜지는 강
(() => {
  const en = document.documentElement.lang === 'en', by = (ko, e) => (en ? e : ko), still = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (id) => document.getElementById(id), all = (q, from = document) => [...from.querySelectorAll(q)];
  // 쓰는 컴퓨터에 맞는 내려받기를 앞에 둠
  const os = /Windows/.test(navigator.userAgent) ? 'win' : /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints < 2 ? 'mac' : '';
  if (os) for (const mine of all(`[data-os=${os}]`)) { mine.classList.add('mine'); mine.parentNode.prepend(mine); }

  // 첫 화면의 맨 위에서만 머리의 바탕이 비침
  const bar = document.querySelector('header'), tint = () => bar.classList.toggle('solid', scrollY > 24);
  addEventListener('scroll', tint, { passive: true }); tint();
  const menu = document.querySelector('.menu'); // 휴대폰의 메뉴는 고르거나 바깥을 누르면 닫힘
  addEventListener('click', (e) => { if (menu.open && (!menu.contains(e.target) || e.target.closest('.menu a'))) menu.open = false; });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); } });

  // 설명서의 차례. 지금 읽는 곳을 표시함
  const toc = all('.toc a'), parts = toc.map((a) => document.querySelector(a.getAttribute('href')));
  if (toc.length) {
    const mark = () => { let k = 0; parts.forEach((p, i) => { if (p.getBoundingClientRect().top < innerHeight * .4) k = i; }); if (scrollY + innerHeight > document.documentElement.scrollHeight - 4) k = parts.length - 1; toc.forEach((a, i) => { if (i === k) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); };
    addEventListener('scroll', mark, { passive: true }); mark();
  }

  const river = document.querySelector('.river'); if (!river) return;
  const media = river.querySelector('.places img').getAttribute('src').split('rivers/')[0]; // 영어판은 한 칸 아래 폴더에 있음

  // ---- 되풀이되는 영상. 화면에 보일 때만 흐르고, 단추 하나로 모두 멈춤
  const clips = all('video[data-src]'), skins = all('.fill', river), saver = $('saver'), hold = $('hold'), near = new Set();
  let run = !still.matches, place = 'riffle', top = null, shift = 0, melt = 0;
  const flow = () => {
    river.dataset.flow = !saver.hidden || run && place === 'riffle' ? 'on' : 'off'; // 자갈 여울은 page.js가 그림
    for (const v of clips) if (run && saver.hidden && near.has(v)) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); } else v.pause();
    if (top) { if (run && saver.hidden && near.has(river)) top.play().catch(() => {}); else top.pause(); }
    hold.textContent = run ? by('영상 멈추기', 'Pause video') : by('영상 움직이기', 'Play video'); hold.hidden = false;
  };
  const eye = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) near.add(e.target); else near.delete(e.target); flow(); }, { rootMargin: '80px' });
  for (const v of [river, ...clips]) eye.observe(v);
  hold.addEventListener('click', () => { run = !run; flow(); });
  still.addEventListener('change', () => { run = !still.matches; flow(); });

  // ---- 첫 화면에서 고르는 곳. 자갈 여울은 새긴 시각이 있는 캔버스이고, 나머지는 그 위에 영상을 겹침. 사진을 다 받은 뒤에 나타나게 함
  const tidy = () => { clearTimeout(melt); for (const v of skins) if (v !== top) { v.classList.remove('on'); v.hidden = true; v.pause(); } };
  const visit = async (id) => {
    const mine = ++shift; for (const p of all('[data-for]', $('say'))) p.hidden = p.dataset.for !== id;
    const pic = new Image(); if (id !== 'riffle') { pic.src = `${media}hero/${id}.webp`; try { await pic.decode(); } catch (e) { return; } if (mine !== shift) return; }
    if (id === place) return;
    tidy(); place = id; const old = top;
    if (id === 'riffle') { top = null; if (old) old.classList.remove('on'); } else {
      top = skins.find((v) => v !== old); top.poster = pic.src; top.src = `${media}hero/${id}.mp4`; top.style.zIndex = 1; if (old) old.style.zIndex = 0;
      top.hidden = false; void top.offsetWidth; top.classList.add('on');
    }
    flow(); melt = setTimeout(tidy, 1000);
  };
  for (const r of all('[name=place]')) { r.addEventListener('change', () => { r.parentNode.scrollIntoView({ block: 'nearest', inline: 'nearest' }); visit(r.value); }); if (r.checked) visit(r.value); }

  // ---- 소개 영상. 누르면 소리와 함께 틀고, 지금 보이는 배경의 이름과 식구를 아래에 적음. 배경마다 5초
  const spots = all('[name=river]'), film = $('film'), start = $('film-start'), tour = film.closest('.tour'), [spot, folk] = tour.querySelector('figcaption').children, first = [spot.textContent, folk.textContent];
  const title = (r) => r.parentNode.querySelector('span').textContent, stops = tour.dataset.order.split(' ').map((id) => spots.find((r) => r.value === id));
  const tell = () => { const r = film.ended || !film.played.length ? null : stops[Math.min(stops.length - 1, Math.floor(film.currentTime / 5))], text = r ? [title(r), r.dataset.who] : first; if (spot.textContent !== text[0]) { spot.textContent = text[0]; folk.textContent = text[1]; } };
  const cover = () => { film.controls = false; start.hidden = false; }; cover();
  const roll = () => { film.controls = true; start.hidden = true; film.focus({ preventScroll: true }); film.play().catch(cover); };
  start.addEventListener('click', roll); $('film-go').hidden = false;
  $('film-go').addEventListener('click', () => { film.scrollIntoView({ block: 'center' }); roll(); });
  for (const e of ['timeupdate', 'seeked']) film.addEventListener(e, tell);
  film.addEventListener('ended', () => { tell(); if (document.fullscreenElement !== film) { film.load(); cover(); } }); // 다 보면 표지로 돌아옴

  // ---- 옆으로 넘기는 줄과 이전, 다음 단추. 줄이 여럿이면 지금 보이는 줄을 넘김
  const slide = (turn, rails) => {
    const [back, next] = all('button', turn), rail = () => rails.find((r) => !r.hidden);
    const ends = () => { const r = rail(); back.disabled = r.scrollLeft < 4; next.disabled = r.scrollLeft > r.scrollWidth - r.clientWidth - 4; };
    const step = (n) => { const r = rail(), one = r.children[1].offsetLeft - r.children[0].offsetLeft, pad = parseFloat(getComputedStyle(r).paddingLeft); r.scrollBy({ left: n * Math.max(1, Math.floor((r.clientWidth - pad) / one)) * one, behavior: still.matches ? 'auto' : 'smooth' }); };
    back.addEventListener('click', () => step(-1)); next.addEventListener('click', () => step(1));
    for (const r of rails) r.addEventListener('scroll', ends, { passive: true }); new ResizeObserver(ends).observe(turn.parentNode); turn.hidden = false; ends(); return ends;
  };
  slide($('river-turn'), [$('strip')]); slide($('clock-turn'), [$('carvings')]);
  const shelves = all('.kin'), keys = all('.tabs button'), ends = slide($('kin-turn'), shelves);
  keys.forEach((key, n) => key.addEventListener('click', () => { keys.forEach((k, i) => { k.setAttribute('aria-pressed', i === n); shelves[i].hidden = i !== n; }); shelves[n].scrollLeft = 0; ends(); }));

  // ---- 배경 고르기. 작은 사진을 먼저 놓고 큰 사진이 오면 바꿈
  const view = $('view'), [name, who] = $('now').children; let turn = 0;
  const show = (r) => {
    const mine = ++turn, big = new Image(1600, 900), next = new Image(1600, 900); name.textContent = title(r); who.textContent = r.dataset.who;
    next.alt = ''; next.src = r.parentNode.querySelector('img').src; next.className = 'come';
    next.decode().catch(() => {}).then(() => {
      if (mine !== turn) return;
      view.append(next); void next.offsetWidth; next.className = '';
      setTimeout(() => { while (view.contains(next) && view.firstElementChild !== next) view.firstElementChild.remove(); }, still.matches ? 0 : 650);
    });
    big.src = `${media}rivers/${r.value}.webp`; big.decode().then(() => { if (mine === turn) next.src = big.src; }).catch(() => {});
  };
  spots.forEach((r, n) => { r.addEventListener('change', () => { r.parentNode.scrollIntoView({ block: 'nearest', inline: 'nearest' }); show(r); }); if (r.checked && n) show(r); }); // 되돌아온 쪽에서는 전에 고른 곳을 보임

  // ---- 하루의 빛. 네 장을 시각에 맞춰 겹침
  const hour = $('hour'), lights = all('#day-view img'), day = hour.closest('.day'), LIGHT = by(['아침 햇살', '한낮 햇빛', '노을빛', '달빛'], ['Morning sun', 'Midday sun', 'Sunset glow', 'Moonlight']);
  const AT = [[6, 0], [9, 0], [11, 1], [15.5, 1], [17.75, 2], [18.75, 2], [20, 3], [23, 3]]; // [시각, 몇째 빛]
  const read = (h) => { const n = Math.floor(h), m = Math.round(h % 1 * 60), part = n < 9 ? '아침' : n < 12 ? '오전' : n < 18 ? '낮' : n < 20 ? '저녁' : '밤'; return by(`${part} ${(n + 11) % 12 + 1}시${m ? ` ${m}분` : ''}`, `${(n + 11) % 12 + 1}:${String(m).padStart(2, '0')} ${n < 12 ? 'a.m.' : 'p.m.'}`); };
  const shine = () => {
    const h = +hour.value; let i = 0; while (i < AT.length - 2 && h > AT[i + 1][0]) i++;
    const [[a, p], [b, q]] = [AT[i], AT[i + 1]], k = p + (q - p) * (h - a) / (b - a), now = Math.round(k), text = `${read(h)}, ${LIGHT[now]}`;
    lights.forEach((m, n) => { m.style.opacity = Math.max(0, Math.min(1, k - n + 1)); }); $('hour-text').textContent = text; hour.setAttribute('aria-valuetext', text);
    day.classList.toggle('dusk', now === 2); day.classList.toggle('dark', now === 3);
  };
  hour.addEventListener('input', shine); shine();

  // ---- 이 페이지에 켜지는 강. 첫 화면의 물속을 화면 가득 옮겨 와 지금 시각이 새겨진 채로 보임. 저절로는 한 번만 켜짐
  const canvas = river.querySelector('canvas'), IDLE = 30000; let idle = 0, born = 0, from = null, mouse = null, behind = [];
  const memo = { get: () => { try { return sessionStorage.getItem('rested'); } catch (e) { return null; } }, set: () => { try { sessionStorage.setItem('rested', '1'); } catch (e) { /* 저장이 막힌 브라우저. 기억하지 않을 뿐 */ } } };
  const busy = () => document.hidden || !film.paused || !saver.hidden || document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName) && document.activeElement.closest('form') || [...$('order').querySelectorAll('input:not([type=checkbox]), textarea')].some((i) => i.value);
  const wait = () => { clearTimeout(idle); if (river.dataset.ready && !memo.get() && !still.matches) idle = setTimeout(() => { if (busy()) wait(); else rest(); }, IDLE); };
  const rest = () => {
    if (!saver.hidden || !river.dataset.ready) return;
    clearTimeout(idle); memo.set(); from = document.activeElement; mouse = null; born = performance.now(); behind = all('body > :not(.saver):not(script)');
    saver.prepend(canvas); saver.hidden = false; for (const el of behind) el.inert = true; document.documentElement.style.overflow = 'hidden'; saver.focus({ preventScroll: true }); film.pause(); flow();
  };
  const wake = () => {
    if (saver.hidden || performance.now() - born < 700) return;
    saver.hidden = true; river.prepend(canvas); for (const el of behind) el.inert = false; document.documentElement.style.overflow = ''; if (from && from.focus) from.focus({ preventScroll: true }); flow();
  };
  const ready = () => { $('rest-line').hidden = false; wait(); };
  if (river.dataset.ready) ready(); else river.addEventListener('ready', ready);
  $('rest-now').addEventListener('click', rest);
  addEventListener('mousemove', (e) => { if (saver.hidden) wait(); else if (!mouse) mouse = [e.clientX, e.clientY]; else if (Math.hypot(e.clientX - mouse[0], e.clientY - mouse[1]) > 12) wake(); }, { passive: true });
  addEventListener('keydown', (e) => { if (saver.hidden) wait(); else { e.preventDefault(); wake(); } });
  for (const n of ['pointerdown', 'wheel', 'touchstart', 'scroll']) addEventListener(n, () => { if (saver.hidden) wait(); else if (n !== 'scroll') wake(); }, { passive: true });
})();
