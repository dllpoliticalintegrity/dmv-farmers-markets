// Inlines data/markets.json and data/geo.json into src/index.html -> index.html
const fs=require('fs'),p=f=>require('path').join(__dirname,f);
const markets=JSON.parse(fs.readFileSync(p('data/markets.json')));
const geo=JSON.parse(fs.readFileSync(p('data/geo.json')));
const note=fs.existsSync(p('data/note.txt'))?fs.readFileSync(p('data/note.txt'),'utf8').trim():'';
const j=x=>JSON.stringify(x).replace(/</g,'\\u003c');
const data='window.MARKETS='+j(markets)+';window.GEO='+j(geo)+';window.DATA_NOTE='+j(note)+';';
const html=fs.readFileSync(p('src/index.html'),'utf8').replace('/*DATA*/',()=>data);
fs.writeFileSync(p('index.html'),html);
console.log('index.html',html.length,'bytes,',markets.length,'markets');
