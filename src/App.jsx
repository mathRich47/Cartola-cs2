import { useEffect, useState } from 'react';
import { PLAYERS, TEAMS, roster } from './data/playersData.js';
import { MAPS, simulate, quick, evaluate, settle } from './engine.js';
import localMatches from './data/matches.json';

const KEY = 'cs2f-save-v2';
const SLOTS = ['IGL', 'AWPer', 'Rifle', 'Rifle', 'Rifle'];
const BOTS = TEAMS.slice(0, 7);
const byId = Object.fromEntries(PLAYERS.map((p) => [p.id, p]));
const fits = (slot, role) => (slot === 'Rifle' ? role !== 'IGL' && role !== 'AWPer' : slot === role);
const sign = (v) => (v > 0 ? '+' : v < 0 ? '-' : '') + '$' + Math.abs(v);
const tone = (v) => (v >= 0 ? 'text-green-400' : 'text-red-400');
const sum = (list, f) => list.reduce((t, x) => t + f(x), 0);
const fresh = () => ({
  team: null, coins: 1300, squad: [null, null, null, null, null], bench: null, captain: null, prices: {}, pending: null, last: null, entries: {}, seen: [], custom: [], results: {},
  league: BOTS.map((name) => ({ name: name + ' Bots', from: name, points: 0, worth: sum(roster(name), (p) => p.price) })), points: 0,
});
const load = () => {
  try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return fresh(); }
};
const btn = 'rounded px-3 py-2 font-bold disabled:opacity-30';
const field = 'w-full rounded bg-slate-800 p-2';

function Setup({ team, onSave }) {
  const [t, setT] = useState(team ?? { name: '', tag: '', color: '#f59e0b', badge: '🛡️' });
  return (
    <main className="mx-auto max-w-md space-y-3 p-4">
      <h1 className="text-2xl font-black">Crie seu time</h1>
      <input className={field} placeholder="Nome do time" maxLength={20} value={t.name} onChange={(e) => setT({ ...t, name: e.target.value })} />
      <input className={field} placeholder="Tag (ex: BRZ)" maxLength={4} value={t.tag} onChange={(e) => setT({ ...t, tag: e.target.value.toUpperCase() })} />
      <div className="flex justify-between text-3xl">
        {['🛡️', '🐺', '🦅', '🔥', '💀', '🐍'].map((b) => (
          <button key={b} onClick={() => setT({ ...t, badge: b })} className="rounded p-2" style={{ background: t.badge === b ? t.color : 'transparent' }}>{b}</button>
        ))}
      </div>
      <label className="flex items-center justify-between">Cor da equipe <input type="color" value={t.color} onChange={(e) => setT({ ...t, color: e.target.value })} /></label>
      <button disabled={!t.name.trim() || !t.tag.trim()} onClick={() => onSave(t)} className={`${btn} w-full bg-amber-400 text-slate-900`}>Salvar time</button>
    </main>
  );
}

function Live({ match, team, onEnd }) {
  const [i, setI] = useState(0);
  const last = match.log.length - 1;
  useEffect(() => {
    if (i >= last) return undefined;
    const t = setTimeout(() => setI(i + 1), 1100);
    return () => clearTimeout(t);
  }, [i, last]);
  const r = match.log[i];
  return (
    <main className="mx-auto max-w-md p-4">
      <p className="text-center text-slate-400">{r.map}, round {r.n} (mapas {r.wins.join(' x ')})</p>
      <div className="flex items-center justify-between text-center">
        <b className="w-1/3" style={{ color: team.color }}>{team.badge} [{team.tag}]</b>
        <b className="text-4xl tabular-nums">{r.score.join(' x ')}</b>
        <b className="w-1/3">{match.opp}</b>
      </div>
      <div className="flex justify-between text-xs text-slate-400"><span>Compra: {r.buys[0]}</span><span>Compra: {r.buys[1]}</span></div>
      <ul className="my-3 h-56 overflow-auto rounded bg-slate-950 p-2 text-sm">
        {r.kills.map((k, j) => (
          <li key={j} className={`flex ${k.side ? 'justify-end' : ''} gap-2`}>
            <b style={{ color: k.side ? '#cbd5e1' : team.color }}>{k.k}</b>
            <span>{k.awp ? '🔭 AWP' : '🔫'}{k.hs && ' 🎯 HS'}</span>
            <span className="text-slate-400">{k.v}</span>
          </li>
        ))}
      </ul>
      {match.table[0].map((p, j) => (
        <div key={p.id} className="flex items-center gap-2 text-sm">
          <span className="w-24 truncate">{p.nick}</span>
          <div className="h-2 flex-1 bg-slate-700">
            <div className={`h-2 ${r.ratings[j] >= 1 ? 'bg-green-500' : 'bg-red-500'}`} style={{ width: `${Math.min(100, r.ratings[j] * 50)}%` }} />
          </div>
          <span className="w-10 tabular-nums">{r.ratings[j].toFixed(2)}</span>
        </div>
      ))}
      <button onClick={() => (i < last ? setI(last) : onEnd())} className={`${btn} mt-4 w-full bg-amber-400 text-slate-900`}>{i < last ? 'Pular para o final' : 'Ver scoreboard'}</button>
    </main>
  );
}

