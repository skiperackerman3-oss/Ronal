const fs = require('fs');
let code = fs.readFileSync('src/utils/cupTournamentEngine.ts', 'utf8');

code = code.replace(/gameRound < 4 && isCorrupted/g, 'gameRound <= 5 && isCorrupted');

fs.writeFileSync('src/utils/cupTournamentEngine.ts', code);
console.log('Relaxed repair block');
