'use strict';
// 머리의 바탕, 휴대폰의 메뉴, 설명서의 차례, 갈래를 고르는 단추, 소개 영상, 배경의 큰 사진, 습성 영상
(() => {
  const en = document.documentElement.lang === 'en', still = matchMedia('(prefers-reduced-motion: reduce)'), all = (q, from = document) => [...from.querySelectorAll(q)];
  // 쓰는 컴퓨터에 맞는 내려받기를 앞에 둠
  const os = /Windows/.test(navigator.userAgent) ? 'win' : /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints < 2 ? 'mac' : '';
  if (os) for (const mine of all('.get [data-os=' + os + ']')) { mine.classList.add('mine'); mine.parentNode.prepend(mine); }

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

  // 배경. 고른 곳을 크게 보여 줌. 작은 사진을 먼저 놓고 큰 사진이 오면 바꿈
  const scene = document.querySelector('.scene'); if (!scene) return;
  const box = scene.querySelector('div'), [name, who] = scene.querySelector('figcaption').children, spots = all('.thumbs a'); let turn = 0;
  const show = (a) => {
    const mine = ++turn, big = new Image(1600, 900), next = new Image(1600, 900);
    for (const s of spots) if (s === a) s.setAttribute('aria-current', 'true'); else s.removeAttribute('aria-current');
    name.textContent = a.textContent; who.textContent = a.dataset.who;
    next.alt = ''; next.src = a.querySelector('img').src; next.className = 'come';
    next.decode().catch(() => {}).then(() => {
      if (mine !== turn) return;
      box.append(next); next.offsetWidth; next.className = '';
      setTimeout(() => { while (box.contains(next) && box.firstElementChild !== next) box.firstElementChild.remove(); }, still.matches ? 0 : 450);
    });
    big.src = a.href; big.decode().then(() => { if (mine === turn) next.src = big.src; }).catch(() => {});
  };
  for (const a of spots) a.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); show(a); });
  spots[0].setAttribute('aria-current', 'true');

  // 소개 영상. 누르면 소리와 함께 틀고, 지금 보이는 배경의 이름과 식구를 아래에 적음. 배경마다 5초
  const tour = document.querySelector('.tour'), film = tour.querySelector('video'), start = tour.querySelector('button'), [spot, folk] = tour.querySelector('figcaption').children, first = [spot.textContent, folk.textContent];
  const stops = tour.dataset.order.split(' ').map((id) => spots.find((a) => a.href.includes('/' + id + '.')));
  const place = () => { const a = film.ended || !film.played.length ? null : stops[Math.min(stops.length - 1, Math.floor(film.currentTime / 5))], text = a ? [a.textContent, a.dataset.who] : first; if (spot.textContent !== text[0]) { spot.textContent = text[0]; folk.textContent = text[1]; } };
  const rest = () => { film.controls = false; start.hidden = false; }; rest();
  start.addEventListener('click', () => { film.controls = true; start.hidden = true; film.focus(); film.play().catch(rest); });
  for (const e of ['timeupdate', 'seeked']) film.addEventListener(e, place);
  film.addEventListener('ended', () => { place(); if (document.fullscreenElement !== film) { film.load(); rest(); } }); // 다 보면 표지로 돌아옴

  // 갈래. 단추를 누르면 그 갈래의 칸만 보이고, 배경은 그 갈래의 첫 곳을 크게 보여 줌
  for (const tabs of all('.tabs')) {
    const keys = all('button', tabs), lists = all('ul[data-g]', tabs.parentNode);
    keys.forEach((key, n) => key.addEventListener('click', () => {
      keys.forEach((k, i) => { k.setAttribute('aria-pressed', i === n); lists[i].hidden = i !== n; });
      key.scrollIntoView({ block: 'nearest', inline: 'nearest' }); // 휴대폰에서 반쯤 가려진 단추를 끌어 옴
      const first = lists[n].querySelector('a'); if (first) show(first);
    }));
  }

  // 습성 영상. 보일 때만 틂
  const habits = document.getElementById('habits'), films = all('video', habits), hold = habits.querySelector('.hold'); let run = !still.matches;
  const near = new Set(), play = (v) => { if (run && near.has(v)) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); } else v.pause(); };
  const label = () => { hold.textContent = run ? (en ? 'Pause the clips' : '영상 멈추기') : (en ? 'Play the clips' : '영상 틀기'); hold.hidden = false; };
  const eye = new IntersectionObserver((list) => { for (const e of list) { if (e.isIntersecting) near.add(e.target); else near.delete(e.target); play(e.target); } }, { threshold: .2 });
  films.forEach((v) => eye.observe(v)); label();
  hold.addEventListener('click', () => { run = !run; label(); films.forEach(play); });
  still.addEventListener('change', () => { run = !still.matches; label(); films.forEach(play); });
})();
