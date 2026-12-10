import { useEffect, useState } from 'react';
import localData from './data/matches.json';

const START = 1000;
const KEY = 'cs2f-save-v1';
const SLOTS = ['IGL', 'AWP', 'RIF', 'RIF', 'RIF'];
const LABEL = { IGL: 'IGL', AWP: 'AWPer', RIF: 'Rifler' };
const fresh = () => ({ coins: START, squad: [null, null, null, null, null], prices: {}, claimed: [], history: [] });

const load = () => {
  try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return fresh(); }
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const noise = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
const int = (v) => Math.max(0, Math.round(v));

function simulate(p) {
  const rating = clamp(p.skill + noise() * 0.5, 0.4, 2);
  const d = rating - 1;
  const deaths = Math.max(8, int(16 - d * 6 + noise() * 4));
  return {
    rating,
    deaths,
    kills: int(deaths * (1 + d * 1.1 + noise() * 0.15)),
    adr: clamp(75 + d * 45 + noise() * 10, 35, 130),
    kast: clamp(71 + d * 22 + noise() * 8, 40, 95),
    clutches: int(d * 2 + noise() * 2),
    fk: int(2.5 + d * 4 + noise() * 3),
    fd: int(2.5 - d * 3 + noise() * 3),
    multi: int(3 + d * 7 + noise() * 3),
  };
}

function score(s) {
  const kd = s.kills / Math.max(1, s.deaths);
  const points = (s.rating - 1) * 50 + (kd - 1) * 10 + (s.adr - 75) * 0.2 + (s.kast - 70) * 0.2
    + s.clutches * 3 + (s.fk - s.fd) * 1.5 + (s.multi - 3);
  let coins = s.clutches * 5 + s.multi;
  if (s.rating > 1.15) coins += 15;
  if (s.rating < 0.85) coins -= 20;
  if (kd < 0.7) coins -= 10;
  if (s.fd >= 4) coins -= 10;
  return { kd, points, coins, delta: clamp(Math.round(points * 0.6), -40, 40) };
}

