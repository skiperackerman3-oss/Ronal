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
  
  let seed = 12345;
  const customRng = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  
  for(let i=0; i<100000; i++) {
    const diff = h - a + homeAdv; 
    
    // Smooth arctan scaler:
    // Base goals = 1.15
    // Asymptote at +/- 3.5 goals
    // Divisor 28 slows down the growth
    
    const maxShift = 3.8;
    const shiftHome = maxShift * (2 / Math.PI) * Math.atan(diff / 28);
    const shiftAway = maxShift * (2 / Math.PI) * Math.atan(-diff / 28);
    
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
  }
  
  return {
    h, a, 
    hw: (hw/1000).toFixed(1), d: (d/1000).toFixed(1), aw: (aw/1000).toFixed(1),
    gh: (gh/100000).toFixed(2), ga: (ga/100000).toFixed(2)
  };
}

console.table([
  testFormula(50, 50, 2.5), // reduced home advantage
  testFormula(60, 50, 2.5),
  testFormula(70, 60, 2.5),
  testFormula(70, 55, 2.5),
  testFormula(70, 50, 2.5),
  testFormula(80, 50, 2.5),
  testFormula(90, 40, 2.5),
  testFormula(95, 40, 2.5),
  testFormula(60, 70, 2.5),
]);
