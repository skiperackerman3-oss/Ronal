/**
 * CONFIGURACIÓN OFICIAL - COPA CENTROAMERICANA DE CONCACAF
 * Ubicación: src/competitions/Internacionales/Concacaf/CopaCentroamericana/config.ts
 */

export const COPA_CENTROAMERICANA_CONFIG = {
  id: 'copa_centroamericana',
  name: 'Copa Centroamericana de Concacaf',
  shortName: 'Copa Centroamericana',
  confederationId: 'concacaf',
  trophyIcon: '🌐',
  edition: '2026',
  totalTeams: 20,
  numberOfGroups: 4,
  teamsPerGroup: 5,
  qualifiersPerGroup: 2, // 1º y 2º a Cuartos de Final
  directCCCBerths: 4, // 4 semifinalistas van directo a Concacaf Champions Cup
  playInCCCBerths: 2, // 2 ganadores de Play-in / Repechaje van a Concacaf Champions Cup
  totalCCCBerths: 6, // Total 6 clubes centroamericanos clasificados a Concacaf Champions Cup
  
  // PREMIOS ECONÓMICOS OFICIALES Y FIDEDIGNOS (CONCACAF COPA CENTROAMERICANA)
  prizes: {
    participationUSD: 160000,   // $160,000 por participación oficial en fase de grupos
    groupStageLeaderUSD: 40000, // $40,000 por ser el mejor líder de grupo del torneo
    groupStageQualifyUSD: 80000,// $80,000 por clasificar a Cuartos de Final
    quarterFinalsWinUSD: 80000, // $80,000 por ganar Cuartos y clasificar a Semifinales
    playInWinUSD: 40000,        // $40,000 por ganar el Repechaje Play-In
    semiFinalsWinUSD: 120000,   // $120,000 por victoria en Semifinal / Pase a Gran Final
    runnerUpUSD: 200000,        // $200,000 por Subcampeón
    championUSD: 350000,        // $350,000 por Campeón Oficial
    cccQualificationBonusUSD: 80000, // $80,000 por boleto a Concacaf Champions Cup
    goldenBootUSD: 25000,
    fairPlayUSD: 15000
  }
} as const;
