// Matching inventory and shop art. Painted in local space at the target resolution.
export function drawCitadelArmor(c,item,size){
 const tier=(item.level-90)/10,trim=['','#77fff2','#dfacff','#ffd36b'][tier];
 const ink='#0b1029',base=item.color||'#3c4b90';
 c.save();c.scale(size/144,size/144);c.translate(72,72);
 c.lineJoin='round';c.lineWidth=3;
 const gradient=(...colors)=>{
  const g=c.createLinearGradient(-30,-52,28,53);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
 };
 const plate=gradient('#e6edff',base,'#281f4b',base,ink);
 const rim=gradient('#fffff6',trim,'#603967',trim);
 function draw(shape,fill,stroke=ink){
  const path=new Path2D(shape);c.fillStyle=fill;c.fill(path);c.strokeStyle=stroke;c.stroke(path);
 }
 for(const side of [-1,1]){
  c.save();c.scale(side,1);
  if(item.part==='boots'){
   c.translate(31,0);
   draw('M-23 -48 L19 -51 L14 11 L33 38 L31 52 L-21 52 L-18 16Z',plate);
   draw('M-24 -50 L17 -62 L21 -34 L-3 -15 L-24 -26Z',rim);
   draw('M-16 -12 L-3 -2 L14 -21 L12 11 L0 26 L-13 16Z',plate);
   draw('M-22 36 L14 24 L32 36 L34 48 L-22 48Z',rim);
   for(let i=0;i<tier;i++){c.translate(0,9);draw('M-13 -42 L-3 -36 L10 -48 L-3 -30Z',trim);}
  }else{
   draw('M0 -25 L26 -50 L54 -36 L39 6 L28 46 L0 60Z',plate);
   if(tier>1)draw('M20 -27 L51 -61 L48 -37 L66 -49 L58 -21Z',rim);
   draw('M14 -35 L32 -52 L57 -42 L68 -15 L45 -24 L28 -13Z',plate);
   draw('M23 -40 L34 -45 L54 -38 L60 -28 L35 -36Z',rim);
   draw('M0 -18 L36 -36 L49 -18 L39 7 L0 25Z',plate);
   draw('M0 9 L44 -16 L35 0 L0 23Z',rim);
   for(let i=0;i<3;i++){c.translate(0,12);draw('M0 12 L34 -5 L29 9 L0 25Z',i===tier-1?rim:plate);}
   if(tier===3)draw('M3 -21 L13 -63 L19 -40 L32 -54 L20 -21Z',rim);
  }
  c.restore();
 }
 if(item.part!=='boots'){
  draw('M0 -32 L19 -6 L0 25 L-19 -6Z',rim);
  c.shadowBlur=9;c.shadowColor=trim;
  draw('M0 -21 L10 -6 L0 12 L-10 -6Z',trim);
  draw('M0 -20 L0 8 L-8 -6Z','#fff',trim);
 }
 c.restore();
}
