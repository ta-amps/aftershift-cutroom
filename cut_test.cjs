const fs=require('node:fs'),assert=require('node:assert/strict')
const m=require('./cut_model.cjs')
const input=JSON.parse(fs.readFileSync(0,'utf8')),d=input.catalog
const row=(name,edit)=>({name,edit,edl:m.edl(d,edit)})
if(input.task==='replay'){
 const {edit}=m.replay(d,input.card)
 process.stdout.write(JSON.stringify(row('Custom',edit)))
}else{
 const result=[]
 for(const item of m.presets){
  const options=m.makePreset(d,item.key),a=m.compose(d,options)
  const {edit}=a
  assert.deepEqual(m.replay(d,edit),a)
  assert.equal(edit.shots.length,options.pace*4)
  assert.equal(edit.search.levels.length,edit.shots.length)
  assert(edit.search.scores.at(-1)>edit.search.scores[0])
  assert(edit.search.scores.every((n,k)=>n>=(edit.search.scores[k-1]||0)))
  const alt=m.compose(d,{...options,seed:options.seed+7},{0:edit.shots[0],5:edit.shots[5]})
  assert.deepEqual(alt.edit.shots[0],edit.shots[0])
  assert.deepEqual(alt.edit.shots[5],edit.shots[5])
  assert.notDeepEqual(edit.shots.slice(6),alt.edit.shots.slice(6))
  assert.deepEqual(m.replay(d,alt.edit),alt)
  for(const pace of [5,20]){
   const v=m.compose(d,{...options,pace}, {}, 1)
   m.validate(d,v.edit)
  }
  const bad=b=>{const p=structuredClone(edit);b(p);assert.throws(()=>m.replay(d,p))}
  bad(p=>p.key='unavailable');bad(p=>p.music='');bad(p=>p.shots[0].inFrame++)
  bad(p=>p.shots[0].first++);bad(p=>p.shots[4].end--);bad(p=>p.shots[4].scene=0)
  bad(p=>p.shots[2].inFrame=-192);bad(p=>p.shots.pop());bad(p=>p.pins.push(9000))
  bad(p=>{const [a,b]=p.shots;b.inFrame=a.inFrame;b.scene=a.scene})
  bad(p=>p.setup.colors=['white']);bad(p=>p.setup.pace=99);bad(p=>p.setup.members=[1,2])
  bad(p=>p.setup.colors[3]='#00000g');bad(p=>p.setup.seed=-1);bad(p=>p.catalog='changed')
  result.push(row(item.name,edit))
  console.error('PASS',item.name,edit.search.worlds,'worlds',edit.search.visited,'choices',edit.search.scores)
 }
 process.stdout.write(JSON.stringify(result))
}
