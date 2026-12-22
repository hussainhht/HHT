const { chromium }=require('playwright'),fs=require('fs'),sharp=require('sharp'),{default:AxeBuilder}=require('@axe-core/playwright')
;(async()=>{
const b=await chromium.launch(),slugs=fs.readdirSync('src/worlds').filter(n=>n!=='index.ts')
try{
for(let width of [1440,390]){
 const h=width===390?844:900, context=await b.newContext({viewport:{width,height:h},reducedMotion:'reduce'})
 const p=await context.newPage(), tiles=[]
 let slug
 p.on('pageerror',e=>console.log(slug,e.message.slice(0,100)))
 for(slug of slugs){
 if(process.env.UPDATE_ONLY && !['net-cat','hht-js','tetris-optimizer'].includes(slug)){
 const w=width===390?156:280,th=Math.round(w*h/width)
 tiles.push({input:await sharp(__dirname+'/'+slug+'-'+width+'.jpg').resize(w,th).toBuffer(),left:(tiles.length%4)*(w+4),top:Math.floor(tiles.length/4)*(th+4)})
 continue
 }
 const url='http://localhost:'+process.argv[2]+(process.argv[3]||'')+'/work/'+slug+'/'
 await p.goto(url,{timeout:60000})
 await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].filter(i=>i.src&&i.offsetWidth).map(async i=>{i.loading='eager';await i.decode()}))})
 const info=await p.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,document.querySelector('h1')?.innerText,document.querySelectorAll('main a[data-shot]').length,Array.from(document.querySelectorAll('main [aria-labelledby]')).filter(el=>el.getAttribute('aria-labelledby').split(' ').some(id=>!document.getElementById(id))).map(e=>e.getAttribute('aria-labelledby'))])
 const file=__dirname+'/'+slug+'-'+width+'.jpg'
 await p.screenshot({path:file,quality:78,timeout:30000})
 const w=width===390?156:280,th=Math.round(w*h/width)
 tiles.push({input:await sharp(file).resize(w,th).toBuffer(),left:(tiles.length%4)*(w+4),top:Math.floor(tiles.length/4)*(th+4)})
 console.log(slug,width,JSON.stringify(info))
 if(['atm-management-system','ascii-art-web','net-cat','hht-js'].includes(slug)){
 const a=await new AxeBuilder({page:p}).include('main').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()
 for(const v of a.violations.filter(v=>['serious','critical'].includes(v.impact))) console.log('axe',slug,v.id,v.nodes[0].target)
 }
 }
 const w=width===390?156:280
 await sharp({create:{width:(w+4)*4,height:(Math.round(w*h/width)+4)*5,channels:3,background:'#555'}}).composite(tiles).jpeg().toFile(__dirname+'/overview-'+width+'.jpg')
 await context.close()
}
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
