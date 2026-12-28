/* Pure timeline search. Works in Node and as an offline script in Cutroom. */
;(function(root){
'use strict'
const boundaries=[0,3576,7152,10728,14400]
const end=14400,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),round=x=>Math.round(x*1000)/1000
const check=(test,msg)=>{if(!test)throw Error(msg)}
function rng(seed){
 let a=seed>>>0
 return function(){a=(a+0x6d2b79f5)>>>0;let t=Math.imul(a^a>>>15,1|a);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296}
}
const palettes={
 skyline:['#32719d','#b7477c','#fb8743','#85b9e5'],
 tungsten:['#db5b23','#ffab43','#e73742','#c28252'],
 ultraviolet:['#4265f4','#a054ed','#7730ac','#e374b4'],
 deep:['#25389c','#248dce','#28b38c','#82cae4'],
 copper:['#ab2e32','#e67f5d','#c39a52','#72b3a4']
}
const presets=[
 {name:'Foundry',key:'Night-Run',color:'tungsten',members:[1,2,5,6,8,9,10,11,13],seed:491,pace:15,light:32,motion:77,palette:81,flow:25,detail:65},
 {name:'Littoral',key:'Blue-Depths',color:'deep',members:[1,3,4,7,8,9,12,14],seed:1706,pace:7,light:42,motion:32,palette:89,flow:88,detail:49},
 {name:'Day Shift',key:'Last-Local',color:'skyline',members:[1,3,4,5,9,11,12,13,14],seed:6331,pace:11,light:65,motion:60,palette:78,flow:69,detail:78}
]
function makePreset(data,k){
 const f=presets.find(x=>x.key===k)
 check(f,'Unknown mix')
 const options={...f,members:f.members.filter(i=>data.pool[i]),colors:palettes[f.color].slice()}
 delete options.name;delete options.color
 if(options.members.length<4)options.members=Object.keys(data.pool).map(Number)
 return options
}
const pct=['motion','light','detail','palette','flow']
function normal(data,options){
 check(options&&typeof options==='object','Expected settings')
 const {seed,key,pace,members,colors}=options
 check(typeof key==='string'&&Object.hasOwn(data.songs,key),'Unknown recording')
 check(Number.isInteger(seed)&&seed>=0&&seed<=99999999,'Seed must be an integer from 0 to 99999999')
 check(Number.isInteger(pace)&&pace>=5&&pace<=20,'Choose 5 to 20 shots per song')
 check(Array.isArray(members)&&members.length>=4&&members.length<=14&&members.every(i=>Number.isInteger(i)&&Object.hasOwn(data.pool,i))&&new Set(members).size===members.length,'Keep at least four different worlds')
 check(Array.isArray(colors)&&colors.length===4&&colors.every(c=>typeof c==='string'&&/^#[0-9A-Fa-f]{6}$/.test(c)),'Choose four accent colors')
 const o={key,seed,pace,members:members.slice().sort((a,b)=>a-b),colors:colors.map(c=>c.toLowerCase())}
 for(const k of pct){const n=options[k];check(Number.isInteger(n)&&n>=0&&n<=100,'Check '+k);o[k]=n}
 return o
}
function lab(rgb){
 const lin=n=>{n/=255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4}
 const r=lin(rgb[0]),g=lin(rgb[1]),b=lin(rgb[2])
 const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b)
 const m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b)
 const s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b)
 return [.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s]
}
function hex(color){return color.slice(0,3).reduce((x,c)=>x+clamp(Math.round(c),0,255).toString(16).padStart(2,'0'),'#')}
function scoreColor(A,B){
 const delta=(A[1]-B[1])**2+(A[2]-B[2])**2+.09*(A[0]-B[0])**2
 return 1/(1+delta*48)
}
function timing(song,n){
 const s=[]
 for(let m=0;m<4;m++){
  const a=boundaries[m],b=boundaries[m+1]
  let start=a
  for(let i=0;i<n;i++){
   let cut=b
   if(i<n-1){
    const mid=Math.round(a+(b-a)*(i+1)/n),reach=Math.min(35,Math.floor(.18*(b-a)/n))
    let best=-Infinity;cut=mid
    for(let f=mid-reach;f<=mid+reach;f++){
     const merit=song.peaks[f]-.11*255*((f-mid)/reach)**2
     if(merit>best){best=merit;cut=f}
    }
   }
   check(cut-start>=96,'A cut is too short')
   s.push({first:start,end:cut,music:m});start=cut
  }
 }
 return s
}
function validate(data,cut,checkShape=true){
 check(cut&&cut.schema==='aftershift-relay/1'&&cut.fps===24&&cut.frames===end&&cut.revision===3,'Choose a Cutroom edit')
 const o=normal(data,cut.setup)
 const same=cut.catalog===data.catalog||typeof cut.catalog==='string'&&!!data.compatible&&Object.hasOwn(data.compatible,cut.catalog)&&o.members.every(i=>data.compatible[cut.catalog].includes(i))
 check(cut.key===o.key&&cut.music===data.songs[o.key].sha&&same,'Different recording or scan')
 const v=timing(data.songs[o.key],o.pace)
 check(Array.isArray(cut.shots)&&cut.shots.length===v.length,'Check the timeline length')
 let seen={}
 cut.shots.forEach((s,j)=>{
  const i=s.scene,t=s.inFrame,len=s.end-s.first
  check(o.members.includes(i)&&Number.isInteger(t)&&t%48===0&&t>=192&&t+len<=end-96,'Invalid shot or source at '+(j+1))
  check(s.first===v[j].first&&s.end===v[j].end&&s.music===v[j].music,'Invalid timeline at '+(j+1))
  const spans=seen[i]||(seen[i]=[])
  check(spans.every(r=>r[1]<=t||t+len<=r[0]),'Repeated frames at '+(j+1))
  spans.push([t,t+len])
 })
 if(checkShape)check(Array.isArray(cut.pins)&&cut.pins.every(i=>Number.isInteger(i)&&i>=0&&i<v.length)&&new Set(cut.pins).size===cut.pins.length,'Invalid shot lock')
 return o
}
function windows(data,pool,count){
 const rows=[]
 for(const i of pool){
  const source=data.pool[i].v
  const n=Math.ceil(count/48)
  let values=Array(8).fill(0)
  for(let j=4;j<4+n;j++)for(let b=0;b<8;b++)values[b]+=source[j][b]
  for(let t=4;t*48+count<=end-96;t++){
   if(t>4)for(let b=0;b<8;b++)values[b]+=source[t+n-1][b]-source[t-1][b]
   const x=values.map(f=>f/n)
   const light=clamp((x[3]-12)/87),motion=clamp((x[7]-13)/124),detail=clamp((x[6]-10)/65)
   rows.push({i,t:t*48,count,accent:lab(x),rgb:hex(x),light,motion,detail,
    first:source[t],last:source[t+n-1]})
  }
 }
 return rows
}
function compose(data,options,locked={},steps=4){
 const o=normal(data,options)
 const song=data.songs[o.key],s=timing(song,o.pace)
 const r=rng(o.seed),n=s.length
 const pins=Object.keys(locked).map(Number).sort((a,b)=>a-b)
 const fixed=new Set(pins)
 check(pins.every(i=>Number.isInteger(i)&&i>=0&&i<n),'Shot does not exist at this pace')
 const targets=o.colors.map(v=>lab([1,3,5].map(i=>parseInt(v.slice(i,i+2),16))))
 const byLength=new Map()
 function choices(j){
  const len=s[j].end-s[j].first,k=Math.ceil(len/48)
  if(!byLength.has(k))byLength.set(k,windows(data,o.members,48*k))
  return byLength.get(k)
 }
 const wish=s.map(slot=>{
  const env=song.bars.slice(Math.floor(slot.first/24),Math.ceil(slot.end/24))
  const level=env.reduce((a,b)=>a+b,0)/env.length/255
  return {color:targets[slot.music],light:clamp(o.light/100+.18*(level-.5)),motion:clamp(o.motion/100+.7*(level-.55)),
   detail:o.detail/100}
 })
 function quality(w,g){
  const hue=scoreColor(w.accent,g.color)
  const l=1-Math.abs(w.light-g.light),m=1-Math.abs(w.motion-g.motion),d=1-Math.abs(w.detail-g.detail)
  const c=o.palette/80
  return (.52*l+.74*m+.42*d+c*hue)/(1.68+c)
 }
 function pair(a,b){
  if(!a||!b)return 0
  let zones=0
  for(let i=8;i<16;i++)zones+=Math.abs(a.last[i]-b.first[i])
  const near=1/(1+zones/200)
  const preferred=1-Math.abs(near-(.17+.72*o.flow/100))
  return .19*preferred-(a.i===b.i?.23:0)
 }
 // An assignment has local costs, two neighboring joins, and a quadratic penalty
 // on concentrating too many shots in a single world.
 const current=new Array(n).fill(null),tally=Array(15).fill(0)
 let visited=0
 function valid(j,w){
  const until=w.t+s[j].end-s[j].first
  for(let a=0;a<n;a++){
   const q=current[a]
   if(q&&w.i===q.i&&w.t<q.t+s[a].end-s[a].first&&q.t<until)return false
  }
  return true
 }
 function place(j,w){current[j]=w;tally[w.i]++}
 function spread(c){return .10*(c-1)*c*o.members.length/(2*n)}
 function objective(){
  let total=0
  for(let j=0;j<n;j++)total+=quality(current[j],wish[j])+pair(current[j-1],current[j])
  for(const c of tally)total-=spread(c)
  return round(100*total/(n+.19*(n-1)))
 }
 function shotList(){
  return current.map((w,j)=>({...s[j],scene:w.i,inFrame:w.t,fit:round(100*quality(w,wish[j])),accent:w.rgb}))
 }
 for(const j of pins){
  const t=locked[j]
  check(t&&t.first===s[j].first&&t.end===s[j].end,'Clear locks to change the mix or pacing')
  const w=choices(j).find(w=>w.i===t.scene&&w.t===t.inFrame)
  check(w&&valid(j,w),'A locked shot is unavailable. Restore its world or clear the lock.')
  place(j,w)
 }
 // Construct a valid reference before optimizing any similarities.
 for(let j=0;j<n;j++){
  if(fixed.has(j))continue
  const list=choices(j)
  const seed=Math.floor(r()*list.length)
  for(let a=0;a<list.length;a++){
   const w=list[(a+seed)%list.length]
   if(valid(j,w)){place(j,w);break}
  }
  check(current[j],'Not enough unused footage. Include more worlds or release some locks.')
 }
 const scores=[objective()],before=shotList()
 for(let pass=0;pass<steps;pass++){
  let changes=0
  const order=Array.from({length:n},(_,i)=>pass%2?n-1-i:i)
  for(const j of order){
   if(fixed.has(j))continue
   const last=current[j],left=current[j-1],right=current[j+1]
   current[j]=null;tally[last.i]--
   function cost(w){
    return quality(w,wish[j])+pair(left,w)+pair(w,right)-.10*tally[w.i]*o.members.length/n
   }
   let best=last,hi=cost(last)
   const tie=.006*r()
   for(const w of choices(j)){
    visited++
    const score=cost(w)
    if(score>hi+tie&&valid(j,w)){best=w;hi=score}
   }
   if(last!==best)changes++
   place(j,best)
  }
  scores.push(objective())
  check(scores.at(-1)>=scores.at(-2),'Score regressed')
  if(!changes)break
 }
 const shots=shotList()
 const catalog=Object.keys(data.compatible||{}).find(key=>o.members.every(i=>data.compatible[key].includes(i)))||data.catalog
 const out={schema:'aftershift-relay/1',revision:3,key:o.key,frames:end,fps:24,music:song.sha,catalog,setup:o,pins,shots,
  search:{scores,visited,levels:wish.map(v=>Math.round(v.motion*100)),worlds:tally.filter(x=>x>0).length}}
 validate(data,out)
 return {edit:out,before}
}
function replay(data,cut){
 const o=validate(data,cut),fixed=Object.fromEntries(cut.pins.map(j=>[j,cut.shots[j]]))
 const result=compose({...data,catalog:cut.catalog},o,fixed)
 check(result.edit.shots.every((s,j)=>s.inFrame===cut.shots[j].inFrame&&s.scene===cut.shots[j].scene),'These cuts differ from the recorded settings')
 return result
}
function timecode(f){return [Math.floor(f/86400),Math.floor(f/1440)%60,Math.floor(f/24)%60,f%24].map(n=>String(n).padStart(2,'0')).join(':')}
function edl(data,cut){
 validate(data,cut)
 const lines=['TITLE: '+cut.key,'FCM: NON-DROP FRAME','']
 const id=n=>String(n).padStart(3,'0'),tc=timecode
 cut.shots.forEach((s,j)=>{
  const reel='AS'+String(s.scene).padStart(2,'0')
  lines.push(id(j+1)+'  '+reel+'     V     C        '+[s.inFrame,s.inFrame+s.end-s.first,s.first,s.end].map(tc).join(' '),
   '* FROM CLIP NAME: '+data.pool[s.scene].path.split('/').pop(),'')
 })
 lines.push(id(cut.shots.length+1)+'  MUSIC    AA    C        '+[0,end,0,end].map(tc).join(' '),'* FROM CLIP NAME: '+cut.key+'.m4a','')
 return lines.join('\r\n')
}
const api={compose,edl,validate,replay,timing,normal,lab,hex,makePreset,presets,palettes,timecode}
if(typeof module==='object'&&module.exports)module.exports=api
else root.CutModel=Object.freeze(api)
})(globalThis)
