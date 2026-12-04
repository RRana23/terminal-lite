// Tab bar motion. The highlight pill is one layer under the tabs, cut to shape with clip-path. When you switch tabs its
// leading edge moves first and faster and the trailing edge catches up, so it stretches like a bubble and snaps into
// place. The page blurs in after a tab change, and a ring ripples out where you click. Loads after zzz_nav.
(()=>{const N=$('#nav');if(!N)return;
const RM=matchMedia('(prefers-reduced-motion: reduce)'),E={out:t=>1-(1-t)**3,io:t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2};
let P=null,cur=null,tw=null,last=null;
const edges=b=>{const W=N.scrollWidth,H=N.clientHeight;return{l:b.offsetLeft,r:W-(b.offsetLeft+b.offsetWidth),t:b.offsetTop+6,b:Math.max(0,H-(b.offsetTop+b.offsetHeight))+6}};
const paint=()=>{if(P&&cur){P.style.width=N.scrollWidth+'px';P.style.clipPath='inset('+cur.t+'px '+cur.r+'px '+cur.b+'px '+cur.l+'px round 999px)'}};
function go(to,anim){if(!anim||!cur||RM.matches){tw=null;cur=to;paint();return}
  const s={...cur},t0=performance.now(),right=to.l>s.l,dl=right?550:360,dr=right?360:550,el=right?E.io:E.out,er=right?E.out:E.io,me=tw={to};
  const step=n=>{if(tw!==me)return;const a=Math.min(1,(n-t0)/dl),c=Math.min(1,(n-t0)/dr);
    cur={l:s.l+(to.l-s.l)*el(a),r:s.r+(to.r-s.r)*er(c),t:to.t,b:to.b};paint();a<1||c<1?requestAnimationFrame(step):tw=null};
  requestAnimationFrame(step)}
function sync(){if(!P||!P.isConnected){P=P||Object.assign(document.createElement('div'),{id:'tfxPill'});P.setAttribute('aria-hidden','true');N.prepend(P)}
  const b=N.querySelector('button.on');P.style.opacity=b?'':'0';if(!b)return;
  const v=b.dataset.v,moved=last!=null&&v!==last;last=v;
  if(moved){go(edges(b),true);const pg=$('#v');if(pg&&!RM.matches){pg.classList.remove('tfxIn');void pg.offsetWidth;pg.classList.add('tfxIn')}
    if(b.offsetLeft<N.scrollLeft||b.offsetLeft+b.offsetWidth>N.scrollLeft+N.clientWidth)N.scrollTo({left:Math.max(0,b.offsetLeft-24),behavior:RM.matches?'auto':'smooth'})}
  else if(!tw)go(edges(b),false);else paint()}
new MutationObserver(ms=>{if(ms.some(m=>[...m.addedNodes,...m.removedNodes].some(n=>n.nodeName=='BUTTON')))sync()}).observe(N,{childList:true});
N.addEventListener('pointerdown',e=>{const b=e.target.closest('button');if(!b||RM.matches)return;const d=document.createElement('span');d.className='tfxRip';d.style.left=e.clientX+'px';d.style.top=e.clientY+'px';document.body.appendChild(d);setTimeout(()=>d.remove(),600)});
$('#v')&&$('#v').addEventListener('animationend',e=>{if(e.target.id=='v')e.target.classList.remove('tfxIn')});
const snap=()=>{const b=N.querySelector('button.on');if(b){tw=null;cur=edges(b);paint()}};
addEventListener('resize',snap);document.fonts&&document.fonts.ready.then(snap);
sync()})();
// Charts pop in when a page opens: each new chart wipes in left to right while it springs up from slightly small, one
// after another. Only after you navigate (a tab, the command bar, a ticker link, first load), so in-page toggles and
// timed refreshes don't replay it, and each chart element only ever animates once.
(()=>{const V=$('#v');if(!V)return;
const RM=matchMedia('(prefers-reduced-motion: reduce)'),done=new WeakSet;let nav=performance.now()+1500,q=[],qt=0;
const mark=e=>{const t=e.target;if(!t||!t.closest)return;const inV=V.contains(t),a=t.closest('[data-a]');
  if(!inV||(a&&/^(open|tab|go)$/.test(a.dataset.a))||t.closest('a[href^="#"]'))nav=performance.now()};
addEventListener('pointerdown',mark,true);addEventListener('keydown',e=>{if(e.key=='Enter'||/^[0-9]$/.test(e.key)||e.key=='Escape')mark(e)},true);
const isChart=n=>{if(done.has(n))return false;if(n.tagName=='CANVAS')return true;
  if(n.tagName!='svg'||n.classList.contains('cvo')||n.closest('.ctt,button,a,label'))return false;const r=n.getBoundingClientRect();return r.width>=120&&r.height>=50};
const pop=()=>{qt=0;q.forEach((n,i)=>{n.style.animationDelay=Math.min(i,8)*70+'ms';n.classList.add('tfxChart');n.addEventListener('animationend',e=>{if(e.animationName=='tfxPop'){n.classList.remove('tfxChart');n.style.animationDelay=''}},{once:false})});q=[]};
new MutationObserver(ms=>{if(RM.matches||performance.now()-nav>1500)return;
  for(const m of ms)for(const a of m.addedNodes){if(a.nodeType!=1)continue;
    const c=[a.matches('canvas,svg')?a:null,...a.querySelectorAll('canvas,svg')].filter(n=>n&&isChart(n));
    c.forEach(n=>{done.add(n);q.push(n)});
    a.querySelectorAll&&[a,...a.querySelectorAll('.bar')].forEach(b=>{if(b.classList&&b.classList.contains('bar')&&!done.has(b)){done.add(b);b.classList.add('tfxBar')}})}
  if(q.length&&!qt)qt=requestAnimationFrame(()=>requestAnimationFrame(pop))}).observe(V,{childList:true,subtree:true});
})();
