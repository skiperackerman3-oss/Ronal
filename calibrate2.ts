const simGoals = (lambda, p1) => {
  let k = 0;
  let probability = Math.exp(-lambda);
  let cumulative = probability;
  while (p1 >= cumulative && k < 30) {
    k++;
    probability = (probability * lambda) / k;
    cumulative += probability;
  }
  return k;
};

function testFormula(h, a, homeAdv) {
  let hw = 0, d = 0, aw = 0;
  let gh = 0, ga = 0;
  let goals7Plus = 0;
  
  let seed = 12345;
  const customRng = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  
  for(let i=0; i<100000; i++) {
    const diff = h - a + homeAdv; 
    
    // Using a hybrid: linear in center, asymptotic at tails. Or just a wider atan.
    // e.g. base = 1.15
    // maxShift = 3.5 -> up to 4.65 expected goals
    // scale = 30
    
    const shiftHome = 3.5 * (2 / Math.PI) * Math.atan(diff / 25);
    const shiftAway = 3.5 * (2 / Math.PI) * Math.atan(-diff / 25);
    
    let expHome = 1.15 + shiftHome;
    let expAway = 1.15 + shiftAway;
    
    expHome = Math.max(0.15, expHome);
    expAway = Math.max(0.10, expAway);
    
    const chaos = 0.90 + customRng() * 0.20;
    expHome *= chaos;
    expAway *= chaos;
    
    const homeGoals = simGoals(expHome, customRng());
    const awayGoals = simGoals(expAway, customRng());
    
    if (homeGoals > awayGoals) hw++;
    else if (homeGoals < awayGoals) aw++;
    else d++;
    
    gh += homeGoals;
    ga += awayGoals;
    
    if (homeGoals + awayGoals >= 7) goals7Plus++;
  }
  
  return {
    h, a, 
    hw: (hw/1000).toFixed(1), d: (d/1000).toFixed(1), aw: (aw/1000).toFixed(1),
    gh: (gh/100000).toFixed(2), ga: (ga/100000).toFixed(2),
    '7+': (goals7Plus/1000).toFixed(2) + '%'
  };
}

console.table([
  testFormula(50, 50, 3.5),
  testFormula(60, 50, 3.5),
  testFormula(70, 60, 3.5),
  testFormula(70, 55, 3.5),
  testFormula(70, 50, 3.5),
  testFormula(80, 50, 3.5),
  testFormula(90, 40, 3.5),
  testFormula(95, 40, 3.5),
  testFormula(60, 70, 3.5),
]);
