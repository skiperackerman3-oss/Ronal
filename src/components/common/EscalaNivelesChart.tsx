import React, { useState } from 'react';
import { BarChart3, Globe, Shield, Star, Users, Zap, Award, Sparkles } from 'lucide-react';

interface TierData {
  tier: number;
  name: string;
  category: string;
  examples: string;
  starRating: string;
  starterRating: string;
  subRating: string;
  teamAvgOvr: number;
  color: string;
  bgGradient: string;
  borderColor: string;
}

const LEAGUE_TIERS: TierData[] = [
  {
    tier: 1,
    name: 'Tier 1: Élite Mundial',
    category: 'Top 5 UEFA (España, Inglaterra, Alemania, Italia, Francia)',
    examples: 'Real Madrid (90), Man City (91), Bayern (89), FC Barcelona (88)',
    starRating: '90 – 95 OVR',
    starterRating: '84 – 89 OVR',
    subRating: '75 – 83 OVR',
    teamAvgOvr: 90,
    color: 'text-amber-400',
    bgGradient: 'from-amber-500/20 via-yellow-500/10 to-transparent',
    borderColor: 'border-amber-500/40',
  },
  {
    tier: 2,
    name: 'Tier 2: Alta Competición Continental',
    category: 'Norteamérica & Sudamérica Top (Liga MX, MLS, Brasil, River/Boca)',
    examples: 'Club América (82), Inter Miami (83), Flamengo (83), Boca Juniors (81)',
    starRating: '82 – 87 OVR',
    starterRating: '76 – 81 OVR',
    subRating: '68 – 75 OVR',
    teamAvgOvr: 80,
    color: 'text-emerald-400',
    bgGradient: 'from-emerald-500/20 via-teal-500/10 to-transparent',
    borderColor: 'border-emerald-500/40',
  },
  {
    tier: 3,
    name: 'Tier 3: Ligas Medianas Internacionales',
    category: 'Desarrollo Profesional (Argentina resto, Colombia, Chile, Canadá CPL)',
    examples: 'Talleres (73), Millonarios (72), Colo-Colo (73), Forge FC (70)',
    starRating: '74 – 78 OVR',
    starterRating: '68 – 73 OVR',
    subRating: '58 – 67 OVR',
    teamAvgOvr: 72,
    color: 'text-blue-400',
    bgGradient: 'from-blue-500/20 via-indigo-500/10 to-transparent',
    borderColor: 'border-blue-500/40',
  },
  {
    tier: 4,
    name: 'Tier 4: Élite de Centroamérica',
    category: 'Gigantes Regionales (Costa Rica Top & Honduras Top)',
    examples: 'Deportivo Saprissa (68), LD Alajuelense (67), CD Olimpia (67)',
    starRating: '68 – 72 OVR',
    starterRating: '61 – 67 OVR',
    subRating: '52 – 60 OVR',
    teamAvgOvr: 66,
    color: 'text-indigo-400',
    bgGradient: 'from-indigo-500/20 via-purple-500/10 to-transparent',
    borderColor: 'border-indigo-500/40',
  },
  {
    tier: 5,
    name: 'Tier 5: Centroamérica Media y Regular',
    category: 'Guatemala, El Salvador, Panamá, Nicaragua, Resto CR/HON',
    examples: 'Comunicaciones (58), Municipal (58), Alianza FC (57), Real Estelí (59)',
    starRating: '60 – 64 OVR',
    starterRating: '52 – 58 OVR',
    subRating: '45 – 51 OVR',
    teamAvgOvr: 58,
    color: 'text-orange-400',
    bgGradient: 'from-orange-500/20 via-amber-500/10 to-transparent',
    borderColor: 'border-orange-500/40',
  },
  {
    tier: 6,
    name: 'Tier 6: Semiprofesional & Ligas en Desarrollo',
    category: 'Belice Premier League, Ligas del Caribe & Ligas Menores',
    examples: 'Verdes FC (46), Port Layola (44), Belmopan Bandits (43)',
    starRating: '50 – 54 OVR',
    starterRating: '42 – 49 OVR',
    subRating: '38 – 42 OVR',
    teamAvgOvr: 46,
    color: 'text-slate-400',
    bgGradient: 'from-slate-500/20 via-stone-500/10 to-transparent',
    borderColor: 'border-slate-500/40',
  },
];

