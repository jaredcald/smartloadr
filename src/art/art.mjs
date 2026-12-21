// All sizes in SVG viewBox units. Mount as an external image to isolate IDs.
const palettes={
red:'ff7779 ff3446 e32033 c91226 740d1a',
blue:'74b6ff 3587ff 1467ec 1251c5 082d77',
yellow:'fff384 ffda24 ffc415 f4aa04 985a00',
green:'81edaa 39c875 16a657 108546 064b2b',
white:'ffffff eff3f9 dce2eb c4cdda 838e9e',
steel:'e4eaf0 c0c9d4 a1acbb 929dad 576273',
black:'707987 474f5b 303844 222934 0c1018'};
function gradient(id,colors,x=false){
 const stops=colors.split(' ');
 return '<linearGradient id="'+id+'" x2="'+(+x)+'" y2="'+(+!x)+'">'+stops.map((a,i)=>{const [hex,pos]=a.split(':');return '<stop offset="'+(pos??i/(stops.length-1))+'" stop-color="#'+hex+'"/>'}).join('')+'</linearGradient>'
}
const metal=gradient('chrome','5a687a:0 bbc9d8:.06 fafcff:.18 e0e9f1:.27 c0ccd7:.46 8a98aa:.66 657286:.82 9ba8b7:.94 586477:1')+
gradient('shaft','49586c:0 c5d0db:.13 e5edf6:.26 97a5b7:.44 58677b:.76 8596a6:.94 384458:1')+
gradient('edge','131923:0 8493a4:.12 f8fcff:.32 94a1af:.56 455367:.84 141a23:1',true)+
'<pattern id="grip" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 0L7 7M0 7L7 0" stroke="#101c2e" stroke-width="1.1" opacity=".46"/></pattern>'
const colors=Object.entries(palettes).map(([k,v])=>gradient(k,v)).join('')
function rect(x,y,w,h,r,c,o=1){return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c.startsWith('#')?c:'url(#'+c+')'}" opacity="${o}"/>`}
const group=(x,y,s)=>`<g transform="translate(${x} ${y})">${s}</g>`
export function svg(w,h,body,defs=metal+colors){return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${body}</svg>`}
export function bar(){
 let out=rect(504,236,296,28,1,'shaft')+rect(635,236,165,28,0,'grip')+rect(712,236,10,28,0,'chrome')
 out+=rect(1,225,469,50,5,'chrome')+rect(0,227,6,46,2,'edge')+rect(8,225,3,50,1,'#273344',.6)
 for(let i=16;i<468;i+=4)out+=rect(i,226,1,48,0,'#182e49',.13)
 return out+rect(463,225,7,50,0,'#08111f',.32)+rect(470,211,34,78,5,'chrome')+rect(470,214,4,72,2,'#ffffff',.35)+rect(499,212,5,76,2,'#101724',.45)+rect(504,231,7,38,1,'shaft')
}
export function plate({color,width:w,height:h,label}){
 if(!Object.hasOwn(palettes,color)||!(w>=10&&h>=50))throw Error('Invalid plate')
 const r=Math.min(w*.23,8)
 let a=rect(0,0,w,h,r,'#03060a')+rect(.8,1,w-1.6,h-2,r,color)
 a+=rect(2.4,4,Math.max(1.3,w*.065),h-8,2,'#fff',.23)+rect(w-3.9,4,3,h-8,1.5,'#070d17',.28)
 a+=rect(3,2,w-6,3,1.5,'#fff',.3)+rect(3,h-6,w-6,3,1.5,'#0a0c13',.22)
 if(label!=null){const size=Math.min(w*.76,29,h*.35), ink=['white','steel','yellow'].includes(color)?'#101722':'#fff'
 a+=`<text transform="translate(${w/2} ${h/2}) rotate(-90)" y="${size*.35}" text-anchor="middle" fill="${ink}" font-family="Inter,Arial,sans-serif" font-weight="700" font-size="${size}">${String(label).replace(/[^0-9.kglb ]/gi,'')}</text>`}
 return a
}
const collars={"clamp":"<g transform=\"translate(-4 0)\"><rect x=\"28\" y=\"34\" width=\"32\" height=\"44\" rx=\"4\" fill=\"url(#dark)\" stroke=\"#919baa\"/><rect x=\"33\" y=\"36\" width=\"20\" height=\"39\" rx=\"3\" fill=\"url(#dark)\" stroke=\"none\"/><rect x=\"27\" y=\"30\" width=\"31\" height=\"8\" rx=\"2\" fill=\"url(#red)\" stroke=\"none\"/><ellipse cx=\"42\" cy=\"43\" rx=\"4\" ry=\"4\" fill=\"url(#steel)\" stroke=\"#151b22\" stroke-width=\"1\"/><ellipse cx=\"42\" cy=\"43\" rx=\"1.7\" ry=\"1.7\" fill=\"#171d26\" stroke=\"none\" stroke-width=\"1\"/><path d=\"M35 70h15\" fill=\"none\" stroke=\"#657082\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g>","competition":"<g transform=\"translate(-4 0)\"><rect x=\"15\" y=\"34\" width=\"45\" height=\"44\" rx=\"3\" fill=\"url(#steel)\" stroke=\"none\"/><rect x=\"10\" y=\"37\" width=\"9\" height=\"38\" rx=\"2\" fill=\"url(#inner)\" stroke=\"none\"/><rect x=\"51\" y=\"33\" width=\"9\" height=\"46\" rx=\"2\" fill=\"url(#red)\" stroke=\"none\"/><rect x=\"31\" y=\"26\" width=\"7\" height=\"9\" rx=\"2\" fill=\"url(#steel)\" stroke=\"none\"/><rect x=\"24\" y=\"22\" width=\"21\" height=\"6\" rx=\"2\" fill=\"url(#red)\" stroke=\"none\"/><path d=\"M23 40v32\" fill=\"none\" stroke=\"#65717e\" stroke-width=\"1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M26 40v32\" fill=\"none\" stroke=\"#65717e\" stroke-width=\"1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M29 40v32\" fill=\"none\" stroke=\"#65717e\" stroke-width=\"1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M32 40v32\" fill=\"none\" stroke=\"#65717e\" stroke-width=\"1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M35 40v32\" fill=\"none\" stroke=\"#65717e\" stroke-width=\"1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M38 40v32\" fill=\"none\" stroke=\"#65717e\" stroke-width=\"1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M41 40v32\" fill=\"none\" stroke=\"#65717e\" stroke-width=\"1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M44 40v32\" fill=\"none\" stroke=\"#65717e\" stroke-width=\"1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g>","lever":"<g transform=\"translate(-4 0)\"><rect x=\"35\" y=\"36\" width=\"25\" height=\"40\" rx=\"3\" fill=\"url(#steel)\" stroke=\"none\"/><rect x=\"55\" y=\"36\" width=\"3\" height=\"40\" rx=\"2\" fill=\"url(#inner)\" stroke=\"none\"/><path d=\"M47 39L35 20H26\" fill=\"none\" stroke=\"#818d9c\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M47 39L35 20H26\" fill=\"none\" stroke=\"#445163\" stroke-width=\"6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><ellipse cx=\"47\" cy=\"39\" rx=\"4\" ry=\"4\" fill=\"url(#steel)\" stroke=\"#151b22\" stroke-width=\"1\"/><ellipse cx=\"47\" cy=\"39\" rx=\"1.7\" ry=\"1.7\" fill=\"#171d26\" stroke=\"none\" stroke-width=\"1\"/></g>","none":"<g transform=\"translate(-4 0)\"></g>","spring":"<g transform=\"translate(-4 0)\"><path d=\"M47 44L31 8 M57 44L50 8\" fill=\"none\" stroke=\"url(#rim)\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M35 17L31 7M52 17L50 7\" fill=\"none\" stroke=\"#ff3449\" stroke-width=\"6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><rect x=\"40\" y=\"41\" width=\"5\" height=\"30\" rx=\"2\" fill=\"url(#steel)\" stroke=\"#444d59\"/><rect x=\"45\" y=\"41\" width=\"5\" height=\"30\" rx=\"2\" fill=\"url(#steel)\" stroke=\"#444d59\"/><rect x=\"50\" y=\"41\" width=\"5\" height=\"30\" rx=\"2\" fill=\"url(#steel)\" stroke=\"#444d59\"/><rect x=\"55\" y=\"41\" width=\"5\" height=\"30\" rx=\"2\" fill=\"url(#steel)\" stroke=\"#444d59\"/></g>"}
const collarDefs="<linearGradient id=\"dark\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#687482\"/><stop offset=\"0.25\" stop-color=\"#363e4b\"/><stop offset=\"0.5\" stop-color=\"#1e2530\"/><stop offset=\"0.75\" stop-color=\"#10151b\"/><stop offset=\"1\" stop-color=\"#303742\"/></linearGradient><linearGradient id=\"rim\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#ffffff\"/><stop offset=\"0.5\" stop-color=\"#c5ced8\"/><stop offset=\"1\" stop-color=\"#7f8c9c\"/></linearGradient><linearGradient id=\"wire\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#c2cad6\"/><stop offset=\"0.5\" stop-color=\"#ffffff\"/><stop offset=\"1\" stop-color=\"#98a6b7\"/></linearGradient><linearGradient id=\"inner\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#313945\"/><stop offset=\"0.5\" stop-color=\"#707b8c\"/><stop offset=\"1\" stop-color=\"#c2cbd6\"/></linearGradient>"
export function loader(plates=[],collar='none'){
 if(!Object.hasOwn(collars,collar))throw Error('Unknown collar')
 let x=470,body=bar()
 for(const p of plates){
   x-=p.width
   body+=group(x,250-p.height/2,plate(p))
 }
 if(x<(collar==='none'?0:117))throw RangeError('Stack exceeds illustration. Reduce plate display widths.')
 body+='<g transform="translate('+(x-56*50/24)+' 133.33333) scale(2.08333333)">'+collars[collar]+'</g>'
 return svg(800,500,body,metal+colors+collarDefs)
}
