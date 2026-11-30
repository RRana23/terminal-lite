// Rebalance view on the Portfolio tab: set a target weight for each holding (and cash), see how far each one has
// drifted, and get the exact trades to get back to target at the latest close: sells first, then buys, whole
// shares unless fractional is on, never spending more cash than there is, with the estimated realized gain on
// each sale when a cost is entered. Copy the trades for Excel or print a one-page plan. Nothing is traded.
(()=>{
const ls={get:k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const RB=Object.assign({t:{},cash:0,ct:0,band:0,frac:0},ls.get('pfRB')||{});const save=()=>ls.set('pfRB',RB);
let PV='Holdings',ADD='',MSG='';
const name=t=>CO[t]?CO[t][0]:(EXT[t]&&(EXT[t].ln||EXT[t].n))||t,kind=t=>CO[t]?'Stock':(EXT[t]&&EXT[t].g)||'',fracOK=t=>RB.frac||/Crypto|Currency|Index/.test(kind(t));
const px=t=>{const c=ser(t).c;return c[c.length-1]},money=v=>(v<0?'-':'')+'$'+f(Math.abs(v),2),money0=v=>(v<0?'-':'')+'$'+f(Math.abs(v),0);
const shf=(n,t)=>Number.isInteger(n)?f(n,0):f(n,fracOK(t)?4:2),pt=v=>(v>0?'+':'')+f(v,1);
// ---------- the plan ----------
function plan(){const held=PF.filter(h=>h.n>0&&A(h.t)),tk=[...new Set([...held.map(h=>h.t),...Object.keys(RB.t).filter(t=>A(t))])];
const rows=tk.map(t=>{const h=held.find(z=>z.t==t)||{n:0,c:0},p=px(t);return{t,n:h.n,c:h.c,p,v:h.n*p,tw:RB.t[t]}});
const cash=Math.max(0,+RB.cash||0),tot=rows.reduce((a,r)=>a+r.v,0)+cash,set=rows.some(r=>r.tw!=null)||RB.ct>0;
const sum=rows.reduce((a,r)=>a+(r.tw||0),0)+(+RB.ct||0),ok=set&&Math.abs(sum-100)<.05&&tot>0;
rows.forEach(r=>{r.cw=tot?r.v/tot*100:0;r.tw=r.tw==null?0:+r.tw;r.dr=r.cw-r.tw;r.sh=0});
const cw=tot?cash/tot*100:0;let after=cash;
if(ok){rows.forEach(r=>{if(RB.band>0&&Math.abs(r.dr)<=RB.band)return;let s=(r.tw/100*tot-r.v)/r.p;s=fracOK(r.t)?Math.trunc(s*1e4)/1e4:Math.trunc(s);r.sh=Math.max(s,-r.n)});
after=cash-rows.reduce((a,r)=>a+r.sh*r.p,0);
// rounding can leave the buys a little more than the cash: trim the largest buys until the cash covers them
const buys=rows.filter(r=>r.sh>0).sort((a,b)=>b.sh*b.p-a.sh*a.p);let k=0;while(after<-1e-6&&buys.length&&k<1e4){const r=buys[k%buys.length];if(r.sh>0){const d=fracOK(r.t)?Math.min(r.sh,Math.ceil(-after/r.p*1e4)/1e4):1;r.sh=+(r.sh-d).toFixed(4);after+=d*r.p}k++}}
rows.forEach(r=>{r.nw=tot?(r.n+r.sh)*r.p/tot*100:0;r.g=r.sh<0&&r.c>0?-r.sh*(r.p-r.c):null});
return{rows:rows.sort((a,b)=>b.v-a.v||b.tw-a.tw),cash,cw,tot,sum,ok,set,after}}
// ---------- the view ----------
const tile=(k,v,sub)=>'<div class="rbc"><div class="mu rbk">'+k+'</div><div class="rbv">'+v+'</div>'+(sub?'<div class="mu rbs">'+sub+'</div>':'')+'</div>';
function driftBar(d,sc,t){const w=Math.min(50,Math.abs(d)/sc*50),c=d>0?'var(--dn)':'var(--up)';
return'<div class="rbd" data-tip="'+esc('<b>'+t+'</b>'+chRow(c,d>0?'Over target':'Under target',pt(d)+' pts'))+'"><i class="rbz"></i>'+(Math.abs(d)>=.05?'<i style="'+(d>0?'left:50%':'right:50%')+';width:'+w+'%;background:'+c+'"></i>':'')+'</div>'}
function view(){const R=plan(),{rows,tot,ok}=R,inp=(k,v,w)=>'<input class="rbi" type="number" step="any" min="0" value="'+(v==null||v===''?'':+(+v).toFixed(2))+'" onchange="rbSet(\''+k+'\',this.value)"'+(w?' style="width:'+w+'px"':'')+'>';
const sc=Math.max(5,...rows.map(r=>Math.abs(r.dr)),Math.abs(R.cw-RB.ct));
const maxd=rows.length?Math.max(...rows.map(r=>Math.abs(r.dr)),Math.abs(R.cw-(+RB.ct||0))):0;
const sumTxt=!R.set?'<span class="mu">No targets set yet. Start from a preset or type a target for each row.</span>':ok?'<span class="up">Targets add to 100%.</span>':'<span class="dn">Targets add to '+f(R.sum,1)+'%. They need to add to 100%.</span> <button class="rblk" data-a="rbp" data-v="scale">Scale to 100%</button>';
const tgt=P('Targets','<div class="rbbar"><span class="mu">Start from:</span> <button class="rbb2" data-a="rbp" data-v="cur">Current weights</button><button class="rbb2" data-a="rbp" data-v="eq">Equal weight</button><button class="rbb2" data-a="rbp" data-v="clr">Clear</button></div>'
+'<div class="rbw"><table class="rbt"><tr><th>Ticker</th><th class="rbx">Name</th><th class="rbx">Price</th><th class="rbx">Shares</th><th>Value</th><th>Now</th><th>Target %</th><th>Drift (pts)</th><th class="rbx">Under · Over</th></tr>'
+rows.map(r=>'<tr><td>'+LK(r.t)+'</td><td class="rbn rbx">'+esc(name(r.t))+'</td><td class="rbx">'+f(r.p,r.p<10?4:2)+'</td><td class="rbx">'+shf(r.n,r.t)+'</td><td>'+money0(r.v)+'</td><td>'+f(r.cw,1)+'%</td><td>'+inp('t:'+r.t,RB.t[r.t],70)+'</td>'+(R.set?'<td class="'+(Math.abs(r.dr)<.05?'mu':r.dr>0?'dn':'up')+'">'+pt(r.dr)+'</td><td class="rbx">'+driftBar(r.dr,sc,r.t)+'</td>':'<td class="mu">–</td><td class="rbx"></td>')+'</tr>').join('')
+'<tr><td>CASH</td><td class="rbn rbx">Cash to invest or keep</td><td class="rbx"></td><td class="rbx"></td><td>'+inp('cash',RB.cash||'',100).replace('class="rbi"','class="rbi rbcash"')+'</td><td>'+f(R.cw,1)+'%</td><td>'+inp('ct',RB.ct||'',70)+'</td>'+(R.set?'<td class="mu">'+pt(R.cw-(+RB.ct||0))+'</td><td class="rbx">'+driftBar(R.cw-(+RB.ct||0),sc,'Cash')+'</td>':'<td class="mu">–</td><td class="rbx"></td>')+'</tr></table></div>'
+'<div class="rbbar" style="margin-top:10px"><input class="rbi" style="width:110px" list="tk" placeholder="Add ticker" value="'+esc(ADD)+'" onchange="rbAdd(this.value)"><span class="mu">to buy a new position, then set its target.</span></div>'
+'<p class="rbs">'+sumTxt+'</p>'
+'<div class="rbbar"><label class="mu">Leave positions alone within ± '+inp('band',RB.band||'',56)+' pts of target</label><label class="mu"><input type="checkbox" '+(RB.frac?'checked ':'')+'onchange="rbSet(\'frac\',this.checked?1:0)"> Fractional shares</label></div>'
+(MSG?'<p class="rbs up">'+esc(MSG)+'</p>':''),'c12');
if(!ok)return tgt;
const tr=rows.filter(r=>r.sh).sort((a,b)=>(a.sh>0)-(b.sh>0)||Math.abs(b.sh*b.p)-Math.abs(a.sh*a.p)),buy=tr.filter(r=>r.sh>0).reduce((a,r)=>a+r.sh*r.p,0),sell=-tr.filter(r=>r.sh<0).reduce((a,r)=>a+r.sh*r.p,0),gain=tr.reduce((a,r)=>a+(r.g||0),0),hasG=tr.some(r=>r.g!=null);
const newMax=Math.max(...rows.map(r=>Math.abs(r.nw-r.tw)),Math.abs(R.after/tot*100-(+RB.ct||0)));
const sum=P('Rebalance summary','<div class="rbgrid">'+tile('Portfolio value',money0(tot),'Holdings plus cash')+tile('Largest drift now',f(maxd,1)+' pts','After trades: '+f(newMax,1)+' pts')+tile('Trades',tr.length,tr.length?(n=>n+(n==1?' sell, ':' sells, '))(tr.filter(r=>r.sh<0).length)+(n=>n+(n==1?' buy':' buys'))(tr.filter(r=>r.sh>0).length):'Nothing to trade')
+tile('Sell',money0(sell),hasG?'Est. realized '+(gain>=0?'gain ':'loss ')+'<span class="'+(gain>=0?'up':'dn')+'">'+money0(gain)+'</span>':'Add costs on Holdings for gains')+tile('Buy',money0(buy),'')+tile('Cash after',money0(R.after),f(R.after/tot*100,1)+'% of the portfolio')+'</div>','c12');
const blot=P('Trades to place',(tr.length?'<div class="rbw"><table class="rbt rbo"><tr><th>Order</th><th>Ticker</th><th>Shares</th><th class="rbx">Price</th><th>Est. value</th><th>Weight now → after</th><th class="rbx">Target</th><th>Est. gain on sale</th></tr>'
+tr.map((r,i)=>'<tr><td><span class="rbtag '+(r.sh<0?'rbsell':'rbbuy')+'">'+(i+1)+'. '+(r.sh<0?'SELL':'BUY')+'</span></td><td>'+r.t+'</td><td>'+shf(Math.abs(r.sh),r.t)+'</td><td class="rbx">'+money(r.p)+'</td><td>'+money0(Math.abs(r.sh*r.p))+'</td><td>'+f(r.cw,1)+'% → '+f(r.nw,1)+'%</td><td class="rbx">'+f(r.tw,1)+'%</td><td>'+(r.g==null?'<span class="mu">–</span>':'<span class="'+(r.g>=0?'up':'dn')+'">'+money0(r.g)+'</span>')+'</td></tr>').join('')+'</table></div>'
+'<div class="rbbar" style="margin-top:10px"><button class="rbb" data-a="rbcopy">Copy trades for Excel</button><button class="rbb" data-a="rbprint">Print or save the plan as PDF</button></div>'
:'<p class="mu">Every position is already at its target'+(RB.band>0?' or inside the ± '+f(+RB.band,1)+' pt band':'')+'.</p>')
+'<div class="mu lcap">At the latest close. Sells come first so their cash pays for the buys; whole shares unless fractional is on (crypto is always fractional), so weights land close to target, not exactly on it. Gains use the cost per share on the Holdings view and ignore fees and taxes. A plan to check before you trade, not advice.</div>','c12');
return tgt+sum+blot}
// ---------- handlers ----------
window.rbSet=(k,v)=>{MSG='';if(k.startsWith('t:')){const t=k.slice(2);v===''?delete RB.t[t]:RB.t[t]=Math.max(0,+v)}else RB[k]=v===''?0:Math.max(0,+v);save();render0()};
window.rbAdd=v=>{const t=String(v).toUpperCase().trim();ADD='';if(A(t)){if(RB.t[t]==null)RB.t[t]=0;save();MSG='Added '+t+'. Set its target below.'}else MSG=t?'No ticker '+t+' on the site.':'';render0()};
S.rbv=v=>{PV=v;MSG=''};
S.rbp=v=>{MSG='';const R=plan();if(v=='cur'){RB.t={};R.rows.forEach(r=>RB.t[r.t]=+r.cw.toFixed(1));RB.ct=+R.cw.toFixed(1);const s=Object.values(RB.t).reduce((a,b)=>a+b,0)+RB.ct;if(R.rows.length)RB.t[R.rows[0].t]=+(RB.t[R.rows[0].t]+100-s).toFixed(1)}
else if(v=='eq'){const n=R.rows.length;RB.t={};const w=+(100/n).toFixed(2);R.rows.forEach(r=>RB.t[r.t]=w);RB.ct=0;if(n)RB.t[R.rows[0].t]=+(100-w*(n-1)).toFixed(2)}
else if(v=='clr'){RB.t={};RB.ct=0}
else if(v=='scale'&&R.sum>0){const k=100/R.sum;Object.keys(RB.t).forEach(t=>RB.t[t]=+(RB.t[t]*k).toFixed(2));RB.ct=+((+RB.ct||0)*k).toFixed(2);const s=Object.values(RB.t).reduce((a,b)=>a+b,0)+RB.ct,t0=R.rows[0]&&R.rows[0].t;if(t0)RB.t[t0]=+((RB.t[t0]||0)+100-s).toFixed(2)}save()};
const trades=()=>plan().rows.filter(r=>r.sh).sort((a,b)=>(a.sh>0)-(b.sh>0)||Math.abs(b.sh*b.p)-Math.abs(a.sh*a.p));
S.rbcopy=()=>{const s='Order\tTicker\tShares\tPrice\tEst. value\tWeight now\tWeight after\tTarget\n'+trades().map(r=>(r.sh<0?'Sell':'Buy')+'\t'+r.t+'\t'+Math.abs(r.sh)+'\t'+r.p.toFixed(2)+'\t'+Math.abs(r.sh*r.p).toFixed(2)+'\t'+r.cw.toFixed(1)+'%\t'+r.nw.toFixed(1)+'%\t'+r.tw.toFixed(1)+'%').join('\n');
(navigator.clipboard?navigator.clipboard.writeText(s):Promise.reject()).then(()=>{MSG='Copied. Paste into Excel.'}).catch(()=>{MSG='Clipboard blocked here.'}).then(()=>render0());return 'skip'};
S.rbprint=()=>{const R=plan(),tr=trades(),d=new Date().toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}),td=x=>'<td>'+x+'</td>';
const h='<!doctype html><html><head><meta charset="utf-8"><title>Rebalance plan, '+d+'</title><style>body{font:13px/1.5 -apple-system,system-ui,sans-serif;color:#111;margin:36px}h1{font-size:20px;margin:0}h2{font-size:14px;margin:22px 0 6px}table{border-collapse:collapse;width:100%}th,td{text-align:right;padding:5px 8px;border-bottom:1px solid #ddd}th:first-child,td:first-child,th:nth-child(2),td:nth-child(2),table.tr th:nth-child(3),table.tr td:nth-child(3){text-align:left}th{font-size:11px;text-transform:uppercase;color:#555}.s{color:#b42318;font-weight:600}.b{color:#067647;font-weight:600}.m{color:#555}</style></head><body>'
+'<h1>Rebalance plan</h1><div class="m">'+d+' · Terminal Lite · prices at the latest close</div>'
+'<h2>Summary</h2><table><tr><th>Portfolio value</th><th>Trades</th><th>Sell</th><th>Buy</th><th>Cash after</th></tr><tr>'+td(money0(R.tot))+td(tr.length)+td(money0(-tr.filter(r=>r.sh<0).reduce((a,r)=>a+r.sh*r.p,0)))+td(money0(tr.filter(r=>r.sh>0).reduce((a,r)=>a+r.sh*r.p,0)))+td(money0(R.after))+'</tr></table>'
+'<h2>Trades, in order</h2>'+(tr.length?'<table class="tr"><tr><th>#</th><th>Order</th><th>Ticker</th><th>Shares</th><th>Price</th><th>Est. value</th><th>Weight after</th><th>Target</th></tr>'+tr.map((r,i)=>'<tr>'+td(i+1)+'<td class="'+(r.sh<0?'s':'b')+'">'+(r.sh<0?'SELL':'BUY')+'</td>'+td(r.t)+td(shf(Math.abs(r.sh),r.t))+td(money(r.p))+td(money0(Math.abs(r.sh*r.p)))+td(f(r.nw,1)+'%')+td(f(r.tw,1)+'%')+'</tr>').join('')+'</table>':'<p>No trades needed.</p>')
+'<h2>Targets</h2><table><tr><th>Ticker</th><th>Name</th><th>Now</th><th>Target</th><th>Drift</th></tr>'+R.rows.map(r=>'<tr>'+td(r.t)+td(esc(name(r.t)))+td(f(r.cw,1)+'%')+td(f(r.tw,1)+'%')+td(pt(r.dr)+' pts')+'</tr>').join('')+'<tr>'+td('CASH')+td('')+td(f(R.cw,1)+'%')+td(f(+RB.ct||0,1)+'%')+td(pt(R.cw-(+RB.ct||0))+' pts')+'</tr></table>'
+'<p class="m" style="margin-top:22px">Sells first, then buys. Whole shares unless fractional is on. Estimates at the latest close; fees and taxes not included. A plan to review before trading, not investment advice.</p><script>onload=()=>setTimeout(()=>print(),300)<\/script></body></html>';
const w=window.open('','_blank');if(!w){MSG='Your browser blocked the plan window. Allow pop-ups for this site and try again.';render0();return 'skip'}w.document.open();w.document.write(h);w.document.close();return 'skip'};
// ---------- Portfolio tab: Holdings | Rebalance ----------
const _pfR=pf;
pf=function(){const bar='<section class="p c12" style="padding:6px 12px">'+SG('rbv',['Holdings','Rebalance'],PV)+'</section>';return bar+(PV=='Rebalance'?view():_pfR())};
FN.REBAL=['Rebalance your portfolio to target weights',0,()=>{tab=4;PV='Rebalance'}];FN.RB=FN.REBAL;
if(typeof GUIDE!='undefined'){for(const g of GUIDE){const i=g[1].findIndex(r=>r[0]=='PORT');if(i>=0){g[1].splice(i+1,0,['REBAL','REBAL','Rebalancer: set a target weight for each holding and for cash, see how far each has drifted, and get the exact sells and buys to get back to target (whole or fractional shares, an optional ± band, estimated gains on each sale), then copy the trades for Excel or print the plan as a PDF.']);break}}}
})();
