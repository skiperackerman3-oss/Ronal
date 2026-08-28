const fs = require('fs');
let code = fs.readFileSync('src/utils/cupTournamentEngine.ts', 'utf8');

const target = `  let allPrizes: CupPrizeEvent[] = [];

  const activeCupIds = [
    'copa_centroamericana',
    'concacaf_champions_cup',
    'leagues_cup',`;

const replacement = `  let allPrizes: CupPrizeEvent[] = [];

  let activeCupIds = [
    'copa_centroamericana',
    'concacaf_champions_cup',
    'leagues_cup',`;

code = code.replace(target, replacement);

const target2 = `    'copa_spain'
  ];

  const modifiedCups = new Set<string>();

  activeCupIds.forEach(cupId => {`;

const replacement2 = `    'copa_spain'
  ];

  if (tournamentType === 'Apertura') {
    activeCupIds = activeCupIds.filter(id => id !== 'concacaf_champions_cup');
  } else if (tournamentType === 'Clausura') {
    activeCupIds = activeCupIds.filter(id => id !== 'copa_centroamericana' && id !== 'leagues_cup');
  }

  const modifiedCups = new Set<string>();

  activeCupIds.forEach(cupId => {`;

code = code.replace(target2, replacement2);
fs.writeFileSync('src/utils/cupTournamentEngine.ts', code);
console.log('Successfully patched activeCupIds');
