import { PLAYERS, roster } from './data/playersData.js';
export const MAPS = { Mirage: 0.52, Inferno: 0.51, Nuke: 0.55, Ancient: 0.53, Anubis: 0.47 }; // vantagem CT
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const noise = () => Math.random() + Math.random() - 1;
const pick = (list, w) => {
  let r = Math.random() * list.reduce((t, x) => t + w(x), 0);
  return list.find((x) => (r -= w(x)) <= 0) ?? list[list.length - 1];
};
const zero = (p) => ({ ...p, k: 0, d: 0, a: 0, dmg: 0, kast: 0, clutch: 0, fk: 0, fd: 0, multi: 0 });

export function stats(s, rounds) {
  const kpr = s.k / rounds, apr = s.a / rounds, adr = s.dmg / rounds, kast = (s.kast / rounds) * 100;
  const rating = 0.0073 * kast + 0.3591 * kpr - 0.5329 * (s.d / rounds) + 0.2372 * (2.13 * kpr + 0.42 * apr - 0.41) + 0.0032 * adr + 0.1587;
  return { adr, kast, rating: clamp(rating, 0, 3) };
}

export function simulate(mine, theirs, maps) {
  const sides = [mine.map(zero), theirs.map(zero)];
  const log = [], results = [], wins = [0, 0];
  let total = 0;
  for (const map of maps) {
    if (wins.some((w) => w > maps.length / 2)) break;
    const score = [0, 0];
    let cash = [4000, 4000];
    for (let n = 1; ; n++) {
      const pistol = n === 1 || n === 13;
      if (n === 13) cash = [4000, 4000];
      const buys = cash.map((c) => (pistol ? 'pistol' : c >= 20000 ? 'full' : c >= 10000 ? 'forçado' : 'eco'));
      const power = buys.map((b) => ({ eco: 0.5, 'forçado': 0.75 }[b] ?? 1));
      const ct = n <= 12 || (n > 24 && n % 2 === 0) ? 0 : 1;
      power[ct] *= 1 + (MAPS[map] - 0.5);
      power[1 - ct] *= 1 - (MAPS[map] - 0.5);
      const alive = sides.map((s) => [...s]);
      const count = new Map(), helped = new Set(), kills = [];
      let clutcher = null;
      while (alive[0].length && alive[1].length && !(kills.length >= 5 && Math.random() < 0.3)) {
        const weight = (i) => alive[i].reduce((t, p) => t + p.avgRating ** 3, 0) * power[i];
        const i = Math.random() * (weight(0) + weight(1)) < weight(0) ? 0 : 1;
        const killer = pick(alive[i], (p) => p.avgRating ** 3);
        const victim = pick(alive[1 - i], (p) => (p.role === 'Entry' ? 1.3 : 1) / p.avgRating);
        const awp = killer.role === 'AWPer' && buys[i] === 'full' && Math.random() < 0.75;
        killer.k++; victim.d++; killer.dmg += 78 + Math.random() * 22;
        count.set(killer, (count.get(killer) || 0) + 1);
        if (!kills.length) { killer.fk++; victim.fd++; }
        const mate = sides[i][Math.floor(Math.random() * 5)];
        if (mate !== killer && Math.random() < 0.35) { mate.a++; mate.dmg += 30 + Math.random() * 30; helped.add(mate); }
        alive[1 - i].splice(alive[1 - i].indexOf(victim), 1);
        kills.push({ side: i, k: killer.nick, v: victim.nick, awp, hs: !awp && Math.random() < 0.48 });
        if (!clutcher && alive[1 - i].length === 1) clutcher = { p: alive[1 - i][0], side: 1 - i };
      }
      const win = alive[0].length > alive[1].length || (alive[0].length === alive[1].length && Math.random() < 0.5) ? 0 : 1;
      if (clutcher?.side === win && alive[win].includes(clutcher.p)) clutcher.p.clutch++;
      sides.forEach((s, i) => s.forEach((p) => {
        if (count.get(p) || helped.has(p) || alive[i].includes(p) || Math.random() < 0.2) p.kast++;
        if (count.get(p) >= 3) p.multi++;
      }));
      cash = cash.map((c, i) => Math.min(40000, c - Math.min(c, { full: 20000, 'forçado': 10000 }[buys[i]] ?? 2000) + (i === win ? 16000 : 11000)));
      score[win]++; total++;
      log.push({ map, n, score: [...score], wins: [...wins], buys, kills, ratings: sides[0].map((p) => stats(p, total).rating) });
      const target = Math.min(...score) >= 12 ? 16 + 3 * Math.floor((Math.min(...score) - 12) / 3) : 13;
      if (Math.max(...score) >= target) break;
    }
    wins[score[0] > score[1] ? 0 : 1]++;
    results.push({ map, score });
  }
  const table = sides.map((s) => s.map((p) => ({ ...p, ...stats(p, total) })));
  return { log, results, wins, table, rounds: total };
}