export const EscalaNivelesChart: React.FC = () => {
  const [selectedClubA, setSelectedClubA] = useState<number>(0); // Madrid (Tier 1)
  const [selectedClubB, setSelectedClubB] = useState<number>(4); // Guatemala (Tier 5)

  const clubA = LEAGUE_TIERS[selectedClubA];
  const clubB = LEAGUE_TIERS[selectedClubB];

  return (
    <div id="escala-niveles-container" className="space-y-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-stone-800 bg-gradient-to-r from-[#141420] via-[#1a1a2e] to-[#12121c] p-5 sm:p-6 shadow-xl">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 h-64 w-64 rounded-full bg-red-600/10 blur-3xl" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-red-500/30 bg-red-950/40 px-3 py-1 text-xs font-bold text-red-400 mb-2">
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Directiva Oficial de Medición de Nivel</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white uppercase tracking-wider flex items-center gap-2">
              Escala Mundial de Niveles (Ratings 40 – 95)
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-stone-400 max-w-2xl">
              Graficación visual de la jerarquía técnica de futbolistas y clubes por cada confederación y liga a nivel global.
            </p>
          </div>
          <div className="flex items-center gap-3 bg-[#0d0d14] p-3 rounded-xl border border-stone-800 self-start sm:self-auto">
            <Globe className="h-6 w-6 text-red-500 animate-pulse" />
            <div className="text-right">
              <span className="block text-[10px] text-stone-400 font-mono uppercase">Rango Global OVR</span>
              <span className="text-sm font-black text-emerald-400 font-mono">40 ➔ 95 OVR</span>
            </div>
          </div>
        </div>
      </div>

      {/* Visual Chart - Horizontal Bar Meters */}
      <div className="rounded-2xl border border-stone-800 bg-[#12121a] p-5 sm:p-6 shadow-lg">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-stone-800">
          <h3 className="text-sm font-black uppercase text-stone-200 tracking-wider flex items-center gap-2">
            <Award className="h-4 w-4 text-amber-400" />
            <span>Gráfica de Nivel Promedio por División (OVR)</span>
          </h3>
          <span className="text-[11px] font-mono text-stone-400">Escala 0 - 100</span>
        </div>

        <div className="space-y-4">
          {LEAGUE_TIERS.map((tierItem) => {
            const percentage = Math.min(100, Math.max(0, (tierItem.teamAvgOvr / 100) * 100));
            return (
              <div
                key={tierItem.tier}
                className={`relative overflow-hidden rounded-xl border ${tierItem.borderColor} bg-gradient-to-r ${tierItem.bgGradient} p-3 sm:p-4 transition-all hover:border-stone-600`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                  <div>
                    <span className={`text-xs font-black uppercase tracking-wide ${tierItem.color}`}>
                      {tierItem.name}
                    </span>
                    <p className="text-[11px] text-stone-300 font-medium mt-0.5">
                      {tierItem.category}
                    </p>
                    <p className="text-[10px] text-stone-400 font-mono mt-0.5">
                      {tierItem.examples}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 self-end sm:self-auto">
                    <div className="text-right">
                      <span className="block text-[10px] uppercase text-stone-400 font-mono">Estrella</span>
                      <span className="text-xs font-bold text-amber-300 font-mono">{tierItem.starRating}</span>
                    </div>
                    <div className="text-right border-l border-stone-700/60 pl-3">
                      <span className="block text-[10px] uppercase text-stone-400 font-mono">Promedio Club</span>
                      <span className={`text-sm font-black font-mono ${tierItem.color}`}>
                        {tierItem.teamAvgOvr} OVR
                      </span>
                    </div>
                  </div>
                </div>

                {/* Meter Bar */}
                <div className="relative h-3.5 w-full overflow-hidden rounded-full bg-stone-900/80 p-0.5 border border-stone-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-red-600 via-amber-500 to-emerald-400 transition-all duration-700 shadow-sm"
                    style={{ width: `${percentage}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive Level Comparator */}
      <div className="rounded-2xl border border-stone-800 bg-[#12121a] p-5 sm:p-6 shadow-lg">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-stone-800">
          <h3 className="text-sm font-black uppercase text-stone-200 tracking-wider flex items-center gap-2">
            <Zap className="h-4 w-4 text-red-500" />
            <span>Comparador de Nivel Directo (Ejemplo Madrid vs Guatemala)</span>
          </h3>
          <span className="text-xs text-stone-400 font-mono">Selecciona dos ligas</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          {/* Selector Club A */}
          <div className="rounded-xl border border-stone-800 bg-[#181824] p-3.5">
            <label className="block text-xs font-bold uppercase text-amber-400 mb-1.5 flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5" />
              <span>Región / Club A</span>
            </label>
            <select
              value={selectedClubA}
              onChange={(e) => setSelectedClubA(Number(e.target.value))}
              className="w-full rounded-lg border border-stone-700 bg-[#0d0d14] px-3 py-2 text-xs font-bold text-white focus:border-red-500 focus:outline-none"
            >
              {LEAGUE_TIERS.map((item, idx) => (
                <option key={item.tier} value={idx}>
                  {item.name} ({item.teamAvgOvr} OVR)
                </option>
              ))}
            </select>
          </div>

          {/* Selector Club B */}
          <div className="rounded-xl border border-stone-800 bg-[#181824] p-3.5">
            <label className="block text-xs font-bold uppercase text-indigo-400 mb-1.5 flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5" />
              <span>Región / Club B</span>
            </label>
            <select
              value={selectedClubB}
              onChange={(e) => setSelectedClubB(Number(e.target.value))}
              className="w-full rounded-lg border border-stone-700 bg-[#0d0d14] px-3 py-2 text-xs font-bold text-white focus:border-red-500 focus:outline-none"
            >
              {LEAGUE_TIERS.map((item, idx) => (
                <option key={item.tier} value={idx}>
                  {item.name} ({item.teamAvgOvr} OVR)
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Side-by-Side Comparison Matrix */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Card A */}
          <div className={`rounded-xl border ${clubA.borderColor} bg-gradient-to-b ${clubA.bgGradient} p-4`}>
            <div className="flex items-center justify-between mb-3 border-b border-stone-800/80 pb-2">
              <span className={`text-xs font-black uppercase ${clubA.color}`}>{clubA.name}</span>
              <span className="text-xl font-black font-mono text-white">{clubA.teamAvgOvr} OVR</span>
            </div>
            <ul className="space-y-2 text-xs font-medium text-stone-300">
              <li className="flex justify-between border-b border-stone-800/40 pb-1">
                <span className="text-stone-400">Jugador Estrella:</span>
                <span className="font-bold text-amber-300 font-mono">{clubA.starRating}</span>
              </li>
              <li className="flex justify-between border-b border-stone-800/40 pb-1">
                <span className="text-stone-400">Titular Habitual:</span>
                <span className="font-bold text-emerald-300 font-mono">{clubA.starterRating}</span>
              </li>
              <li className="flex justify-between">
                <span className="text-stone-400">Suplente / Cantera:</span>
                <span className="font-bold text-stone-300 font-mono">{clubA.subRating}</span>
              </li>
            </ul>
          </div>

          {/* Card B */}
          <div className={`rounded-xl border ${clubB.borderColor} bg-gradient-to-b ${clubB.bgGradient} p-4`}>
            <div className="flex items-center justify-between mb-3 border-b border-stone-800/80 pb-2">
              <span className={`text-xs font-black uppercase ${clubB.color}`}>{clubB.name}</span>
              <span className="text-xl font-black font-mono text-white">{clubB.teamAvgOvr} OVR</span>
            </div>
            <ul className="space-y-2 text-xs font-medium text-stone-300">
              <li className="flex justify-between border-b border-stone-800/40 pb-1">
                <span className="text-stone-400">Jugador Estrella:</span>
                <span className="font-bold text-amber-300 font-mono">{clubB.starRating}</span>
              </li>
              <li className="flex justify-between border-b border-stone-800/40 pb-1">
                <span className="text-stone-400">Titular Habitual:</span>
                <span className="font-bold text-emerald-300 font-mono">{clubB.starterRating}</span>
              </li>
              <li className="flex justify-between">
                <span className="text-stone-400">Suplente / Cantera:</span>
                <span className="font-bold text-stone-300 font-mono">{clubB.subRating}</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Difference Summary */}
        <div className="mt-4 rounded-xl border border-stone-800 bg-[#0c0c14] p-3 text-center">
          <span className="text-xs text-stone-400 font-mono">
            Diferencia Técnica Directa:{' '}
            <strong className="text-red-400 font-bold">
              {Math.abs(clubA.teamAvgOvr - clubB.teamAvgOvr)} Puntos OVR
            </strong>{' '}
            entre {clubA.name.split(':')[1]} y {clubB.name.split(':')[1]}
          </span>
        </div>
      </div>
    </div>
  );
};
