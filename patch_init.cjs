const fs = require('fs');
let code = fs.readFileSync('src/utils/cupTournamentEngine.ts', 'utf8');

const target = `  else if (cupId === 'concacaf_champions_cup') {
    // Try to load qualified teams from Copa Centroamericana dynamically
    const ccaState = getSingleCupStateFromStorage('copa_centroamericana', gameSeed);
    let ccaQualified: string[] = [];
    if (ccaState && ccaState.qualifiedToNextCup && ccaState.qualifiedToNextCup.length > 0) {
      ccaQualified = ccaState.qualifiedToNextCup;
    }
    const c1 = ccaQualified[0] || 'Liga Deportiva Manudos';`;

const replacement = `  else if (cupId === 'concacaf_champions_cup') {
    // Try to load qualified teams from Copa Centroamericana dynamically
    let ccaQualified: string[] = [];
    try {
      const storedCca = getItemForCurrentSave('cca_qualifiers');
      if (storedCca) {
        ccaQualified = JSON.parse(storedCca);
      } else {
        const ccaState = getSingleCupStateFromStorage('copa_centroamericana', gameSeed);
        if (ccaState && ccaState.qualifiedToNextCup && ccaState.qualifiedToNextCup.length > 0) {
          ccaQualified = ccaState.qualifiedToNextCup;
        }
      }
    } catch {}
    const c1 = ccaQualified[0] || 'Liga Deportiva Manudos';`;

code = code.replace(target, replacement);
fs.writeFileSync('src/utils/cupTournamentEngine.ts', code);
console.log('Successfully patched initialization');
