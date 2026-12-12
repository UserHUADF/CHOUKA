function playWish(canvas, best, cards) {
  const ctx = canvas.getContext('2d');
  const vortex = document.getElementById('vortex'), horizon = document.getElementById('horizon');
  const tints = {SSR:'#ff9f27', SR:'#bb60ff', R:'#4dbaff', N:'#60efc9'};
  const tint = tints[best], blue = '#52baff';
  const others = cards.map(c => tints[c.rank]);
  others.splice(others.indexOf(tint),1);
  const tau = 2*Math.PI;
  const clamp = x => Math.min(1, Math.max(0,x));
  const dust = Array.from({length:115}, () => ({
    a:Math.random()*tau, d:Math.random(), s:Math.random(), drift:Math.random()-.5
  }));
  const star = new Path2D('M0 -1 C.07 -.11 .09 -.08 .87 0 C.09 .08 .07 .11 0 1 C-.07 .11 -.09 .08 -.87 0 C-.09 -.08 -.07 -.11 0 -1Z');
  let w,h,frame;
  function resize() {
    const scale = Math.min(canvas.clientWidth/600,canvas.clientHeight/690);
    const ratio = Math.min(devicePixelRatio || 1,2,2000/canvas.clientWidth);
    canvas.width = canvas.clientWidth*ratio;
    canvas.height = canvas.clientHeight*ratio;
    ctx.setTransform(scale*ratio,0,0,scale*ratio,0,0);
    w=canvas.clientWidth/scale;
    h=canvas.clientHeight/scale;
  }

  function sky(img) {
    if (!img.naturalWidth) return;
    const k = Math.max(w/img.naturalWidth,h/img.naturalHeight);
    const dx = img.naturalWidth*k, dy = img.naturalHeight*k;
    ctx.drawImage(img,(w-dx)/2,(h-dy)/2,dx,dy);
  }

  function glow(x,y,r,color) {
    const light = ctx.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,'#ffffff');
    light.addColorStop(.12,color+'ee');
    light.addColorStop(.37,color+'72');
    light.addColorStop(1,color+'00');
    ctx.fillStyle = light;
    ctx.fillRect(x-r,y-r,2*r,2*r);
  }

  function spark(x,y,r,angle) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.scale(r,r);
    ctx.fillStyle='#ffffff';
    ctx.fill(star);
    ctx.restore();
  }

  function opening(t) {
    sky(vortex);
    const x=w*.5, y=h*.374;
    const pull=clamp(t/1.05);
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    ctx.translate(x,y);
    ctx.scale(1,.78);
    for(const p of dust) {
      const a = p.a+t*(.8+p.s)+pull**4;
      const r = (45+p.d*480)*(1-.94*pull**3);
      const tail = .008+.17*p.s**4+.09*pull**4;
      ctx.globalAlpha = .15+.7*p.s;
      ctx.strokeStyle=p.s>.72?'#fcd8a4':'#5aadff';
      ctx.lineWidth=.45+p.s;
      ctx.beginPath();
      ctx.arc(0,0,r,a-tail,a);
      ctx.stroke();
      if (p.s>.7) spark(Math.cos(a)*r,Math.sin(a)*r,p.s*6,a);
    }
    ctx.restore();
    const size=12+26*pull+84*pull**7;
    ctx.globalCompositeOperation='lighter';
    glow(x,y,3*size+400*pull**14,blue);
    spark(x,y,size*2.3,t*.9);
    spark(x,y,size*1.15,t*.9+.785);
    ctx.globalCompositeOperation='source-over';
  }

  // Cache the luminous core and softer outer layers for each trail.
  const trails = new Map();
  function trail(color) {
    if (trails.has(color)) return trails.get(color);
    const image = document.createElement('canvas');
    image.width=640;
    image.height=144;
    const brush=image.getContext('2d');
    const beam=brush.createLinearGradient(0,0,0,144);
    for(const [offset,alpha] of [[0,'00'],[.28,'46'],[.42,'ce'],[.47,'ff']]) {
      beam.addColorStop(offset,color+alpha);
      beam.addColorStop(1-offset,color+alpha);
    }
    beam.addColorStop(.5,'#ffffff');
    brush.fillStyle=beam;
    brush.fillRect(0,0,640,144);
    brush.fillStyle='#ffffffec';
    brush.beginPath();
    brush.moveTo(0,72);
    brush.lineTo(640,65);
    brush.lineTo(640,79);
    brush.fill();
    const fade=brush.createLinearGradient(0,0,640,0);
    fade.addColorStop(0,'#fff0');
    fade.addColorStop(.7,'#ffff');
    brush.globalCompositeOperation='destination-in';
    brush.fillStyle=fade;
    brush.fillRect(0,0,640,144);
    trails.set(color,image);
    return image;
  }

  function meteor(x,y,angle,size,length,color,t,main) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    const r=size;
    ctx.drawImage(trail(color),-length,-r*3.1,length,r*6.2);
    if(main) {
      const opacity=ctx.globalAlpha;
      for(const p of dust) {
        const u=(p.d+t*(.56+p.s*.35))%1;
        const px=-u*length, py=p.drift*r*(2+10*u);
        ctx.globalAlpha=opacity*(1-u)*.92;
        ctx.fillStyle=p.s>.55?color:'#efffff';
        ctx.beginPath();
        ctx.moveTo(px,py);
        ctx.lineTo(px-p.s*13,py+p.s*3);
        ctx.lineTo(px-p.s*38,py+p.drift*8);
        ctx.lineTo(px-p.s*12,py-p.s*2);
        ctx.fill();
      }
      ctx.globalAlpha=opacity;
    }
    glow(0,0,r*6,color);
    ctx.globalCompositeOperation='lighter';
    glow(0,0,r*2.5,color);
    spark(0,0,r*3.6,-angle+.12*t);
    spark(0,0,r*1.6,-angle+.25*t+.785);
    ctx.restore();
  }

  function crossing(t) {
    const p = (t-1.03)/1.77;
    const x = w*(.075+.58*p+.62*p**9);
    const y = h*(.075+.44*p+.47*p**9);
    const angle = Math.atan2(h*.44,w*.58);
    const change = clamp((t-1.91)/.33);
    const size=13+17*p;
    const length=Math.hypot(w,h)*.83;
    if (change<1) meteor(x,y,angle,size,length,blue,t,true);
    if (change>0) {
      ctx.globalAlpha=change;
      meteor(x,y,angle,size,length,tint,t,true);
      ctx.globalAlpha=1;
    }
    const ring=clamp((t-2)/.74);
    if (ring>0 && ring<1) {
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(angle);
      ctx.scale(.68,1);
      ctx.globalAlpha=Math.sin(ring*Math.PI)*.73;
      const radius=63+ring*320;
      const halo=ctx.createRadialGradient(0,0,radius-46,0,0,radius+46);
      halo.addColorStop(0,tint+'00');
      const bands=best==='SSR'?['#8c62f9','#65deff','#bfffd5','#fff9b2','#ff7d45']:[tint,'#eafbff',tint];
      bands.forEach((color,i)=>halo.addColorStop(.27+i*.09,color));
      halo.addColorStop(1,tint+'00');
      ctx.fillStyle=halo;
      ctx.fillRect(-radius-46,-radius-46,2*radius+92,2*radius+92);
      ctx.restore();
    }
  }

  function descent(t) {
    const p=clamp((t-2.73)/.82);
    const angle = Math.atan2(h*.72,-w*.29);
    for(const [i,color] of others.entries()) {
      const side = i%2 ? 1 : -1;
      const x=w*(.5+side*(.07+Math.floor(i/2)*.092)+.29*(1-p));
      const y=h*(-.2+1.45*p-(i%4)*.15);
      meteor(x,y,angle,5+i%3, h*.77,color,t,false);
    }
    const x=w*(.5+.29*(1-p)), y=h*(.5-.72*(1-p));
    meteor(x,y,angle,12+21*p+54*p**7,h*1.16,tint,t,true);
    if(p>.8) {
      ctx.globalCompositeOperation='lighter';
      glow(x,y,Math.hypot(w,h)*((p-.8)*5)**3+1,tint);
      ctx.globalCompositeOperation='source-over';
    }
  }

  resize();
  window.addEventListener('resize',resize);
  const start=performance.now();
  function paint(now) {
    const t=Math.max(0,(now-start)/1000);
    if(t<1.06) opening(t);
    else {
      sky(horizon);
      if(t<1.32) {
        ctx.fillStyle='rgba(201,235,255,'+(.86*(1.32-t)/.26)+')';
        ctx.fillRect(0,0,w,h);
      }
      if(t<2.8) crossing(t);
      if(t>2.73) descent(t);
    }
    if(t<3.55) frame=requestAnimationFrame(paint);
  }
  paint(start);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('resize',resize);
  };
}

