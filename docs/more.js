'use strict';
// 첫 화면 아래의 구역과 설명서. 배경의 이름을 따라 사진이 바뀌고, 생물을 누르면 한 줄 글이 나오고, 습성 영상은 보일 때만 틀어 둠
(() => {
  const en = document.documentElement.lang === 'en', still = matchMedia('(prefers-reduced-motion: reduce)');
  // 쓰는 컴퓨터에 맞는 내려받기를 단추로 드러냄
  const os = /Windows/.test(navigator.userAgent) ? 'win' : /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints < 2 ? 'mac' : '';
  for (const mine of os ? document.querySelectorAll('.get [data-os=' + os + ']') : []) { mine.classList.add('mine'); mine.parentNode.prepend(mine); }

  const menu = document.querySelector('.menu'); // 휴대폰의 메뉴는 고르거나 바깥을 누르면 닫힘
  if (menu) {
    addEventListener('click', (e) => { if (menu.open && (!menu.contains(e.target) || e.target.closest('.menu a'))) menu.open = false; });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); } });
  }

  // 설명서의 차례. 지금 읽는 곳을 표시함
  const toc = [...document.querySelectorAll('.toc a')], parts = toc.map((a) => document.querySelector(a.getAttribute('href')));
  if (toc.length) {
    const mark = () => { let k = 0; parts.forEach((p, i) => { if (p.getBoundingClientRect().top < innerHeight * .4) k = i; }); if (scrollY + innerHeight > document.documentElement.scrollHeight - 4) k = parts.length - 1; toc.forEach((a, i) => { if (i === k) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); };
    addEventListener('scroll', mark, { passive: true }); mark();
  }

  // 배경. 눈길이 머무는 높이(line)에 온 이름의 물속을 보여 줌
  const rivers = document.querySelector('.rivers'); if (!rivers) return;
  const names = [...rivers.querySelectorAll('[data-r]')], scene = rivers.querySelector('.scene'), who = rivers.querySelector('.who'), narrow = matchMedia('(max-width: 60rem)');
  let shown = null, asked = 0, turn = 0;
  const line = () => { if (!narrow.matches) return innerHeight * .5; const b = rivers.querySelector('.view').offsetHeight; return b + (innerHeight - b) * .3; };
  const small = (a) => a.getAttribute('href').replace('.webp', '-s.webp');
  const show = (a) => {
    if (a === shown) return;
    if (shown) shown.removeAttribute('aria-current');
    shown = a; a.setAttribute('aria-current', 'true'); rivers.style.setProperty('--water', a.dataset.water);
    who.firstElementChild.textContent = a.textContent; who.lastElementChild.textContent = a.dataset.who;
    const mine = ++turn, next = new Image(1600, 900); next.alt = a.textContent; next.src = small(a);
    next.decode().catch(() => {}).then(() => {
      if (mine !== turn) return;
      next.className = 'come'; scene.append(next); next.offsetWidth; next.className = '';
      setTimeout(() => { while (scene.contains(next) && scene.firstElementChild !== next) scene.firstElementChild.remove(); }, still.matches ? 0 : 600);
      setTimeout(() => { // 이름에 잠시 머물면 큰 그림으로 바꿈
        if (mine !== turn) return;
        const big = new Image(); big.src = a.getAttribute('href'); big.decode().then(() => { if (mine === turn) next.src = big.src; }).catch(() => {});
      }, 140);
    });
    const i = names.indexOf(a); for (const n of [names[i - 1], names[i + 1], names[i + 2]]) if (n) new Image().src = small(n);
  };
  const follow = () => {
    asked = 0; const b = rivers.getBoundingClientRect(); if (shown && (b.bottom < 0 || b.top > innerHeight)) return;
    const y = line(); let best = names[0], far = Infinity;
    for (const a of names) { const r = a.getBoundingClientRect(), d = Math.abs((r.top + r.bottom) / 2 - y); if (d < far) { far = d; best = a; } }
    show(best);
  };
  const go = (a, smooth) => { const r = a.getBoundingClientRect(); scrollTo({ top: scrollY + (r.top + r.bottom) / 2 - line(), behavior: smooth && !still.matches ? 'smooth' : 'instant' }); };
  const ask = () => { if (!asked) asked = requestAnimationFrame(follow); };
  for (const a of names) {
    a.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(a, true); });
    a.addEventListener('focus', () => { if (a.matches(':focus-visible')) go(a, false); });
  }
  new IntersectionObserver((all, eye) => { if (!all.some((e) => e.isIntersecting)) return; eye.disconnect(); follow(); addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); }, { rootMargin: '600px' }).observe(rivers);

  // 생물. 고른 생물의 한 줄 글과 사는 배경
  const card = document.querySelector('.card'), kin = [...document.querySelectorAll('[data-k]')];
  const tell = (b) => {
    for (const o of kin) o.setAttribute('aria-pressed', o === b);
    const name = document.createElement('b'), say = document.createElement('p'), where = document.createElement('p');
    name.textContent = b.textContent; say.textContent = b.dataset.say; where.append(en ? 'Lives in: ' : '사는 곳: ');
    const all = b.dataset.in.split(' '), few = all.length > 7 ? all.slice(0, 6) : all;
    few.forEach((i, n) => {
      const a = names.find((q) => q.dataset.r === i), l = document.createElement('a'); l.href = '#rivers'; l.textContent = a.textContent; if (n) where.append(', '); where.append(l);
      l.addEventListener('click', (e) => { e.preventDefault(); go(a, false); a.focus({ preventScroll: true }); });
    });
    if (few.length < all.length) where.append(en ? ` and ${all.length - 6} more` : ` 외 ${all.length - 6}곳`);
    card.replaceChildren(name, say, where); card.hidden = false;
  };
  for (const b of kin) b.addEventListener('click', () => tell(b));
  tell(kin.find((b) => b.dataset.k === 'shiri'));

  // 습성 영상
  const habits = document.querySelector('.habits'), films = [...habits.querySelectorAll('video')], hold = habits.querySelector('.hold'); let run = !still.matches;
  const near = new Set(), play = (v) => { if (run && near.has(v)) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); } else v.pause(); };
  const label = () => { hold.textContent = run ? (en ? 'Pause the clips' : '영상 멈추기') : (en ? 'Play the clips' : '영상 틀기'); hold.hidden = false; };
  const eye = new IntersectionObserver((all) => { for (const e of all) { if (e.isIntersecting) near.add(e.target); else near.delete(e.target); play(e.target); } }, { threshold: .2 });
  films.forEach((v) => eye.observe(v)); label();
  hold.addEventListener('click', () => { run = !run; label(); films.forEach(play); });
  still.addEventListener('change', () => { run = !still.matches; label(); films.forEach(play); });
})();
