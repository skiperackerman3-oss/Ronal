import React, { useState, useMemo } from 'react';
import { PageHeader } from '../components/common/PageHeader';
import { 
  Globe, 
  Trophy, 
  ChevronRight, 
  Search, 
  ArrowLeft, 
  Users, 
  Building, 
  Star, 
  Award,
  Wallet,
  Calendar,
  Sparkles,
  Shield
} from 'lucide-react';
import { useNavigation } from '../context/NavigationContext';
import { LEAGUES, CONFEDERATIONS, ALL_DATABASE_CLUBS } from '../data/clubs';
import { ClubProfile } from '../types';
import { ClubDetailView } from '../components/club/ClubDetailView';
import { ClasificacionPage } from './ClasificacionPage';
import { formatMoneyAmount } from '../utils/clubService';
import { calculateClubFinancials } from '../utils/finance';

export const MundoPage: React.FC = () => {
  const { 
    viewingLeagueId, 
    setViewingLeagueId, 
    viewingClubId, 
    setViewingClubId,
    setActiveScreen
  } = useNavigation();

  const [selectedConfedId, setSelectedConfedId] = useState<string | null>(null);
  const [selectedLeagueId, setSelectedLeagueId] = useState<string | null>(viewingLeagueId || null);
  const [inspectedClub, setInspectedClub] = useState<ClubProfile | null>(null);
  const [leagueViewMode, setLeagueViewMode] = useState<'clubs' | 'standings'>('clubs');
  const [searchQuery, setSearchQuery] = useState('');

  // Synchronize when viewingLeagueId or viewingClubId changes
  React.useEffect(() => {
    if (viewingLeagueId) {
      setSelectedLeagueId(viewingLeagueId);
    }
  }, [viewingLeagueId]);

  const selectedLeague = useMemo(() => {
    return LEAGUES.find(l => l.id === selectedLeagueId) || null;
  }, [selectedLeagueId]);

  const leagueClubs = useMemo(() => {
    if (!selectedLeagueId) return [];
    return ALL_DATABASE_CLUBS.filter(c => c.leagueId === selectedLeagueId);
  }, [selectedLeagueId]);

  // If a club is selected to view details (Finanzas, Info, Plantilla, Calendario)
  if (inspectedClub) {
    return (
      <ClubDetailView
        club={inspectedClub}
        allLeagueClubs={leagueClubs}
        onBack={() => setInspectedClub(null)}
        onOpenTransfers={() => setActiveScreen('fichajes')}
      />
    );
  }

  // If a League / Country is selected
  if (selectedLeague) {
    return (
      <div className="space-y-5 pb-12 animate-fadeIn font-sans">
        {/* League Top Header */}
        <div className="flex items-center justify-between bg-gradient-to-r from-purple-950/80 via-[#151522] to-blue-950/80 p-4 rounded-2xl border border-stone-800 shadow-xl">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setSelectedLeagueId(null);
                setViewingLeagueId(null);
              }}
              className="p-2 rounded-full bg-stone-800/80 hover:bg-stone-700 text-stone-200 hover:text-white transition-all active:scale-95 cursor-pointer shadow"
              title="Volver a Ligas"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3">
              <span className="text-3xl drop-shadow-md">{selectedLeague.countryFlag}</span>
              <div>
                <h1 className="text-base sm:text-lg font-black text-white">
                  {selectedLeague.country} - {selectedLeague.name}
                </h1>
                <div className="text-xs text-stone-400 font-medium">
                  {leagueClubs.length} Clubes Oficiales • División Profesional
                </div>
              </div>
            </div>
          </div>

          {/* Mode Switcher Buttons */}
          <div className="flex bg-[#0e0e17] p-1 rounded-xl border border-stone-800">
            <button
              onClick={() => setLeagueViewMode('clubs')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                leagueViewMode === 'clubs' ? 'bg-red-600 text-white shadow' : 'text-stone-400 hover:text-white'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Equipos
            </button>
            <button
              onClick={() => setLeagueViewMode('standings')}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                leagueViewMode === 'standings' ? 'bg-red-600 text-white shadow' : 'text-stone-400 hover:text-white'
              }`}
            >
              <Trophy className="h-3.5 w-3.5" />
              Tabla & Fixture
            </button>
          </div>
        </div>

        {/* View Mode: STANDINGS TABLE */}
        {leagueViewMode === 'standings' ? (
          <div className="rounded-2xl border border-stone-800 bg-[#12121c] p-4 shadow-md">
            <ClasificacionPage />
          </div>
        ) : (
          /* View Mode: CLUBS LIST (Matching requirement to see all clubs of the country) */
          <div className="space-y-4">
            {/* Search clubs */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-500" />
              <input
                type="text"
                placeholder={`Buscar clubes en ${selectedLeague.country}...`}
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full bg-[#12121c] border border-stone-800 rounded-xl py-2.5 pl-9 pr-4 text-xs text-white placeholder-stone-500 focus:outline-none focus:border-red-500"
              />
            </div>

            {/* Clubs Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {leagueClubs
                .filter(c => c.name.toLowerCase().includes(searchQuery.toLowerCase()) || c.city.toLowerCase().includes(searchQuery.toLowerCase()))
                .map(club => {
                  const fin = calculateClubFinancials(club);
                  return (
                    <div
                      key={club.id}
                      onClick={() => setInspectedClub(club)}
                      className="group bg-[#14141d] hover:bg-[#1c1c28] border border-stone-800 hover:border-red-500/80 rounded-2xl p-4 transition-all duration-200 shadow-md hover:shadow-xl cursor-pointer flex flex-col justify-between"
                    >
                      <div>
                        {/* Club Header */}
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-10 h-10 rounded-full flex items-center justify-center font-black text-xs shadow-md border-2 border-white/20 shrink-0"
                              style={{ backgroundColor: club.primaryColor, color: club.secondaryColor || '#ffffff' }}
                            >
                              {club.shortName?.slice(0, 3) || 'CLB'}
                            </div>
                            <div className="truncate">
                              <div className="font-black text-white text-sm group-hover:text-red-400 transition-colors truncate">
                                {club.name}
                              </div>
                              <div className="text-[11px] text-stone-400 font-medium truncate">
                                {club.city} • {club.stadium}
                              </div>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="inline-block px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-black">
                              {club.rating} OVR
                            </span>
                          </div>
                        </div>

                        {/* Quick Stats Grid */}
                        <div className="grid grid-cols-3 gap-2 bg-[#0d0d14] p-2.5 rounded-xl border border-stone-800/80 text-center my-2 text-[10px]">
                          <div>
                            <div className="text-stone-500 font-bold uppercase">Capacidad</div>
                            <div className="font-bold text-stone-200 mt-0.5">{club.stadiumCapacity?.toLocaleString() || '15,000'}</div>
                          </div>
                          <div>
                            <div className="text-stone-500 font-bold uppercase">Presupuesto</div>
                            <div className="font-bold text-emerald-400 mt-0.5">{formatMoneyAmount(fin.treasuryBalanceUSD, selectedLeague.id)}</div>
                          </div>
                          <div>
                            <div className="text-stone-500 font-bold uppercase">Palmarés</div>
                            <div className="font-bold text-amber-400 mt-0.5">🏆 {club.leagueTitles || 0}</div>
                          </div>
                        </div>
                      </div>

                      {/* Action Explore Button */}
                      <div className="pt-2 flex items-center justify-between text-xs font-bold text-stone-400 group-hover:text-white border-t border-stone-800/60 mt-2">
                        <span className="flex items-center gap-1 text-[11px] text-stone-400">
                          <Wallet className="h-3 w-3 text-emerald-400" /> Finanzas & Plantilla
                        </span>
                        <span className="flex items-center gap-0.5 text-red-400 group-hover:translate-x-1 transition-transform">
                          Ver Club <ChevronRight className="h-4 w-4" />
                        </span>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Main Confederation & Country Browser
  return (
    <div className="space-y-6 pb-12 font-sans text-stone-100 animate-fadeIn">
      <PageHeader
        title="Mundo"
        subtitle="Explora confederaciones, ligas, clubes, finanzas públicas e instalaciones"
        iconName="Globe"
      />

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-stone-500" />
        <input
          type="text"
          placeholder="Buscar liga, país o club del mundo..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-[#14141f] border border-stone-800 rounded-2xl py-3 pl-11 pr-4 text-sm text-white placeholder-stone-500 focus:outline-none focus:border-red-500 transition-colors shadow-inner"
        />
      </div>

      <div className="space-y-6">
        {CONFEDERATIONS.map((confed) => {
          const confedLeagues = LEAGUES.filter(l => l.confederationId === confed.id && (
            l.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            l.country.toLowerCase().includes(searchQuery.toLowerCase())
          ));

          if (confedLeagues.length === 0) return null;

          return (
            <div key={confed.id} className="space-y-3">
              <div className="flex items-center gap-2 px-1">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-stone-800 text-white font-black text-xs border border-stone-700 shadow">
                  {confed.shortName}
                </div>
                <h3 className="font-black text-lg text-white">{confed.name}</h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {confedLeagues.map(league => {
                  const clubCount = ALL_DATABASE_CLUBS.filter(c => c.leagueId === league.id).length;
                  return (
                    <button
                      key={league.id}
                      onClick={() => {
                        setSelectedLeagueId(league.id);
                        setViewingLeagueId(league.id);
                        setLeagueViewMode('clubs');
                      }}
                      className="group flex flex-col justify-between bg-[#14141d] hover:bg-[#1a1a26] border border-stone-800 hover:border-red-500/80 rounded-2xl p-4 text-left transition-all duration-200 shadow-md hover:shadow-xl cursor-pointer"
                    >
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex items-center gap-3">
                          <span className="text-3xl drop-shadow-md">{league.countryFlag}</span>
                          <div>
                            <div className="font-black text-white text-base group-hover:text-red-400 transition-colors">
                              {league.country}
                            </div>
                            <div className="text-xs text-stone-400 font-medium">
                              {league.name}
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="h-5 w-5 text-stone-600 group-hover:text-red-400 group-hover:translate-x-1 transition-all" />
                      </div>

                      <div className="flex items-center justify-between text-[11px] font-bold mt-2 pt-3 border-t border-stone-800/60">
                        <span className="text-stone-400 flex items-center gap-1">
                          <Trophy className="h-3.5 w-3.5 text-amber-500" /> División Oficial
                        </span>
                        <span className="text-emerald-300 bg-emerald-950/60 border border-emerald-800/40 px-2.5 py-0.5 rounded-lg font-mono">
                          {clubCount} Clubes
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
