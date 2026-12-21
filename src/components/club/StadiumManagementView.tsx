import React, { useState } from 'react';
import { ClubProfile } from '../../types';
import {
  getStadiumDetails,
  saveStadiumDetails,
  upgradeStadiumToLevel,
  calculateStadiumTicketingSimulation,
  calculateRemodelingProject,
  StadiumDetails,
  StadiumTicketingSimulation,
  RemodelingCalculation,
  STADIUM_LEVELS_CONFIG,
  getStadiumLevelConfig,
  StadiumLevelConfig
} from '../../utils/stadiumService';
import { StadiumBlueprintSVG } from './StadiumBlueprintSVG';
import { formatMoneyAmount } from '../../utils/clubService';
import { useNavigation } from '../../context/NavigationContext';
import { Sparkles, Wrench, Ticket, AlertCircle, CheckCircle2, DollarSign, Users, HardHat, TrendingUp, Info, Layers, ArrowUpRight, ShieldCheck } from 'lucide-react';

interface StadiumManagementViewProps {
  club: ClubProfile;
  onClose?: () => void;
  onStadiumUpdated?: () => void;
}

type SubTabMode = 'levels' | 'remodel' | 'ticketing' | 'overview';

export const StadiumManagementView: React.FC<StadiumManagementViewProps> = ({
  club,
  onClose,
  onStadiumUpdated
}) => {
  const { deductFromTreasury } = useNavigation();
  const [activeTab, setActiveTab] = useState<SubTabMode>('levels');
  const [stadiumDetails, setStadiumDetails] = useState<StadiumDetails>(() => getStadiumDetails(club));
  
  const currentLvlNum = stadiumDetails.level || 1;
  const currentLvlConfig = getStadiumLevelConfig(currentLvlNum);
  const nextLvlConfig = currentLvlNum < 10 ? getStadiumLevelConfig(currentLvlNum + 1) : null;

  // State for remodeling builder (added seats per stand)
  const [addedSeats, setAddedSeats] = useState<Record<'popular' | 'platea' | 'preferencial' | 'vip', number>>({
    popular: 0,
    platea: 0,
    preferencial: 0,
    vip: 0
  });

  // State for ticket pricing customization
  const [ticketPrices, setTicketPrices] = useState<Record<'popular' | 'platea' | 'preferencial' | 'vip', number>>(() => ({
    popular: stadiumDetails.stands?.popular?.ticketPriceUSD || 10,
    platea: stadiumDetails.stands?.platea?.ticketPriceUSD || 20,
    preferencial: stadiumDetails.stands?.preferencial?.ticketPriceUSD || 35,
    vip: stadiumDetails.stands?.vip?.ticketPriceUSD || 80
  }));

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  const leagueId = club.leagueId;

  // Real-time calculations
  const remodelingCalc: RemodelingCalculation = calculateRemodelingProject(club, stadiumDetails, addedSeats);
  const ticketingSim: StadiumTicketingSimulation = calculateStadiumTicketingSimulation(club, ticketPrices, stadiumDetails.stands);

  const showToast = (type: 'success' | 'error' | 'info', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 5000);
  };

  const handleLevelUpgrade = (targetLvlConfig: StadiumLevelConfig) => {
    const cost = targetLvlConfig.upgradeCostUSD;
    if (targetLvlConfig.level <= currentLvlNum) {
      showToast('info', `Tu club ya cuenta con las instalaciones de ${targetLvlConfig.name}.`);
      return;
    }

    const success = deductFromTreasury(cost, `Mejora de Estadio a ${targetLvlConfig.name} (${targetLvlConfig.capacity.toLocaleString()} personas)`);
    if (!success) {
      showToast('error', `Fondos insuficientes en la tesorería del club. Se requieren ${formatMoneyAmount(cost, leagueId)} para esta obra.`);
      return;
    }

    const updated = upgradeStadiumToLevel(club, targetLvlConfig.level);
    setStadiumDetails(updated);

    showToast('success', `¡Proyecto aprobado! Tu estadio se ha mejorado con éxito a ${targetLvlConfig.name}. Nueva Capacidad: ${updated.totalCapacity.toLocaleString()} personas.`);

    if (onStadiumUpdated) {
      onStadiumUpdated();
    }
  };

  const handleSeatChange = (standId: 'popular' | 'platea' | 'preferencial' | 'vip', delta: number) => {
    setAddedSeats((prev) => {
      const current = prev[standId] || 0;
      const updated = Math.max(0, current + delta);
      return { ...prev, [standId]: updated };
    });
  };

  const handleSeatSet = (standId: 'popular' | 'platea' | 'preferencial' | 'vip', val: number) => {
    setAddedSeats((prev) => ({
      ...prev,
      [standId]: Math.max(0, val)
    }));
  };

  const handlePriceChange = (standId: 'popular' | 'platea' | 'preferencial' | 'vip', val: number) => {
    setTicketPrices((prev) => ({
      ...prev,
      [standId]: Math.max(1, val)
    }));
  };

  const handleExecuteRemodeling = () => {
    if (remodelingCalc.totalNewSeats <= 0) {
      showToast('info', 'Selecciona la cantidad de asientos que deseas agregar a las gradas.');
      return;
    }

    const cost = remodelingCalc.totalCostUSD;
    const success = deductFromTreasury(cost, `Remodelación y ampliación de ${stadiumDetails.stadiumName} (+${remodelingCalc.totalNewSeats.toLocaleString()} asientos)`);

    if (!success) {
      showToast('error', `Fondos insuficientes en la tesorería del club. Se requieren ${formatMoneyAmount(cost, leagueId)}.`);
      return;
    }

    // Apply seats update to stadiumDetails
    const updatedDetails: StadiumDetails = {
      ...stadiumDetails,
      totalCapacity: remodelingCalc.newTotalCapacity,
      stands: {
        popular: {
          ...stadiumDetails.stands.popular,
          capacity: stadiumDetails.stands.popular.capacity + addedSeats.popular
        },
        platea: {
          ...stadiumDetails.stands.platea,
          capacity: stadiumDetails.stands.platea.capacity + addedSeats.platea
        },
        preferencial: {
          ...stadiumDetails.stands.preferencial,
          capacity: stadiumDetails.stands.preferencial.capacity + addedSeats.preferencial
        },
        vip: {
          ...stadiumDetails.stands.vip,
          capacity: stadiumDetails.stands.vip.capacity + addedSeats.vip
        }
      }
    };

    setStadiumDetails(updatedDetails);
    saveStadiumDetails(club.id, updatedDetails);

    // Reset added seats
    setAddedSeats({ popular: 0, platea: 0, preferencial: 0, vip: 0 });

    showToast('success', `¡Remodelación aprobada! Se han agregado +${remodelingCalc.totalNewSeats.toLocaleString()} nuevos asientos a ${stadiumDetails.stadiumName}. Nuevo aforo total: ${updatedDetails.totalCapacity.toLocaleString()}`);

    if (onStadiumUpdated) {
      onStadiumUpdated();
    }
  };

  const handleSaveTicketPrices = () => {
    const updatedDetails: StadiumDetails = {
      ...stadiumDetails,
      stands: {
        popular: { ...stadiumDetails.stands.popular, ticketPriceUSD: ticketPrices.popular },
        platea: { ...stadiumDetails.stands.platea, ticketPriceUSD: ticketPrices.platea },
        preferencial: { ...stadiumDetails.stands.preferencial, ticketPriceUSD: ticketPrices.preferencial },
        vip: { ...stadiumDetails.stands.vip, ticketPriceUSD: ticketPrices.vip }
      }
    };

    setStadiumDetails(updatedDetails);
    saveStadiumDetails(club.id, updatedDetails);

    showToast('success', '¡Precios de boletería actualizados para los próximos partidos de local!');

    if (onStadiumUpdated) {
      onStadiumUpdated();
    }
  };

  return (
    <div className="space-y-4 font-sans text-stone-100">
      {/* Toast Feedback */}
      {feedback && (
        <div className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 animate-fadeIn ${
          feedback.type === 'success' ? 'bg-emerald-950/90 border-emerald-500 text-emerald-200' :
          feedback.type === 'error' ? 'bg-red-950/90 border-red-500 text-red-200' : 'bg-blue-950/90 border-blue-500 text-blue-200'
        }`}>
          {feedback.type === 'success' ? <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" /> : <AlertCircle className="h-4 w-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Internal Navigation Sub-Tabs */}
      <div className="flex items-center gap-1.5 bg-[#12121e] p-1.5 rounded-xl border border-stone-800 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab('levels')}
          className={`flex-1 min-w-[120px] py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === 'levels' ? 'bg-emerald-600 text-white shadow-md font-black' : 'text-stone-400 hover:text-white'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          <span>Niveles de Estadio 🏟️</span>
        </button>

        <button
          onClick={() => setActiveTab('ticketing')}
          className={`flex-1 min-w-[120px] py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === 'ticketing' ? 'bg-blue-600 text-white shadow-md font-black' : 'text-stone-400 hover:text-white'
          }`}
        >
          <Ticket className="h-3.5 w-3.5" />
          <span>Boletería & Precios</span>
        </button>

        <button
          onClick={() => setActiveTab('remodel')}
          className={`flex-1 min-w-[120px] py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === 'remodel' ? 'bg-amber-600 text-white shadow-md font-black' : 'text-stone-400 hover:text-white'
          }`}
        >
          <HardHat className="h-3.5 w-3.5" />
          <span>Ampliación por Sector</span>
        </button>

        <button
          onClick={() => setActiveTab('overview')}
          className={`flex-1 min-w-[100px] py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            activeTab === 'overview' ? 'bg-purple-600 text-white shadow-md font-black' : 'text-stone-400 hover:text-white'
          }`}
        >
          <Info className="h-3.5 w-3.5" />
          <span>Plano 2D</span>
        </button>
      </div>

      {/* TAB 1: NIVELES Y PROGRESIÓN DE ESTADIO (1 a 5) */}
      {activeTab === 'levels' && (
        <div className="space-y-5 animate-fadeIn">
          {/* Main Current Stadium Banner */}
          <div className="rounded-2xl border border-stone-800 bg-gradient-to-b from-[#181826] to-[#0f0f18] overflow-hidden shadow-2xl">
            <div className="relative aspect-video w-full max-h-[340px] overflow-hidden bg-stone-950">
              <img
                loading="lazy"
                decoding="async"
                src={currentLvlConfig.image}
                alt={currentLvlConfig.name}
                className="w-full h-full object-cover transition-transform duration-700 hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0f0f18] via-transparent to-black/40"></div>

              {/* Top Badge */}
              <div className="absolute top-3 left-3 flex items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-emerald-600/90 text-white text-xs font-black uppercase tracking-wider shadow-lg flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Nivel {currentLvlConfig.level} / 10 Actual
                </span>
                <span className="px-3 py-1 rounded-full bg-black/70 backdrop-blur-md text-emerald-400 text-xs font-black border border-emerald-500/40">
                  {stadiumDetails.totalCapacity.toLocaleString()} personas
                </span>
              </div>

              {/* Title & Stats inside image footer */}
              <div className="absolute bottom-3 left-4 right-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-white drop-shadow-md">
                    {stadiumDetails.stadiumName}
                  </h2>
                  <p className="text-xs text-stone-300 font-medium max-w-xl drop-shadow">
                    {currentLvlConfig.description}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="px-3 py-1.5 rounded-xl bg-stone-900/90 border border-stone-700 text-right">
                    <div className="text-[10px] text-stone-400 font-bold uppercase">Mantenimiento</div>
                    <div className="text-xs font-black text-amber-300">{formatMoneyAmount(currentLvlConfig.upkeepCostUSD, leagueId)} / mes</div>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-emerald-950/90 border border-emerald-700/80 text-right">
                    <div className="text-[10px] text-emerald-300 font-bold uppercase">Efecto Local</div>
                    <div className="text-xs font-black text-emerald-400">+{currentLvlConfig.homeEffectPct}% Presión</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Next Level Upgrade Banner (if not max level) */}
            {nextLvlConfig ? (
              <div className="p-4 bg-emerald-950/30 border-t border-emerald-800/40 flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-900/80 border border-emerald-500/60 flex items-center justify-center shrink-0">
                    <ArrowUpRight className="h-6 w-6 text-emerald-300" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black uppercase text-emerald-400">Siguiente Obra: {nextLvlConfig.name}</span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-900/80 text-emerald-200 text-[10px] font-extrabold">
                        +{(nextLvlConfig.capacity - stadiumDetails.totalCapacity).toLocaleString()} personas
                      </span>
                    </div>
                    <p className="text-xs text-stone-300 mt-0.5">
                      Capacidad total pasará de <strong className="text-white">{stadiumDetails.totalCapacity.toLocaleString()}</strong> a <strong className="text-emerald-300">{nextLvlConfig.capacity.toLocaleString()} personas</strong>.
                    </p>
                  </div>
                </div>

                <div className="w-full md:w-auto flex flex-col items-end gap-1">
                  <button
                    onClick={() => handleLevelUpgrade(nextLvlConfig)}
                    className="w-full md:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs shadow-xl hover:shadow-emerald-900/40 transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-2"
                  >
                    <HardHat className="h-4 w-4" />
                    <span>MEJORAR A NIVEL {nextLvlConfig.level} ({formatMoneyAmount(nextLvlConfig.upgradeCostUSD, leagueId)})</span>
                  </button>
                  <span className="text-[10px] text-stone-400 font-semibold">Costo de construcción oficial de alta gama</span>
                </div>
              </div>
            ) : (
              <div className="p-3 bg-purple-950/40 border-t border-purple-800/40 text-center text-xs font-bold text-purple-200">
                🏆 ¡Tu estadio ha alcanzado el Nivel 10 Máximo (Coloso Legendario Élite Mundial - 100,000 Espectadores)!
              </div>
            )}
          </div>

          {/* 10-Level Architectural Progression Grid */}
          <div className="space-y-3">
            <h3 className="text-sm font-black uppercase tracking-wider text-stone-300 flex items-center gap-2">
              <Layers className="h-4 w-4 text-emerald-400" />
              Catálogo de 10 Niveles de Infraestructura del Estadio (3,000 a 100,000 Espectadores)
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {STADIUM_LEVELS_CONFIG.map((lvl) => {
                const isCurrent = lvl.level === currentLvlNum;
                const isPast = lvl.level < currentLvlNum;
                const isNext = lvl.level === currentLvlNum + 1;

                return (
                  <div
                    key={lvl.level}
                    className={`rounded-2xl border transition-all overflow-hidden flex flex-col justify-between ${
                      isCurrent
                        ? 'bg-gradient-to-b from-[#1b2a22] to-[#121c17] border-emerald-500/80 ring-2 ring-emerald-500/40 shadow-xl'
                        : isNext
                        ? 'bg-[#151522] border-amber-600/60 hover:border-amber-500 shadow-md'
                        : isPast
                        ? 'bg-stone-900/50 border-stone-800 opacity-80'
                        : 'bg-stone-900/70 border-stone-800'
                    }`}
                  >
                    <div>
                      {/* Image Preview */}
                      <div className="relative aspect-video w-full overflow-hidden bg-stone-950">
                        <img
                          loading="lazy"
                          decoding="async"
                          src={lvl.image}
                          alt={lvl.name}
                          className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#12121c] via-transparent to-black/30"></div>

                        <div className="absolute top-2 left-2">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase shadow ${
                            isCurrent ? 'bg-emerald-600 text-white' :
                            isNext ? 'bg-amber-600 text-white' :
                            isPast ? 'bg-stone-800 text-stone-300' : 'bg-stone-900 text-stone-400'
                          }`}>
                            {isCurrent ? 'Nivel Actual' : `Nivel ${lvl.level}`}
                          </span>
                        </div>

                        <div className="absolute bottom-2 right-2">
                          <span className="px-2 py-0.5 rounded-md bg-black/80 text-emerald-400 text-xs font-black border border-emerald-500/30">
                            {lvl.capacity.toLocaleString()} personas
                          </span>
                        </div>
                      </div>

                      {/* Content Details */}
                      <div className="p-3 space-y-2">
                        <div>
                          <h4 className="font-black text-sm text-white">{lvl.name}</h4>
                          <p className="text-[11px] text-stone-400 leading-tight mt-0.5">{lvl.description}</p>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px] pt-1 border-t border-stone-800">
                          <div>
                            <span className="text-stone-500 block">Efecto Local:</span>
                            <span className="font-bold text-emerald-400">+{lvl.homeEffectPct}% Presión</span>
                          </div>
                          <div>
                            <span className="text-stone-500 block">Mantenimiento:</span>
                            <span className="font-bold text-amber-300">{formatMoneyAmount(lvl.upkeepCostUSD, leagueId)}/mes</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Action Button */}
                    <div className="p-3 border-t border-stone-800/80 bg-stone-950/40">
                      {isCurrent ? (
                        <div className="w-full py-2 rounded-xl bg-emerald-950 border border-emerald-700/60 text-emerald-300 font-bold text-xs text-center flex items-center justify-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                          <span>Estadio Construido</span>
                        </div>
                      ) : isPast ? (
                        <div className="w-full py-1.5 rounded-xl bg-stone-900 text-stone-500 font-semibold text-xs text-center">
                          Nivel Superado
                        </div>
                      ) : (
                        <button
                          onClick={() => handleLevelUpgrade(lvl)}
                          className={`w-full py-2 rounded-xl text-white font-black text-xs shadow-md transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 ${
                            isNext ? 'bg-amber-600 hover:bg-amber-500' : 'bg-stone-800 hover:bg-stone-700'
                          }`}
                        >
                          <HardHat className="h-3.5 w-3.5" />
                          <span>Mejorar ({formatMoneyAmount(lvl.upgradeCostUSD, leagueId)})</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: REMODELING & AMPLIACIÓN POR SECTOR */}
      {activeTab === 'remodel' && (
        <div className="space-y-4 animate-fadeIn">
          {/* Blueprint Side-by-Side Visual Comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div>
              <div className="text-xs font-black uppercase text-stone-400 mb-1.5 flex items-center justify-between">
                <span>Estadio Actual</span>
                <span className="text-emerald-400 font-bold">{stadiumDetails.totalCapacity.toLocaleString()} asientos</span>
              </div>
              <StadiumBlueprintSVG stadiumDetails={stadiumDetails} isRemodelingPreview={false} clubName={club.name} clubLogo={club.logo} />
            </div>

            <div>
              <div className="text-xs font-black uppercase text-amber-400 mb-1.5 flex items-center justify-between">
                <span>Proyecto con Remodelación</span>
                <span className="text-amber-300 font-bold">{remodelingCalc.newTotalCapacity.toLocaleString()} asientos</span>
              </div>
              <StadiumBlueprintSVG
                stadiumDetails={stadiumDetails}
                addedSeatsMap={addedSeats}
                isRemodelingPreview={true}
                clubName={club.name}
                clubLogo={club.logo}
              />
            </div>
          </div>

          {/* Controls to add seats per stand */}
          <div className="rounded-2xl border border-stone-800 bg-[#12121c] p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-stone-800 pb-2">
              <h3 className="font-black text-sm text-white flex items-center gap-2">
                <HardHat className="h-4 w-4 text-emerald-400" />
                Definir Nuevos Asientos por Grada
              </h3>
              <span className="text-xs text-stone-400">Total a sumar: <strong className="text-emerald-400">+{remodelingCalc.totalNewSeats.toLocaleString()}</strong></span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(['popular', 'platea', 'preferencial', 'vip'] as const).map((standKey) => {
                const stand = stadiumDetails.stands[standKey];
                const added = addedSeats[standKey];
                const costEach = stand.costPerSeatUSD;

                return (
                  <div key={standKey} className="p-3 rounded-xl bg-stone-900/80 border border-stone-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{stand.icon}</span>
                        <div>
                          <div className="font-bold text-xs text-white">{stand.name}</div>
                          <div className="text-[10px] text-stone-400">Aforo: {stand.capacity.toLocaleString()}</div>
                        </div>
                      </div>
                      <div className="text-right text-xs">
                        <div className="text-stone-400">Costo / Asiento:</div>
                        <div className="font-bold text-emerald-400">{formatMoneyAmount(costEach, leagueId)}</div>
                      </div>
                    </div>

                    {/* Counter control */}
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-stone-800/60">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleSeatChange(standKey, -500)}
                          className="px-2 py-1 rounded bg-stone-800 hover:bg-stone-700 text-white text-xs font-bold"
                        >
                          -500
                        </button>
                        <button
                          onClick={() => handleSeatChange(standKey, -100)}
                          className="px-2 py-1 rounded bg-stone-800 hover:bg-stone-700 text-white text-xs font-bold"
                        >
                          -100
                        </button>
                      </div>

                      <div className="font-black text-sm text-amber-300">
                        +{added.toLocaleString()}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleSeatChange(standKey, 100)}
                          className="px-2 py-1 rounded bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-bold"
                        >
                          +100
                        </button>
                        <button
                          onClick={() => handleSeatChange(standKey, 500)}
                          className="px-2 py-1 rounded bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-bold"
                        >
                          +500
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Execute Remodeling Project */}
            <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-800/60 flex flex-col md:flex-row items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-stone-300">Presupuesto de Obras:</div>
                <div className="text-lg font-black text-emerald-300">{formatMoneyAmount(remodelingCalc.totalCostUSD, leagueId)}</div>
                <div className="text-[11px] text-stone-400">Aumento proyectado en taquilla: +{formatMoneyAmount(remodelingCalc.projectedMatchdayRevenueIncreaseUSD, leagueId)} / partido</div>
              </div>

              <button
                onClick={handleExecuteRemodeling}
                disabled={remodelingCalc.totalNewSeats <= 0}
                className={`px-6 py-2.5 rounded-xl font-black text-xs shadow-lg transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-2 ${
                  remodelingCalc.totalNewSeats > 0
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white'
                    : 'bg-stone-800 text-stone-500 cursor-not-allowed'
                }`}
              >
                <HardHat className="h-4 w-4" />
                <span>EJECUTAR AMPLIACIÓN PARCIAL</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: BOLETERÍA & PRECIOS */}
      {activeTab === 'ticketing' && (
        <div className="space-y-4 animate-fadeIn">
          {/* Ticketing Simulation Overview */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-2xl bg-stone-900/90 border border-stone-800 flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-blue-950 border border-blue-700 text-blue-300">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] text-stone-400 font-bold uppercase">Asistencia Proyectada</div>
                <div className="text-base font-black text-white">
                  {ticketingSim.totalAttendance.toLocaleString()} <span className="text-xs text-stone-400 font-semibold">/ {ticketingSim.totalCapacity.toLocaleString()}</span>
                </div>
                <div className="text-[10px] text-blue-400 font-bold">{ticketingSim.globalOccupancyPct}% Aforo Promedio</div>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-stone-900/90 border border-stone-800 flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-950 border border-emerald-700 text-emerald-300">
                <DollarSign className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] text-stone-400 font-bold uppercase">Taquilla Estimada</div>
                <div className="text-base font-black text-emerald-300">
                  {formatMoneyAmount(ticketingSim.totalMatchdayRevenueUSD, leagueId)}
                </div>
                <div className="text-[10px] text-emerald-400 font-bold">Por Partido de Local</div>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-stone-900/90 border border-stone-800 flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-purple-950 border border-purple-700 text-purple-300">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[11px] text-stone-400 font-bold uppercase">Satisfacción Fanáticos</div>
                <div className="text-base font-black text-purple-300">
                  {ticketingSim.fanSatisfactionScore}%
                </div>
                <div className="text-[10px] text-stone-300 font-bold">{ticketingSim.satisfactionLabel}</div>
              </div>
            </div>
          </div>

          {/* Controls per sector */}
          <div className="rounded-2xl border border-stone-800 bg-[#12121c] p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-stone-800 pb-2">
              <h3 className="font-black text-sm text-white flex items-center gap-2">
                <Ticket className="h-4 w-4 text-blue-400" />
                Ajuste de Precios de Entradas por Sector
              </h3>
              <button
                onClick={handleSaveTicketPrices}
                className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs shadow-md transition-all active:scale-95 cursor-pointer"
              >
                GUARDAR PRECIOS 🎟️
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {ticketingSim.standResults.map((res) => {
                const currentPrice = ticketPrices[res.standId as keyof typeof ticketPrices];
                return (
                  <div key={res.standId} className="p-3 rounded-xl bg-stone-900/80 border border-stone-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-bold text-xs text-white">{res.name}</div>
                        <div className="text-[10px] text-stone-400">Capacidad: {res.capacity.toLocaleString()}</div>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        res.status === 'sold_out' ? 'bg-emerald-950 text-emerald-300 border border-emerald-700' :
                        res.status === 'optimal' ? 'bg-blue-950 text-blue-300 border border-blue-700' :
                        res.status === 'low' ? 'bg-amber-950 text-amber-300 border border-amber-700' :
                        'bg-red-950 text-red-300 border border-red-700'
                      }`}>
                        {res.statusLabel}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-stone-800">
                      <div className="text-xs text-stone-400">
                        Asistencia: <strong className="text-white">{res.attendedFans.toLocaleString()} ({res.occupancyPct}%)</strong>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-stone-400">Precio:</span>
                        <input
                          type="number"
                          min={1}
                          max={500}
                          value={currentPrice}
                          onChange={(e) => handlePriceChange(res.standId as any, parseInt(e.target.value) || 1)}
                          className="w-20 px-2 py-1 bg-stone-950 border border-stone-700 rounded text-center text-xs font-bold text-emerald-400"
                        />
                        <span className="text-xs font-bold text-stone-400">USD</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PLANO 2D */}
      {activeTab === 'overview' && (
        <div className="space-y-4 animate-fadeIn">
          <StadiumBlueprintSVG stadiumDetails={stadiumDetails} isRemodelingPreview={false} clubName={club.name} clubLogo={club.logo} />
        </div>
      )}
    </div>
  );
};
