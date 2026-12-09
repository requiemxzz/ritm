{
  const D = window.RITM_DATA;
  const WEIGHT_KG = 70;
  const FAV_KEY = 'ritm.favorites';
  const LOG_KEY = 'ritm.sessions';

  const sumSec = list => (list || []).reduce((s, [, sec]) => s + sec, 0);

  const durationSec = w => {
    const round = sumSec(w.steps) + (w.rest || 0) * (w.steps.length - 1);
    return sumSec(w.warmup) + w.rounds * round + (w.roundRest || 0) * (w.rounds - 1) + sumSec(w.cooldown);
  };

  const kcalFor = (met, sec) => Math.round((met * 3.5 * WEIGHT_KG) / 200 * (sec / 60) / 5) * 5;

  const exerciseIds = w => [...new Set([...(w.warmup || []), ...w.steps, ...(w.cooldown || [])].map(([id]) => id))];

  const enrich = w => {
    const sec = durationSec(w);
    return { ...w, sec, minutes: Math.max(1, Math.round(sec / 60)), kcal: kcalFor(w.met, sec), exerciseCount: exerciseIds(w).length };
  };

  const ALL = D.workouts.map(enrich);
  const byId = new Map(ALL.map(w => [w.id, w]));

  const norm = s => String(s).toLowerCase().replace(/ё/g, 'е');
  const haystack = new Map(ALL.map(w => [w.id, norm([w.title, w.desc, D.types[w.type].name, ...exerciseIds(w).map(id => D.exercises[id].name)].join(' '))]));

  const sorters = {
    pop: (a, b) => b.pop - a.pop,
    short: (a, b) => a.sec - b.sec || b.pop - a.pop,
    long: (a, b) => b.sec - a.sec || b.pop - a.pop,
    kcal: (a, b) => b.kcal - a.kcal || b.pop - a.pop,
    easy: (a, b) => a.level - b.level || a.sec - b.sec
  };

  const listWorkouts = ({ type = 'all', level = 'all', q = '', sort = 'pop', ids = null } = {}) => {
    const query = norm(q.trim());
    return ALL
      .filter(w => (type === 'all' || w.type === type)
        && (level === 'all' || w.level === Number(level))
        && (!ids || ids.includes(w.id))
        && (!query || query.split(/\s+/).every(part => haystack.get(w.id).includes(part))))
      .sort(sorters[sort] || sorters.pop);
  };

  const GYM_HAS = Object.keys(D.equipment);
  const TARGET = { 10: 10, 20: 20, 30: 30, 45: 45 };

  const match = ({ time = 20, place = 'home', equipment = [], goal = 'burn', type = 'all', level = 'all', q = '' } = {}) => {
    const have = new Set(place === 'gym' ? GYM_HAS : equipment);
    const limit = time >= 45 ? Infinity : time * 1.15;
    const target = TARGET[time] || time;
    const pool = listWorkouts({ type, level, q });
    return pool
      .filter(w => w.places.includes(place) && w.equipment.every(e => have.has(e)) && w.minutes <= limit)
      .map(w => {
        const goalPart = w.goals.includes(goal) ? (w.goals[0] === goal ? 50 : 42) : 0;
        const timePart = 35 * Math.max(0, 1 - Math.abs(w.minutes - target) / target);
        const score = Math.round(goalPart + timePart + 15 * w.pop / 100);
        return { ...w, score: Math.min(99, Math.max(35, score)) };
      })
      .sort((a, b) => b.score - a.score || b.pop - a.pop);
  };

  const timeline = w => {
    const out = [];
    const push = (kind, id, sec, extra = {}) => out.push({ kind, id, sec, ...extra });
    (w.warmup || []).forEach(([id, sec]) => push('warmup', id, sec));
    for (let r = 1; r <= w.rounds; r++) {
      w.steps.forEach(([id, sec], i) => {
        push('work', id, sec, { round: r, index: i + 1, total: w.steps.length });
        const last = i === w.steps.length - 1;
        if (!last && w.rest) push('rest', w.steps[i + 1][0], w.rest, { round: r });
      });
      if (r < w.rounds && w.roundRest) push('roundrest', w.steps[0][0], w.roundRest, { round: r });
    }
    (w.cooldown || []).forEach(([id, sec]) => push('cooldown', id, sec));
    return out;
  };

  const store = {
    read(key, fallback) {
      try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; }
    },
    write(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
    }
  };

  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const favorites = {
    list: () => store.read(FAV_KEY, []).filter(id => byId.has(id)),
    has: id => favorites.list().includes(id),
    toggle(id) {
      const list = favorites.list();
      const next = list.includes(id) ? list.filter(x => x !== id) : [...list, id];
      store.write(FAV_KEY, next);
      return next.includes(id);
    }
  };

  const sessions = {
    add(id, activeSec, done) {
      const log = store.read(LOG_KEY, []);
      log.push({ id, day: dayKey(), sec: Math.round(activeSec), done: Boolean(done), at: Date.now() });
      store.write(LOG_KEY, log.slice(-500));
    },
    today() {
      const log = store.read(LOG_KEY, []);
      const now = new Date();
      const today = dayKey(now);
      const todays = log.filter(s => s.day === today);
      const monday = new Date(now);
      monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
      const week = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        const key = dayKey(d);
        return { key, active: log.some(s => s.day === key), today: key === today };
      });
      return { minutes: Math.floor(todays.reduce((s, x) => s + x.sec, 0) / 60), count: todays.filter(s => s.done).length, week };
    }
  };

  const workoutOfTheDay = () => {
    const easy = ALL.filter(w => w.level < 3 && w.minutes <= 20);
    const now = new Date();
    const dayOfYear = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 864e5);
    return easy[dayOfYear % easy.length];
  };

  window.RitmApi = { all: ALL, get: id => byId.get(id), listWorkouts, match, timeline, favorites, sessions, workoutOfTheDay, kcalFor };
}
