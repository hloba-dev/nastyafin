(() => {
  const C = window.SITE, $ = id => document.getElementById(id), root = document.documentElement;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
  const outCubic = t => 1 - (1 - t) ** 3;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = matchMedia('(max-width: 767px)'), portrait = matchMedia('(max-aspect-ratio: 1/1)');
  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };

  /* ---------- content from config ---------- */
  const tel = C.phone.replace(/[^\d+]/g, '');
  const waNumber = tel.replace(/^\+|^00/, '').replace(/^0/, '358');
  const igUrl = C.instagram && (/^https?:/.test(C.instagram) ? C.instagram : 'https://www.instagram.com/' + C.instagram.replace(/^@/, '') + '/');
  const igName = C.instagram && '@' + igUrl.replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').pop();
  const contacts = {
    phone: C.phone && `<a href="tel:${tel}">${C.phone}</a>`,
    email: C.email && `<a href="mailto:${C.email}">${C.email}</a>`,
    instagram: C.instagram && `<a href="${igUrl}" target="_blank" rel="noopener">${igName}</a>`,
    area: C.area && `<span>${C.area}</span>`
  };
  document.querySelectorAll('[data-contact]').forEach(n => {
    n.innerHTML = n.dataset.contact.split(' ').map(k => contacts[k]).filter(Boolean).join('<span class="sep"> · </span>');
  });
  if (C.phone || C.email || C.instagram) $('direct').hidden = false;
  if (C.phone) { $('barCall').hidden = false; $('barCall').href = 'tel:' + tel; }
  if (C.area) {
    $('aboutArea').hidden = false; $('aboutArea').textContent = 'Toimialue: ' + C.area;
    $('pricesNote').hidden = false; $('pricesNote').textContent = `Hinta sisältää kotikäynnin alueella ${C.area}.`;
  }
  const low = Math.min(...C.prices.map(p => p[1])), high = Math.max(...C.prices.map(p => p[1]));
  $('cards').dataset.n = C.services.length;
  C.services.forEach((s, i) => {
    $('cards').append(el(`<a class="card" href="#varaa" data-service="${s.id}">
      <div class="parallax"><img src="${s.image}" alt="${s.alt}" loading="lazy" decoding="async" style="object-position:${s.position}"></div>
      <h3>${s.title}</h3><p>${s.text}</p>
      <div class="card-foot"><span>alk. ${low} €</span><span>Valitse <svg viewBox="0 0 22 10" fill="none" stroke="currentColor" aria-hidden="true"><path d="M0 5h21M17 1l4 4-4 4"/></svg></span></div></a>`));
    $('picks').append(el(`<label class="pick"><input type="radio" name="hieronta" value="${s.id}" aria-describedby="err-hieronta"><span class="pick-in">
      <img src="${s.image}" alt="" loading="lazy" decoding="async" style="object-position:${s.position}"><span class="pick-title">${s.title}</span>
      <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M1 7.5l4 4L13 2.5"/></svg></span></label>`));
  });
  C.prices.forEach(([min, eur]) => {
    $('rows').append(el(`<li class="row"><div><span>${min} MIN</span><span aria-label="${eur} €">${eur} €</span></div></li>`));
    $('pills').append(el(`<label class="pill"><input type="radio" name="kesto" value="${min}" aria-describedby="err-kesto"><span>${min} min · ${eur} €</span></label>`));
  });
  const ld = { '@context': 'https://schema.org', '@type': 'LocalBusiness', name: 'Salajärvi Hierontapalvelu', url: location.origin,
    image: location.origin + '/assets/og.jpg', priceRange: `${low}–${high} €` };
  if (C.phone) ld.telephone = tel;
  if (C.email) ld.email = C.email;
  if (C.area) ld.areaServed = C.area.split(/\s*[·,]\s*/);
  if (C.instagram) ld.sameAs = [igUrl];
  const ldNode = document.createElement('script'); ldNode.type = 'application/ld+json'; ldNode.textContent = JSON.stringify(ld); document.head.append(ldNode);

  /* ---------- layout cache (no layout reads while scrolling) ---------- */
  const stage = $('stage'), sheet = $('sheet'), nav = $('nav'), track = $('hinnasto');
  const cards = [...document.querySelectorAll('.card')], rows = [...document.querySelectorAll('.row')];
  const frames = [...document.querySelectorAll('.parallax')];
  let VH, PUSH, HOLD, WRITE, L = {}, lastW = 0, lastH = 0;
  // offsetTop ignores transforms, so animated elements measure at their resting place
  const top = n => { let y = 0; for (; n; n = n.offsetParent) y += n.offsetTop; return y; };
  function layout() {
    lastW = innerWidth; lastH = innerHeight;
    VH = stage.offsetHeight; PUSH = 1.2 * VH; HOLD = .35 * VH; WRITE = .75 * VH;
    const u = innerWidth / (innerWidth <= 767 ? 420 : innerWidth <= 1023 ? 1000 : 1440);
    L = { u, sheet: top(sheet), prices: top(track), pricesEnd: top(track) + track.offsetHeight, form: top($('varaa')), formEnd: top($('varaa')) + $('varaa').offsetHeight,
      footer: top($('footer')), navH: nav.offsetHeight,
      cards: cards.map(top), rows: rows.map(top), end: top($('pricesEnd')),
      frames: frames.map(f => ({ y: top(f), h: f.offsetHeight, img: f.firstElementChild, s: f.classList.contains('about-photo') ? 1.12 : 1.08, card: cards.indexOf(f.parentElement) })) };
    hero3d && hero3d.resize(stage.offsetWidth, VH);
    dirty = true;
  }

  /* ---------- hero ---------- */
  const photo = $('heroPhoto'), fx = photo.dataset.focusX / 100, fy = photo.dataset.focusY / 100;
  const opening = $('opening'), cue = $('cue'), navMark = $('navMark'), video = $('heroLoop'), payoff = $('payoff');
  let hero3d = null, dirty = true, ended = false;
  hero3d = window.createHero3D($('heroGl'), photo, 'assets/hero-depth.jpg',
    () => { stage.classList.add('gl'); dirty = true; }, () => { stage.classList.remove('gl'); dirty = true; });
  $('heroGlow').style.background = `radial-gradient(circle 60vmax at ${fx * 100}% 62%,rgba(201,138,60,.22),transparent)`;

  let ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  if (!reduced && matchMedia('(hover: hover)').matches) addEventListener('pointermove', e => {
    ptr.tx = 1 - e.clientX / innerWidth * 2; ptr.ty = e.clientY / innerHeight * 2 - 1;
  }, { passive: true });

  const saveData = navigator.connection && navigator.connection.saveData;
  let videoSrc = '';
  function pickVideo() {
    if (reduced || saveData) return;
    const src = portrait.matches ? 'assets/hero-loop-mobile.mp4' : 'assets/hero-loop.mp4';
    if (src === videoSrc) return;
    stage.classList.remove('playing');
    videoSrc = src; video.src = src; video.preload = 'auto'; video.load();
    if (ended) playLoop();
  }
  function playLoop() { if (videoSrc) video.play().catch(() => {}); }
  // the still 3D scene stays (and breathes) until the clip really runs
  video.addEventListener('playing', () => ended && stage.classList.add('playing'));
  video.addEventListener('error', () => stage.classList.remove('playing'));
  video.addEventListener('transitionend', () => { if (!ended) video.currentTime = 0; });

  function setEnd(on) {
    ended = on;
    stage.classList.toggle('end', on);
    payoff.inert = !on;
    if (on) playLoop(); else { stage.classList.remove('playing'); video.pause(); }
  }

  function drawHero(y, time) {
    const p = clamp(y / PUSH), e = outCubic(p), tall = portrait.matches;
    // the camera starts on the therapist and tilts down to the hands
    const tilt = p * p * (3 - 2 * p);
    const posX = tall ? mix(.26, fx, tilt) : .5, posY = mix(.25, 1, tilt), shift = (tall ? .19 : .05) * tilt;
    if (hero3d && hero3d.ready) {
      ptr.x += (ptr.tx - ptr.x) * .05; ptr.y += (ptr.ty - ptr.y) * .05;
      if (!stage.classList.contains('playing')) hero3d.render({ p: e, light: 1 - (1 - p) ** 1.8, posX, posY, fx, fy, shift, fade: tall ? clamp(tilt * 12) : 0, px: ptr.x, py: ptr.y, time: reduced ? 0 : time / 1000 });
    } else {
      photo.style.objectPosition = `${posX * 100}% ${posY * 100}%`;
      photo.style.transformOrigin = `${fx * 100}% ${tall ? fy * 100 : 64}%`;
      photo.style.transform = `translateY(${-shift * 100}%) scale(${1 + .22 * e})`;
      photo.style.filter = `brightness(${mix(.55, 1, p)})`;
      $('heroDark').style.opacity = mix(.82, .18, p);
      $('heroGlow').style.opacity = p;
    }
    $('heroFloor').style.opacity = tall ? clamp(tilt * 3) : 0;
    const o = clamp((p - .04) / .18);
    opening.style.opacity = 1 - o; opening.style.visibility = o >= 1 ? 'hidden' : '';
    opening.style.transform = `translateY(${-40 * L.u * o}px) scale(${1 + .08 * o})`;
    cue.style.opacity = 1 - clamp(p / .06); cue.style.visibility = p >= .06 ? 'hidden' : '';
    const m = clamp((p - .14) / .1);
    navMark.style.opacity = m; navMark.style.visibility = m ? '' : 'hidden';
    const end = p >= .995 && y < PUSH + HOLD + VH;
    if (end !== ended) setEnd(end);
  }

  /* ---------- everything below the hero ---------- */
  const bar = $('bar'), pricesEnd = $('pricesEnd');
  function drawPage(y) {
    const inSheet = L.sheet - y <= 40, mid = y + L.navH / 2;
    const onDark = (mid >= L.prices && mid < L.pricesEnd) || mid >= L.footer;
    nav.classList.toggle('light', inSheet && !onDark);
    nav.classList.toggle('dim', inSheet && onDark && (mobile.matches || mid >= L.footer || y > L.pricesEnd - VH + 4));
    const barOn = mobile.matches && y > PUSH + HOLD + VH * .6 && !(y + VH > L.form + 120 && y < L.formEnd - 120);
    bar.classList.toggle('on', barOn); bar.inert = !barOn;

    const rise = cards.map((c, i) => {
      const q = outCubic(clamp((VH - (L.cards[i] - y)) / (.6 * VH) - (mobile.matches ? 0 : i * .07)));
      const t = (1 - q) * 160 * L.u; c.style.transform = t ? `translateY(${t}px)` : ''; return t;
    });
    for (const f of L.frames) {
      const t = f.y - y + (f.card >= 0 ? rise[f.card] : 0);
      if (t > VH || t + f.h < 0) continue;
      const k = clamp((VH - t) / (VH + f.h));
      f.img.style.transform = `translateY(${(.5 - k) * (f.s - 1) * .85 * f.h}px) scale(${f.s})`;
    }
    const P = (y - L.prices) / WRITE;
    rows.forEach((r, i) => {
      const w = clamp(mobile.matches ? (.92 * VH - (L.rows[i] - y)) / (.25 * VH) : (P - i * .16) / .3);
      if (r._w === w) return; r._w = w;
      r.style.setProperty('--w', w);
      const d = r.firstElementChild;
      d.style.clipPath = `inset(0 ${(1 - w) * 100}% 0 0)`; d.style.transform = `translateY(${(1 - w) * 10}px)`;
      d.lastElementChild.textContent = Math.round(C.prices[i][1] * clamp((w - .4) / .6)) + ' €';
    });
    pricesEnd.classList.toggle('in', mobile.matches ? L.end - y < .85 * VH : P > .92);
  }

  /* ---------- scroll loop ---------- */
  const lenis = reduced || !window.Lenis ? null : new Lenis({ lerp: .1, wheelMultiplier: 1, autoRaf: false });
  let lastY = -1;
  function frame(t) {
    lenis && lenis.raf(t);
    const y = Math.max(0, scrollY), moved = y !== lastY || dirty;
    if (moved || (y < PUSH + HOLD + VH && !reduced)) drawHero(y, t);
    if (moved) { drawPage(y); lastY = y; dirty = false; }
    requestAnimationFrame(frame);
  }

  /* ---------- links ---------- */
  function targetY(hash) {
    switch (hash) {
      case '#alku': return 0;
      case '#miksi': return L.sheet;
      case '#hinnasto': return L.prices + (mobile.matches ? 0 : WRITE);
      default: return top(document.querySelector(hash));
    }
  }
  function go(y, duration = 2.2) {
    if (lenis) lenis.scrollTo(y, { duration, easing: t => 1 - (1 - t) ** 4, force: true });
    else scrollTo(0, y);
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    e.preventDefault();
    if (a.dataset.service) { form.elements.hieronta.value = a.dataset.service; refresh(); setErr('hieronta', ''); }
    if (menu.classList.contains('open')) setMenu(false);
    go(targetY(a.getAttribute('href')));
  });

  /* ---------- menu ---------- */
  const menu = $('menu'), burger = $('burger');
  function setMenu(on) {
    menu.classList.toggle('open', on); nav.classList.toggle('open', on); menu.inert = !on;
    burger.setAttribute('aria-expanded', on); burger.setAttribute('aria-label', on ? 'Sulje valikko' : 'Avaa valikko');
    document.querySelector('main').inert = on; $('footer').inert = on;
    if (lenis) on ? lenis.stop() : lenis.start();
    root.style.overflow = on ? 'clip' : '';
  }
  burger.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); burger.focus(); } });

  /* ---------- reveals ---------- */
  const io = new IntersectionObserver(list => list.forEach(i => {
    if (!i.isIntersecting) return;
    i.target.classList.add('in'); io.unobserve(i.target);
    setTimeout(() => i.target.classList.add('done'), 1500);
  }), { threshold: .2 });
  document.querySelectorAll('.reveal,.num').forEach(n => io.observe(n));

  /* ---------- booking form ---------- */
  const form = $('form'), submit = $('submit');
  function selection() {
    const s = C.services.find(s => s.id === form.elements.hieronta.value), p = C.prices.find(p => p[0] === +form.elements.kesto.value);
    return { s, p, text: [s ? s.title : '—', p ? p[0] + ' min' : '—', p ? p[1] + ' €' : '—'].join(' · ') };
  }
  function refresh() { $('summary').textContent = selection().text; }
  function setErr(name, msg) {
    $('err-' + name).textContent = msg;
    const f = form.elements[name];
    if (f && f.setAttribute) msg ? f.setAttribute('aria-invalid', 'true') : f.removeAttribute('aria-invalid');
  }
  form.addEventListener('input', e => {
    refresh();
    const n = e.target.name;
    if ($('err-' + n) && e.target.value.trim()) setErr(n, '');
  });
  const pad = n => String(n).padStart(2, '0'), now = new Date();
  form.elements.aika.min = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T00:00`;

  function validate() {
    const errs = [], v = n => form.elements[n].value.trim();
    const check = (n, msg) => { setErr(n, msg); if (msg) errs.push(n); };
    check('hieronta', v('hieronta') ? '' : 'Valitse hieronta');
    check('kesto', v('kesto') ? '' : 'Valitse kesto');
    check('nimi', v('nimi') ? '' : 'Täytä tämä kenttä');
    check('puhelin', !v('puhelin') ? 'Täytä tämä kenttä' : v('puhelin').replace(/\D/g, '').length < 6 ? 'Tarkista puhelinnumero' : '');
    check('osoite', v('osoite') ? '' : 'Täytä tämä kenttä');
    return errs;
  }
  function done(text) {
    $('thanksSummary').textContent = text; form.hidden = true; $('thanks').hidden = false;
    layout(); $('thanks').focus({ preventScroll: true }); go(top($('varaa')), 1.2);
  }
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (submit.classList.contains('busy')) return;
    $('err-form').textContent = '';
    const errs = validate();
    if (errs.length) {
      const f = form.elements[errs[0]], node = f instanceof RadioNodeList ? f[0] : f;
      node.focus({ preventScroll: true });
      const box = node.closest('.f') || node.closest('fieldset');
      go(box.getBoundingClientRect().top + scrollY - L.navH - 30, 1.2);
      return;
    }
    if (form.elements.website.value) return; // bot
    const { s, p, text } = selection(), v = n => form.elements[n].value.trim();
    const aika = v('aika') ? new Date(v('aika')).toLocaleString('fi-FI', { dateStyle: 'short', timeStyle: 'short' }) : '';
    const data = { hieronta: s.title, kesto: p[0] + ' min', hinta: p[1] + ' €', nimi: v('nimi'), puhelin: v('puhelin'), osoite: v('osoite'), toivottuAika: aika, lisatiedot: v('lisatiedot') };

    if (C.formEndpoint) {
      submit.classList.add('busy'); submit.setAttribute('aria-busy', 'true');
      try {
        const r = await fetch(C.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) });
        if (!r.ok) throw new Error(r.status);
        done(text);
      } catch (err) {
        $('err-form').textContent = 'Lähetys ei onnistunut. Yritä hetken kuluttua uudelleen' + (C.phone ? ` tai soita ${C.phone}.` : '.');
      }
      submit.classList.remove('busy'); submit.removeAttribute('aria-busy');
      return;
    }
    const message = ['Hei! Haluaisin varata hieronnan.', '', `Hieronta: ${data.hieronta}`, `Kesto: ${data.kesto}`, `Hinta: ${data.hinta}`, `Nimi: ${data.nimi}`, `Puhelin: ${data.puhelin}`, `Osoite: ${data.osoite}`,
      aika && `Toivottu aika: ${aika}`, data.lisatiedot && `Lisätiedot: ${data.lisatiedot}`].filter((x, i) => x || i === 1).join('\n');
    if (waNumber) window.open(`https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
    else if (C.email) location.href = `mailto:${C.email}?subject=${encodeURIComponent('Varauspyyntö: ' + text)}&body=${encodeURIComponent(message)}`;
    else { $('err-form').textContent = 'Lomake ei ole vielä käytössä.'; console.warn('config.js: заполните phone, email или formEndpoint'); }
  });

  /* ---------- start ---------- */
  refresh(); layout(); scrollTo(0, 0);
  requestAnimationFrame(frame);
  document.fonts.ready.then(layout);
  addEventListener('load', () => { layout(); pickVideo(); });
  new ResizeObserver(() => { if (Math.abs(document.body.offsetHeight - (layout.h || 0)) > 1) { layout.h = document.body.offsetHeight; layout(); } }).observe(document.body);
  addEventListener('resize', () => { if (innerWidth !== lastW || Math.abs(innerHeight - lastH) > 120) { layout(); pickVideo(); } });
})();
