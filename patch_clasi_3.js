import fs from 'fs';

let code = fs.readFileSync('src/pages/ClasificacionPage.tsx', 'utf8');

code = code.replace(
  /<div \n                  key=\{p\.playerId\}\n                  className="p-2\.5 rounded-xl bg-\[#171722\] border border-stone-800 flex items-center justify-between text-xs"/g,
  '<div \n                  key={p.playerId}\n                  onClick={() => handleClubClick(p.clubId)}\n                  className="p-2.5 rounded-xl bg-[#171722] border border-stone-800 flex items-center justify-between text-xs cursor-pointer hover:border-red-500/50 transition-colors"'
);

fs.writeFileSync('src/pages/ClasificacionPage.tsx', code);