function Scoreboard({ m }) {
  const rows = (list, mine) => (
    <table className="mb-3 w-full whitespace-nowrap text-right text-xs tabular-nums">
      <thead className="text-slate-400">
        <tr><th className="text-left">{mine ? 'Seu time' : m.opp}</th><th>K-D</th><th>ADR</th><th>KAST</th><th>Rating*</th>{mine && <><th>Preço</th><th>Moedas</th></>}</tr>
      </thead>
      <tbody>
        {list.map((p) => (
          <tr key={p.id} className="border-t border-slate-700">
            <td className="py-1 text-left">{p.nick}{p.cap && ' ⭐'}{p.sub && ' 🔁'}</td>
            <td>{p.k}-{p.d}</td><td>{p.adr.toFixed(0)}</td><td>{p.kast.toFixed(0)}%</td><td className={tone(p.rating - 1)}>{p.rating.toFixed(2)}</td>
            {mine && <><td className={tone(p.delta)}>{sign(p.delta)}</td><td className={tone(p.coins)}>{sign(p.coins)}</td></>}
          </tr>
        ))}
      </tbody>
    </table>
  );
  return (
    <section>
      <h2 className="font-bold">{m.title ?? `${m.wins[0] > m.wins[1] ? 'Vitória' : 'Derrota'} contra ${m.opp}`}</h2>
      <p className="text-sm text-slate-400">{m.results.map((r) => `${r.map} ${r.score.join('x')}`).join(', ')}</p>
      <p className={`my-1 font-bold ${tone(m.net)}`}>Resultado líquido: {sign(m.net)} (caixa {sign(m.cash)}, mercado {sign(m.market)}), {m.points.toFixed(1)} pontos</p>
      <div className="overflow-x-auto">{rows(m.mine, true)}{m.table[1].length > 0 && rows(m.table[1], false)}</div>
      <p className="text-xs text-slate-400">⭐ capitão (2x), 🔁 reserva de luxo. *Rating estimado, não é a fórmula oficial da HLTV.</p>
    </section>
  );
}

