/* Reproducible fixture. All envelope values are synthetic. No media required. */
const {presets, makePreset, compose, edl, replay} = require('./cut_model.cjs')
const {createHash} = require('node:crypto')
const fs = require('node:fs')
const hash = x => createHash('sha256').update(JSON.stringify(x)).digest('hex')
const list = (n,fn) => Array.from({length:n},(_,i)=>fn(i))
function catalog() {
  const pool = require('./scenes.json')
  const songs = {}
  for (const [i, preset] of presets.entries()) {
    const peaks = list(14400, n => ((n + 3*i) * 37 + Math.floor(n/48)*11) % 251)
    const bars = list(600, n => 120 + Math.round(80*Math.sin(0.1*n + i)))
    songs[preset.key] = {peaks,bars,sha:hash([peaks,bars])}
  }
  return {pool,songs,catalog:hash([pool,songs])}
}
if (require.main === module) {
  const data = catalog()
  const [action='list', key='Night-Run'] = process.argv.slice(2)
  if (action === 'fixture') {
    process.stdout.write(JSON.stringify({catalog:data}))
  } else if (action === 'list') {
    for (const {name,key} of presets) {
      const {edit} = compose(data, makePreset(data,key))
      console.log(name, key, edit.shots.length, 'shots', edit.frames, 'frames')
    }
  } else if (action === 'plan') {
    const {edit} = compose(data, makePreset(data,key))
    console.log(JSON.stringify(edit,null,2))
  } else if (action === 'edl') {
    const {edit} = replay(data,JSON.parse(fs.readFileSync(0,'utf8')))
    process.stdout.write(edl(data,edit))
  } else throw Error('Expected list, fixture, plan or edl')
}
module.exports = {catalog}
