// Single-file solo companion. Include the demo sprites, JSON manifests and current
// region. Only unchanged public artwork from other areas may load on demand.
const fs=require('fs'),path=require('path'),esbuild=require('esbuild');
const base='https://fufbla.github.io/hero-showdown-test/',src='_preview/public/hero-showdown-test/',app=src+'royale/';
const read=file=>fs.readFileSync(file,'utf8');
const assets={};
for(const file of fs.readdirSync(src,{recursive:true})){
 if(!/\.(json|png|webp|jpg|jpeg|svg)$/i.test(file))continue;
 if(!(/\.json$/i.test(file)||/^(royale\/(assets\/(hero\/style-c-accurate\/(face|body|turnaround|hair\/reference-v3)|items|vfx|eris)|four-powers\/|phase-eight\/|welcome\/)|royale-v3-staging\/(kingjames\/(effects|outfits\/kingjames-original|transforms)|starter-suit\/|portals\/))/.test(file)))continue;
 const mime=({'.svg':'image/svg+xml','.json':'application/json','.jpg':'image/jpeg'})[path.extname(file)]||'image/'+path.extname(file).slice(1);
 assets[file]='data:'+mime+';base64,'+fs.readFileSync(src+file).toString('base64');
}
const shim='const files='+JSON.stringify(assets)+';\n'+String.raw`
const publicArt='https://fufbla.github.io/hero-showdown-test/';
function resolve(name){
 const url=new URL(name,publicArt+'royale/');
 if(url.protocol==='data:'||url.protocol==='blob:')return url.href;
 if(!url.href.startsWith(publicArt))throw Error('Only Hero Royale artwork can load here.');
 const k=decodeURI(url.pathname.slice('/hero-showdown-test/'.length));
 if(files[k]&&!files[k].startsWith('blob:')){
  const [meta,b64]=files[k].split(',');
  const str=atob(b64),bytes=new Uint8Array(str.length);
  for(let i=0;i<bytes.length;i++)bytes[i]=str.charCodeAt(i);
  files[k]=URL.createObjectURL(new Blob([bytes],{type:meta.slice(5,-7)}));
 }
 return files[k]||url.href;
}
const srcProp=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
Object.defineProperty(HTMLImageElement.prototype,'src',{...srcProp,set(value){
 const src=resolve(value);
 if(src.startsWith(publicArt))this.crossOrigin='anonymous';
 srcProp.set.call(this,src);
}});
const getFile=window.fetch.bind(window);
window.fetch=(req,opt={})=>{
 if((opt.method||req.method||'GET')!=='GET')throw Error('This demo only reads assets.');
 return getFile(resolve(req.url||req),{...opt,credentials:'omit'});
};
`;
const seed=read(app+'demo.js').split(';\n')[0]+';\n'+
 "const key='hr120-preview:healthia.royale.profiles.v2';if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(window.demoHeroes));";
const inline=(js,module=false)=>'<script'+(module?' type="module"':'')+'>'+js.replace(/<\/script/gi,'<\\/script')+'</script>';
const code=esbuild.buildSync({entryPoints:[app+'release/game.mjs'],bundle:true,write:false,format:'esm',target:'es2022',
 define:{'import.meta.url':JSON.stringify(base+'royale/release/game.mjs'),'Worker':'undefined'},minify:true,legalComments:'none'}).outputFiles[0].text.replace(/location\.assign\(new URL\("\.\.\/",new URL\("[^"]*welcome\/navigation.mjs","[^"]*"\)\.href\)\.href\)/g,'location.reload()');
let html=read(app+'gameplay/index.html').replace(/<base href="[^"]*">/,'<base href="'+base+'royale/">')
 .replace(/<meta http-equiv="Content-Security-Policy".*?<\/script>/,'<meta http-equiv="Content-Security-Policy" content="connect-src blob: data: '+base+'; img-src blob: data: '+base+'; form-action \'none\'">')
 .replace(/<link rel="stylesheet" href="([^"?]+).*?>/g,(_,name)=>{
  const file=src+new URL(name,base+'royale/').pathname.slice('/hero-showdown-test/'.length);
  return '<style>'+read(file).replace(/url\(['"]?([^'")]+)['"]?\)/g,(_,url)=>'url("'+(assets[path.normalize(path.join(path.dirname(file),url)).slice(src.length)]||url)+'")')+'</style>';
 })
 .replace(/<script>try\{if\(!parent.royaleSoundtrack.*?<\/script>/,'')
 .replace(/<script src="\.\.\/assets\/animation\/motion-core\.js"><\/script>.*?<\/body>/,()=>inline(read(src+'assets/animation/motion-core.js'))+inline('(()=>{'+seed+'\n'+shim+'})();')+inline(code,true)+'</body>')
 .replace('<title>James Clan Comics: Hero Royale</title>','<title>Hero Royale · Solo preview</title>')
 .replace('‹ Back to Welcome','‹ Reload demo')
 .replace('Choose a hero. Continue your adventure.','Solo preview • Demo saves stay on this device.');
fs.writeFileSync('_preview/Hero-Royale-120.html',html);
console.log('Solo preview',Math.ceil(html.length/1e6),'MB',Object.keys(assets).length,'embedded assets.',code.match(/location\.assign\(.{0,120}/g)?.filter(s=>s.includes('navigation')));
