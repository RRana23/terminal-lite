// Forensic Risk view on the Company tab: accounting red flags from the 10-K numbers, for the selected company and
// ranked across the S&P 900. Beneish M-Score by year against its -1.78 line, the 8 ratios behind it, accruals,
// receivable and inventory days, how much profit turns into cash, and six plain-English flags. Banks, insurers
// and REITs are left out. Built nightly by zz_xforensic.py; a screen for questions to ask, not proof of fraud.
(()=>{
const FL=['M-Score above −1.78','High accruals','Receivables outpacing sales','Profit not turning into cash','Inventory piling up','Soft assets growing'];
const FLD=['The Beneish model puts this year in its “likely manipulator” zone.','Reported profit ran more than 5% of assets ahead of operating cash flow.','Days of sales sitting in receivables rose more than 20%: sales may be booked before cash is collected.','Over 3 years, operating cash flow was under 80% of net income.','Inventory grew more than 15 points faster than cost of sales.','Assets other than cash, receivables, inventory and plant grew as a share of the total: costs may be getting capitalized.'];
const IX=[['DSRI','Receivables vs sales','Receivables growing faster than sales',.92],['GMI','Gross margin trend','Margins shrinking (pressure to manage earnings)',.528],['AQI','Asset quality','More costs parked on the balance sheet',.404],['SGI','Sales growth','Fast growth (pressure to keep it up)',.892],['DEPI','Depreciation rate','Slower depreciation lifting profit',.115],['SGAI','Overhead vs sales','Overhead rising faster than sales',-.172],['TATA','Accruals to assets','Profit not backed by cash',4.679],['LVGI','Leverage','More debt (covenant pressure)',-.327]];
let FX=null,FXP=null,FSEC='All sectors',FLOW=0;const FD_={};
const load0=()=>FXP||(FXP=fetch('data/forensic.json?v='+META.v).then(r=>r.ok?r.json():null).catch(()=>null).then(j=>{FX=j||{rows:[]}}));
const load1=t=>t in FD_?Promise.resolve():fetch('data/fr/'+t.replace('^','_')+'.json?v='+META.v).then(r=>r.ok?r.json():null).catch(()=>null).then(j=>{FD_[t]=j});
const sec=t=>(typeof fd_=='function'&&fd_(t).sec)||'',ind=t=>(typeof fd_=='function'&&fd_(t).ind)||'',nmF=t=>CO[t]?CO[t][0]:t;
const band=s=>s>=90?['High','var(--dn)']:s>=70?['Elevated','var(--am)']:s>=40?['Moderate','var(--mu)']:['Low','var(--up)'];
const n2=(v,d=2)=>v==null?'–':f(v,d),pc=v=>v==null?'–':f(v*100,1)+'%',fy=e=>'FY '+e.slice(0,4);
const ico=on=>on?'<span class="frf frx" aria-label="Flagged">!</span>':'<span class="frf fro" aria-label="Clear">✓</span>';
const tx=(x,y,s,a)=>'<text x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" text-anchor="'+(a||'middle')+'" style="fill:var(--mu);font:11px \'IBM Plex Sans\',system-ui,sans-serif">'+s+'</text>';
// ---------- M-Score by year, with the -1.78 line ----------
function mDraw(){const el=$('#frm'),d=FD_[cur];if(!el||!d)return;const Y=d.yrs.filter(y=>y.m!=null);if(!Y.length){el.innerHTML='<p class="mu">Not enough years of data.</p>';return}
const w=Math.max(220,el.clientWidth),h=190,l=40,r=14,t=12,b=24,vs=Y.map(y=>y.m).concat([-1.78]);let lo=Math.min(...vs),hi=Math.max(...vs);const pad=Math.max(.25,(hi-lo)*.15);lo-=pad;hi+=pad;
const X=i=>l+(i+.5)/Y.length*(w-l-r),Yp=v=>t+(hi-v)/(hi-lo)*(h-t-b);
let s='<svg width="'+w+'" height="'+h+'" role="img" aria-label="Beneish M-Score by fiscal year">';const st=(hi-lo)>3?1:.5;
for(let v=Math.ceil(lo/st)*st;v<=hi;v+=st)s+='<line x1="'+l+'" x2="'+(w-r)+'" y1="'+Yp(v)+'" y2="'+Yp(v)+'" style="stroke:var(--ln)"/>'+tx(l-6,Yp(v)+4,f(v,1),'end');
s+='<rect x="'+l+'" y="'+t+'" width="'+(w-l-r)+'" height="'+Math.max(0,Yp(-1.78)-t)+'" style="fill:var(--dn);opacity:.08"/><line x1="'+l+'" x2="'+(w-r)+'" y1="'+Yp(-1.78)+'" y2="'+Yp(-1.78)+'" style="stroke:var(--dn)" stroke-dasharray="5 4"/>'+tx(w-r-2,Yp(-1.78)-5,'−1.78 line','end');
Y.forEach((y,i)=>{s+=tx(X(i),h-6,fy(y.end))});
s+='<path d="'+Y.map((y,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Yp(y.m).toFixed(1)).join('')+'" fill="none" style="stroke:var(--am)" stroke-width="2"/>'+Y.map((y,i)=>'<circle cx="'+X(i)+'" cy="'+Yp(y.m)+'" r="4" style="fill:var(--am);stroke:var(--pn)" stroke-width="2"/>').join('');
el.innerHTML=s+'</svg>';chHover(el,Y.map((y,i)=>X(i)),i=>'<b>'+fy(Y[i].end)+' (ended '+chDay(Y[i].end)+')</b>'+chRow('var(--am)','M-Score',f(Y[i].m,2))+chRow('var(--dn)','Line',-1.78)+'<div>'+(Y[i].m>-1.78?'Above the line':'Below the line')+'</div>',i=>[[X(i),Yp(Y[i].m),'var(--am)']],t,h-b)}
// ---------- the view ----------
function company_(){const d=FD_[cur],rows=FX.rows||[];
if(!rows.length)return P('Forensic risk','<p class="mu">Forensic scores arrive with the next nightly update.</p>','c12');
let top;if(!d){const fin=/bank|insurance|reit|capital markets|asset management|mortgage/i.test(ind(cur));top=P('Forensic risk, '+cur,'<p class="mu">'+(fin?cur+' is in '+esc(ind(cur)||'financial services')+'. The Beneish model was built without banks, insurers and REITs, whose balance sheets work differently, so they are left out.':'Not enough reported lines in '+cur+'’s 10-K data (receivables, current assets or operating cash flow) to score it.')+'</p>','c12')}
else{const L=d.yrs[d.yrs.length-1],[bl,bc]=band(d.score),pct=Math.round((d.n-d.rank)/Math.max(1,d.n-1)*100);
top=P('Forensic risk, '+cur,'<div class="frhead"><div class="frbig" style="border-color:'+bc+'"><span>'+d.score+'</span><small>of 100</small><b style="color:'+bc+'">'+bl+'</b></div><div><p class="frp">Riskier-looking than <b>'+pct+'%</b> of the '+d.n+' companies scored. Rank <b>#'+d.rank+'</b>, where #1 looks riskiest.</p>'
+KV('M-Score, '+fy(L.end),L.m==null?'–':f(L.m,2)+' <span class="'+(L.m>-1.78?'dn':'up')+'">'+(L.m>-1.78?'above':'below')+' −1.78</span>')+KV('Accruals, % of assets',pc(L.accr))+KV('Operating cash ÷ net income, 3 yrs',d.cc3==null?'–':f(d.cc3,2)+'×')+'</div></div>'
+'<div class="frfl">'+FL.map((x,i)=>{const on=d.flags.includes(i);return'<div class="frrow'+(on?' on':'')+'" data-tip="'+esc('<b>'+x+'</b><div>'+FLD[i]+'</div>')+'">'+ico(on)+'<span>'+x+'</span></div>'}).join('')+'</div>','c6')
+P('Beneish M-Score by year','<div id="frm" class="frch"></div><div class="mu lcap">Above −1.78 (shaded) is the model’s “likely manipulator” zone. The model flags many honest fast growers too.</div>','c6');Q.push(mDraw);
const Ys=d.yrs.slice(-4),lx=L.idx||{};
top+=P('The 8 ratios behind the M-Score',(L.idx?'<div class="frw"><table class="frt"><tr><th>Ratio</th><th class="frx2">What a high value can mean</th>'+Ys.map(y=>'<th>'+fy(y.end)+'</th>').join('')+'<th>Weight</th><th>Adds to '+fy(L.end)+'</th></tr>'
+IX.map(([k,n,w,c])=>'<tr><td><b>'+k+'</b> <span class="mu">'+n+'</span></td><td class="frx2 mu">'+w+'</td>'+Ys.map(y=>'<td>'+(y.idx&&y.idx[k]!=null?f(y.idx[k],k=='TATA'?3:2):'<span class="mu">1.00*</span>')+'</td>').join('')+'<td>'+(c>0?'+':'')+c+'</td><td>'+f(c*(lx[k]==null?1:lx[k]),2)+'</td></tr>').join('')
+'<tr class="frtot"><td><b>M-Score</b></td><td class="frx2 mu">−4.84 plus the column at right</td>'+Ys.map(y=>'<td><b class="'+(y.m!=null&&y.m>-1.78?'dn':'')+'">'+n2(y.m)+'</b></td>').join('')+'<td></td><td><b>'+n2(L.m)+'</b></td></tr></table></div><div class="mu lcap">Each ratio compares a year with the year before, so 1.00 means no change. * Missing line, set to 1.00 (neutral). Weights from Beneish (1999).</div>':'<p class="mu">Not enough lines to compute the ratios.</p>'),'c12');
top+=P('Other checks','<div class="mu lcap" style="margin:0 0 6px">Accruals = (net income − operating cash flow) ÷ average assets. Receivable and inventory days = balance ÷ sales or cost of sales × 365.</div>'+T(['Check',...Ys.map(y=>fy(y.end))],[['Accruals ÷ assets',...Ys.map(y=>pc(y.accr))],['Receivable days',...Ys.map(y=>y.dso==null?'–':f(y.dso,0))],['Inventory days',...Ys.map(y=>y.dio==null?'–':f(y.dio,0))],['Op. cash ÷ net income',...Ys.map(y=>y.cc==null?'–':f(y.cc,2)+'×')]]).replace('<table','<table class="frt2"'),'c12')}
// ranking
const secs=['All sectors',...[...new Set(rows.map(r=>sec(r[0])).filter(Boolean))].sort()],R0=rows.filter(r=>FSEC=='All sectors'||sec(r[0])==FSEC),R=(FLOW?[...R0].reverse():R0).slice(0,25);
const rk=P((FLOW?'Lowest':'Highest')+' forensic risk'+(FSEC=='All sectors'?', S&amp;P 900':', '+esc(FSEC)),'<div class="frbar"><select class="cxi" onchange="frSec(this.value)">'+secs.map(s=>'<option'+(s==FSEC?' selected':'')+'>'+esc(s)+'</option>').join('')+'</select>'+SG('frlow',['Highest','Lowest'],FLOW?'Lowest':'Highest')+'<span class="mu">'+R0.length+' companies</span></div>'
+'<div class="frw"><table class="frt3"><tr><th>#</th><th>Ticker</th><th class="frx2">Company</th><th>Score</th><th>M-Score</th><th>Accruals</th><th>Cash ÷ profit, 3y</th><th class="frx2">Flags</th></tr>'
+R.map(r=>{const i=rows.indexOf(r)+1,fl=FL.filter((x,k)=>r[6]&1<<k);return'<tr'+(r[0]==cur?' class="frme"':'')+'><td>'+i+'</td><td><button class="cxlk" data-a="co" data-v="'+r[0]+'">'+r[0]+'</button></td><td class="frx2 frn">'+esc(nmF(r[0]))+'</td><td><b style="color:'+band(r[1])[1]+'">'+r[1]+'</b></td><td class="'+(r[2]>-1.78?'dn':'')+'">'+n2(r[2])+'</td><td>'+pc(r[3])+'</td><td>'+(r[5]==null?'–':f(r[5],2)+'×')+'</td><td class="frx2 frn" data-tip="'+esc(fl.length?'<b>'+r[0]+'</b>'+fl.map(x=>'<div>'+x+'</div>').join(''):'<b>'+r[0]+'</b><div>No flags</div>')+'">'+(fl.length?fl.length+': '+esc(fl[0])+(fl.length>1?' +'+(fl.length-1):''):'<span class="mu">None</span>')+'</td></tr>'}).join('')+'</table></div>'
+'<div class="mu lcap">Score: where each company sits against the others on the M-Score (35%), accruals (25%), cash ÷ profit (25%) and receivables vs sales (15%), from the latest two 10-Ks; 100 looks riskiest. '+(FX.skipped?FX.skipped+(FX.skipped==1?' bank, insurer or REIT is':' banks, insurers and REITs are')+' left out. ':'')+'Rebuilt each weeknight from SEC filings'+(FX.asof?' (last '+chDay(FX.asof)+')':'')+'. These are statistical red flags that point to questions worth asking, not evidence of fraud; fast growth and acquisitions trip them too.</div>','c12');
return top+rk}
// ---------- Company tab: Forensic after Credit ----------
const _coF=company,FVL0=[...SVL1,'Call Analyzer'],ci=FVL0.indexOf('Credit'),FVL1=[...FVL0.slice(0,ci+1),'Forensic',...FVL0.slice(ci+1)];
company=function(){if(!CO[cur]||(typeof EXT!='undefined'&&EXT[ac]))return _coF();if(CV!='Forensic')return _coF().replace(SG('cv',FVL0,CV),SG('cv',FVL1,CV));
const head='<section class="p c12" style="padding:6px 12px">'+SG('cv',FVL1,CV)+'</section>',need=[];if(!FX)need.push(load0());if(!(cur in FD_))need.push(load1(cur));
if(need.length){Promise.all(need).then(()=>{if(tab==CT&&CV=='Forensic')render0()});return head+P('Forensic','<p class="mu m">Loading '+cur+'…</p>','c12')}
return head+company_()};
window.frSec=v=>{FSEC=v;render0()};S.frlow=v=>{FLOW=v=='Lowest'?1:0};
window.addEventListener('resize',()=>{if(tab==CT&&CV=='Forensic'){clearTimeout(window.FRTO);window.FRTO=setTimeout(mDraw,150)}});
FN.FRSK=['Forensic risk: accounting red flags and S&P 900 ranking',1,()=>{tab=CT;CV='Forensic'}];FN.MSCORE=FN.FRSK;
if(typeof GUIDE!='undefined'){const g=GUIDE.find(x=>x[0]=='Company research');if(g)g[1].push(['FRSK','NVDA FRSK','Forensic risk: a 0–100 score and rank against the S&P 900 from accounting red flags in the 10-Ks, the Beneish M-Score by year against its −1.78 line and the 8 ratios behind it, accruals, receivable and inventory days, cash conversion, six plain-English flags, and a sortable ranking by sector. Banks, insurers and REITs are left out.'])}
})();
