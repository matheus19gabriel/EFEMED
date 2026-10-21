(() => {
  'use strict';
  let motionMode='full';
  try{const saved=localStorage.getItem('efe-demo-motion');if(saved==='full'||saved==='reduced')motionMode=saved;}catch{}
  const motion={get matches(){return motionMode==='reduced';}};
  document.documentElement.classList.toggle('motion-full',!motion.matches);
  document.documentElement.classList.toggle('motion-reduced',motion.matches);
  const main = document.getElementById('main');
  if (!main) return;
  let revealObserver, mutationObserver, frame = 0, resizeTimer, refreshFrame = 0;
  let loader = null, loading = false, loaderFinished = false, loaderTimeout, morphTimer, loaderRun=0, restoreInert = [];
  let width = innerWidth, height = innerHeight, lastTick = 0, tick = 0;
  const pointer = {x:width*.72,y:height*.34,targetX:width*.72,targetY:height*.34,active:false};
  const canvas = document.createElement('canvas');
  canvas.className = 'atmo-world'; canvas.setAttribute('aria-hidden','true');
  document.body.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const controls=document.createElement('div');controls.className='atmo-controls';controls.setAttribute('aria-label','Preferências de animação');
  controls.innerHTML='<button class="atmo-motion-toggle" type="button" aria-pressed="true"><span class="atmo-motion-dot" aria-hidden="true"></span><span><strong>Animações ativas</strong><small>Reduzir movimentos</small></span></button><button class="atmo-replay" type="button" title="Rever a abertura com estetoscópio"><span aria-hidden="true">↻</span> Rever abertura</button>';
  document.body.append(controls);
  function updateControls(){
    const button=controls.querySelector('.atmo-motion-toggle'),replay=controls.querySelector('.atmo-replay');
    button.setAttribute('aria-pressed',String(!motion.matches));
    button.querySelector('strong').textContent=motion.matches?'Movimento reduzido':'Animações ativas';
    button.querySelector('small').textContent=motion.matches?'Ativar animações':'Reduzir movimentos';
    replay.disabled=motion.matches||document.body.classList.contains('is-admin')||document.body.dataset.route==='admin';
    replay.title=motion.matches?'Ative as animações para rever a abertura':replay.disabled?'A abertura está disponível nas páginas da loja':'Rever a abertura com estetoscópio';
  }
  function setMotionMode(mode){
    motionMode=mode;document.documentElement.classList.toggle('motion-full',!motion.matches);document.documentElement.classList.toggle('motion-reduced',motion.matches);
    try{localStorage.setItem('efe-demo-motion',motionMode);}catch{}
    revealObserver?.disconnect();revealObserver=null;
    if(motion.matches){cancelAnimationFrame(frame);frame=0;if(ctx)ctx.clearRect(0,0,width,height);showAll();if(loading)finishLoader();}
    else{main.querySelectorAll('.atmo-reveal').forEach(el=>{if(el.getBoundingClientRect().top>height-35){el.classList.remove('atmo-reveal','atmo-visible');el.style.removeProperty('--atmo-delay');}});startCanvas();refresh();}
    updateControls();
  }
  controls.querySelector('.atmo-motion-toggle').addEventListener('click',()=>setMotionMode(motion.matches?'full':'reduced'));
  controls.querySelector('.atmo-replay').addEventListener('click',()=>{if(motion.matches||loading)return;loaderFinished=false;document.body.classList.remove('atmo-loaded');opening();refresh();});
  function sizeCanvas() {
    width=innerWidth;height=innerHeight;
    const ratio=Math.min(devicePixelRatio||1,1.7);
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
    if(ctx)ctx.setTransform(ratio,0,0,ratio,0,0);
    if(loader)loader.style.setProperty('--atmo-orb-scale',String(Math.ceil(Math.hypot(width,height)/30)+3));
  }
  function paint(time) {
    frame=0;
    if(motion.matches||document.hidden||!ctx)return;
    frame=requestAnimationFrame(paint);
    if(time-lastTick<32)return;
    lastTick=time;tick+=.008;
    pointer.x+=(pointer.targetX-pointer.x)*.05;pointer.y+=(pointer.targetY-pointer.y)*.05;
    ctx.clearRect(0,0,width,height);
    const glow=ctx.createRadialGradient(pointer.x,pointer.y,10,pointer.x,pointer.y,Math.min(520,width*.8));
    glow.addColorStop(0,'rgba(42,223,210,.22)');glow.addColorStop(.4,'rgba(21,154,183,.13)');glow.addColorStop(1,'rgba(21,154,183,0)');
    ctx.fillStyle=glow;ctx.fillRect(0,0,width,height);
    const nodes=[],spacing=110;
    for(let x=-30;x<width+spacing;x+=spacing){for(let y=-20;y<height+spacing;y+=spacing){
      const nx=x+Math.sin(tick+x*.009+y*.007)*14,ny=y+Math.cos(tick*.8+y*.009+x*.005)*15;
      const influence=Math.max(0,1-Math.hypot(nx-pointer.x,ny-pointer.y)/260);
      const point={x:nx+(nx-pointer.x)*influence*.055,y:ny+(ny-pointer.y)*influence*.055,influence};nodes.push(point);
      ctx.beginPath();ctx.fillStyle=`rgba(85,228,218,${.18+influence*.55})`;ctx.arc(point.x,point.y,1.3+influence*1.5,0,Math.PI*2);ctx.fill();
    }}
    for(let i=0;i<nodes.length;i++){const p=nodes[i];for(let j=i+1;j<nodes.length;j++){const q=nodes[j],distance=Math.hypot(p.x-q.x,p.y-q.y);if(distance>145)continue;ctx.strokeStyle=`rgba(83,209,211,${(.055+Math.max(p.influence,q.influence)*.16)*(1-distance/220)})`;ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();}}
    if(!pointer.active){pointer.targetX=width*(.68+Math.sin(tick*.15)*.19);pointer.targetY=height*(.4+Math.cos(tick*.2)*.2);}
  }
  function startCanvas(){cancelAnimationFrame(frame);frame=0;if(!motion.matches&&!document.hidden)frame=requestAnimationFrame(paint);}
  function showAll(){main.querySelectorAll('.atmo-reveal').forEach(el=>{el.classList.add('atmo-visible');el.style.removeProperty('--atmo-delay');});}
  const candidateSelector='h1,h2,h3,p,.product-card,.category,.trust-item,.hospital,.editorial-photo,.brand-name,.xp-company-art,.xp-brand-row,.xp-values-list article,.xp-blog-card,.xp-event-visual,.xp-event-row,.xp-resource-row,.xp-contact-form-panel,.xp-contact-line,.detail-image,.detail-image-note';
  function refreshNow(){
    refreshFrame=0;
    if(document.body.classList.contains('is-admin')||document.body.dataset.route==='admin'){revealObserver?.disconnect();revealObserver=null;showAll();return;}
    if(motion.matches){revealObserver?.disconnect();revealObserver=null;showAll();return;}
    if(!revealObserver)revealObserver=new IntersectionObserver(entries=>{if(loading)return;entries.forEach(entry=>{if(!entry.isIntersecting)return;entry.target.classList.add('atmo-visible');revealObserver.unobserve(entry.target);});},{threshold:.08,rootMargin:'0px 0px -28px 0px'});
    let index=0;
    main.querySelectorAll(candidateSelector).forEach(el=>{
      if(el.closest('dialog,form,#detail-pricing,#payment-description,.technical-panel,.ad-root,[data-admin-root]'))return;
      if(el.matches('.atmo-reveal'))return;
      if(el.parentElement?.closest('.product-card,.trust-item,.hospital,.xp-blog-card,.xp-event-row,.xp-resource-row,.xp-contact-form-panel,.xp-contact-line'))return;
      el.classList.add('atmo-reveal');el.style.setProperty('--atmo-delay',`${Math.min(index%3*75,150)}ms`);index++;
      revealObserver.observe(el);
    });
  }
  function refresh(){if(refreshFrame)return;refreshFrame=requestAnimationFrame(refreshNow);}
  function restorePage(){restoreInert.forEach(([el,value])=>{if(el.isConnected)el.inert=value;});restoreInert=[];}
  function finishLoader(){
    if(loaderFinished)return;loaderFinished=true;loading=false;loaderRun++;clearTimeout(loaderTimeout);clearTimeout(morphTimer);
    restorePage();
    if(loader){loader.classList.add('is-finished');const old=loader;loader=null;setTimeout(()=>old.remove(),250);}
    document.body.classList.add('atmo-loaded');
    revealObserver?.disconnect();revealObserver=null;
    main.querySelectorAll('.atmo-reveal:not(.atmo-visible)').forEach(el=>el.classList.remove('atmo-reveal'));
    refresh();
  }
  function opening(){
    if(document.body.dataset.route==='admin'||document.body.classList.contains('is-admin')){loaderFinished=true;return;}
    loading=true;const currentRun=++loaderRun;
    loader=document.createElement('div');loader.className='atmo-loader';loader.setAttribute('aria-label','Preparando a experiência EFE');
    loader.innerHTML='<div class="atmo-loader-core"><span class="atmo-loader-ring" aria-hidden="true"></span><div class="atmo-loader-symbol"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M26 18v19c0 18 28 18 28 0V18"/><path d="M22 18h8m20 0h8"/><path d="M40 51v14c0 22 34 22 34 0V49"/><circle cx="74" cy="40" r="9"/><circle cx="74" cy="40" r="2.5"/></svg></div><span class="atmo-loader-wordmark">efe</span><span class="atmo-loader-label">Tecnologia que pulsa.<br>Cuidado que conecta.</span><span class="atmo-loader-line" aria-hidden="true"></span></div><div class="atmo-loader-orb" aria-hidden="true"></div><button class="atmo-loader-skip" type="button">Pular animação ↗</button>';
    document.body.append(loader);
    [...document.body.children].forEach(el=>{if(el===loader||['SCRIPT','STYLE','LINK','CANVAS'].includes(el.tagName))return;restoreInert.push([el,el.inert]);el.inert=true;});
    loader.querySelector('button').addEventListener('click',finishLoader);
    sizeCanvas();
    loaderTimeout=setTimeout(finishLoader,5700);
    const minimum=new Promise(resolve=>setTimeout(resolve,motion.matches?200:1800));
    const ceiling=new Promise(resolve=>setTimeout(resolve,2800));
    const images=[...main.querySelectorAll('img')].slice(0,2).map(img=>img.complete?Promise.resolve():new Promise(resolve=>{img.addEventListener('load',resolve,{once:true});img.addEventListener('error',resolve,{once:true});}));
    const ready=Promise.allSettled([document.fonts?.ready||Promise.resolve(),...images]);
    Promise.all([minimum,Promise.race([ready,ceiling])]).then(()=>{
      if(loaderFinished||!loader||currentRun!==loaderRun)return;
      loader.classList.add('is-morphing');morphTimer=setTimeout(()=>{if(currentRun===loaderRun)finishLoader();},motion.matches?180:1700);
    }).catch(finishLoader);
  }
  try{
    sizeCanvas();updateControls();opening();refresh();startCanvas();
    mutationObserver=new MutationObserver(records=>{if(records.some(r=>r.type==='childList'&&(r.target===main||[...r.addedNodes].some(n=>n.nodeType===1))))refresh();});
    mutationObserver.observe(main,{childList:true,subtree:true});
    window.addEventListener('efe:route',()=>{if((document.body.dataset.route==='admin'||document.body.classList.contains('is-admin'))&&loading)finishLoader();updateControls();refresh();});
    window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(sizeCanvas,90);},{passive:true});
    window.addEventListener('pointermove',e=>{pointer.targetX=e.clientX;pointer.targetY=e.clientY;pointer.active=true;},{passive:true});
    document.documentElement.addEventListener('pointerleave',()=>{pointer.active=false;});
    document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;}else startCanvas();});
    window.addEventListener('error',()=>{if(loading)finishLoader();showAll();},{once:true});
  }catch{finishLoader();showAll();}
  window.EFE_ATMOSPHERE={refresh,skipOpening:finishLoader,setMotionMode,destroy(){cancelAnimationFrame(frame);cancelAnimationFrame(refreshFrame);revealObserver?.disconnect();mutationObserver?.disconnect();finishLoader();canvas.remove();controls.remove();showAll();}};
})();
