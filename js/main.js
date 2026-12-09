{
  const D = window.RITM_DATA;
  const api = window.RitmApi;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const tablet = matchMedia('(max-width: 1100px)');
  const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';
  const DRAWER = 'cubic-bezier(0.32, 0.72, 0, 1)';
  const GOAL_MIN = 30;

  const plural = (n, [one, few, many]) => {
    const a = n % 10, b = n % 100;
    if (a === 1 && b !== 11) return one;
    if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few;
    return many;
  };
  const fmtSec = s => s < 60 ? `${s} сек` : s % 60 ? `${Math.floor(s / 60)} мин ${s % 60} сек` : `${s / 60} мин`;
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const icon = (id, cls = 'ic') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  const TYPE_TONE = { all: '#1d1d1f', cardio: '#d70048', strength: '#0060df', hiit: '#c2410c', yoga: '#12803b', stretch: '#8e3bd6', run: '#0a7d72' };

  const art = w => {
    const src = D.images[w.type];
    return src ? `<img class="cover-img" src="${esc(src)}" alt="">` : `<span class="disc">${icon(D.types[w.type].icon)}</span>`;
  };

  $$('img[data-img]').forEach(img => {
    const src = D.images[img.dataset.img];
    if (!src) { img.remove(); return; }
    img.addEventListener('error', () => img.remove(), { once: true });
    img.src = src;
  });

  let toastTimer = 0;
  const toast = text => {
    const t = $('#toast');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  };

  const placeThumb = (thumb, el) => {
    if (!thumb || !el) return;
    thumb.style.width = `${el.offsetWidth}px`;
    thumb.style.transform = `translateX(${el.offsetLeft}px)`;
  };

  const S = { mode: 'all', type: 'all', level: 'all', q: '', sort: 'pop', prefs: null };

  const form = $('#matcher-form');
  $('#equip-chips').innerHTML = Object.entries(D.equipment).map(([id, name]) => `<label class="chip"><input type="checkbox" name="equipment" value="${id}"${id === 'mat' ? ' checked' : ''}><span>${esc(name)}</span></label>`).join('');
  $('#goal-chips').innerHTML = Object.entries(D.goals).map(([id, name], i) => `<label class="chip"><input type="radio" name="goal" value="${id}"${i === 0 ? ' checked' : ''}><span>${esc(name)}</span></label>`).join('');
  const readForm = () => {
    const fd = new FormData(form);
    return { time: Number(fd.get('time')), place: fd.get('place'), equipment: fd.getAll('equipment'), goal: fd.get('goal') };
  };
  const syncEquip = () => {
    const p = readForm();
    const hint = $('#equip-hint');
    $('#equip-field').classList.toggle('muted', p.place === 'gym');
    hint.textContent = p.place === 'gym' ? 'В зале всё есть, отмечать не нужно.' : p.equipment.length ? 'Только с этим инвентарём или без него.' : 'Ничего не выбрано: только без инвентаря.';
  };
  form.addEventListener('change', syncEquip);
  syncEquip();

  const matcher = $('#matcher');
  const matcherToggle = $('#matcher-toggle');
  const setMatcherOpen = open => {
    matcher.classList.toggle('open', open);
    matcherToggle.setAttribute('aria-expanded', String(open));
    if (open && !reduce.matches) form.animate([{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 360, easing: EASE });
  };
  matcherToggle.addEventListener('click', () => setMatcherOpen(!matcher.classList.contains('open')));

  form.addEventListener('submit', e => {
    e.preventDefault();
    S.prefs = readForm();
    setMode('match', { keepPrefs: true });
    if (tablet.matches) {
      setMatcherOpen(false);
      $('#catalog').scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' });
    }
  });

  const typesEl = $('#types');
  const typesThumb = $('.types-thumb', typesEl);
  typesEl.insertAdjacentHTML('beforeend', [['all', 'Все', 'layers'], ...Object.entries(D.types).map(([id, t]) => [id, t.name, t.icon])]
    .map(([id, name, ic]) => `<button type="button" class="type" data-type="${id}" aria-pressed="${id === 'all'}">${icon(ic)}${esc(name)}</button>`).join(''));
  const typeBtns = $$('.type', typesEl);
  const syncTypes = () => {
    const active = typeBtns.find(b => b.dataset.type === S.type);
    typeBtns.forEach(b => b.setAttribute('aria-pressed', String(b === active)));
    typesEl.style.setProperty('--thumb', TYPE_TONE[S.type]);
    typesEl.style.setProperty('--thumb-shadow', `${TYPE_TONE[S.type]}44`);
    placeThumb(typesThumb, active);
  };
  typesEl.addEventListener('click', e => {
    const b = e.target.closest('.type');
    if (!b || b.dataset.type === S.type) return;
    S.type = b.dataset.type;
    syncTypes();
    b.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduce.matches ? 'auto' : 'smooth' });
    render();
  });

  const tabsEl = $('.tabs');
  const tabsThumb = $('.tabs-thumb', tabsEl);
  const tabBtns = $$('.tab', tabsEl);
  const syncTabs = () => {
    const active = tabBtns.find(b => b.dataset.mode === S.mode);
    tabBtns.forEach(b => b.setAttribute('aria-pressed', String(b === active)));
    placeThumb(tabsThumb, active);
  };
  const sortSel = $('#sort');
  const matchOpt = $('option[value="match"]', sortSel);
  const setMode = (mode, { keepPrefs = false } = {}) => {
    if (mode === 'match' && !keepPrefs) S.prefs = S.prefs || readForm();
    S.mode = mode;
    matchOpt.hidden = mode !== 'match';
    if (mode === 'match') S.sort = 'match';
    else if (S.sort === 'match') S.sort = 'pop';
    sortSel.value = S.sort;
    syncTabs();
    render();
  };
  tabsEl.addEventListener('click', e => {
    const b = e.target.closest('.tab');
    if (!b) return;
    const mode = b.dataset.mode;
    if (mode === 'match') {
      if (tablet.matches) {
        setMatcherOpen(true);
        matcher.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' });
      } else if (!reduce.matches) {
        matcher.classList.remove('pulse');
        void matcher.offsetWidth;
        matcher.classList.add('pulse');
      }
    }
    setMode(mode);
  });

  const qInput = $('#q');
  const qClear = $('#q-clear');
  let qTimer = 0;
  qInput.addEventListener('input', () => {
    qClear.hidden = !qInput.value;
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { S.q = qInput.value; render(); }, 140);
  });
  qClear.addEventListener('click', () => {
    qInput.value = '';
    qClear.hidden = true;
    S.q = '';
    qInput.focus();
    render();
  });
  $('#level').addEventListener('change', e => { S.level = e.target.value; render(); });
  sortSel.addEventListener('change', e => { S.sort = e.target.value; render(); });

  const grid = $('#grid');
  const cards = new Map();
  const levelName = l => D.levels[l];
  const createCard = w => {
    const el = document.createElement('article');
    const h = hash(w.id);
    el.className = 'card';
    el.dataset.id = w.id;
    el.style.cssText = `--c1:${w.colors[0]};--c2:${w.colors[1]};--gx:${12 + h % 30}%;--gy:${8 + (h >> 4) % 26}%;--wx:${72 + (h >> 7) % 28}%;--wy:${96 + (h >> 10) % 26}%`;
    el.innerHTML = `
      <button class="card-hit" type="button" aria-label="${esc(w.title)}, ${w.minutes} мин. Открыть тренировку"></button>
      <div class="cover">${art(w)}<span class="badge">${esc(D.types[w.type].name)}</span><span class="dur">${icon('clock')}${w.minutes} мин</span><span class="match-pill" hidden></span></div>
      <button class="fav" type="button" aria-pressed="false" aria-label="Добавить в избранное">${icon('heart')}</button>
      <div class="card-body">
        <h3>${esc(w.title)}</h3>
        <p>${esc(w.desc)}</p>
        <div class="meta"><span class="lvl" data-l="${w.level}"><i></i><i></i><i></i>${levelName(w.level)}</span><span>${icon('flame')}≈ ${w.kcal} ккал</span><span>${w.exerciseCount} ${plural(w.exerciseCount, ['упражнение', 'упражнения', 'упражнений'])}</span></div>
      </div>`;
    cards.set(w.id, el);
    return el;
  };
  const syncCard = (el, w) => {
    const fav = api.favorites.has(w.id);
    const favBtn = $('.fav', el);
    favBtn.setAttribute('aria-pressed', String(fav));
    favBtn.setAttribute('aria-label', fav ? 'Убрать из избранного' : 'Добавить в избранное');
    const pill = $('.match-pill', el);
    pill.hidden = w.score == null;
    if (w.score != null) pill.innerHTML = `Подходит на <b>${w.score}%</b>`;
  };
  const resetLeaving = el => {
    if (el._leave) { el._leave.cancel(); el._leave = null; }
    el.getAnimations().forEach(a => a.cancel());
    el.classList.remove('leaving');
    el.removeAttribute('aria-hidden');
    el.style.position = el.style.left = el.style.top = el.style.width = el.style.height = '';
  };

  const listNow = () => {
    const base = { type: S.type, level: S.level, q: S.q };
    if (S.mode === 'match') {
      const matched = api.match({ ...S.prefs, ...base });
      if (S.sort === 'match') return matched;
      const score = new Map(matched.map(w => [w.id, w.score]));
      return api.listWorkouts({ ...base, sort: S.sort, ids: [...score.keys()] }).map(w => ({ ...w, score: score.get(w.id) }));
    }
    if (S.mode === 'fav') return api.listWorkouts({ ...base, sort: S.sort, ids: api.favorites.list() });
    return api.listWorkouts({ ...base, sort: S.sort });
  };

  let firstRender = true;
  const render = () => {
    const list = listNow();
    const ids = new Set(list.map(w => w.id));
    const animate = !reduce.matches && !firstRender;
    const before = new Map();
    const gridBox = grid.getBoundingClientRect();
    $$('.card:not(.leaving)', grid).forEach(el => before.set(el.dataset.id, el.getBoundingClientRect()));

    $$('.card', grid).forEach(el => {
      if (ids.has(el.dataset.id) || el.classList.contains('leaving')) return;
      const r = before.get(el.dataset.id);
      if (!animate || !r) { el.remove(); return; }
      el.getAnimations().forEach(a => a.cancel());
      el.classList.add('leaving');
      el.setAttribute('aria-hidden', 'true');
      Object.assign(el.style, { position: 'absolute', left: `${r.left - gridBox.left}px`, top: `${r.top - gridBox.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      el._leave = el.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.94)' }], { duration: 240, easing: 'ease-out', fill: 'forwards' });
      el._leave.onfinish = () => { if (el.classList.contains('leaving')) { resetLeaving(el); el.remove(); } };
    });

    list.forEach(w => {
      const el = cards.get(w.id) || createCard(w);
      if (el.classList.contains('leaving')) resetLeaving(el);
      syncCard(el, w);
      grid.appendChild(el);
      if (!before.has(w.id)) el.getAnimations().forEach(a => a.cancel());
    });
    $$('.card.leaving', grid).forEach(el => grid.appendChild(el));

    let entering = 0;
    list.forEach((w, i) => {
      const el = cards.get(w.id);
      if (firstRender && !reduce.matches) {
        el.animate([{ opacity: 0, transform: 'translateY(22px) scale(0.98)' }, { opacity: 1, transform: 'none' }], { duration: 700, delay: 260 + Math.min(i, 8) * (46 - Math.min(i, 8) * 3), easing: EASE, fill: 'backwards' });
        return;
      }
      if (!animate) return;
      const old = before.get(w.id);
      if (!old) {
        el.animate([{ opacity: 0, transform: 'translateY(14px) scale(0.95)' }, { opacity: 1, transform: 'none' }], { duration: 460, delay: Math.min(entering++ * 30, 210), easing: EASE, fill: 'backwards' });
        return;
      }
      el.getAnimations().forEach(a => a.cancel());
      const now = el.getBoundingClientRect();
      const dx = old.left - now.left;
      const dy = old.top - now.top;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
    });
    firstRender = false;

    renderSummary(list.length);
    renderEmpty(list.length);
    renderFavCount();
  };

  const titles = { all: 'Все тренировки', match: 'Подобрали для вас', fav: 'Избранное' };
  const renderSummary = n => {
    $('#list-title').textContent = titles[S.mode];
    const parts = [`<span>${n} ${plural(n, ['тренировка', 'тренировки', 'тренировок'])}</span>`];
    if (S.mode === 'match' && S.prefs) {
      const p = S.prefs;
      const equip = p.place === 'gym' ? [] : p.equipment.length ? p.equipment.map(e => D.equipment[e]) : ['Без инвентаря'];
      [p.time >= 45 ? '45+ мин' : `до ${p.time} мин`, D.places[p.place], ...equip, D.goals[p.goal]].forEach(t => parts.push(`<span class="pref">${esc(t)}</span>`));
      parts.push('<button type="button" class="link-btn" data-act="edit">Изменить</button>');
    }
    $('#summary').innerHTML = parts.join('');
  };
  $('#summary').addEventListener('click', e => {
    if (!e.target.closest('[data-act="edit"]')) return;
    if (tablet.matches) setMatcherOpen(true);
    matcher.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' });
    $('input[name="time"]:checked', form).focus();
  });

  const emptyEl = $('#empty');
  const renderEmpty = n => {
    emptyEl.hidden = n > 0;
    if (n) return;
    const filtered = S.type !== 'all' || S.level !== 'all' || S.q.trim();
    const copy = S.mode === 'fav' && !filtered
      ? ['Здесь пока пусто', 'Нажмите на сердечко на карточке, и тренировка появится здесь.', 'Смотреть все тренировки', 'all']
      : S.mode === 'match' && !filtered
        ? ['Под эти условия ничего нет', 'Добавьте инвентарь, выберите больше времени или другое место.', 'Изменить подбор', 'edit']
        : ['Ничего не нашлось', 'Попробуйте убрать часть фильтров или поискать другое слово.', 'Сбросить фильтры', 'reset'];
    $('#empty-title').textContent = copy[0];
    $('#empty-text').textContent = copy[1];
    const b = $('#empty-reset');
    b.textContent = copy[2];
    b.dataset.act = copy[3];
  };
  $('#empty-reset').addEventListener('click', e => {
    const act = e.currentTarget.dataset.act;
    if (act === 'all') { setMode('all'); return; }
    if (act === 'edit') {
      if (tablet.matches) setMatcherOpen(true);
      matcher.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' });
      return;
    }
    S.type = 'all';
    S.level = 'all';
    S.q = '';
    qInput.value = '';
    qClear.hidden = true;
    $('#level').value = 'all';
    syncTypes();
    render();
  });

  const favCount = $('#fav-count');
  const renderFavCount = () => {
    const n = api.favorites.list().length;
    favCount.hidden = !n;
    favCount.textContent = n;
  };

  const toggleFav = (id, heartEl) => {
    const on = api.favorites.toggle(id);
    toast(on ? 'Добавили в избранное' : 'Убрали из избранного');
    if (heartEl && !reduce.matches) heartEl.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.32)' }, { transform: 'scale(0.9)' }, { transform: 'scale(1)' }], { duration: 440, easing: 'ease-out' });
    const el = cards.get(id);
    if (el) syncCard(el, { ...api.get(id), score: $('.match-pill', el).hidden ? null : Number($('.match-pill b', el)?.textContent.replace('%', '')) });
    if (sheetW && sheetW.id === id) syncSheetFav();
    if (S.mode === 'fav') render(); else renderFavCount();
    if (!favCount.hidden && on && !reduce.matches) favCount.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 360, easing: 'ease-out' });
  };

  grid.addEventListener('click', e => {
    const card = e.target.closest('.card');
    if (!card || card.classList.contains('leaving')) return;
    const fav = e.target.closest('.fav');
    if (fav) { toggleFav(card.dataset.id, $('.ic', fav)); return; }
    if (e.target.closest('.card-hit')) openSheet(api.get(card.dataset.id), card);
  });

  const weekEl = $('#week');
  const DAYS = ['П', 'В', 'С', 'Ч', 'П', 'С', 'В'];
  const renderToday = () => {
    const t = api.sessions.today();
    $('#today-min').textContent = t.minutes;
    $('.ring-fill').style.strokeDashoffset = String(100 - Math.min(100, (t.minutes / GOAL_MIN) * 100));
    const left = GOAL_MIN - t.minutes;
    const done = t.count ? `${t.count} ${plural(t.count, ['тренировка', 'тренировки', 'тренировок'])}` : '';
    $('#today-goal').textContent = left <= 0 ? 'Цель на сегодня выполнена' : done ? `${done}, ещё ${left} мин` : `Ещё ${left} мин до цели`;
    weekEl.innerHTML = t.week.map((d, i) => `<span class="${d.active ? 'on' : ''}${d.today ? ' now' : ''}" title="${d.today ? 'Сегодня' : ''}">${DAYS[i]}</span>`).join('');
    $('#today').setAttribute('aria-label', `Сегодня ${t.minutes} мин из ${GOAL_MIN}, активных дней на неделе: ${t.week.filter(d => d.active).length}`);
  };

  const sheet = $('#sheet');
  const panel = $('#sheet-panel');
  let sheetW = null;
  let sheetSource = null;
  const syncSheetFav = () => {
    const on = api.favorites.has(sheetW.id);
    const b = $('#sh-fav');
    b.setAttribute('aria-pressed', String(on));
    $('span', b).textContent = on ? 'В избранном' : 'В избранное';
    b.setAttribute('aria-label', on ? 'Убрать из избранного' : 'Добавить в избранное');
  };
  const stepItems = list => list.map(([id, sec]) => {
    const ex = D.exercises[id];
    return `<li class="ex"><span class="ex-name">${esc(ex.name)}</span><span class="ex-sec">${fmtSec(sec)}</span><span class="ex-how">${esc(ex.how)}</span>${ex.tip ? `<span class="ex-tip">${icon('bulb')}${esc(ex.tip)}</span>` : ''}</li>`;
  }).join('');
  const sumSec = list => (list || []).reduce((s, [, sec]) => s + sec, 0);
  const fillSheet = w => {
    sheetW = w;
    panel.style.setProperty('--c1', w.colors[0]);
    panel.style.setProperty('--c2', w.colors[1]);
    $('#sh-art').innerHTML = art(w);
    $('#sh-type').textContent = D.types[w.type].name;
    $('#sh-title').textContent = w.title;
    const facts = [
      ['clock', `${w.minutes} мин`],
      ['pulse', levelName(w.level)],
      ['flame', `≈ ${w.kcal} ккал`],
      ['home', w.places.map(p => D.places[p]).join(', ')],
      ['dumbbell', w.equipment.length ? w.equipment.map(e => D.equipment[e]).join(', ') : 'Без инвентаря']
    ];
    $('#sh-facts').innerHTML = facts.map(([ic, t]) => `<span class="fact">${icon(ic)}${esc(t)}</span>`).join('');
    $('#sh-desc').textContent = w.desc;
    const n = w.steps.length;
    const rounds = w.rounds > 1 ? `${w.rounds} ${plural(w.rounds, ['круг', 'круга', 'кругов'])} по ${n} ${plural(n, ['упражнение', 'упражнения', 'упражнений'])}` : `${n} ${plural(n, ['упражнение', 'упражнения', 'упражнений'])} подряд`;
    const rest = w.rest ? `, отдых ${fmtSec(w.rest)} между упражнениями` : '';
    const roundRest = w.roundRest && w.rounds > 1 ? ` и ${fmtSec(w.roundRest)} между кругами` : '';
    const edges = w.warmup && w.cooldown ? ' Сначала разминка, в конце заминка.' : w.cooldown ? ' В конце заминка.' : '';
    $('#sh-plan').innerHTML = `${icon('layers')}<span>${esc(`${rounds}${rest}${roundRest}.${edges}`)} Таймер сам подскажет, что делать.</span>`;
    const parts = [];
    if (w.warmup) parts.push(`<div class="part"><h3>Разминка<span>${fmtSec(sumSec(w.warmup))}</span></h3><ol class="ex-list">${stepItems(w.warmup)}</ol></div>`);
    parts.push(`<div class="part"><h3>Основная часть<span>${w.rounds > 1 ? `${w.rounds} ${plural(w.rounds, ['круг', 'круга', 'кругов'])}` : fmtSec(sumSec(w.steps))}</span></h3><ol class="ex-list">${stepItems(w.steps)}</ol></div>`);
    if (w.cooldown) parts.push(`<div class="part"><h3>Заминка<span>${fmtSec(sumSec(w.cooldown))}</span></h3><ol class="ex-list">${stepItems(w.cooldown)}</ol></div>`);
    $('#sh-steps').innerHTML = parts.join('');
    $('#sh-body').scrollTop = 0;
    syncSheetFav();
  };
  const fadeIns = () => [$('#sh-body'), $('.sheet-foot'), $('.sheet-title'), $('#sh-close'), $('#sh-art')];
  const openSheet = (w, source) => {
    fillSheet(w);
    sheetSource = source || null;
    sheet.classList.remove('closing');
    sheet.showModal();
    $('#sh-close').focus({ preventScroll: true });
    if (reduce.matches) { panel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 }); return; }
    if (!source) {
      panel.animate([{ opacity: 0, transform: 'translateY(16px) scale(0.96)' }, { opacity: 1, transform: 'none' }], { duration: 480, easing: DRAWER });
      return;
    }
    const to = panel.getBoundingClientRect();
    const from = source.getBoundingClientRect();
    const sx = from.width / to.width;
    const sy = from.height / to.height;
    panel.animate([
      { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${sx}, ${sy})`, borderRadius: `${26 / sx}px / ${26 / sy}px` },
      { transform: 'none', borderRadius: '30px' }
    ], { duration: 560, easing: DRAWER });
    fadeIns().forEach(el => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, delay: 200, easing: 'ease-out', fill: 'backwards' }));
  };
  let closingSheet = false;
  const closeSheet = () => {
    if (!sheet.open || closingSheet) return;
    closingSheet = true;
    const done = () => {
      sheet.close();
      sheet.classList.remove('closing');
      closingSheet = false;
      const hit = sheetSource && sheetSource.isConnected ? $('.card-hit', sheetSource) : null;
      if (hit) hit.focus({ preventScroll: true });
    };
    if (reduce.matches) { done(); return; }
    sheet.classList.add('closing');
    const src = sheetSource && sheetSource.isConnected && !sheetSource.classList.contains('leaving') ? sheetSource.getBoundingClientRect() : null;
    const visible = src && src.bottom > 0 && src.top < innerHeight;
    let anim;
    if (visible) {
      const to = panel.getBoundingClientRect();
      const sx = src.width / to.width;
      const sy = src.height / to.height;
      fadeIns().forEach(el => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: 'ease-out', fill: 'forwards' }));
      anim = panel.animate([
        { transform: 'none', borderRadius: '30px' },
        { transform: `translate(${src.left - to.left}px, ${src.top - to.top}px) scale(${sx}, ${sy})`, borderRadius: `${26 / sx}px / ${26 / sy}px` }
      ], { duration: 420, easing: DRAWER, fill: 'forwards' });
    } else {
      anim = panel.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(12px) scale(0.97)' }], { duration: 300, easing: EASE, fill: 'forwards' });
    }
    anim.onfinish = () => {
      done();
      panel.getAnimations().forEach(a => a.cancel());
      fadeIns().forEach(el => el.getAnimations().forEach(a => a.cancel()));
    };
  };
  $('#sh-close').addEventListener('click', closeSheet);
  sheet.addEventListener('cancel', e => { e.preventDefault(); closeSheet(); });
  sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
  $('#sh-fav').addEventListener('click', e => toggleFav(sheetW.id, $('.ic', e.currentTarget)));
  $('#sh-start').addEventListener('click', e => openPlayer(sheetW, e.currentTarget));
  $('#wod-btn').addEventListener('click', e => openSheet(api.workoutOfTheDay(), null, e.currentTarget));

  const player = $('#player');
  const P = { w: null, tl: [], i: 0, remain: 0, total: 0, running: false, last: 0, active: 0, raf: 0, ctx: null, muted: false, done: false, saved: false, lastSec: -1, lock: null, token: 0 };
  const plFill = $('#pl-fill');
  const kindName = { warmup: 'Разминка', work: 'Работа', rest: 'Отдых', roundrest: 'Отдых', cooldown: 'Заминка' };

  const beep = (freq = 880, dur = 0.09, vol = 0.18) => {
    if (P.muted || !P.ctx) return;
    try {
      const t = P.ctx.currentTime;
      const o = P.ctx.createOscillator();
      const g = P.ctx.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(P.ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch (err) { P.muted = true; }
  };

  const nextWorkIndex = from => {
    for (let k = from; k < P.tl.length; k++) if (P.tl[k].kind !== 'rest' && P.tl[k].kind !== 'roundrest') return k;
    return -1;
  };
  const totalPlanned = () => P.tl.reduce((s, x) => s + x.sec, 0);
  const elapsedPlanned = () => P.tl.slice(0, P.i).reduce((s, x) => s + x.sec, 0) + (P.total - P.remain) / 1000;

  const swapText = (el, text) => {
    if (el.textContent === text) return;
    if (reduce.matches) { el.textContent = text; return; }
    el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-10px)' }], { duration: 150, easing: 'ease-in', fill: 'forwards' }).onfinish = () => {
      el.textContent = text;
      el.getAnimations().forEach(a => a.cancel());
      el.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: EASE });
    };
  };

  const showStep = () => {
    const s = P.tl[P.i];
    const w = P.w;
    const ex = D.exercises[s.id];
    const isRest = s.kind === 'rest' || s.kind === 'roundrest';
    player.style.setProperty('--p1', isRest ? '#4a4a70' : s.kind === 'work' ? w.colors[0] : '#2bb8d6');
    player.style.setProperty('--p2', isRest ? '#1d3a5c' : s.kind === 'work' ? w.colors[1] : '#6e5cff');
    $('#pl-round').textContent = s.round ? `Круг ${s.round} из ${w.rounds}` : s.kind === 'warmup' ? 'Подготовка' : 'Почти готово';
    $('#pl-phase').textContent = 'осталось';
    $('#pl-kind').textContent = s.kind === 'work' ? `Упражнение ${s.index} из ${s.total}` : s.kind === 'roundrest' ? 'Перерыв между кругами' : isRest ? 'Пауза между упражнениями' : kindName[s.kind];
    swapText($('#pl-name'), isRest ? 'Отдых' : ex.name);
    $('#pl-how').textContent = isRest ? `Восстановите дыхание. Дальше: ${ex.name.toLowerCase()}.` : ex.how;
    $('#pl-tip').innerHTML = !isRest && ex.tip ? `${icon('bulb')}<span>${esc(ex.tip)}</span>` : '';
    const nk = nextWorkIndex(P.i + 1);
    $('#pl-next').innerHTML = nk === -1 ? 'Это последнее упражнение' : `Далее: <b>${esc(D.exercises[P.tl[nk].id].name)}</b>`;
  };

  const drawRing = () => {
    const left = Math.max(0, P.remain);
    plFill.style.strokeDashoffset = String(1000 * (1 - left / P.total));
    const sec = Math.ceil(left / 1000);
    if (sec !== P.lastSec) {
      P.lastSec = sec;
      $('#pl-time').textContent = clock(sec);
      if (P.running && sec > 0 && sec <= 3) beep(660, 0.07, 0.12);
    }
    $('#pl-bar').style.width = `${Math.min(100, (elapsedPlanned() / totalPlanned()) * 100)}%`;
  };

  const goTo = (n, auto) => {
    if (n < 0) n = 0;
    if (n >= P.tl.length) { finish(); return; }
    P.i = n;
    P.total = P.remain = P.tl[n].sec * 1000;
    P.lastSec = -1;
    if (!reduce.matches) {
      plFill.classList.add('resetting');
      setTimeout(() => plFill.classList.remove('resetting'), 380);
    }
    showStep();
    drawRing();
    if (auto || P.running) {
      const k = P.tl[n].kind;
      if (k === 'rest' || k === 'roundrest') beep(520, 0.16, 0.16);
      else { beep(990, 0.1, 0.2); setTimeout(() => beep(1320, 0.14, 0.2), 130); }
    }
  };

  const loop = now => {
    const dt = now - P.last;
    P.last = now;
    if (P.running && !P.done) {
      P.remain -= dt;
      P.active += dt / 1000;
      if (P.remain <= 0) goTo(P.i + 1, true);
      else drawRing();
    }
    P.raf = requestAnimationFrame(loop);
  };

  const setRunning = on => {
    P.running = on;
    const b = $('#pl-play');
    $('use', b).setAttribute('href', on ? '#i-pause' : '#i-play');
    b.setAttribute('aria-label', on ? 'Пауза' : 'Продолжить');
  };

  const countdown = token => new Promise(resolve => {
    const box = $('#pl-count');
    const steps = ['3', '2', '1'];
    let k = 0;
    box.classList.add('show');
    const next = () => {
      if (!player.open || token !== P.token) { box.classList.remove('show'); box.textContent = ''; resolve(false); return; }
      if (k >= steps.length) { box.classList.remove('show'); box.textContent = ''; resolve(true); return; }
      box.textContent = steps[k];
      beep(k === steps.length - 1 ? 880 : 660, 0.12, 0.18);
      k++;
      if (reduce.matches) { setTimeout(next, 800); return; }
      box.animate([{ opacity: 0, transform: 'scale(1.5)' }, { opacity: 1, transform: 'scale(1)', offset: 0.35 }, { opacity: 0, transform: 'scale(0.8)' }], { duration: 820, easing: 'ease-out' }).onfinish = next;
    };
    next();
  });

  const openPlayer = async (w, origin) => {
    const from = origin ? origin.getBoundingClientRect() : null;
    if (sheet.open) { sheet.close(); sheet.classList.remove('closing'); }
    const token = ++P.token;
    P.w = w;
    P.tl = api.timeline(w);
    P.active = 0;
    P.done = false;
    P.saved = false;
    $('#pl-done').hidden = true;
    player.classList.remove('is-done');
    $('#pl-wt').textContent = w.title;
    try {
      P.ctx = P.ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (P.ctx.state === 'suspended') await P.ctx.resume();
    } catch (err) { P.ctx = null; }
    goTo(0, false);
    setRunning(false);
    if (!player.open) player.showModal();
    $('#pl-play').focus({ preventScroll: true });
    try { P.lock = await navigator.wakeLock?.request('screen'); } catch (err) { P.lock = null; }
    if (!reduce.matches) {
      const r = from && from.width ? from : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      player.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${R}px at ${x}px ${y}px)` }], { duration: 720, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' });
    }
    cancelAnimationFrame(P.raf);
    P.last = performance.now();
    P.raf = requestAnimationFrame(loop);
    await new Promise(r => setTimeout(r, reduce.matches ? 100 : 520));
    if (token !== P.token) return;
    const ok = await countdown(token);
    if (ok && token === P.token && player.open && !P.done) {
      setRunning(true);
      beep(990, 0.1, 0.2);
      setTimeout(() => beep(1320, 0.14, 0.2), 130);
    }
  };

  const saveSession = done => {
    if (P.saved || !P.w) return 0;
    const minutes = Math.floor(P.active / 60);
    if (!done && P.active < 30) return 0;
    P.saved = true;
    api.sessions.add(P.w.id, P.active, done);
    return minutes;
  };

  const finish = () => {
    P.done = true;
    setRunning(false);
    plFill.style.strokeDashoffset = '0';
    $('#pl-time').textContent = '0:00';
    $('#pl-bar').style.width = '100%';
    beep(784, 0.14, 0.2);
    setTimeout(() => beep(988, 0.14, 0.2), 150);
    setTimeout(() => beep(1319, 0.3, 0.22), 300);
    saveSession(true);
    const kcal = api.kcalFor(P.w.met, P.active);
    $('#pl-done-sub').textContent = `${P.w.title}: отличная работа. Прогресс дня уже обновлён.`;
    $('#pl-stats').innerHTML = [[clock(P.active), 'время'], [`≈ ${kcal}`, 'ккал'], [P.w.exerciseCount, plural(P.w.exerciseCount, ['упражнение', 'упражнения', 'упражнений'])]]
      .map(([v, l]) => `<div class="pl-stat"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('');
    const box = $('#pl-done');
    player.classList.add('is-done');
    box.hidden = false;
    $('#pl-finish').focus({ preventScroll: true });
    if (!reduce.matches) {
      box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, easing: 'ease-out' });
      $('.pl-done-ic', box).animate([{ transform: 'scale(0.4) rotate(-20deg)', opacity: 0 }, { transform: 'scale(1.12) rotate(4deg)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 700, easing: EASE });
      $$('h2, .pl-done-sub, .pl-stat, .pl-done-btns', box).forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: 140 + i * 60, easing: EASE, fill: 'backwards' }));
    }
  };

  let closingPlayer = false;
  const closePlayer = () => {
    if (!player.open || closingPlayer) return;
    closingPlayer = true;
    P.token++;
    setRunning(false);
    const saved = P.done ? 0 : saveSession(false);
    const end = () => {
      cancelAnimationFrame(P.raf);
      player.close();
      closingPlayer = false;
      player.getAnimations().forEach(a => a.cancel());
      try { P.lock?.release(); } catch (err) {}
      P.lock = null;
      renderToday();
      if (P.done) toast('Тренировка записана в прогресс дня');
      else if (saved) toast(`Записали ${saved} ${plural(saved, ['минуту', 'минуты', 'минут'])} в прогресс дня`);
      $('#wod-btn').focus({ preventScroll: true });
    };
    if (reduce.matches) { end(); return; }
    player.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.98)' }], { duration: 260, easing: 'ease-out', fill: 'forwards' }).onfinish = end;
  };

  $('#pl-play').addEventListener('click', () => {
    if (P.done) return;
    if ($('#pl-count').classList.contains('show')) {
      P.token++;
      $('#pl-count').classList.remove('show');
      setRunning(true);
      return;
    }
    setRunning(!P.running);
  });
  $('#pl-next-btn').addEventListener('click', () => { if (!P.done) goTo(P.i + 1, true); });
  $('#pl-prev').addEventListener('click', () => {
    if (P.done) return;
    goTo(P.total - P.remain > 2000 ? P.i : P.i - 1, false);
  });
  $('#pl-close').addEventListener('click', closePlayer);
  $('#pl-finish').addEventListener('click', closePlayer);
  $('#pl-again').addEventListener('click', () => { const w = P.w; P.saved = false; openPlayer(w, $('#pl-again')); });
  $('#pl-mute').addEventListener('click', e => {
    P.muted = !P.muted;
    const b = e.currentTarget;
    b.setAttribute('aria-pressed', String(P.muted));
    b.setAttribute('aria-label', P.muted ? 'Включить звук' : 'Выключить звук');
    $('use', b).setAttribute('href', P.muted ? '#i-mute' : '#i-vol');
  });
  player.addEventListener('cancel', e => { e.preventDefault(); closePlayer(); });
  player.addEventListener('keydown', e => {
    if (P.done || e.target.closest('button') && (e.key === ' ' || e.key === 'Enter')) return;
    if (e.key === ' ') { e.preventDefault(); setRunning(!P.running); }
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(P.i + 1, true); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(P.total - P.remain > 2000 ? P.i : P.i - 1, false); }
  });

  const resync = () => { syncTabs(); syncTypes(); };
  addEventListener('resize', resync);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(resync);

  renderToday();
  syncTabs();
  syncTypes();
  render();

  if (!reduce.matches) {
    [['.e1', 0, 22], ['.e2', 80, 12], ['.e3', 140, 14], ['.e4', 190, 18], ['.e5', 230, 10]].forEach(([sel, delay, y]) => {
      $$(sel).forEach(el => el.animate([{ opacity: 0, transform: `translateY(${y}px)` }, { opacity: 1, transform: 'none' }], { duration: 760, delay, easing: EASE, fill: 'backwards' }));
    });
    const ring = $('.ring-fill');
    const target = ring.style.strokeDashoffset;
    ring.style.transition = 'none';
    ring.style.strokeDashoffset = '100';
    requestAnimationFrame(() => requestAnimationFrame(() => { ring.style.transition = ''; ring.style.strokeDashoffset = target; }));
  }
}
