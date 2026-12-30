/* Two luminous streams of evaluation trials. Curves and particle tracks are
   generated once, then only the moving highlights are composited per frame. */
(() => {
  const canvas = document.querySelector('#routes');
  const button = document.querySelector('#motion');
  const ctx = canvas.getContext('2d');
  if (!ctx) { button.hidden = true; return; }
  const width = 620, height = 480;
  const layer = document.createElement('canvas');
  layer.width = canvas.width;
  layer.height = canvas.height;
  const pen = layer.getContext('2d');
  const scale = canvas.width / width;
  ctx.scale(scale, scale);
  pen.scale(scale, scale);
  const teal = '78,255,217', warm = '255,150,76', sky = '151,205,255', pearl = '233,255,255';
  const tau = Math.PI * 2;
  const ink = (rgb, alpha) => 'rgba(' + rgb + ',' + alpha + ')';
  let seed = 1987;
  function rand() {
    seed = Math.imul(48271, seed) >>> 0;
    return seed / 4294967296;
  }
  function disc(c, x, y, r, color) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fillStyle = color;
    c.fill();
  }
  function bloom(c, x, y, radius, rgb, alpha) {
    const g = c.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, ink(rgb, alpha));
    g.addColorStop(.23, ink(rgb, alpha * .46));
    g.addColorStop(.60, ink(rgb, alpha * .13));
    g.addColorStop(1, ink(rgb, 0));
    disc(c, x, y, radius, g);
  }
  function ring(x, y, radius, color, stroke, from=0, to=tau) {
    pen.beginPath(); pen.arc(x, y, radius, from, to);
    pen.strokeStyle = color; pen.lineWidth = stroke; pen.stroke();
  }
  function star(x, y, r, rgb, strength = 1) {
    bloom(pen, x, y, r * 6, rgb, .36 * strength);
    bloom(pen, x, y, r * 2.6, rgb, .65 * strength);
    disc(pen, x, y, r, ink(rgb, strength));
    disc(pen, x, y, r * .68, ink(pearl, strength));
    ring(x, y, r * 1.85, ink(rgb, strength * .62), 1);
    ring(x, y, r * 2.23, ink(rgb, strength * .26), .75);
  }
  function path(start, coords) {
    const pts = [start];
    let a = start;
    for (const [x1,y1,x2,y2,x,y] of coords) {
      for(let i=1; i<=140; i++) {
        const t=i/140, u=1-t;
        pts.push([u*u*u*a[0]+3*u*u*t*x1+3*u*t*t*x2+t*t*t*x,
                  u*u*u*a[1]+3*u*u*t*y1+3*u*t*t*y2+t*t*t*y]);
      }
      a=[x,y];
    }
    return pts.map(([x,y],i) => {
      const prev=pts[i-1] || pts[0], next=pts[i+1] || pts[i];
      const dx=next[0]-prev[0],dy=next[1]-prev[1],l=Math.hypot(dx,dy)||1;
      return {x,y,nx:-dy/l,ny:dx/l};
    });
  }
  function shape(points, color, deviation, thickness, density=1, flow=true) {
    let count = Math.ceil(46 * density);
    for (let n = 0; n < count; n++) {
      const p=n/count;
      const phase=(p*2.9+rand()*.07)*tau;
      const shell=.32+rand()*.62, wiggle=rand()*2.4;
      const track = [];
      const shine = (n % 9 === 0 ? .58 : .22 + .08 * Math.sin(phase)) * thickness;
      pen.beginPath();
      for(let j=0; j<points.length; j++) {
        const f = j/(points.length - 1);
        const {x,y,nx,ny} = points[j];
        const taper=Math.pow(Math.max(0,Math.sin(Math.PI*f)),.66);
        const radius=deviation * taper;
        const offset=radius*(Math.sin(f*Math.PI*(1.43+wiggle*.17)+phase)*.53*shell+
                     Math.cos(f*Math.PI*3.54+phase*.4)*.25 + (p-.5)*.75);
        const px=x+nx*offset, py=y+ny*offset;
        if(!j)pen.moveTo(px,py); else pen.lineTo(px,py);
        track.push([px,py]);
      }
      pen.lineWidth = .38 + rand()*.68;
      pen.strokeStyle = ink(color,shine);
      pen.stroke();
      for(let i=0;i<35*density;i++) {
        const j=Math.floor(rand()*track.length);
        const [px,py]=track[j];
        const scatter=(Math.pow(rand(),4)*23+1)*Math.sin(Math.PI*j/track.length);
        const r=.25 + rand()**2*.92;
        disc(pen,px+scatter*(rand()-.5)*2,py+scatter*(rand()-.5)*2,r,ink(color, (.15+rand()*.67)*thickness));
      }
      if (flow && n % 3 === 0) trails.push({track,color,phase:rand(),speed:1200/(points.length*19)*(rand()*.58+.65),r:rand()*1.08+.78});
    }
  }
  const trails=[];
  pen.globalCompositeOperation='lighter';
  bloom(pen,332,220,240,'20,80,133',.29);
  bloom(pen,370,132,125,teal,.10);
  bloom(pen,355,315,116,warm,.085);
  // Radial registration marks around the point of choice.
  for(const radius of [42,64,95,142,204,256,340]) {
    const alpha=radius < 200 ? .13 : .075;
    ring(205,235,radius,ink(sky,alpha),.72,-.88,.79);
    ring(205,235,radius,ink(sky,alpha),.72,1.36,2.45);
    ring(205,235,radius,ink(sky,alpha),.72,3.93,4.75);
  }
  for (let i=0;i<850;i++) {
    const x=rand()*610, y=rand()*470;
    const d=((x-303)/320)**2+((y-236)/221)**2;
    if (d>1) continue;
    disc(pen,x,y,.27+rand()*.93,ink(sky,(1-d)*(.075+rand()*.65)));
  }
  const knot=[205,235], admit=[449,105], revisit=[465,301], origin=[61,235];
  const entry=path(origin,[[119,236,148,235,...knot]]);
  const up=path(knot,[[282,235,320,98,...admit]]);
  const down=path(knot,[[294,244,305,285,...revisit]]);
  const loop=path(revisit,[[536,367,398,377,330,348],[258,317,261,253,...knot]]);
  const forks=[
    path(admit,[[500,105,499,42,558,42]]),
    path(admit,[[514,105,523,106,579,106]]),
    path(admit,[[508,105,497,166,553,166]])
  ];
  const feeders=[
    path([81,149],[[126,149,125,227,...knot]]),
    path([81,321],[[126,321,125,243,...knot]])
  ];
  for(const branch of feeders)shape(branch,sky,5,.28,.19,false);
  for(const branch of forks)shape(branch,teal,5,.55,.29);
  shape(entry,sky,23,.78,.72);
  shape(up,teal,36,.82,1.28);
  shape(down,warm,27,.78,1);
  shape(loop,warm,19,.8,.82);
  for(let n=0;n<2;n++)star(81,n===0?149:321,3.1,sky,.65);
  star(...origin,5.4,sky);
  star(...knot,12.2,pearl);
  star(...admit,8.6,teal);
  star(...revisit,8.1,warm);
  star(558,42,3.1,teal,.74);
  star(579,106,4.4,teal,.9);
  star(553,166,3.1,teal,.74);
  for(let i=0;i<90;i++) {
    const angle=i*tau/90;
    ring(...knot,36,ink(sky,i%5===0?.42:.22),i%5===0?3:1,angle,angle+.013);
  }
  function paint(time) {
    ctx.clearRect(0,0,width,height);
    ctx.globalCompositeOperation='source-over';
    ctx.drawImage(layer,0,0,width,height);
    ctx.globalCompositeOperation='lighter';
    for (const {track,color,phase,speed,r} of trails) {
      const timePos=(phase+time*.001*speed)%1;
      const index=Math.floor(timePos*(track.length-1));
      const [x,y]=track[index];
      const alpha=Math.min(1,Math.sin(Math.PI*timePos)*3);
      for(let i=1;i<9;i++){
        const point=track[index-i];
        if (point) disc(ctx,point[0],point[1],r*(1-i/10),ink(color,alpha*(1-i/9)*.6));
      }
      bloom(ctx,x,y,r*6,color,.38*alpha);
      disc(ctx,x,y,r,ink(pearl,alpha));
    }
    for(const [x,y,offset,color] of [[449,105,0,teal],[465,301,2250,warm]]){
      const p=((time+offset)%4500)/4500;
      ctx.beginPath();ctx.arc(x,y,19+p*39,0,tau);
      ctx.strokeStyle=ink(color,Math.sin(p*Math.PI)*.25);
      ctx.lineWidth=1;ctx.stroke();
    }
  }
  let visible=false, elapsed=0, frame=0, previous=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let paused=reduced.matches;
  function tick(now) {
    if(now-previous >= 1000/30-1){
      elapsed+=Math.min(60,now-previous);
      previous=now;
      paint(elapsed);
    }
    frame=requestAnimationFrame(tick);
  }
  function refresh(){
    cancelAnimationFrame(frame);
    button.setAttribute('aria-label',paused?'Play animation':'Pause animation');
    button.title=button.getAttribute('aria-label');
    button.querySelector('use').setAttribute('href',paused?'#icon-play':'#icon-pause');
    if(!paused && visible && !document.hidden){previous=performance.now();frame=requestAnimationFrame(tick)}
  }
  paint(0);
  button.addEventListener('click',()=>{paused=!paused;refresh()});
  reduced.addEventListener('change',()=>{paused=reduced.matches;refresh()});
  document.addEventListener('visibilitychange',refresh);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh()}).observe(canvas);
})();
