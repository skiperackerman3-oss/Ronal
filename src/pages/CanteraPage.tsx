import React, { useState, useEffect } from 'react';
import { useNavigation } from '../context/NavigationContext';
import { 
  Sprout, 
  Sparkles, 
  Users, 
  Dumbbell, 
  Search, 
  CheckCircle2, 
  ChevronRight, 
  Shield, 
  TrendingUp, 
  Flame, 
  Award, 
  AlertCircle, 
  Trash2, 
  Star,
  Activity,
  Zap,
  ArrowRight
} from 'lucide-react';
import { 
  YouthProspect, 
  YouthFocus, 
  getClubYouthAcademy, 
  promoteYouthProspect, 
  dismissYouthProspect, 
  updateProspectTrainingFocus, 
  scoutNewGenerationTrial,
  trainYouthAcademyRound 
} from '../utils/canteraService';
import { getClubFacilityData } from '../utils/clubService';

export const CanteraPage: React.FC = () => {
  const { selectedClub, viewingClub, setActiveScreen, deductFromTreasury } = useNavigation();
  const club = viewingClub || selectedClub;
  const leagueId = club.leagueId;

  const [prospects, setProspects] = useState<YouthProspect[]>([]);
  const [selectedPosFilter, setSelectedPosFilter] = useState<'ALL' | 'POR' | 'DEF' | 'MED' | 'DEL'>('ALL');
  const [selectedProspect, setSelectedProspect] = useState<YouthProspect | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isTraining, setIsTraining] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  useEffect(() => {
    const loaded = getClubYouthAcademy(club);
    setProspects(loaded);
    if (loaded.length > 0 && !selectedProspect) {
      setSelectedProspect(loaded[0]);
    }
  }, [club]);

  const facData = getClubFacilityData(club);
  const trainingFacLevel = facData.facilities.level || 1;

  const filteredProspects = prospects.filter(p => {
    if (selectedPosFilter === 'ALL') return true;
    return p.position === selectedPosFilter;
  });

  const handlePromote = (p: YouthProspect) => {
    const result = promoteYouthProspect(club, p.id);
    if (result.success) {
      const updated = prospects.filter(item => item.id !== p.id);
      setProspects(updated);
      setSelectedProspect(updated[0] || null);
      showToast(result.message);
    } else {
      showToast(result.message);
    }
  };

  const handleDismiss = (p: YouthProspect) => {
    if (window.confirm(`¿Estás seguro de liberar de la cantera a ${p.name}? Esta acción abrirá un cupo pero es irreversible.`)) {
      const updated = dismissYouthProspect(club.id, p.id);
      setProspects(updated);
      if (selectedProspect?.id === p.id) {
        setSelectedProspect(updated[0] || null);
      }
      showToast(`${p.name} ha sido liberado de la academia.`);
    }
  };

  const handleFocusChange = (pId: string, focus: YouthFocus) => {
    const updated = updateProspectTrainingFocus(club.id, pId, focus);
    setProspects(updated);
    if (selectedProspect?.id === pId) {
      setSelectedProspect(updated.find(x => x.id === pId) || null);
    }
  };

  const handleTrainSession = () => {
    setIsTraining(true);
    setTimeout(() => {
      const updated = trainYouthAcademyRound(club);
      setProspects(updated);
      if (selectedProspect) {
        setSelectedProspect(updated.find(x => x.id === selectedProspect.id) || null);
      }
      setIsTraining(false);
      showToast('¡Sesión de entrenamiento juvenil completada! Los canteranos han ganado experiencia de desarrollo.');
    }, 600);
  };

  const handleScoutTrial = () => {
    if (prospects.length >= 6) {
      showToast('La cantera está al máximo de su capacidad (6 cupos). Libera o promueve un jugador para otear nuevos talentos.');
      return;
    }

    const scoutingCostUSD = 15000;
    const ok = deductFromTreasury(scoutingCostUSD, `Jornada de captación y visorías de cantera`);
    if (!ok) {
      showToast('Fondos insuficientes en tesorería para organizar la jornada de visorías.');
      return;
    }

    const result = scoutNewGenerationTrial(club);
    setProspects(result.updatedAcademy);
    showToast(`¡Jornada de captación exitosa! Se han incorporado ${result.newCount} nuevas promesas a la academia.`);
  };

  // Positional badge color helper
  const getPosBadgeColor = (pos: string) => {
    switch (pos) {
      case 'POR': return 'bg-amber-950/80 text-amber-300 border-amber-800/80';
      case 'DEF': return 'bg-blue-950/80 text-blue-300 border-blue-800/80';
      case 'MED': return 'bg-emerald-950/80 text-emerald-300 border-emerald-800/80';
      case 'DEL': return 'bg-red-950/80 text-red-300 border-red-800/80';
      default: return 'bg-stone-800 text-stone-300 border-stone-700';
    }
  };

  return (
    <div className="space-y-5 text-white animate-fadeIn pb-12">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed right-4 sm:right-6 z-50 rounded-2xl bg-emerald-600 px-5 py-3.5 text-white font-bold shadow-2xl border border-emerald-400 flex items-center gap-3 animate-bounce" style={{ bottom: 'calc(1.5rem + var(--safe-area-bottom))' }}>
          <CheckCircle2 className="h-5 w-5" />
          <span className="text-sm">{toastMessage}</span>
        </div>
      )}

      {/* Hero Banner */}
      <div className="relative rounded-3xl overflow-hidden border border-stone-800 bg-[#12121c] shadow-2xl">
        <div className="h-44 sm:h-52 w-full relative overflow-hidden bg-stone-950">
          <img
            src="/cantera/campus.jpg"
            loading="lazy"
            decoding="async"
            alt="Campus de Cantera"
            className="w-full h-full object-cover opacity-60 transition-transform duration-700 hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0e0e16] via-[#0e0e16]/60 to-transparent"></div>
          
          <div className="absolute bottom-4 left-4 right-4 sm:bottom-6 sm:left-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-emerald-600/90 text-white font-black text-[10px] uppercase tracking-wider shadow">
                  Academia Juvenil Sub-19
                </span>
                <span className="text-xs text-stone-300 font-bold flex items-center gap-1">
                  <span>{club.countryFlag}</span>
                  <span>{club.name}</span>
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center gap-2">
                <span>Cantera & Fuerzas Básicas</span>
                <Sprout className="h-6 w-6 text-emerald-400" />
              </h1>
              <p className="text-xs text-stone-300 max-w-xl">
                Desarrollo formativo de jóvenes promesas. El nivel de tus <strong className="text-white">Campos de Entrenamiento (Nivel {trainingFacLevel})</strong> impulsa la calidad del scouting y el potencial de los futbolistas generados.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleTrainSession}
                disabled={isTraining}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-black text-xs shadow-lg transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Dumbbell className={`h-4 w-4 ${isTraining ? 'animate-spin' : ''}`} />
                <span>{isTraining ? 'Entrenando...' : 'Entrenar Academia'}</span>
              </button>

              <button
                onClick={handleScoutTrial}
                className="px-4 py-2.5 rounded-xl bg-[#1e293b] hover:bg-[#334155] border border-blue-500/40 text-blue-200 font-bold text-xs shadow transition-all active:scale-95 flex items-center gap-2 cursor-pointer"
              >
                <Search className="h-4 w-4 text-blue-400" />
                <span>Captar Talentos</span>
              </button>
            </div>
          </div>
        </div>

        {/* Quick stats ribbon */}
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-stone-800 bg-[#151522] border-t border-stone-800 p-3 sm:p-4 text-center">
          <div className="p-2">
            <span className="text-[11px] text-stone-400 font-medium block">Capacidad Academia</span>
            <span className="text-lg font-black text-white">{prospects.length} <span className="text-xs text-stone-500 font-normal">/ 6 cupos</span></span>
          </div>
          <div className="p-2">
            <span className="text-[11px] text-stone-400 font-medium block">Campos de Entrenamiento</span>
            <span className="text-lg font-black text-emerald-400">Nivel {trainingFacLevel} <span className="text-xs text-stone-400 font-normal">/ 5</span></span>
          </div>
          <div className="p-2">
            <span className="text-[11px] text-stone-400 font-medium block">Potencial Promedio</span>
            <span className="text-lg font-black text-amber-400">
              {prospects.length > 0 ? Math.round(prospects.reduce((acc, p) => acc + p.potentialRating, 0) / prospects.length) : 0} OVR
            </span>
          </div>
          <div className="p-2">
            <span className="text-[11px] text-stone-400 font-medium block">Instalaciones</span>
            <button
              onClick={() => setActiveScreen('estadio')}
              className="inline-flex items-center gap-1 text-xs font-bold text-blue-400 hover:text-blue-300 underline cursor-pointer mt-1"
            >
              <span>Mejorar campos ⚽</span>
              <ChevronRight className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        
        {/* Left Column: Filter and Prospects List */}
        <div className="lg:col-span-7 space-y-3.5">
          {/* Position Filter Tabs */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#151522] border border-stone-800 overflow-x-auto no-scrollbar">
            {(['ALL', 'POR', 'DEF', 'MED', 'DEL'] as const).map(pos => (
              <button
                key={pos}
                onClick={() => setSelectedPosFilter(pos)}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  selectedPosFilter === pos
                    ? 'bg-emerald-600 text-white shadow'
                    : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
                }`}
              >
                {pos === 'ALL' ? 'Todos' : pos === 'POR' ? 'Porteros' : pos === 'DEF' ? 'Defensas' : pos === 'MED' ? 'Medios' : 'Delanteros'}
              </button>
            ))}
          </div>

          {/* Prospects Grid */}
          {filteredProspects.length === 0 ? (
            <div className="rounded-2xl border border-stone-800 bg-[#12121c] p-8 text-center space-y-3">
              <Sprout className="h-12 w-12 text-stone-600 mx-auto" />
              <p className="text-stone-400 text-sm">No hay jugadores en esta posición en la cantera.</p>
              <button
                onClick={handleScoutTrial}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow"
              >
                Organizar captación de talentos
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredProspects.map(p => {
                const isSelected = selectedProspect?.id === p.id;
                return (
                  <div
                    key={p.id}
                    onClick={() => setSelectedProspect(p)}
                    className={`rounded-2xl border p-4 transition-all cursor-pointer flex flex-col justify-between space-y-3 ${
                      isSelected
                        ? 'bg-gradient-to-b from-[#182a20] to-[#121c16] border-emerald-500/80 ring-2 ring-emerald-500/30 shadow-xl'
                        : 'bg-[#141420] border-stone-800 hover:border-stone-700 hover:bg-[#181826]'
                    }`}
                  >
                    <div>
                      {/* Header row */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{p.flag}</span>
                          <div>
                            <h3 className="font-black text-white text-sm leading-snug">{p.name}</h3>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-black border ${getPosBadgeColor(p.position)}`}>
                                {p.position}
                              </span>
                              <span className="text-[11px] text-stone-400 font-semibold">{p.age} años</span>
                            </div>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="text-[10px] text-stone-400 block font-medium">Media</span>
                          <span className="text-base font-black text-emerald-400">{p.currentRating}</span>
                        </div>
                      </div>

                      {/* Potential and stars */}
                      <div className="mt-3 bg-stone-900/80 rounded-xl p-2.5 border border-stone-800/80 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-stone-400 text-[11px]">Potencial estimado:</span>
                          <div className="flex items-center gap-1 font-bold text-amber-400">
                            <span>{p.potentialRange[0]} - {p.potentialRange[1]}</span>
                            <div className="flex text-amber-400">
                              {Array.from({ length: p.potentialStars }).map((_, i) => (
                                <Star key={i} className="h-3 w-3 fill-amber-400" />
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Progress Bar */}
                        <div className="w-full bg-stone-950 rounded-full h-1.5 overflow-hidden">
                          <div
                            className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-500"
                            style={{ width: `${p.progressPct}%` }}
                          ></div>
                        </div>
                      </div>
                    </div>

                    {/* Footer buttons */}
                    <div className="pt-2 border-t border-stone-800/80 flex items-center justify-between gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePromote(p);
                        }}
                        className="flex-1 py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1"
                      >
                        <span>Subir al 1º Equipo</span>
                        <ChevronRight className="h-3 w-3" />
                      </button>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDismiss(p);
                        }}
                        title="Liberar canterano"
                        className="p-1.5 rounded-lg bg-stone-800 hover:bg-red-900/60 hover:text-red-300 text-stone-400 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Detailed Inspector Card */}
        <div className="lg:col-span-5">
          {selectedProspect ? (
            <div className="sticky top-20 rounded-2xl border border-stone-800 bg-[#151522] p-5 space-y-4 shadow-xl">
              {/* Profile Header */}
              <div className="border-b border-stone-800 pb-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-700 to-teal-500 flex items-center justify-center text-white font-black text-lg shadow-lg border border-emerald-300/30">
                    {selectedProspect.position}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-base">{selectedProspect.flag}</span>
                      <h2 className="font-black text-white text-base leading-tight">{selectedProspect.name}</h2>
                    </div>
                    <p className="text-xs text-stone-400 mt-0.5">
                      {selectedProspect.nationality} • {selectedProspect.age} años • {selectedProspect.personality}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[10px] text-stone-400 block uppercase font-bold tracking-wider">OVR</span>
                  <span className="text-2xl font-black text-emerald-400">{selectedProspect.currentRating}</span>
                </div>
              </div>

              {/* Potential Details */}
              <div className="rounded-xl bg-[#1b1b2a] border border-stone-800/80 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-stone-300 font-bold flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-amber-400" />
                    <span>Techo de Potencial:</span>
                  </span>
                  <span className="text-amber-400 font-black text-sm">
                    {selectedProspect.potentialRating} OVR
                  </span>
                </div>
                <div className="text-[11px] text-stone-400 italic bg-stone-900/60 p-2.5 rounded-lg border border-stone-800/60 leading-relaxed">
                  "{selectedProspect.scoutReport}"
                </div>
              </div>

              {/* Attributes Radar / Bars */}
              <div className="space-y-2.5 pt-1">
                <h4 className="text-xs font-black uppercase text-stone-300 tracking-wider flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 text-blue-400" />
                  <span>Atributos Técnicos & Físicos</span>
                </h4>

                <div className="space-y-2 text-xs">
                  <div>
                    <div className="flex justify-between text-[11px] text-stone-400 mb-0.5">
                      <span>Velocidad & Aceleración</span>
                      <span className="font-bold text-white">{selectedProspect.pace}</span>
                    </div>
                    <div className="w-full bg-stone-900 rounded-full h-1.5 overflow-hidden">
                      <div className="bg-blue-500 h-full rounded-full" style={{ width: `${selectedProspect.pace}%` }}></div>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-stone-400 mb-0.5">
                      <span>Técnica & Regate</span>
                      <span className="font-bold text-white">{selectedProspect.technique}</span>
                    </div>
                    <div className="w-full bg-stone-900 rounded-full h-1.5 overflow-hidden">
                      <div className="bg-teal-500 h-full rounded-full" style={{ width: `${selectedProspect.technique}%` }}></div>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-stone-400 mb-0.5">
                      <span>Potencia & Físico</span>
                      <span className="font-bold text-white">{selectedProspect.physical}</span>
                    </div>
                    <div className="w-full bg-stone-900 rounded-full h-1.5 overflow-hidden">
                      <div className="bg-amber-500 h-full rounded-full" style={{ width: `${selectedProspect.physical}%` }}></div>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-stone-400 mb-0.5">
                      <span>Inteligencia Táctica</span>
                      <span className="font-bold text-white">{selectedProspect.tactical}</span>
                    </div>
                    <div className="w-full bg-stone-900 rounded-full h-1.5 overflow-hidden">
                      <div className="bg-purple-500 h-full rounded-full" style={{ width: `${selectedProspect.tactical}%` }}></div>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-stone-400 mb-0.5">
                      <span>Definición & Disparo</span>
                      <span className="font-bold text-white">{selectedProspect.shooting}</span>
                    </div>
                    <div className="w-full bg-stone-900 rounded-full h-1.5 overflow-hidden">
                      <div className="bg-rose-500 h-full rounded-full" style={{ width: `${selectedProspect.shooting}%` }}></div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Training Focus Selector */}
              <div className="space-y-2 pt-2 border-t border-stone-800">
                <label className="text-xs font-black uppercase text-stone-300 tracking-wider flex items-center gap-1.5">
                  <Flame className="h-3.5 w-3.5 text-orange-400" />
                  <span>Enfoque de Desarrollo</span>
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { id: 'balanced', label: 'Equilibrado' },
                    { id: 'physical', label: 'Fuerza & Ritmo' },
                    { id: 'technique', label: 'Técnica & Pase' },
                    { id: 'tactical', label: 'Táctica & Defensa' },
                    { id: 'shooting', label: 'Disparo & Gol' }
                  ].map(f => (
                    <button
                      key={f.id}
                      onClick={() => handleFocusChange(selectedProspect.id, f.id as YouthFocus)}
                      className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition-all text-left truncate cursor-pointer ${
                        selectedProspect.trainingFocus === f.id
                          ? 'bg-emerald-950 border-emerald-500 text-emerald-300'
                          : 'bg-stone-900/80 border-stone-800 text-stone-400 hover:text-white hover:bg-stone-800'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Promotion CTA */}
              <div className="pt-3 border-t border-stone-800 space-y-2">
                <button
                  onClick={() => handlePromote(selectedProspect)}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs shadow-xl transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-2"
                >
                  <Award className="h-4 w-4" />
                  <span>Firmar Contrato Profesional (3 Años)</span>
                </button>
                <p className="text-[10px] text-stone-400 text-center">
                  Se incorporará con sueldo de cantera (${selectedProspect.wageUSD.toLocaleString()} USD/mes) al primer equipo.
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-stone-800 bg-[#151522] p-8 text-center space-y-2 text-stone-400">
              <Users className="h-10 w-10 text-stone-600 mx-auto" />
              <p className="text-xs">Selecciona un canterano para inspeccionar su ficha técnica.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
