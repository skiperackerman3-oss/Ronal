import { generateScore } from './src/utils/scheduleGenerator.ts';

function testScenario(h, a) {
  let hw = 0, d = 0, aw = 0;
  let gh = 0, ga = 0;
  
  let goals = { '0-0': 0, '1-0': 0, '0-1': 0, '1-1': 0, '2-1': 0, '2-0': 0, '3-0': 0, '3-1': 0, '4+': 0, '5+': 0, '6+': 0, '7+': 0 };
  
  // Custom seeded random to ensure reproducibility
  let seed = 12345;
  const customRng = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  
  for(let i=0; i<100000; i++) {
    const { homeGoals, awayGoals } = generateScore(h, a, customRng, 0, 0); // No red cards
    
    if (homeGoals > awayGoals) hw++;
    else if (homeGoals < awayGoals) aw++;
    else d++;
    
    gh += homeGoals;
    ga += awayGoals;
    
    const key = homeGoals + '-' + awayGoals;
    if (goals[key] !== undefined) goals[key]++;
    
    if (homeGoals + awayGoals >= 4) goals['4+']++;
    if (homeGoals + awayGoals >= 5) goals['5+']++;
    if (homeGoals + awayGoals >= 6) goals['6+']++;
    if (homeGoals + awayGoals >= 7) goals['7+']++;
  }
  
  const gDiff = (gh - ga) / 100000;
  console.log(`\n--- ESCENARIO: ${h} vs ${a} ---`);
  console.log(`Victoria local %: ${(hw/1000).toFixed(2)}%`);
  console.log(`Empate %: ${(d/1000).toFixed(2)}%`);
  console.log(`Victoria visitante %: ${(aw/1000).toFixed(2)}%`);
  console.log(`Goles promedio local: ${(gh/100000).toFixed(2)}`);
  console.log(`Goles promedio visitante: ${(ga/100000).toFixed(2)}`);
  console.log(`Diferencia promedio de goles: ${gDiff.toFixed(2)}`);
  
  for(let k in goals) {
    if (k.includes('+')) {
      console.log(`${k} %: ${(goals[k]/1000).toFixed(2)}%`);
    } else {
      console.log(`${k} %: ${(goals[k]/1000).toFixed(2)}%`);
    }
  }
}

const scenarios = [
  [50, 50],
  [60, 50],
  [70, 65],
  [70, 60],
  [70, 55],
  [70, 50],
  [80, 60],
  [80, 50],
  [90, 40],
  [95, 40]
];

for (const s of scenarios) {
  testScenario(s[0], s[1]);
}
