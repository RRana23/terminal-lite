// Call Analyzer on the Company tab: paste an earnings call transcript, score it with a buy-side NLP prompt
// (sentiment, tone mix, hedge words, guidance, capex, Q&A defensiveness, cautious quotes, narrative shift),
// and see the stock's move after the call. Runs with your own Anthropic API key (kept in this browser only),
// or copy the prompt into any Claude chat and paste the JSON back. Results are saved per ticker in this browser;
// results committed to calls.json in the repo show for every visitor.
(()=>{
const PROMPT='You are a buy-side equity analyst specializing in quantitative NLP signal extraction for a long/short fundamental fund. Analyze the earnings call transcript provided and return a structured JSON object with the following fields: overall_sentiment_score (float 0-10 where 10 is exuberant and 0 is dire), tone_breakdown (positive%, neutral%, cautious% summing to 100), hedge_word_count (count occurrences of: challenging, headwinds, softness, uncertainty, cautious, normalization, elongated, mixed, choppy, transitory), guidance_direction (one of: raised, reaffirmed, lowered, withdrawn, not_provided), capex_tone (one of: accelerating, maintained, decelerating, paused), q_and_a_defensiveness_score (float 0-10 measuring how often management deflects, redirects, or provides non-answers to analyst questions), top_three_cautious_phrases (array of exact quotes with surrounding context, plus the speaker and timestamp), forward_looking_specificity (one of: quantitative_guidance, qualitative_only, refused_to_guide), and biggest_narrative_shift_vs_prior_quarter (one sentence). Score conservatively: do not inflate sentiment for boilerplate optimism. Return only the JSON object.';
const SHAPE='Use these exact shapes: "tone_breakdown": {"positive": n, "neutral": n, "cautious": n}; "hedge_word_count": integer; "top_three_cautious_phrases": [{"quote": "", "context": "", "speaker": "", "timestamp": null}] (timestamp null if the transcript has none).';
const HEDGE=['challenging','headwinds','softness','uncertainty','cautious','normalization','elongated','mixed','choppy','transitory'];
const MODELS=[['claude-sonnet-5-5','Sonnet 5.5 (balanced)'],['claude-haiku-5-5','Haiku 5.5 (cheapest)'],['claude-opus-5-5','Opus 5.5 (most careful)']];
const GUIDE_L={raised:'Raised',reaffirmed:'Reaffirmed',lowered:'Lowered',withdrawn:'Withdrawn',not_provided:'Not provided'},GUIDE_C={raised:'var(--up)',reaffirmed:'var(--mu)',lowered:'var(--dn)',withdrawn:'var(--dn)',not_provided:'var(--mu)'};
const CAPEX_L={accelerating:'Accelerating',maintained:'Maintained',decelerating:'Decelerating',paused:'Paused'};
const SPEC_L={quantitative_guidance:'Quantitative guidance',qualitative_only:'Qualitative only',refused_to_guide:'Refused to guide'},SPEC_C={quantitative_guidance:'var(--up)',qualitative_only:'var(--am)',refused_to_guide:'var(--dn)'};
const ls={get:k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return 1}catch(e){return 0}}};
let SITE={};fetch('data/calls.json?v='+META.v).then(r=>r.ok?r.json():{}).then(j=>{SITE=j||{};if(tab==CT&&CV=='Call Analyzer')render0()}).catch(()=>{});
const st={tk:'',d:'',t:'',p:'',key:ls.get('cxKey')||'',model:ls.get('cxModel')||MODELS[0][0],paste:'',view:'',busy:0,msg:'',err:''};
const local=()=>ls.get('cxCalls')||{};
const saved=t=>Object.assign({},SITE[t]||{},local()[t]||{});
const words=s=>(s.match(/\S+/g)||[]).length;
const day=d=>{const x=new Date(d+'T12:00:00Z');return isNaN(x)?d:x.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})};
const mon=d=>{const x=new Date(d+'T12:00:00Z');return isNaN(x)?'':x.toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'})};
const q=s=>encodeURIComponent(s);
const co=()=>CO[cur]?CO[cur][0]:cur;
const ers=()=>{const sx=typeof SXC!='undefined'&&SXC[cur];return sx&&sx.er?sx.er.map(x=>x.d).filter(Boolean).sort().reverse():[]};
// ---------- hedge words, counted here so the number doesn't rely on the model ----------
function hedges(s){const o={};let n=0;HEDGE.forEach(w=>{const k=(s.match(new RegExp('\\b'+w+'\\b','gi'))||[]).length;if(k){o[w]=k;n+=k}});return{n,o}}
// ---------- prompt and parsing ----------
function build(){let s=PROMPT+'\n\n'+SHAPE+(st.p.trim()?'':'\nNo prior-quarter transcript is provided, so set biggest_narrative_shift_vs_prior_quarter to null.');
s+='\n\nCompany: '+co()+' ('+cur+')'+(st.d?'. Call date: '+st.d:'')+'\n\n<transcript>\n'+st.t.trim()+'\n</transcript>';
if(st.p.trim())s+='\n\n<prior_quarter_transcript>\n'+st.p.trim()+'\n</prior_quarter_transcript>';return s}
function parse(txt){txt=String(txt||'').replace(/```(json)?/gi,'');const a=txt.indexOf('{'),b=txt.lastIndexOf('}');if(a<0||b<a)throw Error('No JSON object found in the reply.');return norm(JSON.parse(txt.slice(a,b+1)))}
function norm(j){const num=(v,lo,hi)=>{v=parseFloat(v);return isFinite(v)?Math.min(hi,Math.max(lo,v)):null},en=(v,L)=>{v=String(v||'').toLowerCase().trim().replace(/[\s-]+/g,'_');return L[v]?v:null};
const tb=j.tone_breakdown||{},pick=re=>{const k=Object.keys(tb).find(x=>re.test(x));return k?num(String(tb[k]).replace('%',''),0,100):null};
let tone=[pick(/pos/i),pick(/neu/i),pick(/cau|neg/i)];const sum=tone.reduce((a,b)=>a+(b||0),0);tone=sum>0?tone.map(v=>(v||0)/sum*100):null;
const ph=(Array.isArray(j.top_three_cautious_phrases)?j.top_three_cautious_phrases:[]).slice(0,3).map(x=>{if(typeof x=='string')return{q:x};const g=re=>{const k=Object.keys(x||{}).find(z=>re.test(z));return k&&x[k]!=null?String(x[k]):''};return{q:g(/quote|phrase|text/i),c:g(/context/i),s:g(/speaker/i),t:g(/time/i)}}).filter(x=>x.q);
const hw=j.hedge_word_count,hn=typeof hw=='object'&&hw?Object.values(hw).reduce((a,b)=>a+(+b||0),0):num(hw,0,1e6);
return{s:num(j.overall_sentiment_score,0,10),tone,h:hn,g:en(j.guidance_direction,GUIDE_L),cx:en(j.capex_tone,CAPEX_L),qa:num(j.q_and_a_defensiveness_score,0,10),ph,fs:en(j.forward_looking_specificity,SPEC_L),ns:j.biggest_narrative_shift_vs_prior_quarter?String(j.biggest_narrative_shift_vs_prior_quarter):''}}
function keep(r){const d=st.d||new Date().toISOString().slice(0,10),L=local();(L[cur]=L[cur]||{})[d]=Object.assign(r,{hc:st.t.trim()?hedges(st.t):null,w:words(st.t),at:new Date().toISOString().slice(0,10)});
if(!ls.set('cxCalls',L))st.err='This browser blocked saving, so the result shows now but won’t be kept.';st.view=d}
// ---------- stock move after the call ----------
function move(t,d){const o=RAW[t];if(!o||!o.c||!d)return null;const ds=(o.d||RD).map(chYMD),c=o.c,i1=ds.findIndex(x=>x>d);let i0=ds.length-1;while(i0>=0&&ds[i0]>=d)i0--;if(i0<0||i1<0)return null;
return{r1:(c[i1]/c[i0]-1)*100,r5:c[i1+4]!=null?(c[i1+4]/c[i0]-1)*100:null,b:ds[i0],a:ds[i1]}}
// ---------- visuals ----------
const bar=(v,good,tip)=>{const c=v==null?'var(--ln)':good?(v>=6?'var(--up)':v>=4?'var(--am)':'var(--dn)'):(v>=6?'var(--dn)':v>=4?'var(--am)':'var(--up)');
return'<div class="cxg" data-tip="'+esc(tip)+'"><i style="width:'+(v==null?0:v*10)+'%;background:'+c+'"></i></div>'};
const pill=(t,c)=>'<span class="cxp" style="color:'+c+';border-color:'+c+'">'+t+'</span>';
const pc=v=>v==null?'–':'<span class="'+(v>=0?'up':'dn')+'">'+(v>=0?'+':'')+f(v,1)+'%</span>';
function card(r,d){const m=move(cur,d),hc=r.hc,tone=r.tone;
const cell=(k,v,sub)=>'<div class="cxc"><div class="mu cxk">'+k+'</div><div class="cxv">'+v+'</div>'+(sub?'<div class="mu cxs">'+sub+'</div>':'')+'</div>';
const toneBar=tone?'<div class="cxt">'+[['Positive','var(--up)'],['Neutral','var(--mu)'],['Cautious','var(--dn)']].map((z,i)=>'<i style="width:'+tone[i]+'%;background:'+z[1]+'" data-tip="'+esc('<b>'+day(d)+'</b>'+chRow(z[1],z[0],f(tone[i],0)+'%'))+'"></i>').join('')+'</div><div class="mu cxs">'+f(tone[0],0)+'% positive · '+f(tone[1],0)+'% neutral · '+f(tone[2],0)+'% cautious</div>':'<span class="mu">–</span>';
const hn=hc?hc.n:r.h,hsub=hc?(Object.keys(hc.o).length?Object.entries(hc.o).sort((a,b)=>b[1]-a[1]).map(x=>x[0]+' '+x[1]).join(', '):'none of the ten words')+(hc.n&&r.h!=null&&r.h!=hc.n?' · model said '+r.h:''):'model count';
let h='<div class="cxgrid">'
+cell('Sentiment',(r.s==null?'–':f(r.s,1)+'<small>/10</small>')+bar(r.s,1,'<b>Overall sentiment</b>'+chRow('var(--am)','Score',r.s==null?'–':f(r.s,1)+' of 10')),'0 dire · 10 exuberant')
+cell('Q&amp;A defensiveness',(r.qa==null?'–':f(r.qa,1)+'<small>/10</small>')+bar(r.qa,0,'<b>Q&amp;A defensiveness</b>'+chRow('var(--am)','Score',r.qa==null?'–':f(r.qa,1)+' of 10')),'How often management deflects')
+cell('Hedge words',hn==null?'–':hn,esc(hsub))
+cell('Guidance',r.g?pill(GUIDE_L[r.g],GUIDE_C[r.g]):'–',r.fs?SPEC_L[r.fs]:'')
+cell('Capex tone',r.cx?pill(CAPEX_L[r.cx],'var(--tx)'):'–','')
+cell('Stock after the call',m?pc(m.r1):'–',m?'Through the next close'+(m.r5!=null?' · '+pc(m.r5).replace('</span>',' over 5 days</span>'):''):'Needs price data around '+day(d))
+'</div>'
+'<div class="cxk mu" style="margin:12px 0 4px">Tone mix</div>'+toneBar;
if(r.ph&&r.ph.length)h+='<div class="cxk mu" style="margin:14px 0 4px">Top cautious phrases</div>'+r.ph.map(p=>'<blockquote class="cxq">“'+esc(p.q)+'”'+(p.c?'<div class="mu cxs">'+esc(p.c)+'</div>':'')+'<div class="cxs">'+esc(p.s||'Speaker not given')+(p.t?' <span class="mu">· '+esc(p.t)+'</span>':'')+'</div></blockquote>').join('');
h+='<div class="cxk mu" style="margin:14px 0 4px">Biggest narrative shift vs prior quarter</div><p class="cxns">'+(r.ns?esc(r.ns):'<span class="mu">Add last quarter’s transcript to get this.</span>')+'</p>';
if(m)h+='<div class="mu lcap">Stock move from the last close before the call date ('+day(m.b)+') to the first close after it ('+day(m.a)+'), so it catches the reaction whether the call was before the open or after the close; the 5-day figure runs 4 more sessions. Hedge words are counted on this page from the transcript'+(hc?'':' (transcript not kept, so this is the model’s count)')+'; the other scores come from the model.</div>';
return h}
// ---------- the view ----------
function view(){if(st.tk!=cur){Object.assign(st,{tk:cur,d:'',t:'',p:'',paste:'',view:'',msg:'',err:''})}
const E=ers();if(!st.d&&E.length)st.d=E[0];const S=saved(cur),dates=Object.keys(S).sort().reverse();if(!st.view&&dates.length)st.view=dates[0];
const opts=E.map(d=>'<option value="'+d+'"'+(d==st.d?' selected':'')+'>'+day(d)+(S[d]?' ✓':'')+'</option>').join('');
const find=st.d?'<a target="_blank" rel="noopener" href="https://www.google.com/search?q='+q(co()+' earnings call transcript '+mon(st.d))+'">Find this transcript</a>':'';
const hw=st.t.trim()?hedges(st.t):null;
const inp=P('Analyze an earnings call, '+cur,
'<div class="cxrow"><label class="mu">Call date</label>'+(E.length?'<select class="cxi" onchange="cxSet(\'d\',this.value,1)">'+opts+'</select>':'')+'<input class="cxi" type="date" value="'+esc(st.d)+'" onchange="cxSet(\'d\',this.value,1)"> '+find+'</div>'
+'<label class="mu cxl">Transcript</label><textarea class="cxa" rows="7" placeholder="Paste the full call transcript (prepared remarks and Q&amp;A)" oninput="cxSet(\'t\',this.value)">'+esc(st.t)+'</textarea>'
+'<div class="mu cxs" id="cxwc">'+(st.t.trim()?words(st.t).toLocaleString()+' words · '+hw.n+' hedge words':'')+'</div>'
+'<label class="mu cxl">Last quarter’s transcript <span class="mu">(optional, for the narrative shift)</span></label><textarea class="cxa" rows="3" placeholder="Optional" oninput="cxSet(\'p\',this.value)">'+esc(st.p)+'</textarea>'
+'<div class="cxtwo"><div><div class="cxk">Run it here</div><input class="cxi" type="password" autocomplete="off" placeholder="Anthropic API key" value="'+esc(st.key)+'" onchange="cxSet(\'key\',this.value)" style="width:100%"><select class="cxi" onchange="cxSet(\'model\',this.value)" style="width:100%;margin-top:6px">'+MODELS.map(m=>'<option value="'+m[0]+'"'+(m[0]==st.model?' selected':'')+'>'+m[1]+'</option>').join('')+'</select>'
+'<button class="cxb" data-a="cxrun"'+(st.busy?' disabled':'')+'>'+(st.busy?'Analyzing…':'Analyze with Claude')+'</button><div class="mu cxs">Your key stays in this browser and goes only to Anthropic. A typical call costs a few cents.</div></div>'
+'<div><div class="cxk">Or use a Claude chat (free)</div><button class="cxb" data-a="cxcopy">Copy prompt + transcript</button><div class="mu cxs">Paste it into Claude, then paste the JSON reply here.</div><textarea class="cxa" rows="3" placeholder="Paste the JSON reply" oninput="cxSet(\'paste\',this.value)">'+esc(st.paste)+'</textarea><button class="cxb" data-a="cxshow">Show scorecard</button></div></div>'
+(st.err?'<p class="dn cxs">'+esc(st.err)+'</p>':'')+(st.msg?'<p class="up cxs">'+esc(st.msg)+'</p>':''),'c12');
const sc=st.view&&S[st.view]?P('Scorecard, '+cur+' call on '+day(st.view)+(SITE[cur]&&SITE[cur][st.view]&&!(local()[cur]||{})[st.view]?' <span class="mu">(published)</span>':''),card(S[st.view],st.view),'c12'):'';
const hist=dates.length?P('Saved calls, '+cur,T(['Call','Sentiment','Q&amp;A def.','Hedges','Guidance','Capex','Next day','5 days',''],dates.map(d=>{const r=S[d],m=move(cur,d),own=(local()[cur]||{})[d];
return['<button class="cxlk" data-a="cxview" data-v="'+d+'">'+day(d)+'</button>',r.s==null?'–':f(r.s,1),r.qa==null?'–':f(r.qa,1),r.hc?r.hc.n:(r.h==null?'–':r.h),r.g?GUIDE_L[r.g]:'–',r.cx?CAPEX_L[r.cx]:'–',m?pc(m.r1):'–',m?pc(m.r5):'–',own?'<button class="cxlk mu" data-a="cxdel" data-v="'+d+'">Delete</button>':'<span class="mu">Published</span>']})).replace('<table','<div class="cxw"><table class="cxh"').replace('</table>','</table></div>')
+'<p class="cxs"><button class="cxlk" data-a="cxexp">Copy saved calls for the site</button> <span class="mu">Saved in this browser only. Add the copied JSON to calls.json in the repo to show them to every visitor.</span></p>','c12'):'';
return inp+sc+hist}
// ---------- handlers ----------
window.cxSet=(k,v,re)=>{st[k]=v;if(k=='d'&&saved(cur)[v])st.view=v;if(k=='key')ls.set('cxKey',v);if(k=='model')ls.set('cxModel',v);if(k=='t'){const w=$('#cxwc');if(w)w.textContent=v.trim()?words(v).toLocaleString()+' words · '+hedges(v).n+' hedge words':''}if(re)render0()};
const flash=(m,e)=>{st.msg=e?'':m;st.err=e?m:''};
S.cxcopy=()=>{if(!st.t.trim()){flash('Paste a transcript first.',1);return}const p=build();
(navigator.clipboard?navigator.clipboard.writeText(p):Promise.reject()).then(()=>flash('Copied. Paste it into a Claude chat.')).catch(()=>flash('Clipboard blocked here. Try a desktop browser.',1)).then(()=>render0());return 'skip'};
S.cxshow=()=>{try{keep(parse(st.paste));st.paste='';flash('Saved.')}catch(e){flash('Couldn’t read that reply: '+e.message,1)}};
S.cxrun=()=>{if(!st.t.trim()){flash('Paste a transcript first.',1);return}if(!st.key.trim()){flash('Add your Anthropic API key, or use the copy option.',1);return}
st.busy=1;flash('');const tk=cur;
fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':st.key.trim(),'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},
body:JSON.stringify({model:st.model,max_tokens:2500,messages:[{role:'user',content:build()}]})})
.then(r=>r.json().then(j=>{if(!r.ok)throw Error((j.error&&j.error.message)||('HTTP '+r.status));return j}))
.then(j=>{if(cur!=tk)return;keep(parse((j.content||[]).filter(c=>c.type=='text').map(c=>c.text).join('')));flash('Saved.')})
.catch(e=>flash('Analysis failed: '+e.message,1)).then(()=>{st.busy=0;if(tab==CT)render0()});};
S.cxview=v=>{st.view=v;flash('')};
S.cxdel=v=>{const L=local();if(L[cur]){delete L[cur][v];if(!Object.keys(L[cur]).length)delete L[cur];ls.set('cxCalls',L)}if(st.view==v)st.view='';flash('')};
S.cxexp=()=>{const L=local(),s=JSON.stringify(L,null,1);(navigator.clipboard?navigator.clipboard.writeText(s):Promise.reject()).then(()=>flash('Copied '+Object.keys(L).length+' ticker(s) of saved calls.')).catch(()=>flash('Clipboard blocked here.',1)).then(()=>render0());return 'skip'};
// ---------- Company tab: Call Analyzer after Events ----------
const _coC=company,CVL0=SVL1,CVL1=[...SVL1,'Call Analyzer'];
company=function(){if(!CO[cur]||(typeof EXT!='undefined'&&EXT[ac]))return _coC();if(CV!='Call Analyzer')return _coC().replace(SG('cv',CVL0,CV),SG('cv',CVL1,CV));
const head='<section class="p c12" style="padding:6px 12px">'+SG('cv',CVL1,CV)+'</section>',need=[];
if(typeof SXC!='undefined'&&!SXC[cur]&&typeof sxLoad=='function')need.push(sxLoad(cur));if(RAW[cur]&&!RAW[cur]._ok&&typeof load=='function')need.push(load(cur).catch(()=>{}));
if(need.length){Promise.all(need).then(()=>{if(tab==CT)render0()});return head+P(CV,'<p class="mu m">Loading '+cur+'…</p>','c12')}
return head+view()};
FN.ECA=['Earnings call analyzer: score a call transcript',1,()=>{tab=CT;CV='Call Analyzer'}];
if(typeof GUIDE!='undefined'){const g=GUIDE.find(x=>x[0]=='Company research');if(g)g[1].push(['ECA','NVDA ECA','Earnings call analyzer: paste a call transcript and get a buy-side scorecard (sentiment 0–10, tone mix, hedge words, guidance and capex direction, Q&A defensiveness, the three most cautious quotes, and the narrative shift vs last quarter) next to the stock’s move after the call. Runs with your own Anthropic API key or a free Claude chat; results are saved by quarter.'])}
})();
