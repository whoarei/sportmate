import test from 'node:test';
import assert from 'node:assert/strict';
import {JumpDetector,bodySample} from '../../docs/tools/jump-rope/detector.mjs';

const standing = {hip:.53,left:.89,right:.89,height:.75};
function sample(rise=0, ankleRise=rise) {
  return {...standing,hip:standing.hip-rise,left:standing.left-ankleRise,right:standing.right-ankleRise};
}
function sequence() {
  const d = new JumpDetector();
  let now = 0, count = 0;
  function feed(s,ms) {
    now += ms;
    if (d.update(s,now)) count++;
  }
  for (let i=0;i<35;i++) feed(sample(),30);
  assert.equal(d.ready,true);
  return {feed,d,count:()=>count};
}
for (const [tempo,height] of [[85,.045],[155,.027],[190,.024]]) {
  test('counts 100 complete jumps at '+tempo+' jumps/min',()=>{
    const s = sequence();
    const cycle = 60000/tempo;
    for (let n=0;n<100;n++) {
      for (let i=0;i<12;i++) {
        const rise = height*Math.max(0,Math.sin(Math.PI*(i-2)/7));
        s.feed(sample(rise),cycle/12);
      }
    }
    assert.equal(s.count(),100);
  });
}
test('ignores stationary jitter, knee bends, single foot lifts and stops',()=>{
  const s = sequence();
  for(let i=0;i<150;i++) s.feed(sample(.003*Math.sin(i)),33);
  for(let i=0;i<120;i++) s.feed(sample(.04*Math.sin(i/9),0),33);
  for(let i=0;i<120;i++) s.feed({...sample(.03,.04),right:standing.right},33);
  for(let i=0;i<60;i++) s.feed(sample(),33);
  assert.equal(s.count(),0);
});
test('discards incomplete jumps across missing poses and frame gaps',()=>{
  for(const lost of [true,false]) {
    const s = sequence();
    s.feed(sample(.045),30);
    if(lost) s.feed(null,30);
    s.feed(sample(),lost?30:600);
    assert.equal(s.count(),0);
    assert.equal(s.d.ready,false);
    for(let i=0;i<35;i++) s.feed(sample(),30);
    s.feed(sample(.045),30);
    s.feed(sample(),120);
    assert.equal(s.count(),1);
  }
});
test('requires a visible head, hips and both feet within frame',()=>{
  const points = Array.from({length:33},()=>({x:.5,y:.5,visibility:.9}));
  points[0].y=.14;
  for(const i of [11,12]) points[i].y=.3;
  for(const i of [23,24]) points[i].y=.53;
  for(const i of [27,28,31,32]) points[i].y=.89;
  assert.deepEqual(bodySample(points),standing);
  points[27].visibility=.2;
  assert.equal(bodySample(points),null);
  points[27].visibility=.9;
  points[32].y=1.01;
  assert.equal(bodySample(points),null);
  assert.equal(bodySample(undefined),null);
});
