
let NOISE=null;
function noiseBuf(a){if(NOISE)return NOISE;const b=a.createBuffer(1,a.sampleRate*2,a.sampleRate),d=b.getChannelData(0);let l=0;for(let i=0;i<d.length;i++){l=(l+0.02*(Math.random()*2-1))/1.02;d[i]=l*3.5;}NOISE=b;return b;}
function noiseHit(dur,type,f,q,v,delay,f2){const a=audio();if(!a)return;try{const s=a.createBufferSource();s.buffer=noiseBuf(a);const fl=a.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q||1;const g=a.createGain(),t=a.currentTime+(delay||0);
  if(f2)fl.frequency.exponentialRampToValueAtTime(f2,t+dur);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);s.connect(fl);fl.connect(g);g.connect(a.destination);s.start(t,Math.random()*1.5);s.stop(t+dur+0.05);}catch(e){}}
Object.assign(sfx,{
  step(){noiseHit(0.07,'bandpass',1100,1.4,0.11);},
  thunder(){noiseHit(1.8,'lowpass',900,0.7,0.5,0,60);noiseHit(0.25,'lowpass',2500,0.5,0.25);},
  crash(){noiseHit(0.35,'lowpass',500,0.8,0.5);tone(90,0.25,'square',0.08,40);},
  boost(){tone(300,0.35,'sawtooth',0.05,1200);},
  chirp(){const b=2400+Math.random()*900;tone(b,0.07,'sine',0.025,b*1.3);tone(b*1.1,0.06,'sine',0.02,b*1.4,0.1);},
  combo(){[0,4,7,12].forEach((s,i)=>tone(784*Math.pow(2,s/12),0.1,'square',0.035,0,i*0.05));},
  door(){tone(180,0.08,'square',0.05,120);noiseHit(0.1,'bandpass',800,1,0.12,0.05);},
  zap(){tone(900,0.25,'sawtooth',0.06,140);noiseHit(0.3,'highpass',2000,0.6,0.15);},
  laugh(){[0,1,2].forEach(i=>tone(160-i*12,0.14,'sawtooth',0.05,120-i*10,i*0.16));}
});
const AMB={on:false,hum:null,water:null,eng:null};
function ambStart(){
  const a=audio();if(!a||AMB.on||!S.amb)return;AMB.on=true;
  const mk=(type,f,q,v)=>{const s=a.createBufferSource();s.buffer=noiseBuf(a);s.loop=true;const fl=a.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;const g=a.createGain();g.gain.value=v;s.connect(fl);fl.connect(g);g.connect(a.destination);s.start();return{s,fl,g};};
  try{AMB.hum=mk('lowpass',320,0.5,0.03);AMB.water=mk('bandpass',1600,0.6,0);}catch(e){AMB.on=false;}
}
function ambStop(){if(!AMB.on)return;try{AMB.hum.s.stop();AMB.water.s.stop();}catch(e){}AMB.on=false;}
function ambUpdate(water,night){if(!AMB.on||!ac)return;const t=ac.currentTime;AMB.water.g.gain.setTargetAtTime(water*0.11,t,0.4);AMB.hum.g.gain.setTargetAtTime(night?0.018:0.03,t,1.5);}
function engStart(){const a=audio();if(!a||AMB.eng)return;try{const o=a.createOscillator(),o2=a.createOscillator(),f=a.createBiquadFilter(),g=a.createGain();o.type='sawtooth';o2.type='square';o.frequency.value=40;o2.frequency.value=20;f.type='lowpass';f.frequency.value=420;g.gain.value=0.0001;o.connect(f);o2.connect(f);f.connect(g);g.connect(a.destination);o.start();o2.start();AMB.eng={o,o2,f,g};}catch(e){}}
function engSet(sp,thr){const e=AMB.eng;if(!e||!ac)return;const t=ac.currentTime,fr=36+Math.abs(sp)*5.2;e.o.frequency.setTargetAtTime(fr,t,0.08);e.o2.frequency.setTargetAtTime(fr/2,t,0.08);e.f.frequency.setTargetAtTime(380+Math.abs(thr)*700+Math.abs(sp)*22,t,0.1);e.g.gain.setTargetAtTime(S.snd?0.035+Math.abs(thr)*0.03:0.0001,t,0.1);}
function engStop(){const e=AMB.eng;if(!e)return;try{e.g.gain.setTargetAtTime(0.0001,ac.currentTime,0.05);e.o.stop(ac.currentTime+0.3);e.o2.stop(ac.currentTime+0.3);}catch(x){}AMB.eng=null;}
const MUS={on:false,timer:null,g:null,mi:0,mt:0,bar:0,bt:0,duck:false};
const MEL=[[69,2],[65,1],[74,2],[72,1],[70,1],[69,1],[67,1],[69,3],[67,2],[64,1],[72,2],[70,1],[69,1],[67,1],[65,1],[67,3],[69,2],[65,1],[74,2],[77,1],[76,1],[74,1],[73,1],[74,3],[70,2],[67,1],[69,2],[65,1],[64,1],[69,1],[73,1],[74,3]];
const DM=[38,[50,53,57]],GM=[43,[55,58,62]],CM=[36,[48,52,55]],FM=[41,[53,57,60]],A7=[45,[49,52,55]];
const BARS=[DM,DM,GM,DM,CM,CM,FM,CM,DM,DM,A7,DM,GM,DM,A7,DM],BEAT=0.4;
const hz=m=>440*Math.pow(2,(m-69)/12);
function mNote(m,t,d,v,type,cut,det){const a=ac,g=a.createGain(),lp=a.createBiquadFilter();lp.type='lowpass';lp.frequency.value=cut;g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(v,t+0.03);g.gain.setValueAtTime(v,t+Math.max(0.04,d*0.8));g.gain.linearRampToValueAtTime(0.0001,t+d);lp.connect(g);g.connect(MUS.g);
  (det||[0]).forEach(c=>{const o=a.createOscillator();o.type=type;o.frequency.value=hz(m);o.detune.value=c;o.connect(lp);o.start(t);o.stop(t+d+0.05);});}
function musTick(){
  if(!MUS.on||!ac)return;const now=ac.currentTime;
  while(MUS.mt<now+0.6){const n=MEL[MUS.mi%MEL.length];mNote(n[0],MUS.mt,n[1]*BEAT*0.95,0.05,'sawtooth',2300,[-8,8]);MUS.mt+=n[1]*BEAT;MUS.mi++;}
  while(MUS.bt<now+0.6){const b=BARS[MUS.bar%BARS.length];mNote(b[0],MUS.bt,BEAT*0.9,0.07,'triangle',800);for(const k of[1,2])b[1].forEach(m=>mNote(m,MUS.bt+k*BEAT,BEAT*0.5,0.014,'square',1100));MUS.bt+=3*BEAT;MUS.bar++;}
}
function musStart(){const a=audio();if(!a||MUS.on||!S.mus)return;try{MUS.g=a.createGain();MUS.g.gain.value=0.55;MUS.g.connect(a.destination);MUS.on=true;MUS.mt=MUS.bt=a.currentTime+0.2;MUS.mi=0;MUS.bar=0;MUS.timer=setInterval(musTick,150);musTick();}catch(e){MUS.on=false;}}
function musStop(){if(!MUS.on)return;MUS.on=false;clearInterval(MUS.timer);try{MUS.g.gain.setTargetAtTime(0.0001,ac.currentTime,0.2);}catch(e){}}
function musDuck(on){if(!MUS.on||!MUS.g||!ac)return;MUS.g.gain.setTargetAtTime(on?0.15:0.55,ac.currentTime,0.25);}