function wishSound(audio, rank) {
  const bus = audio.createGain();
  bus.gain.value = .75;
  bus.connect(audio.destination);
  const wind = audio.createBufferSource();
  wind.buffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
  const noise = wind.buffer.getChannelData(0);
  for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 2 - 1;
  wind.loop = true;
  const filter = audio.createBiquadFilter(), air = audio.createGain();
  filter.type = 'bandpass';
  filter.Q.value = .8;
  wind.connect(filter).connect(air).connect(bus);
  const start = audio.currentTime, sources = [wind];
  for (const [t, hz, volume] of [[0,180,0],[.88,620,.12],[1.05,1400,.23],
      [1.52,500,.06],[2.05,950,.13],[2.8,360,.05],[3.15,780,.12],
      [3.49,1550,.25],[3.60,230,.15],[3.97,100,0]]) {
    filter.frequency.linearRampToValueAtTime(hz, start+t);
    air.gain.linearRampToValueAtTime(volume, start+t);
  }
  wind.start(start);
  wind.stop(start+4);
  function tone(t, from, to, volume, attack, duration) {
    const osc = audio.createOscillator(), env = audio.createGain();
    osc.connect(env).connect(bus);
    osc.frequency.setValueAtTime(from, start+t);
    osc.frequency.exponentialRampToValueAtTime(to, start+t+duration);
    env.gain.setValueAtTime(0, start+t);
    env.gain.linearRampToValueAtTime(volume, start+t+attack);
    env.gain.exponentialRampToValueAtTime(.0001, start+t+duration);
    osc.start(start+t);
    osc.stop(start+t+duration);
    sources.push(osc);
  }
  tone(0,196,392,.045,.85,1.6);
  tone(.42,392,784,.027,.58,1.1);
  tone(1.05,630,196,.06,.03,.76);
  const hz = {SSR:659, SR:554, R:494, N:392}[rank];
  tone(2.05,hz,hz,.06,.03,1.1);
  tone(2.09,hz*1.5,hz*1.5,.027,.06,.88);
  if (rank === 'SSR') tone(2.18,hz*2,hz*2,.016,.09,1.12);
  tone(3.15,270,94,.04,.34,.58);
  tone(3.55,156,55,.14,.018,.49);
  return () => {
    bus.disconnect();
    sources.forEach(source => source.stop());
  };
}

