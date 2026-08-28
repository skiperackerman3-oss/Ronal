const fs = require('fs');
let code = fs.readFileSync('src/utils/cupTournamentEngine.ts', 'utf8');

const regexCCC = /else if \(cupId === 'concacaf_champions_cup'\) \{[\s\S]+?(?=else if \(cupId === 'leagues_cup'\) \{)/;

const newCCC = `else if (cupId === 'concacaf_champions_cup') {
    // Try to load qualified teams from Copa Centroamericana dynamically
    const ccaState = getSingleCupStateFromStorage('copa_centroamericana', gameSeed);
    let ccaQualified: string[] = [];
    if (ccaState && ccaState.qualifiedToNextCup && ccaState.qualifiedToNextCup.length > 0) {
      ccaQualified = ccaState.qualifiedToNextCup;
    }

    const c1 = ccaQualified[0] || 'Liga Deportiva Manudos';
    const c2 = ccaQualified[1] || 'C.S. Florenses de Heredia';
    const c3 = ccaQualified[2] || 'C.D. Cremas Capital';
    const c4 = ccaQualified[3] || 'C.D. Albos del Olimpo';
    const c5 = ccaQualified[4] || 'Real Estelí F.C. Tren del Norte';
    const c6 = ccaQualified[5] || 'S.D. Morados del Valle';

    // 5 BYES
    const byes = [
      { name: c1, flag: '🌎' }, // Champion of CCA
      { name: 'Columbus Crew', flag: '🇺🇸' },
      { name: 'Inter Miami C.F.', flag: '🇺🇸' },
      { name: 'Águilas Capitalinas F.C.', flag: '🇲🇽' },
      { name: 'Cavalier F.C.', flag: '🇯🇲' }
    ];
    // Find proper flags for byes if in db
    byes.forEach(b => {
      const club = ALL_DATABASE_CLUBS.find(c => c.name.toLowerCase() === b.name.toLowerCase() || c.shortName.toLowerCase() === b.name.toLowerCase());
      if (club) b.flag = club.countryFlag;
    });

    // 22 Primera Ronda Teams
    const r1Teams = [
      { name: 'Tigres Universitarios F.C.', flag: '🇲🇽' },
      { name: 'Rayados Regios F.C.', flag: '🇲🇽' },
      { name: 'Pachuca Tuzos', flag: '🇲🇽' },
      { name: 'Chivas de Jalisco', flag: '🇲🇽' },
      { name: 'Diablos de Toluca', flag: '🇲🇽' },
      { name: 'LAFC', flag: '🇺🇸' },
      { name: 'F.C. Cincinnati', flag: '🇺🇸' },
      { name: 'Houston Dynamo', flag: '🇺🇸' },
      { name: 'Orlando City', flag: '🇺🇸' },
      { name: 'New England Revs', flag: '🇺🇸' },
      { name: 'St. Louis City', flag: '🇺🇸' },
      { name: 'Vancouver Whitecaps', flag: '🇨🇦' },
      { name: 'Cavalry F.C.', flag: '🇨🇦' },
      { name: 'Robinhood', flag: '🇸🇷' },
      { name: 'Moca F.C.', flag: '🇩🇴' },
      { name: c2, flag: '🌎' },
      { name: c3, flag: '🌎' },
      { name: c4, flag: '🌎' },
      { name: c5, flag: '🌎' },
      { name: c6, flag: '🌎' },
      { name: 'Cruz Celeste Capital F.C.', flag: '🇲🇽' },
      { name: 'Nashville S.C.', flag: '🇺🇸' }
    ];
    r1Teams.forEach(t => {
      const club = ALL_DATABASE_CLUBS.find(c => c.name.toLowerCase() === t.name.toLowerCase() || c.shortName.toLowerCase() === t.name.toLowerCase());
      if (club) t.flag = club.countryFlag;
    });

    initialBracket = [
      {
        name: 'Primera Ronda',
        matches: [
          { id: 'ccc_pr1', homeTeamName: r1Teams[0].name, homeTeamFlag: r1Teams[0].flag, awayTeamName: r1Teams[11].name, awayTeamFlag: r1Teams[11].flag, status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_pr2', homeTeamName: r1Teams[1].name, homeTeamFlag: r1Teams[1].flag, awayTeamName: r1Teams[12].name, awayTeamFlag: r1Teams[12].flag, status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_pr3', homeTeamName: r1Teams[2].name, homeTeamFlag: r1Teams[2].flag, awayTeamName: r1Teams[13].name, awayTeamFlag: r1Teams[13].flag, status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_pr4', homeTeamName: r1Teams[3].name, homeTeamFlag: r1Teams[3].flag, awayTeamName: r1Teams[14].name, awayTeamFlag: r1Teams[14].flag, status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_pr5', homeTeamName: r1Teams[4].name, homeTeamFlag: r1Teams[4].flag, awayTeamName: r1Teams[15].name, awayTeamFlag: r1Teams[15].flag, status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_pr6', homeTeamName: r1Teams[5].name, homeTeamFlag: r1Teams[5].flag, awayTeamName: r1Teams[16].name, awayTeamFlag: r1Teams[16].flag, status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_pr7', homeTeamName: r1Teams[6].name, homeTeamFlag: r1Teams[6].flag, awayTeamName: r1Teams[17].name, awayTeamFlag: r1Teams[17].flag, status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_pr8', homeTeamName: r1Teams[7].name, homeTeamFlag: r1Teams[7].flag, awayTeamName: r1Teams[18].name, awayTeamFlag: r1Teams[18].flag, status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_pr9', homeTeamName: r1Teams[8].name, homeTeamFlag: r1Teams[8].flag, awayTeamName: r1Teams[19].name, awayTeamFlag: r1Teams[19].flag, status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_pr10', homeTeamName: r1Teams[9].name, homeTeamFlag: r1Teams[9].flag, awayTeamName: r1Teams[20].name, awayTeamFlag: r1Teams[20].flag, status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_pr11', homeTeamName: r1Teams[10].name, homeTeamFlag: r1Teams[10].flag, awayTeamName: r1Teams[21].name, awayTeamFlag: r1Teams[21].flag, status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Octavos de Final',
        matches: [
          { id: 'ccc_of1', homeTeamName: byes[0].name, homeTeamFlag: byes[0].flag, awayTeamName: 'Ganador Llave 1', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_of2', homeTeamName: byes[1].name, homeTeamFlag: byes[1].flag, awayTeamName: 'Ganador Llave 2', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_of3', homeTeamName: byes[2].name, homeTeamFlag: byes[2].flag, awayTeamName: 'Ganador Llave 3', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_of4', homeTeamName: byes[3].name, homeTeamFlag: byes[3].flag, awayTeamName: 'Ganador Llave 4', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_of5', homeTeamName: byes[4].name, homeTeamFlag: byes[4].flag, awayTeamName: 'Ganador Llave 5', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_of6', homeTeamName: 'Ganador Llave 6', awayTeamName: 'Ganador Llave 7', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_of7', homeTeamName: 'Ganador Llave 8', awayTeamName: 'Ganador Llave 9', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_of8', homeTeamName: 'Ganador Llave 10', awayTeamName: 'Ganador Llave 11', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Cuartos de Final',
        matches: [
          { id: 'ccc_qf1', homeTeamName: 'Ganador Octavos 1', awayTeamName: 'Ganador Octavos 2', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_qf2', homeTeamName: 'Ganador Octavos 3', awayTeamName: 'Ganador Octavos 4', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_qf3', homeTeamName: 'Ganador Octavos 5', awayTeamName: 'Ganador Octavos 6', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_qf4', homeTeamName: 'Ganador Octavos 7', awayTeamName: 'Ganador Octavos 8', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Semifinales',
        matches: [
          { id: 'ccc_sf1', homeTeamName: 'Ganador Cuartos 1', awayTeamName: 'Ganador Cuartos 2', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' },
          { id: 'ccc_sf2', homeTeamName: 'Ganador Cuartos 3', awayTeamName: 'Ganador Cuartos 4', status: 'SCHEDULED', legInfo: 'Ida y Vuelta' }
        ]
      },
      {
        name: 'Gran Final Concacaf (Sede Única)',
        matches: [
          { id: 'ccc_fn1', homeTeamName: 'Finalista 1', awayTeamName: 'Finalista 2', status: 'SCHEDULED', legInfo: 'Partido Único • Boleto al Mundial de Clubes FIFA' }
        ]
      }
    ];

    // Initialize all as fixtures
    initialBracket.forEach((bRound, idx) => {
      let phaseIda = bRound.name + ' (Ida)';
      let phaseVta = bRound.name + ' (Vuelta)';
      let isSingle = bRound.matches[0].legInfo.includes('Único');
      if (isSingle) {
        phaseIda = bRound.name;
      }
      
      bRound.matches.forEach(m => {
        initialFixtures.push({
          id: \`fx_\${m.id}_ida\`,
          phase: phaseIda,
          date: 'TBD',
          homeTeamName: m.awayTeamName,
          homeTeamFlag: m.awayTeamFlag || '🌎',
          awayTeamName: m.homeTeamName,
          awayTeamFlag: m.homeTeamFlag || '🌎',
          status: 'SCHEDULED'
        });
        if (!isSingle) {
          initialFixtures.push({
            id: \`fx_\${m.id}_vta\`,
            phase: phaseVta,
            date: 'TBD',
            homeTeamName: m.homeTeamName,
            homeTeamFlag: m.homeTeamFlag || '🌎',
            awayTeamName: m.awayTeamName,
            awayTeamFlag: m.awayTeamFlag || '🌎',
            status: 'SCHEDULED'
          });
        }
      });
    });
  }
  `;

code = code.replace(regexCCC, newCCC);
fs.writeFileSync('src/utils/cupTournamentEngine.ts', code);
console.log('Successfully patched CCC Initialization');
