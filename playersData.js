// "nick,função,rating estimado,país". Elencos e ratings são editáveis.
const R = {
  Vitality: 'apEX,IGL,0.93,FR;ZywOo,AWPer,1.34,FR;ropz,Lurker,1.16,EE;flameZ,Entry,1.12,IL;mezii,Rifler,1.04,GB',
  NAVI: 'Aleksib,IGL,0.91,FI;w0nderful,AWPer,1.10,UA;b1t,Rifler,1.09,UA;iM,Entry,1.06,RO;makazze,Rifler,1.10,XK',
  Spirit: 'magixx,IGL,0.98,RU;sh1ro,AWPer,1.19,RU;donk,Entry,1.38,RU;zont1x,Lurker,1.07,UA;tN1R,Rifler,1.05,BY',
  Falcons: 'karrigan,IGL,0.88,DK;m0NESY,AWPer,1.27,RU;NiKo,Rifler,1.18,BA;kyousuke,Entry,1.15,RU;TeSeS,Lurker,1.01,DK',
  FURIA: 'FalleN,IGL,0.95,BR;molodoy,AWPer,1.17,KZ;KSCERATO,Lurker,1.13,BR;yuurih,Rifler,1.10,BR;YEKINDAR,Entry,1.03,LV',
  MOUZ: 'PR,IGL,0.97,CZ;torzsi,AWPer,1.09,HU;Spinx,Lurker,1.09,IL;xertioN,Entry,1.08,IL;xelex,Rifler,1.05,FR',
  G2: 'huNter-,IGL,1.00,BA;r1nkle,AWPer,1.05,UA;HeavyGod,Rifler,1.08,IL;MATYS,Entry,1.07,SK;NertZ,Lurker,1.09,IL',
  FaZe: 'Twistzz,IGL,1.05,CA;JBOEN,AWPer,1.01,DE;frozen,Rifler,1.11,SK;jcobbb,Entry,1.01,PL;Neityu,Lurker,1.00,FR',
  Aurora: 'MAJ3R,IGL,0.94,TR;woxic,AWPer,1.04,TR;XANTARES,Rifler,1.12,TR;Wicadia,Entry,1.10,TR;soulfly,Lurker,1.00,TR',
  Outros: 's1mple,AWPer,1.15,UA;dev1ce,AWPer,1.08,DK;coldzera,Lurker,0.98,BR;biguzera,IGL,1.04,BR;EliGE,Entry,1.08,US;NAF,Lurker,1.02,CA;Brollan,Rifler,1.04,SE;broky,AWPer,1.03,LV;jL,Entry,1.05,LT;chopper,IGL,0.90,RU;siuhy,IGL,0.95,PL;Jimpphat,Lurker,1.04,FI',
};

export const PLAYERS = Object.entries(R).flatMap(([team, list]) => list.split(';').map((s) => {
  const [nick, role, rating, nationality] = s.split(',');
  const price = Math.min(380, Math.max(120, Math.round((120 + (rating - 0.9) * 560) / 5) * 5));
  return { id: nick.toLowerCase(), nick, team, role, price, avgRating: Number(rating), nationality };
}));
export const TEAMS = Object.keys(R).filter((t) => t !== 'Outros');
export const roster = (t) => PLAYERS.filter((p) => p.team === t);
