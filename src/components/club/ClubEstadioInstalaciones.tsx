import React, { useState } from 'react';
import { ClubProfile } from '../../types';
import { ClubFacilityData, getClubFacilityData, saveClubFacilityData, formatMoneyAmount } from '../../utils/clubService';
import { ShoppingCart, Video, ArrowLeft, HelpCircle, CheckCircle2, Wrench, Sparkles, Activity, Dumbbell, HeartPulse, Building2, Ticket, HardHat } from 'lucide-react';
import { calculateClubFinancials } from '../../utils/finance';
import { useNavigation } from '../../context/NavigationContext';
import { StadiumManagementView } from './StadiumManagementView';
import { getStadiumLevelConfig, upgradeStadiumToLevel } from '../../utils/stadiumService';
import { TRAINING_LEVELS_CONFIG, getTrainingLevelConfig } from '../../utils/trainingService';
import { MEDICAL_LEVELS_CONFIG, getMedicalLevelConfig } from '../../utils/medicalService';

interface ClubEstadioInstalacionesProps {
  club: ClubProfile;
  onBack: () => void;
  onOpenTransfers?: () => void;
}

type FacilityCategoryTab = 'all' | 'stadium' | 'training' | 'medical' | 'marketing';

export const ClubEstadioInstalaciones: React.FC<ClubEstadioInstalacionesProps> = ({
  club,
  onBack,
  onOpenTransfers
}) => {
  const { deductFromTreasury } = useNavigation();
  const [facilities, setFacilities] = useState<ClubFacilityData>(() => getClubFacilityData(club));
  const [feedbackMessage, setFeedbackMessage] = useState<{ type: 'success' | 'info' | 'error'; text: string } | null>(null);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [activeCategory, setActiveCategory] = useState<FacilityCategoryTab>('all');
  const [showDetailedStadiumManager, setShowDetailedStadiumManager] = useState<boolean>(false);

  const leagueId = club.leagueId;
  const financials = calculateClubFinancials(club);

  const showFeedback = (text: string, type: 'success' | 'info' | 'error' = 'success') => {
    setFeedbackMessage({ type, text });
    setTimeout(() => setFeedbackMessage(null), 3500);
  };

  const handleUpgrade = (type: 'stadium' | 'facilities' | 'marketing' | 'medical', overrideCost?: number) => {
    const currentLvl = facilities[type].level;
    const cost = overrideCost ?? facilities[type].upgradeCostUSD;
    if (currentLvl >= facilities[type].maxLevel) {
      showFeedback('Esta instalación ya se encuentra en su nivel máximo posible.', 'info');
      return;
    }

    const typeNames = {
      stadium: 'Estadio 🏟️',
      facilities: 'Campos de Entrenamiento ⚽',
      marketing: 'Departamento de Marketing 📢',
      medical: 'Enfermería y Centro Médico 🏥'
    };

    const success = deductFromTreasury(cost, `Mejora de ${typeNames[type]} a Nivel ${currentLvl + 1}`);
    if (!success) {
      showFeedback(`Fondos insuficientes. Se requieren $${cost.toLocaleString()} USD para esta mejora.`, 'error');
      return;
    }

    const updated = { ...facilities };
    if (type === 'stadium') {
      const nextLvlNum = Math.min(10, updated.stadium.level + 1);
      const nextLvlCfg = getStadiumLevelConfig(nextLvlNum);
      const futureLvlCfg = getStadiumLevelConfig(Math.min(10, nextLvlNum + 1));

      upgradeStadiumToLevel(club, nextLvlNum);

      updated.stadium = {
        ...updated.stadium,
        level: nextLvlNum,
        capacity: nextLvlCfg.capacity,
        nextCapacity: futureLvlCfg.capacity,
        effectOnMatchPct: nextLvlCfg.homeEffectPct,
        nextEffectPct: futureLvlCfg.homeEffectPct,
        upgradeCostUSD: futureLvlCfg.upgradeCostUSD,
        conditionPct: 100,
        primaryStatValue: `${nextLvlCfg.capacity.toLocaleString()}`,
        nextPrimaryStatValue: `${futureLvlCfg.capacity.toLocaleString()}`,
        secondaryStatValue: `+${nextLvlCfg.homeEffectPct}%`,
        nextSecondaryStatValue: `+${futureLvlCfg.homeEffectPct}%`
      };
      showFeedback(`¡Estadio 🏟️ ampliado con éxito al Nivel ${nextLvlNum} (${nextLvlCfg.name})! Capacidad: ${nextLvlCfg.capacity.toLocaleString()} personas`);
    } else if (type === 'facilities') {
      const nextLvlNum = Math.min(5, updated.facilities.level + 1);
      const nextLvlCfg = getTrainingLevelConfig(nextLvlNum);
      const futureLvlCfg = getTrainingLevelConfig(Math.min(5, nextLvlNum + 1));

      updated.facilities = {
        ...updated.facilities,
        level: nextLvlNum,
        youthScoutQualityPct: nextLvlCfg.youthQuality,
        nextYouthQualityPct: futureLvlCfg.youthQuality,
        maxStaff: nextLvlCfg.maxStaff,
        nextMaxStaff: futureLvlCfg.maxStaff,
        upkeepCostUSD: nextLvlCfg.upkeepCostUSD,
        upgradeCostUSD: futureLvlCfg.upgradeCostUSD,
        conditionPct: 100,
        primaryStatValue: `${nextLvlCfg.youthQuality}%`,
        nextPrimaryStatValue: `${futureLvlCfg.youthQuality}%`,
        secondaryStatValue: `${nextLvlCfg.maxStaff}`,
        nextSecondaryStatValue: `${futureLvlCfg.maxStaff}`
      };
      showFeedback(`¡Campos de Entrenamiento ⚽ mejorados al Nivel ${updated.facilities.level}!`);
    } else if (type === 'marketing') {
      updated.marketing = {
        ...updated.marketing,
        level: updated.marketing.level + 1,
        fanIncomePct: updated.marketing.nextFanIncomePct,
        nextFanIncomePct: updated.marketing.nextFanIncomePct + 4,
        maxSponsors: updated.marketing.nextMaxSponsors,
        nextMaxSponsors: Math.min(5, updated.marketing.nextMaxSponsors + 1),
        upgradeCostUSD: Math.round(updated.marketing.upgradeCostUSD * 1.4),
        primaryStatValue: `${updated.marketing.nextFanIncomePct}%`,
        nextPrimaryStatValue: `${updated.marketing.nextFanIncomePct + 4}%`,
        secondaryStatValue: `${updated.marketing.nextMaxSponsors}`,
        nextSecondaryStatValue: `${Math.min(5, updated.marketing.nextMaxSponsors + 1)}`
      };
      showFeedback(`¡Departamento de Marketing 📢 expandido al Nivel ${updated.marketing.level}!`);
    } else if (type === 'medical') {
      const nextLvlNum = Math.min(5, updated.medical.level + 1);
      const nextLvlCfg = getMedicalLevelConfig(nextLvlNum);
      const futureLvlCfg = getMedicalLevelConfig(Math.min(5, nextLvlNum + 1));

      updated.medical = {
        ...updated.medical,
        level: nextLvlNum,
        injuryRecoveryPct: nextLvlCfg.injuryRecoveryPct,
        nextInjuryRecoveryPct: futureLvlCfg.injuryRecoveryPct,
        physicalPreventionPct: nextLvlCfg.physicalPreventionPct,
        nextPhysicalPreventionPct: futureLvlCfg.physicalPreventionPct,
        upkeepCostUSD: nextLvlCfg.upkeepCostUSD,
        upgradeCostUSD: futureLvlCfg.upgradeCostUSD,
        conditionPct: 100,
        primaryStatValue: `${nextLvlCfg.injuryRecoveryPct}%`,
        nextPrimaryStatValue: `${futureLvlCfg.injuryRecoveryPct}%`,
        secondaryStatValue: `${nextLvlCfg.physicalPreventionPct}%`,
        nextSecondaryStatValue: `${futureLvlCfg.physicalPreventionPct}%`
      };
      showFeedback(`¡Enfermería y Centro Médico 🏥 mejorados al Nivel ${updated.medical.level} (${nextLvlCfg.name})!`);
    }

    setFacilities(updated);
    saveClubFacilityData(club.id, updated);
  };

  const handleRenovate = (type: 'stadium' | 'facilities') => {
    const updated = { ...facilities };
    updated[type].conditionPct = 100;
    setFacilities(updated);
    saveClubFacilityData(club.id, updated);
    showFeedback(`¡Mantenimiento y renovación completados para ${type === 'stadium' ? 'el estadio' : 'los campos de entrenamiento'}! Condición al 100%.`);
  };

  const handleToggleYouth = () => {
    const updated = { ...facilities };
    updated.facilities.isYouthActive = !updated.facilities.isYouthActive;
    setFacilities(updated);
    saveClubFacilityData(club.id, updated);
    showFeedback(updated.facilities.isYouthActive ? '¡Equipo Juvenil reactivado!' : 'Equipo Juvenil pausado para reducir costes.');
  };

  const categoryTabs: { id: FacilityCategoryTab; label: string; icon: string }[] = [
    { id: 'all', label: 'Todas', icon: '🌐' },
    { id: 'stadium', label: 'Estadio', icon: '🏟️' },
    { id: 'training', label: 'Campos de Entrenamiento', icon: '⚽' },
    { id: 'medical', label: 'Enfermería', icon: '🏥' },
    { id: 'marketing', label: 'Marketing', icon: '📢' }
  ];

  return (
    <div className="min-h-full space-y-4 pb-12 font-sans text-stone-100 animate-fadeIn">
      {/* Top Banner Navigation */}
      <div className="flex items-center justify-between bg-gradient-to-r from-purple-950/70 via-[#161622] to-blue-950/70 px-4 py-3 rounded-2xl border border-stone-800 shadow-lg">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-1.5 rounded-full bg-stone-800/80 hover:bg-stone-700 text-stone-200 hover:text-white transition-all active:scale-95 cursor-pointer"
            title="Volver"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center font-black text-xs shadow-md border border-white/20"
              style={{ backgroundColor: club.primaryColor, color: club.secondaryColor || '#fff' }}
            >
              {club.shortName?.slice(0, 3) || 'CLB'}
            </div>
            <h1 className="text-base sm:text-lg font-black text-white truncate">
              {club.name} - Instalaciones
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2">
            <span className="text-xl">{club.countryFlag}</span>
            <div
              className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold border border-amber-400"
              style={{ backgroundColor: club.primaryColor, color: club.secondaryColor || '#fff' }}
            >
              {club.shortName?.slice(0, 2)}
            </div>
          </div>
        </div>
      </div>

      {/* Category Tabs Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1 bg-[#14141f] p-1.5 rounded-xl border border-stone-800">
        {categoryTabs.map((tab) => {
          const isActive = activeCategory === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveCategory(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-red-600 text-white shadow-md font-black scale-[1.02]'
                  : 'bg-stone-900/80 text-stone-300 hover:bg-stone-800 hover:text-white'
              }`}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Notification Toast */}
      {feedbackMessage && (
        <div
          className={`flex items-center gap-2 p-3 rounded-xl text-xs font-bold transition-all shadow-lg ${
            feedbackMessage.type === 'success' ? 'bg-emerald-950/90 border border-emerald-500 text-emerald-300' :
            feedbackMessage.type === 'info' ? 'bg-blue-950/90 border border-blue-500 text-blue-300' :
            'bg-red-950/90 border border-red-500 text-red-300'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedbackMessage.text}</span>
        </div>
      )}

      {/* 1. SECCIÓN: ESTADIO 🏟️ */}
      {(activeCategory === 'all' || activeCategory === 'stadium') && (
        <div className="rounded-2xl border border-stone-800 bg-[#12121c] overflow-hidden shadow-md">
          <div className="bg-[#244f2b] text-emerald-200 py-2.5 px-4 text-center text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2">
            <span>🏟️</span>
            <span className="truncate">{facilities.stadium.name || 'Estadio del Club'}</span>
          </div>

          <div className="p-3 bg-[#0d0e17]">
            <StadiumManagementView
              club={club}
              onStadiumUpdated={() => {
                setFacilities(getClubFacilityData(club));
              }}
            />
          </div>
        </div>
      )}

      {/* 2. SECCIÓN: CAMPOS DE ENTRENAMIENTO ⚽ */}
      {(activeCategory === 'all' || activeCategory === 'training') && (
        <div className="rounded-2xl border border-stone-800 bg-[#12121c] overflow-hidden shadow-md">
          <div className="bg-[#1e4559] text-cyan-200 py-2.5 px-3 border-b border-stone-800 flex items-center justify-center gap-1.5 font-black uppercase tracking-wider text-xs">
            <span>⚽</span>
            <span>Campos de Entrenamiento</span>
          </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {TRAINING_LEVELS_CONFIG.map((lvl) => {
                const isCurrent = facilities.facilities.level === lvl.level;
                const isPast = facilities.facilities.level > lvl.level;
                const isNext = facilities.facilities.level + 1 === lvl.level;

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
                      </div>

                      {/* Content Details */}
                      <div className="p-3 space-y-2">
                        <div>
                          <h4 className="font-black text-sm text-white">{lvl.name}</h4>
                          <p className="text-[11px] text-stone-400 leading-tight mt-0.5">{lvl.description}</p>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px] pt-1 border-t border-stone-800">
                          <div>
                            <span className="text-stone-500 block">Calidad Cantera:</span>
                            <span className="font-bold text-emerald-400">{lvl.youthQuality}%</span>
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
                          <span>Instalación Activa</span>
                        </div>
                      ) : isPast ? (
                        <div className="w-full py-1.5 rounded-xl bg-stone-900 text-stone-500 font-semibold text-xs text-center">
                          Nivel Superado
                        </div>
                      ) : (
                        <button
                          onClick={() => handleUpgrade('facilities', lvl.upgradeCostUSD)}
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
      )}

      {/* 3. SECCIÓN: ENFERMERÍA / CENTRO MÉDICO 🏥 */}
      {(activeCategory === 'all' || activeCategory === 'medical') && (
        <div className="rounded-2xl border border-stone-800 bg-[#12121c] overflow-hidden shadow-md">
          <div className="bg-[#1e4d7a] text-blue-100 py-2.5 px-3 border-b border-stone-800 flex items-center justify-center gap-1.5 font-black uppercase tracking-wider text-xs">
            <span>🏥</span>
            <span>Enfermería & Centro Médico</span>
          </div>

          <div className="p-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {MEDICAL_LEVELS_CONFIG.map((lvl) => {
                const isCurrent = facilities.medical.level === lvl.level;
                const isPast = facilities.medical.level > lvl.level;
                const isNext = facilities.medical.level + 1 === lvl.level;

                return (
                  <div
                    key={lvl.level}
                    className={`rounded-2xl border transition-all overflow-hidden flex flex-col justify-between ${
                      isCurrent
                        ? 'bg-gradient-to-b from-[#162738] to-[#0f1b26] border-blue-500/80 ring-2 ring-blue-500/40 shadow-xl'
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
                            isCurrent ? 'bg-blue-600 text-white' :
                            isNext ? 'bg-amber-600 text-white' :
                            isPast ? 'bg-stone-800 text-stone-300' : 'bg-stone-900 text-stone-400'
                          }`}>
                            {isCurrent ? 'Nivel Actual' : `Nivel ${lvl.level}`}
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
                            <span className="text-stone-500 block">Recuperación:</span>
                            <span className="font-bold text-emerald-400">+{lvl.injuryRecoveryPct}%</span>
                          </div>
                          <div>
                            <span className="text-stone-500 block">Prevención:</span>
                            <span className="font-bold text-blue-300">+{lvl.physicalPreventionPct}%</span>
                          </div>
                        </div>

                        <div className="text-[11px] pt-1 border-t border-stone-800/60 flex items-center justify-between">
                          <span className="text-stone-500">Mantenimiento:</span>
                          <span className="font-bold text-amber-300">{formatMoneyAmount(lvl.upkeepCostUSD, leagueId)}/mes</span>
                        </div>
                      </div>
                    </div>

                    {/* Action Button */}
                    <div className="p-3 border-t border-stone-800/80 bg-stone-950/40">
                      {isCurrent ? (
                        <div className="w-full py-2 rounded-xl bg-blue-950 border border-blue-700/60 text-blue-300 font-bold text-xs text-center flex items-center justify-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4 text-blue-400" />
                          <span>Instalación Activa</span>
                        </div>
                      ) : isPast ? (
                        <div className="w-full py-1.5 rounded-xl bg-stone-900 text-stone-500 font-semibold text-xs text-center">
                          Nivel Superado
                        </div>
                      ) : (
                        <button
                          onClick={() => handleUpgrade('medical', lvl.upgradeCostUSD)}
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

      {/* 4. SECCIÓN: MARKETING & AFICIÓN 📢 */}
      {(activeCategory === 'all' || activeCategory === 'marketing') && (
        <div className="rounded-2xl border border-stone-800 bg-[#12121c] overflow-hidden shadow-md">
          <div className="grid grid-cols-2 text-center text-xs font-black uppercase tracking-wider">
            <div className="bg-[#6b428b] text-purple-100 py-2.5 px-3 border-r border-stone-800 flex items-center justify-center gap-1.5">
              <span>📢</span>
              <span>Marketing & Afición</span>
            </div>
            <div className="bg-[#8b2626] text-rose-200 py-2.5 px-3 flex items-center justify-center gap-1.5">
              <span>✨</span>
              <span>Siguiente Nivel</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-stone-800 p-4">
            {/* Actual Marketing */}
            <div className="flex flex-col justify-between space-y-4 pr-0 sm:pr-4 pb-4 sm:pb-0">
              <div className="flex items-center justify-between">
                <div className="w-20 h-20 rounded-2xl bg-stone-900/90 border border-purple-800/60 flex items-center justify-center p-2 relative shadow-inner overflow-hidden">
                  <div className="text-3xl">🎉</div>
                  <div className="absolute bottom-1 text-[8px] font-black text-purple-300">COMERCIAL</div>
                </div>

                <div className="text-right">
                  <div className="text-stone-400 text-xs font-bold">Nivel: <span className="text-white text-base font-black">{facilities.marketing.level}</span></div>
                  <div className="text-xs text-stone-400 mt-1">Ingresos por afición: <span className="text-purple-300 font-bold">+{facilities.marketing.fanIncomePct}%</span></div>
                  <div className="text-xs text-stone-400">Máximo Patrocinadores: <span className="text-amber-400 font-bold">{facilities.marketing.maxSponsors}</span></div>
                </div>
              </div>

              <div className="text-[11px] text-stone-400 bg-stone-900/60 p-2.5 rounded-lg border border-stone-800 leading-relaxed">
                Aumenta el volumen de cuotas de socios e ingresos comerciales directos al club.
              </div>
            </div>

            {/* Siguiente Nivel Marketing */}
            <div className="flex flex-col justify-between space-y-4 pl-0 sm:pl-4 pt-4 sm:pt-0">
              <div className="space-y-1.5">
                <div className="text-right sm:text-left text-stone-400 text-xs font-bold">
                  Nivel: <span className="text-white text-base font-black">{facilities.marketing.level + 1}</span>
                </div>
                <div className="text-xs text-stone-400">
                  Ingresos por afición: <span className="text-purple-300 font-black">+{facilities.marketing.nextFanIncomePct}%</span>
                </div>
                <div className="text-xs text-stone-400">
                  Máximo Patrocinadores: <span className="text-amber-400 font-bold">{facilities.marketing.nextMaxSponsors}</span>
                </div>
                <div className="text-xs text-stone-400 pt-1">
                  Costo: <span className="text-amber-400 font-black">{formatMoneyAmount(facilities.marketing.upgradeCostUSD, leagueId)}</span>
                </div>
              </div>

              <button
                onClick={() => handleUpgrade('marketing')}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow-md transition-all active:scale-98 cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Mejorar marketing 📢
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Help Modal */}
      {showHelpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-stone-800 bg-[#161622] p-6 text-white shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-stone-800">
              <h3 className="font-black text-lg text-white flex items-center gap-2">
                <HelpCircle className="h-5 w-5 text-amber-400" />
                Guía de Instalaciones del Club
              </h3>
              <button
                onClick={() => setShowHelpModal(false)}
                className="text-stone-400 hover:text-white font-bold text-sm"
              >
                ✕
              </button>
            </div>
            <div className="space-y-3 mt-4 text-xs text-stone-300 leading-relaxed">
              <p>• <strong className="text-white">Estadio 🏟️:</strong> Aumenta la capacidad de espectadores y el bono de localía en partidos oficiales.</p>
              <p>• <strong className="text-white">Campos de Entrenamiento ⚽:</strong> Genera jóvenes promesas de cantera con mayor potencial y permite incorporar más personal técnico.</p>
              <p>• <strong className="text-white">Enfermería & Centro Médico 🏥:</strong> Acelera la recuperación de jugadores lesionados y previene sobrecargas musculares.</p>
              <p>• <strong className="text-white">Marketing & Afición 📢:</strong> Incrementa las cuotas por socios y el número de patrocinadores simultáneos.</p>
              <p>• <strong className="text-amber-400">Mantenimiento:</strong> Mantén las instalaciones sin envejecimiento para maximizar su rendimiento en cada jornada.</p>
            </div>
            <button
              onClick={() => setShowHelpModal(false)}
              className="mt-6 w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 font-black text-xs text-white"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

