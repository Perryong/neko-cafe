import type { Appearance } from './residents';
// Small hand-drawn coat studies serve as stable roster portraits even when a cat is moving.
const palettes: Record<string, string[]> = {
  ginger: ['#f5dfbc','#dd9558','#ad673a','#f9e0b9'],
  tuxedo: ['#dce4de','#444943','#343932','#f4edde'],
  cream: ['#eee4c9','#f1dcaa','#d4b980','#fff1cf'],
  tabby: ['#dbe3e9','#a3a6a5','#6e7777','#e7e3d6'],
  calico: ['#f0dcd3','#f7e6c7','#805c47','#fff0d7']
};
export function portrait(appearance: Appearance): string {
  const coat = appearance.coat;
  const [back, fur, stripe, chin] = palettes[coat] ?? palettes.ginger;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=144;
  const c=canvas.getContext('2d')!;
  c.scale(2,2);
  const path=(d:string,color:string)=>{c.fillStyle=color;c.fill(new Path2D(d))};
  const stroke=(d:string,color:string,width:number)=>{c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.stroke(new Path2D(d))};
  c.fillStyle=back;c.fillRect(0,0,72,72);
  path('M14 76 Q18 54 35 52 Q55 53 59 76Z',fur);
  const silhouette='M12 40 Q11 34 14 28 L14 12 Q14 7 18 10 L30 20 Q37 17 45 20 L56 10 Q60 8 60 13 L59 29 Q64 38 60 47 Q54 59 36 61 Q18 60 12 49 Q10 44 12 40Z';
  path(silhouette,fur);
  c.save();c.clip(new Path2D(silhouette));
  if(coat==='ginger'||coat==='tabby'){
    path('M22 16 L29 19 L32 31 Q27 29 22 16 M33 15 L40 14 L37 34 Q34 29 33 15 M44 17 L51 14 L42 30 Q40 31 41 26Z',stripe);
    path('M8 36 L23 39 L10 41 M9 43 L22 45 L10 49 M65 34 L51 39 L64 39 M65 43 L51 46 L64 47',stripe);
  }
  if(coat==='calico'){path('M9 6 Q32 9 32 24 Q31 37 19 40 L9 45Z','#bd7848');path('M44 4 Q38 26 45 34 Q55 40 62 28 L62 4Z','#55534b')}
  if(coat==='tuxedo'){path('M36 33 Q36 43 22 49 Q21 62 37 64 Q57 57 54 48 Q41 42 36 33',chin)}
  c.restore();
  path('M17 14 L26 22 L18 26Z','#d9a19a');path('M56 14 L48 22 L56 25Z','#d9a19a');
  path('M23 48 Q23 42 30 42 Q34 41 36 45 Q40 40 46 43 Q52 45 49 50 Q46 56 36 56 Q27 55 23 48Z',chin);
  const ink=coat==='tuxedo'?'#eee4ca':'#4c4032';
  stroke('M21 39 Q24 35 28 38 M44 38 Q48 35 51 38',ink,2);
  path('M33 44 Q36 42 39 44 L36 47Z','#af7566');stroke('M36 47 Q35 51 32 49 M36 47 Q37 51 40 49','#785a48',1.1);
  stroke('M22 46 L7 43 M22 49 L8 50 M50 46 L64 42 M50 49 L65 50',coat==='tuxedo'?'#ccc8ba':'#987e64',.85);
  // Collar with a small bell.
  stroke('M20 59 Q36 66 52 59',appearance.collar,4.5);
  path('M33 63 A3.5 3.5 0 1 0 39 63 A3.5 3.5 0 1 0 33 63Z','#d8b45a');
  return canvas.toDataURL();
}