export default function App() {
  const [data, setData] = useState(localData);
  const [game, setGame] = useState(load);
  const [tab, setTab] = useState('market');
  const [role, setRole] = useState('IGL');
  const [eventId, setEventId] = useState(localData.events[0].id);

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(game)); } catch { /* sem armazenamento */ }
  }, [game]);

  // Atualiza partidas sem gerar novo APK; se falhar, usa o JSON embutido.
  useEffect(() => {
    const url = import.meta.env.VITE_DATA_URL;
    if (!url) return;
    fetch(url, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => { if (j.players?.length && j.events?.length) setData(j); })
      .catch(() => {});
  }, []);

  const byId = Object.fromEntries(data.players.map((p) => [p.id, p]));
  const price = (id) => game.prices[id] ?? byId[id]?.price ?? 0;
  const event = data.events.find((e) => e.id === eventId) ?? data.events[0];
  const squadValue = game.squad.reduce((t, id) => t + (id ? price(id) : 0), 0);
  const complete = game.squad.every((id) => id && byId[id]);
  const claimed = Boolean(event.results) && game.claimed.includes(event.id);

  const buy = (p) => setGame((g) => {
    const slot = SLOTS.findIndex((r, i) => r === p.role && !g.squad[i]);
    if (slot < 0 || g.squad.includes(p.id) || g.coins < price(p.id)) return g;
    const squad = [...g.squad];
    squad[slot] = p.id;
    return { ...g, squad, coins: g.coins - price(p.id) };
  });

  const sell = (id) => setGame((g) => ({
    ...g, squad: g.squad.map((x) => (x === id ? null : x)), coins: g.coins + price(id),
  }));

  const play = () => {
    if (!complete || claimed) return;
    const prices = { ...game.prices };
    let bonus = 0;
    const games = event.results ?? Array.from({ length: event.games || 1 }, () => null);
    const rows = games.flatMap((real, n) => game.squad.map((id) => {
      const stats = real ? real[id] : simulate(byId[id]);
      if (!stats) return { n, id, absent: true };
      const r = score(stats);
      prices[id] = clamp((prices[id] ?? byId[id].price) + r.delta, 60, 450);
      bonus += r.coins;
      return { n, id, ...stats, ...r };
    }));
    const entry = { name: event.name, bonus, points: rows.reduce((t, r) => t + (r.points || 0), 0), rows };
    setGame({
      ...game,
      prices,
      coins: Math.max(0, game.coins + bonus),
      claimed: event.results ? [...game.claimed, event.id] : game.claimed,
      history: [entry, ...game.history].slice(0, 10),
    });
    setTab('results');
  };

  const reset = () => { if (window.confirm('Apagar o progresso e recomeçar?')) setGame(fresh()); };
  const btn = 'rounded px-4 py-2 font-bold disabled:opacity-30';

  return (
    <main className="mx-auto max-w-md p-4 pb-24">
      <header className="flex items-end justify-between border-b-4 border-amber-400 pb-2">
        <h1 className="text-2xl font-black italic">CS2 Fantasy</h1>
        <div className="text-right tabular-nums">
          <p className="text-2xl font-black text-amber-400">${game.coins}</p>
          <p className="text-xs text-slate-400">Elenco: ${squadValue}</p>
        </div>
      </header>

      <section className="my-3 grid grid-cols-5 gap-1">
        {SLOTS.map((r, i) => {
          const id = game.squad[i];
          return (
            <button key={i} onClick={() => (id ? sell(id) : (setRole(r), setTab('market')))}
              className={`h-20 rounded text-xs ${id ? 'bg-slate-700' : 'border border-dashed border-slate-600'}`}>
              <span className="block text-slate-400">{LABEL[r]}</span>
              <b className="block truncate px-1">{id ? byId[id]?.nick ?? id : '+'}</b>
              {id && <span className="text-red-400">vender</span>}
            </button>
          );
        })}
      </section>

      <select value={event.id} onChange={(e) => setEventId(e.target.value)} className="w-full rounded bg-slate-800 p-2">
        {data.events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
      </select>
      <button onClick={play} disabled={!complete || claimed} className={`${btn} mt-2 w-full bg-amber-400 text-slate-900`}>
        {claimed ? 'Rodada já pontuada' : complete ? 'Jogar rodada' : 'Complete os 5 jogadores'}
      </button>

      <nav className="my-3 flex gap-2">
        {[['market', 'Mercado'], ['results', 'Resultados']].map(([k, t]) => (
          <button key={k} onClick={() => setTab(k)} className={`${btn} flex-1 ${tab === k ? 'bg-slate-700' : ''}`}>{t}</button>
        ))}
      </nav>

      {tab === 'market' && (
        <>
          <div className="mb-2 flex gap-2">
            {Object.keys(LABEL).map((r) => (
              <button key={r} onClick={() => setRole(r)} className={`${btn} ${role === r ? 'text-amber-400 underline' : ''}`}>{LABEL[r]}</button>
            ))}
          </div>
          <ul className="divide-y divide-slate-700">
            {data.players.filter((p) => p.role === role).map((p) => {
              const owned = game.squad.includes(p.id);
              const open = SLOTS.some((r, i) => r === p.role && !game.squad[i]);
              const diff = price(p.id) - p.price;
              return (
                <li key={p.id} className="flex items-center gap-3 py-2">
                  <b className="flex-1">{p.nick}</b>
                  <span className="tabular-nums">
                    ${price(p.id)}
                    {diff !== 0 && <small className={diff > 0 ? 'text-green-400' : 'text-red-400'}> {diff > 0 ? '+' : ''}{diff}</small>}
                  </span>
                  <button onClick={() => (owned ? sell(p.id) : buy(p))} disabled={!owned && (!open || game.coins < price(p.id))}
                    className={`${btn} w-24 ${owned ? 'bg-red-500' : 'bg-green-600'}`}>{owned ? 'Vender' : 'Comprar'}</button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {tab === 'results' && (game.history.length === 0
        ? <p className="text-slate-400">Monte o time e jogue a primeira rodada.</p>
        : game.history.map((h, i) => (
          <article key={game.history.length - i} className="mb-4 rounded bg-slate-800 p-3">
            <h2 className="font-bold">{h.name}</h2>
            <p className={h.bonus >= 0 ? 'text-green-400' : 'text-red-400'}>
              {h.points.toFixed(1)} pontos, {h.bonus >= 0 ? '+' : ''}{h.bonus} moedas
            </p>
            {h.rows.map((r, j) => (
              <div key={j} className="mt-2 border-t border-slate-700 pt-1 text-xs">
                <b>J{r.n + 1} {byId[r.id]?.nick ?? r.id}</b>
                {r.absent ? <p>Não jogou</p> : (
                  <>
                    <p>Rating {r.rating.toFixed(2)} | K/D {r.kills}/{r.deaths} ({r.kd.toFixed(2)}) | ADR {r.adr.toFixed(0)} | KAST {r.kast.toFixed(0)}%</p>
                    <p>Clutch {r.clutches} | FK/FD {r.fk}/{r.fd} | Multi {r.multi} | Preço {r.delta >= 0 ? '+' : ''}{r.delta} | Moedas {r.coins >= 0 ? '+' : ''}{r.coins}</p>
                  </>
                )}
              </div>
            ))}
          </article>
        )))}

      <button onClick={reset} className="mt-6 text-sm text-slate-400 underline">Recomeçar jogo</button>
    </main>
  );
}
