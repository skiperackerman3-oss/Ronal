const m = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
function test(r, l) {
  let d = new Date(2026, 6, 15);
  d.setDate(d.getDate() + (r-1)*7);
  console.log(`Round ${r}: ${d.getDate()} ${m[d.getMonth()]}`);
  let ld = new Date(d);
  const offs = [4,8,11,15,18,22];
  for(let i=0; i<l; i++){
    let step = new Date(2026, 6, 15);
    step.setDate(step.getDate() + (r-1)*7 + offs[i]);
    console.log(`Liguilla ${i+1}: ${step.getDate()} ${m[step.getMonth()]}`);
  }
}
test(22, 6);