// Desempenho resumido: usado pelo reserva e pelos bots.
export function quick(p, rounds) {
  const rating = clamp(p.avgRating + noise() * 0.35, 0.4, 2);
  const k = Math.round(rounds * (0.68 + (rating - 1) * 0.5));
  const d = Math.round(rounds * (0.68 - (rating - 1) * 0.25));
  return { ...zero(p), rating, k, d, adr: 76 + (rating - 1) * 45, kast: 72 + (rating - 1) * 20 };
}

export function evaluate(s, price, maps) {
  const kd = s.k / Math.max(1, s.d);
  const points = (s.rating - 1) * 50 + (kd - 1) * 10 + (s.adr - 76) * 0.2 + (s.kast - 72) * 0.2
    + (s.clutch * 3 + (s.fk - s.fd) * 1.5 + s.multi) / maps;
  let coins = Math.round((s.clutch * 5 + s.multi * 3) / maps);
  if (s.rating > 1.15) coins += 15;
  if (s.rating < 0.85) coins -= 20;
  if (kd < 0.7) coins -= 10;
  if ((s.fd - s.fk) / maps >= 3) coins -= 10;
  // Custo-benefício: quanto mais caro, maior o rating exigido.
  const expected = 0.9 + (price - 120) / 560;
  const delta = clamp(price + Math.round((s.rating - expected) * 60), 120, 380) - price;
  return { points, coins, delta };
}

// ---- Modo partida real: acerta uma partida com estatísticas oficiais ----
const byId = Object.fromEntries(PLAYERS.map((p) => [p.id, p]));
const norm = (p, s) => ({ ...p, k: s.k ?? 0, d: s.d ?? 0, adr: s.adr ?? 75, kast: s.kast ?? 70, rating: s.rating ?? 1, clutch: s.clutch ?? 0, fk: s.fk ?? 0, fd: s.fd ?? 0, multi: s.multi ?? 0 });
const total = (list, f) => list.reduce((t, x) => t + f(x), 0);

export function settle(g, matches) {
  let n = g;
  for (const m of matches) {
    if (!m.stats || n.seen.includes(m.id)) continue;
    const maps = m.maps ?? m.bo ?? 1;
    const S = Object.fromEntries(Object.entries(m.stats).map(([k, v]) => [k.toLowerCase(), v]));
    const prices = { ...n.prices };
    const res = {};
    Object.keys(S).filter((id) => byId[id]).forEach((id) => {
      const s = norm(byId[id], S[id]);
      res[id] = { s, ...evaluate(s, prices[id] ?? byId[id].price, maps) };
    });
    Object.entries(res).forEach(([id, r]) => { prices[id] = (prices[id] ?? byId[id].price) + r.delta; });
    const league = n.league.map((b) => {
      const pts = roster(b.from).filter((p) => res[p.id]).map((p) => res[p.id]);
      return { ...b, points: b.points + total(pts, (r) => r.points) + Math.max(0, ...pts.map((r) => r.points)), worth: b.worth + total(pts, (r) => r.delta + r.coins) };
    });
    n = { ...n, prices, league, seen: [...n.seen, m.id] };
    const en = n.entries[m.id];
    if (!en) continue;
    const ids = [...en.squad];
    if (en.bench && res[en.bench]) {
      const miss = ids.findIndex((id) => !res[id]);
      const worst = ids.reduce((a, id, i) => (res[id] && (a < 0 || res[id].s.rating < res[ids[a]].s.rating) ? i : a), -1);
      const at = miss >= 0 ? miss : worst >= 0 && res[ids[worst]].s.rating < 0.75 && res[en.bench].s.rating > res[ids[worst]].s.rating ? worst : -1;
      if (at >= 0) ids[at] = en.bench;
    }
    const rows = ids.filter((id) => res[id]).map((id) => {
      const x = id === en.captain ? 2 : 1;
      return { ...res[id].s, cap: x === 2, sub: id === en.bench, delta: res[id].delta, coins: res[id].coins * x, points: res[id].points * x };
    });
    const cash = Math.max(-n.coins, total(rows, (r) => r.coins));
    const market = total(rows, (r) => r.delta);
    const result = { title: `${m.team1} x ${m.team2}${m.score ? ` (${m.score.join('x')})` : ''}`, results: [], table: [[], []], mine: rows, cash, market, net: cash + market, points: total(rows, (r) => r.points) };
    n = { ...n, coins: n.coins + cash, points: n.points + result.points, last: result, entries: { ...n.entries, [m.id]: { ...en, result } } };
  }
  return n;
}