export default function App() {
  const [g, setG] = useState(load);
  const [tab, setTab] = useState('market');
  const [editing, setEditing] = useState(false);
  const [role, setRole] = useState('Todos');
  const [opp, setOpp] = useState('NAVI');
  const [bo, setBo] = useState(1);
  const [map, setMap] = useState('Mirage');
  const [mdata, setMdata] = useState(localMatches.matches);
  const [edit, setEdit] = useState(null);
  const [txt, setTxt] = useState('');
  const [mp, setMp] = useState(1);
  const [err, setErr] = useState('');
  const [nm, setNm] = useState({ event: 'Meu campeonato', team1: TEAMS[0], team2: TEAMS[1], start: '', bo: 3 });

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(g)); } catch { /* sem armazenamento */ }
  }, [g]);

  // Busca o matches.json atualizado no GitHub (sem gerar APK novo) e acerta partidas encerradas.
  useEffect(() => {
    const url = import.meta.env.VITE_DATA_URL;
    if (!url) return;
    fetch(url, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : Promise.reject())).then((j) => {
      if (Array.isArray(j.matches)) setMdata(j.matches);
    }).catch(() => {});
  }, []);
  const merge = (p, list) => [...list, ...p.custom].map((m) => (p.results[m.id] ? { ...m, ...p.results[m.id] } : m));
  useEffect(() => { setG((p) => settle(p, merge(p, mdata))); }, [mdata, g.results]);

  const price = (id) => g.prices[id] ?? byId[id].price;
  const owned = [...g.squad, g.bench].filter(Boolean);
  const worth = g.coins + sum(owned, price);
  const full = g.squad.every(Boolean);
  const benchOk = !g.bench || (full && g.squad.every((id) => price(g.bench) <= price(id)));
  const ready = full && g.squad.includes(g.captain) && benchOk;

  const sell = (id) => setG({
    ...g, coins: g.coins + price(id), squad: g.squad.map((x) => (x === id ? null : x)),
    bench: g.bench === id ? null : g.bench, captain: g.captain === id ? null : g.captain,
  });
  const slotFor = (p) => SLOTS.findIndex((s, i) => !g.squad[i] && fits(s, p.role));
  const buy = (p, toBench) => {
    const squad = [...g.squad];
    if (!toBench) squad[slotFor(p)] = p.id;
    setG({ ...g, squad, bench: toBench ? p.id : g.bench, coins: g.coins - price(p.id), captain: g.captain ?? (toBench ? null : p.id) });
  };

  const matches = merge(g, mdata);
  const saveStats = (m) => {
    const stats = {};
    const bad = [];
    txt.split('\n').map((l) => l.trim().replace(/,/g, '.')).filter(Boolean).forEach((l) => {
      const [nick, ...v] = l.split(/[\s;]+/);
      const n = v.map(Number);
      if (!byId[nick.toLowerCase()] || n.length < 3 || n.some((x) => !Number.isFinite(x))) bad.push(nick);
      else stats[nick] = { rating: n[0], k: n[1], d: n[2], adr: n[3], kast: n[4], clutch: n[5], fk: n[6], fd: n[7], multi: n[8] };
    });
    if (bad.length || !Object.keys(stats).length) { setErr(`Linha inválida: ${bad.join(', ') || 'texto vazio'}`); return; }
    if (!window.confirm('Aplicar estas stats? Não dá para desfazer.')) return;
    setG({ ...g, results: { ...g.results, [m.id]: { stats, maps: mp } } });
    setEdit(null);
  };
  const addMatch = () => {
    if (!nm.start || nm.team1 === nm.team2) return;
    setG({ ...g, custom: [...g.custom, { id: `c${Date.now()}`, event: nm.event, bo: Number(nm.bo), team1: nm.team1, team2: nm.team2, start: new Date(nm.start).toISOString(), stats: null }] });
  };
  const enter = (id) => setG({ ...g, entries: { ...g.entries, [id]: { squad: [...g.squad], bench: g.bench, captain: g.captain } } });

  const play = () => {
    const maps = [map, ...Object.keys(MAPS).filter((m) => m !== map)].slice(0, bo);
    const sim = simulate(g.squad.map((id) => byId[id]), roster(opp), maps);
    const n = sim.results.length;
    const mine = [...sim.table[0]];
    if (g.bench) {
      const worst = mine.reduce((a, b) => (b.rating < a.rating ? b : a));
      const res = quick(byId[g.bench], sim.rounds);
      if (worst.rating < 0.75 && res.rating > worst.rating) mine[mine.indexOf(worst)] = { ...res, sub: true };
    }
    const prices = { ...g.prices };
    const rows = mine.map((p) => {
      const e = evaluate(p, price(p.id), n);
      const x = p.id === g.captain ? 2 : 1;
      prices[p.id] = price(p.id) + e.delta;
      return { ...p, cap: x === 2, delta: e.delta, coins: e.coins * x, points: e.points * x };
    });
    const cash = Math.max(-g.coins, sum(rows, (p) => p.coins));
    const market = sum(rows, (p) => p.delta);
    const points = sum(rows, (p) => p.points);
    const league = g.league.map((b) => {
      const perf = roster(b.from).map((p) => evaluate(quick(p, sim.rounds), p.price, n));
      return { ...b, points: b.points + sum(perf, (e) => e.points) + Math.max(...perf.map((e) => e.points)), worth: b.worth + sum(perf, (e) => e.delta + e.coins) };
    });
    const match = { ...sim, opp, mine: rows, cash, market, net: cash + market, points };
    setG({ ...g, pending: { match, after: { prices, coins: g.coins + cash, points: g.points + points, league } } });
  };

  if (!g.team || editing) return <Setup team={g.team} onSave={(team) => { setG({ ...g, team }); setEditing(false); }} />;
  if (g.pending) {
    return <Live match={g.pending.match} team={g.team} onEnd={() => {
      const { log, ...last } = g.pending.match;
      setG({ ...g, ...g.pending.after, last, pending: null });
      setTab('score');
    }} />;
  }

  const table = [...g.league, { name: `${g.team.badge} ${g.team.name}`, points: g.points, worth, me: true }]
    .sort((a, b) => b.points - a.points || b.worth - a.worth);

  return (
    <main className="mx-auto max-w-md p-4 pb-16">
      <header className="flex justify-between border-b-4 pb-2" style={{ borderColor: g.team.color }}>
        <button onClick={() => setEditing(true)} className="text-left text-lg font-black">{g.team.badge} [{g.team.tag}] {g.team.name}</button>
        <div className="text-right text-sm tabular-nums">
          <p>Patrimônio <b>${worth}</b></p>
          <p>Caixa <b className="text-amber-400">${g.coins}</b></p>
        </div>
      </header>

      <section className="my-3 grid grid-cols-3 gap-1 text-xs">
        {[...SLOTS, 'Reserva'].map((s, i) => {
          const id = i < 5 ? g.squad[i] : g.bench;
          return (
            <div key={i} className="rounded bg-slate-800 p-2 text-center">
              <p className="text-slate-400">{s}</p>
              <b className="block truncate text-sm">{id ? byId[id].nick : 'vago'}</b>
              {id && (
                <div className="flex justify-around pt-1">
                  {i < 5 && <button onClick={() => setG({ ...g, captain: id })} className={g.captain === id ? '' : 'opacity-30'} aria-label="Capitão">⭐</button>}
                  <button onClick={() => sell(id)} className="text-red-400">vender</button>
                </div>
              )}
            </div>
          );
        })}
      </section>
      {!benchOk && <p className="text-sm text-red-400">O reserva precisa custar no máximo o preço do titular mais barato.</p>}

      <nav className="my-2 flex">
        {[['market', 'Mercado'], ['match', 'Partida'], ['score', 'Scoreboard'], ['real', 'Real'], ['league', 'Liga']].map(([k, t]) => (
          <button key={k} onClick={() => setTab(k)} className={`${btn} flex-1 text-xs ${tab === k ? 'bg-slate-700' : ''}`}>{t}</button>
        ))}
      </nav>

      {tab === 'market' && (
        <>
          <select className={field} value={role} onChange={(e) => setRole(e.target.value)}>
            {['Todos', 'IGL', 'AWPer', 'Rifler', 'Entry', 'Lurker'].map((r) => <option key={r}>{r}</option>)}
          </select>
          {PLAYERS.filter((p) => role === 'Todos' || p.role === role).sort((a, b) => price(b.id) - price(a.id)).map((p) => {
            const has = owned.includes(p.id);
            const poor = g.coins < price(p.id);
            return (
              <div key={p.id} className="flex items-center gap-2 border-b border-slate-700 py-2 text-sm">
                <div className="flex-1">
                  <b>{p.nick}</b>
                  <p className="text-xs text-slate-400">{p.team}, {p.role}, {p.nationality}, {p.avgRating.toFixed(2)}</p>
                </div>
                <span className="tabular-nums">${price(p.id)}</span>
                {has ? <button onClick={() => sell(p.id)} className={`${btn} bg-red-500`}>Vender</button> : (
                  <>
                    <button disabled={poor || slotFor(p) < 0} onClick={() => buy(p)} className={`${btn} bg-green-600`}>Titular</button>
                    <button disabled={poor || Boolean(g.bench)} onClick={() => buy(p, true)} className={`${btn} bg-slate-600`}>Reserva</button>
                  </>
                )}
              </div>
            );
          })}
        </>
      )}

      {tab === 'match' && (
        <div className="space-y-2">
          <select className={field} value={opp} onChange={(e) => setOpp(e.target.value)}>{TEAMS.map((t) => <option key={t}>{t}</option>)}</select>
          <p className="text-sm text-slate-400">{roster(opp).map((p) => p.nick).join(', ')}</p>
          <select className={field} value={bo} onChange={(e) => setBo(Number(e.target.value))}><option value={1}>MD1</option><option value={3}>MD3</option></select>
          <select className={field} value={map} onChange={(e) => setMap(e.target.value)}>{Object.keys(MAPS).map((m) => <option key={m}>{m}</option>)}</select>
          <button disabled={!ready} onClick={play} className={`${btn} w-full bg-amber-400 text-slate-900`}>{ready ? 'Começar partida' : 'Escale 5 titulares e um capitão'}</button>
        </div>
      )}

      {tab === 'score' && (g.last ? <Scoreboard m={g.last} /> : <p className="text-slate-400">Jogue uma partida para ver o scoreboard.</p>)}

      {tab === 'real' && (
        <div className="space-y-2">
          <p className="text-xs text-slate-400">Inscreva a escalação antes do início. Só pontuam seus jogadores que entram em quadra na partida. As stats saem após o jogo, quando o matches.json é atualizado.</p>
          {[...matches].sort((a, b) => new Date(a.start) - new Date(b.start)).map((m) => {
            const en = g.entries[m.id];
            const open = Date.now() < new Date(m.start);
            const done = g.seen.includes(m.id);
            const playing = g.squad.filter((id) => id && [m.team1, m.team2].includes(byId[id].team));
            return (
              <div key={m.id} className="rounded bg-slate-800 p-3 text-sm">
                <p className="text-xs text-slate-400">{m.event}, MD{m.bo}</p>
                <b>{m.team1} x {m.team2}{m.score && ` (${m.score.join('x')})`}</b>
                <p className="text-xs">{new Date(m.start).toLocaleString('pt-BR')}: {done ? 'Encerrada' : open ? 'Escalação aberta' : 'Travada, aguardando stats'}</p>
                {open && <p className="text-xs text-slate-400">Seus jogadores nela: {playing.map((id) => byId[id].nick).join(', ') || 'nenhum'}</p>}
                {open && <button disabled={!ready} onClick={() => enter(m.id)} className={`${btn} mt-2 w-full bg-amber-400 text-slate-900`}>{en ? 'Atualizar escalação inscrita ✓' : ready ? 'Inscrever escalação' : 'Escale 5 titulares e um capitão'}</button>}
                {!open && en && !done && <p className="mt-1 text-amber-400">Escalação inscrita ✓</p>}
                {done && en?.result && <button onClick={() => { setG({ ...g, last: en.result }); setTab('score'); }} className={`${btn} mt-2 w-full bg-slate-600`}>Ver resultado ({sign(en.result.net)})</button>}
                {done && !en && <p className="mt-1 text-slate-400">Você não inscreveu escalação.</p>}
                {!open && !done && (edit === m.id ? (
                  <div className="mt-2 space-y-2">
                    <textarea rows={6} value={txt} onChange={(e) => setTxt(e.target.value)} className={`${field} font-mono text-xs`}
                      placeholder={'Uma linha por jogador:\nnick rating k d [adr kast clutch fk fd multi]\nZywOo 1.31 38 24 85 77 1 4 2 3'} />
                    <label className="flex items-center gap-2 text-xs">Mapas jogados <input type="number" min={1} max={5} value={mp} onChange={(e) => setMp(Number(e.target.value) || 1)} className="w-16 rounded bg-slate-900 p-1" /></label>
                    {err && <p className="text-xs text-red-400">{err}</p>}
                    <button onClick={() => saveStats(m)} className={`${btn} w-full bg-green-600`}>Aplicar stats</button>
                  </div>
                ) : <button onClick={() => { setEdit(m.id); setTxt(''); setMp(m.bo); setErr(''); }} className={`${btn} mt-2 w-full bg-slate-600`}>Lançar stats</button>)}
              </div>
            );
          })}
          <div className="space-y-2 rounded border border-dashed border-slate-600 p-3 text-sm">
            <b>Adicionar partida</b>
            <input className={field} value={nm.event} onChange={(e) => setNm({ ...nm, event: e.target.value })} />
            <div className="flex gap-2">
              <select className={field} value={nm.team1} onChange={(e) => setNm({ ...nm, team1: e.target.value })}>{TEAMS.map((t) => <option key={t}>{t}</option>)}</select>
              <select className={field} value={nm.team2} onChange={(e) => setNm({ ...nm, team2: e.target.value })}>{TEAMS.map((t) => <option key={t}>{t}</option>)}</select>
            </div>
            <div className="flex gap-2">
              <input type="datetime-local" className={field} value={nm.start} onChange={(e) => setNm({ ...nm, start: e.target.value })} />
              <select className={field} value={nm.bo} onChange={(e) => setNm({ ...nm, bo: e.target.value })}><option value={1}>MD1</option><option value={3}>MD3</option></select>
            </div>
            <button disabled={!nm.start || nm.team1 === nm.team2} onClick={addMatch} className={`${btn} w-full bg-slate-600`}>Adicionar</button>
          </div>
        </div>
      )}

      {tab === 'league' && (
        <table className="w-full text-sm tabular-nums">
          <thead className="text-slate-400"><tr><th>#</th><th className="text-left">Time</th><th className="text-right">Pontos</th><th className="text-right">Patrimônio</th></tr></thead>
          <tbody>
            {table.map((t, i) => (
              <tr key={t.name} className={`border-t border-slate-700 ${t.me ? 'bg-slate-700 font-bold' : ''}`}>
                <td className="py-2 text-center">{i + 1}</td><td>{t.name}</td><td className="text-right">{t.points.toFixed(1)}</td><td className="text-right">${t.worth}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <button onClick={() => window.confirm('Apagar todo o progresso?') && setG(fresh())} className="mt-6 text-sm text-slate-400 underline">Recomeçar jogo</button>
    </main>
  );
}
