const fs = require('fs');

let code = fs.readFileSync('src/utils/cupTournamentEngine.ts', 'utf8');

const regexAdvance = /export function advanceKnockoutBracket[\s\S]+?(?=\/\/ -----------------------------------------------------------------------------|\Z)/;

// Let's print out what we found to make sure we replace the right thing
console.log(code.match(regexAdvance) ? "Match found" : "Not found");
