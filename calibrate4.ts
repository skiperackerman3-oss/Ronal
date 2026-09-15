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

function testFormula(h, a, isHome) {
  let hw = 0, d = 0, aw = 0;
  let gh = 0, ga = 0;
  
  let goals = { '0-0': 0, '1-0': 0, '0-1': 0, '1-1': 0, '2-1': 0, '2-0': 0, '3-0': 0, '3-1': 0, '4+': 0, '5+': 0, '6+': 0, '7+': 0 };
  
  let seed = 12345;
  const customRng = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  
  for(let i=0; i<100000; i++) {
    const homeAdv = 2.8;
    const effectiveHome = h + homeAdv;
    const effectiveAway = a;
    const ratingDiff = effectiveHome - effectiveAway;
    
    const maxShift = 3.8;
    const shiftHome = maxShift * (2 / Math.PI) * Math.atan(ratingDiff / 28);
    const shiftAway = maxShift * (2 / Math.PI) * Math.atan(-ratingDiff / 28);
    
    let expHome = 1.15 + shiftHome;
    let expAway = 1.15 + shiftAway;
    
    expHome = Math.max(0.15, expHome);
    expAway = Math.max(0.10, expAway);
    
    const chaos = 0.90 + customRng() * 0.20;
    expHome *= chaos;
    expAway *= chaos;
    
    const r1 = customRng();
    const r2 = customRng();
    const r3 = customRng();
    const rDavidVsGoliath = customRng();

    let homeGoals = simGoals(expHome, r1);
    let awayGoals = simGoals(expAway, r2);

    if (rDavidVsGoliath < 0.10) {
      if (ratingDiff > 5) {
        if (customRng() < 0.65) {
          awayGoals += 1 + (customRng() < 0.3 ? 1 : 0);
          homeGoals = Math.max(0, homeGoals - 1);
        }
      } else if (ratingDiff < -5) {
        if (customRng() < 0.70) {
          homeGoals += 1 + (customRng() < 0.35 ? 1 : 0);
          awayGoals = Math.max(0, awayGoals - 1);
        }
      }
    }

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
  
  return {
    h, a, 
    hw: (hw/1000).toFixed(1) + '%', d: (d/1000).toFixed(1) + '%', aw: (aw/1000).toFixed(1) + '%',
    gh: (gh/100000).toFixed(2), ga: (ga/100000).toFixed(2),
    diff: ((gh-ga)/100000).toFixed(2),
    '0-0': (goals['0-0']/1000).toFixed(1)+'%',
    '7+': (goals['7+']/1000).toFixed(1)+'%'
  };
}

console.table([
  testFormula(50, 50, true),
  testFormula(60, 50, true),
  testFormula(70, 65, true),
  testFormula(70, 60, true),
  testFormula(70, 55, true),
  testFormula(70, 50, true),
  testFormula(80, 60, true),
  testFormula(80, 50, true),
  testFormula(90, 40, true),
  testFormula(95, 40, true),
  testFormula(60, 70, true)
]);