function dealCards(results, reduced, onReveal) {
  const cards = [...results.querySelectorAll('.flip')];
  const single = cards.length === 1;
  const boxes = cards.map(el => el.getBoundingClientRect());
  let last;
  cards.forEach((el,i) => {
    if (reduced) {
      last = el.animate([{opacity:0},{opacity:1}], {
        delay:i*125, duration:single ? 920 : 600, fill:'backwards'
      });
      return;
    }

    const b = boxes[i];
    const x = innerWidth/2 - b.left - b.width/2;
    const y = innerHeight/2 - b.top - b.height/2;
    const delay = (single ? 830 : 920) + i*185;
    const duration = single ? 1170 : 890;
    el.animate([
      {opacity:0, transform:'translate('+x+'px,'+y+'px) scale(.13) rotate(-35deg)'},
      {opacity:1, offset:.35},
      {transform:'translate(0,0) scale(1.035) rotate(2deg)',offset:.82},
      {transform:'none'}
    ], {delay:i*31, duration:single ? 750 : 595, easing:'cubic-bezier(.18,.67,.28,1)',fill:'backwards'});

    last = el.querySelector('.turning').animate([
      {transform:'rotateY(-180deg)'},
      {transform:'rotateY(-92deg) scale(1.1)',offset:.37},
      {transform:'rotateY(8deg) scale(1.06)',offset:.72},
      {transform:'rotateY(0deg)'}
    ], {delay,duration,easing:'ease-in-out',fill:'backwards'});

    const light = delay + duration*.38;
    const gold = el.classList.contains('SSR');
    el.querySelector('.aura').animate([
      {opacity:0,transform:'scale(.38) rotate(-20deg)'},
      {opacity:gold ? 1 : .65,offset:.32},
      {opacity:0,transform:'scale('+(gold ? 1.32 : 1)+') rotate(22deg)'}
    ],{delay:light-120,duration:duration*.7,easing:'ease-out'});
    el.querySelector('.card').animate([
      {filter:'brightness('+(gold ? 2.25 : 1.65)+')'},
      {filter:'brightness(1)'}
    ],{delay:light,duration:duration*.6});
    setTimeout(() => onReveal(i), light+50);
  });
  return last;
}
