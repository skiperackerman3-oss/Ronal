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

// Evaluate formula
function testFormula(h, a, homeAdv) {
  let hw = 0, d = 0, aw = 0;
  let gh = 0, ga = 0;
  
  let seed = 12345;
  const customRng = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  
  for(let i=0; i<100000; i++) {
    const effectiveHome = h;
    const effectiveAway = a;
    const diff = effectiveHome - effectiveAway + homeAdv; // Including localia in diff
    
    // We want diff=0 to be equal. Let's say base is 1.2
    // If diff is positive, home gets more, away gets less.
    // Use a sigmoid or scaled arctan to bound the expectation.
    // e.g. 1.2 + 2.0 * (2/PI) * Math.atan(diff / 20)
    
    const maxShift = 2.5; // Max goals to add/subtract
    const shiftHome = maxShift * (2 / Math.PI) * Math.atan(diff / 25);
    const shiftAway = maxShift * (2 / Math.PI) * Math.atan(-diff / 25);
    
    // Applying localia as a separate multiplier or flat addition? 
    // Let's just bundle homeAdv into diff for now.
    
    let expHome = 1.15 + shiftHome;
    let expAway = 1.15 + shiftAway;
    
    expHome = Math.max(0.15, expHome);
    expAway = Math.max(0.10, expAway);
    
    const chaos = 0.90 + customRng() * 0.20;
    expHome *= chaos;
    expAway *= chaos;
    
    // rDavidVsGoliath omitted for core calibration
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
  testFormula(50, 50, 3.5),
  testFormula(60, 50, 3.5),
  testFormula(70, 60, 3.5),
  testFormula(70, 55, 3.5),
  testFormula(70, 50, 3.5),
  testFormula(80, 50, 3.5),
  testFormula(90, 40, 3.5),
  testFormula(95, 40, 3.5),
  // Invert
  testFormula(60, 70, 3.5),
]);
