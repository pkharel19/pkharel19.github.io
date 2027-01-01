/* The Credit Desk. Content lives in data/*.json. To add a stage: add its file path to data/settings.json. */
{
const $=(s,r=document)=>r.querySelector(s), app=$('#app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const md=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');
const money=(n,d=0)=>(n<0?'−$':'$')+Math.abs(n).toLocaleString('en-AU',{minimumFractionDigits:d,maximumFractionDigits:d});
const pct=(n,d=2)=>(Number.isFinite(n)?n.toFixed(d):'–')+'%';
const day=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
/* Reads a number or a sum: 98000-2000, 20,000*12, (5000+300)/2, 620000*5%, 98k. Never uses eval. */
const toNum=s=>{let t=String(s??'').toLowerCase().replace(/[$,\s]/g,'').replace(/^=/,'').split('=')[0].replace(/[−–—]/g,'-').replace(/[×x]/g,'*').replace(/÷/g,'/'),i=0;
  if(!t)return NaN;if(/^-?[\d.]+%$/.test(t))t=t.slice(0,-1);
  const atom=()=>{let v;if(t[i]==='-'){i++;return-atom()}if(t[i]==='+'){i++;return atom()}
    if(t[i]==='('){i++;v=sum();if(t[i++]!==')')return NaN}else{const m=/^(\d+\.?\d*|\.\d+)/.exec(t.slice(i));if(!m)return NaN;v=+m[0];i+=m[0].length}
    while(t[i]==='%'||t[i]==='k')v=t[i++]==='%'?v/100:v*1000;return v};
  const prod=()=>{let v=atom();while(t[i]==='*'||t[i]==='/')v=t[i++]==='*'?v*atom():v/atom();return v};
  const sum=()=>{let v=prod();while(t[i]==='+'||t[i]==='-')v=t[i++]==='+'?v+prod():v-prod();return v};
  const v=sum();return i===t.length&&Number.isFinite(v)?v:NaN};
const isSum=s=>/[+*\/×÷x(]|[^\s(][\s]*[-−–]/i.test(String(s??'').trim());
/* Units: $ money, % percent, # plain number */
const fmt=(u,n)=>{const d=Math.abs(n-Math.round(n))<.005?0:2;return u==='$'?money(n,d):n.toLocaleString('en-AU',{maximumFractionDigits:2}).replace('-','−')+(u==='%'?'%':'')};
const tidy=(u,v)=>{const n=toNum(v);return Number.isNaN(n)?String(v??''):fmt(u,n)};
const numBox=(id,u,v,extra='')=>`<input id="${id}" data-unit="${u}" autocomplete="off" spellcheck="false" value="${esc(tidy(u,v))}" ${extra}><span class="calc small" id="c-${id}" aria-live="polite"></span>`;
const hash=s=>{let h=7;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return h};
const KEY='credit-desk-v1';
let C, stages={}, Q={}, S={profiles:{},cur:null,team:[],theme:null}, tick=null, tabs={};

/* ---------- storage ---------- */
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const fresh=name=>({name,made:day(),days:[],att:[],prac:{},whys:{},read:{},run:null,rewards:{},claimed:{},tools:{},note:{}});
const P=()=>S.profiles[S.cur];
const addProfile=name=>{const id='p'+Date.now().toString(36);S.profiles[id]=fresh(name);S.cur=id;save();return id};
const studied=()=>{const d=day();if(!P().days.includes(d))P().days.push(d)};

/* ---------- course maths ---------- */
const chapters=()=>Object.values(stages).sort((a,b)=>a.id-b.id).flatMap(s=>s.chapters);
const chap=id=>chapters().find(c=>c.id===id);
const tries=key=>P().att.filter(a=>a.key===key);
const passed=key=>tries(key).some(a=>a.score>=C.passMark);
const stageDone=s=>!!stages[s]&&stages[s].chapters.every(c=>passed(c.id))&&passed(s+'-exam');
const bricksOn=s=>stages[s]?stages[s].chapters.filter(c=>passed(c.id)).length+(passed(s+'-exam')?1:0):0;
/* Job readiness: first attempts only, auto-marked tests only. */
const readiness=()=>C.stages.reduce((t,s)=>{const d=stages[s.id];if(!d)return t;const f=k=>tries(k)[0]?.score||0;
  return t+s.weight*(d.chapters.reduce((a,c)=>a+f(c.id),0)/d.chapters.length+f(s.id+'-exam'))/200},0);
const topicScores=(p=P())=>{const t={};for(const a of p.att)for(const x of a.ans){const o=t[x.t]??={n:0,pts:0};o.n++;o.pts+=x.pts}
  return Object.entries(t).map(([k,o])=>({k,name:C.topics[k]||k,n:o.n,score:Math.round(100*o.pts/o.n)})).sort((a,b)=>a.score-b.score)};
const lastSeen=()=>{const m={};for(const a of P().att)for(const x of a.ans)m[x.q]=x;return m};
const wrongIds=()=>Object.values(lastSeen()).filter(x=>!x.ok&&Q[x.q]).map(x=>x.q);
const monday=d=>{const x=new Date(d);x.setDate(x.getDate()-(x.getDay()+6)%7);return day(x)};
const allowed=()=>7-C.studyDaysPerWeek+C.freezesPerWeek;
const streak=()=>{const set=new Set(P().days);if(!set.size)return{n:0,missed:0};const first=[...set].sort()[0],d=new Date();d.setHours(12,0,0,0);
  const miss={};let n=0;const wk=monday(d);
  for(let i=0;i<4000;i++){const k=day(d);if(k<first)break;if(set.has(k))n++;else if(i>0){const w=monday(d);miss[w]=(miss[w]||0)+1;if(miss[w]>allowed())break}d.setDate(d.getDate()-1)}
  return{n,missed:miss[wk]||0}};
const title=()=>{let n=0;while(stageDone(n+1))n++;return C.titles[n]};
const nextStep=()=>{const p=P();if(p.run)return{h:p.run.title,t:'You have a test in progress.',b:'Carry on with the test',href:'#run'};
  for(const s of C.stages){const d=stages[s.id];if(!d)break;for(const c of d.chapters)if(!passed(c.id))return{h:c.title,t:c.goal,b:(p.read[c.id]?'Continue':'Start')+' chapter '+c.id.replace('-','.'),href:'#ch-'+c.id};
    if(!passed(s.id+'-exam'))return{h:d.exam.title,t:'All chapters passed. Time to bring it together.',b:'Go to the exam',href:'#tests'}}
  const all=C.stages.every(s=>stages[s.id]);return{h:all?'Your house is finished':'Every open stage is complete',t:all?'You passed the whole course. Keep your score up with revision.':'The next stage is not in the app yet. Keep your score up with revision.',b:'Revise',href:'#tests'}};

/* ---------- marking ---------- */
const mark=(q,v)=>{ /* returns ok, err (slip or concept), msg */
  if('n' in q){const x=toNum(v),tol=q.u==='$'?1:q.u==='%'?.051:.011;if(Math.abs(x-q.n)<=tol)return{ok:true};
    const t=(q.traps||[]).find(t=>Math.abs(t.v-x)<=tol),r=Math.abs(x/q.n);
    const near=k=>Math.abs(r/k-1)<.002;const slip=[10,100,1000,.1,.01,.001,12,1/12].some(near)||Math.abs(r-1)<.02;
    return{ok:false,err:slip?'slip':'concept',msg:t?.m||(Number.isNaN(x)?'':[10,100,1000,.1,.01,.001].some(near)?'Right digits, wrong number of zeros. Say the size out loud before you write it.':[12,1/12].some(near)?'You mixed up monthly and yearly.':slip?'Very close. Check your arithmetic or rounding.':'')}}
  const a=q.a||[0],got=Array.isArray(v)?v:[];const ok=got.length===a.length&&a.every(i=>got.includes(i));
  return{ok,err:ok?null:(q.slips||[]).includes(got[0])?'slip':'concept'}};
const right=q=>'n' in q?fmt(q.u,q.n):(q.a||[0]).map(i=>q.o[i]).join('; ');
const given=(q,v)=>v==null||v===''||(Array.isArray(v)&&!v.length)?'No answer':'n' in q?tidy(q.u,v):v.map(i=>q.o[i]).join('; ');
const errName={slip:'Number slip: you know the method',concept:'Concept gap: read the explanation'};

/* ---------- question card. st = {c:confidence, v:value, h:hint used} ---------- */
const CONF=['Sure','Fairly sure','Guessing'];
const card=(q,st,scope,done)=>{const lock=st.c==null||done;
  let b=`<div class="q" data-q="${q.id}" data-scope="${scope}"><p class="ask">${md(q.q)}${q.a?' <span class="small">Pick all that apply.</span>':''}</p>
  <div class="conf" role="group" aria-label="How sure are you?"><span class="small">How sure are you?</span>${CONF.map((c,i)=>`<button type="button" data-conf="${i}" aria-pressed="${st.c===i}" ${done?'disabled':''}>${c}</button>`).join('')}</div>`;
  if('n' in q)b+=`<label class="lab" for="a-${q.id}">Your answer (${{'$':'dollars','%':'percent','#':'number'}[q.u]}). You can type a sum, such as 98000-2000.</label>${numBox('a-'+q.id,q.u,st.v,'class="num" data-num '+(lock?'disabled':''))}${st.w?`<p class="small" id="w-a-${q.id}">Your working: ${esc(st.w)}</p>`:`<p class="small" id="w-a-${q.id}"></p>`}`;
  else b+=`<div class="opts">${q.o.map((o,i)=>[hash(q.id+o),i]).sort((x,y)=>x[0]-y[0]).map(([,i])=>`<button type="button" data-opt="${i}" aria-pressed="${(st.v||[]).includes(i)}" ${lock?'disabled':''}>${esc(q.o[i])}</button>`).join('')}</div>`;
  if(st.c==null)b+='<p class="small">Choose how sure you are to open the answer.</p>';
  if(!done)b+=st.h?`<p class="fb">Hint: ${md(q.hint)}</p>`:`<button type="button" class="link" data-hint>Show a hint (costs a quarter of the mark)</button>`;
  return b+'</div>'};
const explain=(q,x)=>{const m=x.ok?{}:mark(q,x.v);return`<div class="fb"><p><span class="${x.ok?'ok':'no'}">${x.ok?'Correct':'Not yet'}</span>${x.ok?'':'. '+errName[x.err]}${!x.ok&&x.c===0?'. You felt sure, so give this one extra attention.':''}</p>
  ${x.ok?'':`<p>Your answer: ${esc(given(q,x.v))}${x.w?` (from ${esc(x.w)})`:''}. ${md(m.msg||'')}</p>`}<p><strong>Answer: ${esc(right(q))}</strong></p><p>${md(q.why)}</p></div>`};
const docs=id=>{const f=Object.values(stages).map(s=>s.files?.[id]).find(Boolean);if(!f)return'';
  return`<div class="docs" tabindex="0" aria-label="Documents"><h3>${esc(f.title)}</h3>${f.docs.map(d=>`<div class="doc"><h4>${esc(d.head)}</h4>${d.meta.map(m=>`<div>${esc(m)}</div>`).join('')}<div class="scroll"><table>${d.rows?d.rows.map(r=>`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join(''):`<tr>${d.table.cols.map((c,i)=>`<th class="${d.table.cols.length>3&&i<2||!i?'':'r'}">${esc(c)}</th>`).join('')}</tr>${d.table.rows.map(r=>`<tr>${r.map((c,i)=>`<td class="${d.table.cols.length>3&&i<2||!i?'':'r'}">${esc(c)}</td>`).join('')}</tr>`).join('')}`}</table></div>${d.note?`<p><b>${esc(d.note)}</b></p>`:''}</div>`).join('')}</div>`};

/* ---------- house ---------- */
const house=full=>{const on=n=>full||stageDone(n)?1:stages[n]?bricksOn(n)/(stages[n].chapters.length+1):0;
  const part=(n,shape,solid)=>{const o=on(n);return`<g fill="none" stroke="#7B2D3B" stroke-opacity=".55" stroke-width="1.5" stroke-dasharray="5 5">${o<1?shape:''}</g>${o?`<g opacity="${o<1?.25+.6*o:1}">${solid||shape}</g>`:''}`};
  const win=(x,y)=>`<rect x="${x}" y="${y}" width="44" height="44"/>`,winS=(x,y)=>`<rect x="${x-4}" y="${y-4}" width="52" height="52" fill="#7B2D3B"/><rect x="${x}" y="${y}" width="44" height="44" fill="#dff0fa"/><path d="M${x+22} ${y}v44M${x} ${y+22}h44" stroke="#7B2D3B" stroke-width="3"/>`;
  return`<svg viewBox="0 0 560 430" preserveAspectRatio="xMidYMax slice" role="img" aria-label="${full?"A finished house":`Your house: ${C.stages.filter(s=>stageDone(s.id)).length} of 11 parts built`}">
  <path d="M0 300 90 190 150 240 250 110 330 215 400 150 560 300V430H0Z" fill="#8fb9d4"/><path d="M250 110l-34 44 20-4 16 14 14-16 22 6ZM400 150l-26 23 18 0 12 10 22-10Z" fill="#F5F3EE"/><path d="M0 330Q140 270 300 318T560 300V430H0Z" fill="#7ba7c4"/>
  ${part(1,'<path d="M20 372Q280 346 540 372L556 428H4Z"/>','<path d="M0 372Q280 346 560 372V430H0Z" fill="#a9825f"/><path d="M0 372Q280 346 560 372V382Q280 356 0 382Z" fill="#6f8f55"/>')}
  ${part(2,'<rect x="128" y="352" width="284" height="22"/>','<rect x="128" y="352" width="284" height="22" fill="#8c8580"/><rect x="128" y="352" width="284" height="6" fill="#aaa39d"/>')}
  ${part(4,'<rect x="146" y="244" width="248" height="108"/>','<rect x="146" y="244" width="248" height="108" fill="#F5F3EE"/><rect x="330" y="244" width="64" height="108" fill="#e0d9ce"/>')}
  ${part(3,[140,222,304,386].map(x=>`<rect x="${x}" y="244" width="14" height="108"/>`).join(''),[140,222,304,386].map(x=>`<rect x="${x}" y="244" width="14" height="108" fill="#7B2D3B"/>`).join(''))}
  ${part(9,'<rect x="166" y="130" width="208" height="102"/>','<rect x="166" y="130" width="208" height="102" fill="#F5F3EE"/><rect x="318" y="130" width="56" height="102" fill="#e0d9ce"/><rect x="156" y="118" width="228" height="13" fill="#7B2D3B"/>'+winS(188,158)+winS(308,158)+'<rect x="252" y="160" width="36" height="72" fill="#5d1f2b"/>')}
  ${part(6,'<rect x="122" y="231" width="296" height="14"/>','<rect x="122" y="231" width="296" height="14" fill="#7B2D3B"/><rect x="122" y="241" width="296" height="4" fill="#5d1f2b"/>')}
  ${part(5,win(166,276)+win(330,276)+'<rect x="246" y="274" width="46" height="78"/>',winS(166,276)+winS(330,276)+'<rect x="242" y="270" width="54" height="82" fill="#7B2D3B"/><rect x="246" y="274" width="46" height="78" fill="#5d1f2b"/><circle cx="284" cy="314" r="3" fill="#F5F3EE"/>')}
  ${part(7,'<path d="M62 372V190M44 204h36"/><rect x="92" y="316" width="34" height="48"/>','<path d="M62 374V190M44 204h36M80 204Q110 236 124 238" fill="none" stroke="#3a2a2d" stroke-width="5"/><rect x="88" y="314" width="36" height="52" rx="5" fill="#2f3b42"/><path d="M88 328h36M88 342h36" stroke="#55656e" stroke-width="2"/>')}
  ${part(8,'<path d="M412 282h74v92h-74zM404 282l45-26 45 26z"/>','<rect x="412" y="282" width="74" height="92" fill="#eadfcf"/><path d="M402 284l47-30 47 30z" fill="#7B2D3B"/>'+winS(428,304)+'<path d="M470 262v-26" stroke="#5d1f2b" stroke-width="9"/>')}
  ${part(10,'<path d="M200 392h60M320 396h70M500 384h40"/>',[24,40,196,214,232,330,348,366,504,522,540].map((x,i)=>`<path d="M${x} 400v-16" stroke="#4d6d38" stroke-width="3"/><circle cx="${x}" cy="${380+i%2*4}" r="8" fill="#e79a2d"/><circle cx="${x}" cy="${380+i%2*4}" r="3.5" fill="#b9601c"/>`).join(''))}
  ${part(11,'<path d="M160 134Q270 176 380 134"/>','<path d="M160 134Q215 168 270 140Q325 168 380 134" fill="none" stroke="#b9601c" stroke-width="2"/>'+[[170,140],[190,149],[212,153],[234,150],[254,143],[270,140],[290,145],[312,152],[334,152],[356,145],[374,137]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="6.5" fill="#e79a2d"/>`).join('')+[150,392].map(x=>`<path d="M${x-9} 352h18l-4 8h-10z" fill="#b9601c"/><path d="M${x} 338q7 9 0 14q-7-5 0-14" fill="#ffd35c"/>`).join(''))}
  </svg>`};
const bricks=s=>`<div class="bricks" aria-label="${bricksOn(s)} of ${stages[s].chapters.length+1} bricks laid">${[...stages[s].chapters.map(c=>c.id),s+'-exam'].map(k=>`<i class="${passed(k)?'on':''}"></i>`).join('')}</div>`;
const ring=v=>`<svg viewBox="0 0 100 100" role="img" aria-label="Job readiness ${Math.round(v)} out of 100"><circle cx="50" cy="50" r="42" fill="none" stroke="var(--line)" stroke-width="11"/><circle cx="50" cy="50" r="42" fill="none" stroke="var(--head)" stroke-width="11" pathLength="100" stroke-dasharray="${v} 100" transform="rotate(-90 50 50)"/><text x="50" y="59" text-anchor="middle" font-size="27" font-weight="700" fill="var(--ink)">${Math.round(v)}</text></svg>`;

/* ---------- views ---------- */
const V={};
V.welcome=()=>`<section class="hero"><div><h1>Build your house while you learn credit</h1><p>Short lessons, real-looking files and honest tests. Every stage you pass builds another part of the house.</p>
  <form id="newp"><label class="lab" for="pname">Your first name</label><div class="row"><input class="num" id="pname" maxlength="40" required autocomplete="off"><button class="btn">Start learning</button></div></form>
  <p class="small">Your progress is saved in this browser only. Make a backup from Progress now and then.</p></div><div class="scene">${house(true)}</div></section>`;
V.home=()=>{const n=nextStep(),st=streak(),weak=topicScores().filter(t=>t.score<C.passMark).slice(0,3),w=wrongIds().length,cs=C.stages.find(s=>!stageDone(s.id))||C.stages[10],today=P().days.includes(day());
  const surprise=chapters().filter(c=>passed(c.id)).length>1&&hash(day()+P().made)%3===0&&!P().att.some(a=>a.kind==='revision'&&a.d===day());
  const rw=C.stages.find(s=>stageDone(s.id)&&!P().claimed[s.id]);
  return`<section class="hero"><div><p>Namaste ${esc(P().name)}. ${today?'You have studied today. Well done.':'Your desk is ready.'}</p><h1>${esc(n.h)}</h1><p>${esc(n.t)}</p><div class="row"><a class="btn" href="${n.href}">${esc(n.b)}</a>${chapters().some(c=>tries(c.id).length)?'<button class="btn alt" data-start="daily">Daily 5</button>':''}</div>
  <p style="margin-top:20px"><strong>${st.n} study day${st.n===1?'':'s'} in a row.</strong> <span class="small">${!st.missed?'Your day off and your streak freeze are both still free this week.':st.missed<allowed()?'Day off used this week. One streak freeze left.':'Day off and streak freeze used this week.'}</span></p></div><div class="scene">${house()}</div></section>
  <div class="wrap">${surprise?`<div class="eg" style="max-width:none;margin-bottom:34px"><h3>Surprise revision</h3><p>Eight mixed questions from chapters you have passed. Let’s see what stuck.</p><button class="btn" data-start="revision">Take it now</button></div>`:''}${rw?`<div class="eg" style="max-width:none;margin-bottom:34px"><p class="praise">You earned it</p><p>${esc(rw.part)} is built. Your reward: <strong>${esc(P().rewards[rw.id]||rw.reward)}</strong></p><button class="btn" data-claim="${rw.id}">I have enjoyed it</button></div>`:''}
  <div class="trio"><section><h2>Job readiness</h2><div class="ring">${ring(readiness())}<p class="small">Out of 100 for the whole course. It counts your first try at each test. Stage ${cs.id} is worth ${cs.weight} points.</p></div></section>
  <section><h2>Weak spots</h2>${weak.length?weak.map(t=>`<p>${esc(t.name)}: <strong>${t.score}%</strong></p>`).join(''):`<p>${P().att.length?'Nothing below '+C.passMark+'%. Keep going.':'They will show here after your first test.'}</p>`}${w?`<button class="btn alt" data-start="wrong">Redo ${Math.min(w,C.revisionCount)} missed question${w===1?'':'s'}</button>`:''}</section>
  <section><h2>Next reward</h2><p><strong>${esc(P().rewards[cs.id]||cs.reward)}</strong></p><p class="small">Pass stage ${cs.id} to build: ${esc(cs.part)}.</p>${stages[cs.id]?bricks(cs.id):''}<a href="#progress">Change my rewards</a></section></div></div>`};
const nowStage=()=>C.stages.find(s=>stages[s.id]&&!stageDone(s.id))?.id||1;
V.course=()=>{const ready=C.stages.filter(s=>stages[s.id]),later=C.stages.filter(s=>!stages[s.id]);return`<div class="wrap"><h1>Your course</h1><p>${ready.length} stages, ${ready.reduce((n,s)=>n+stages[s.id].chapters.length,0)} chapters and files. Everything is open, so you can jump around. Your title now: <strong>${title()}</strong>.</p>
  ${ready.map(s=>{const d=stages[s.id];return`<details class="stage" ${s.id===nowStage()?'open':''}><summary>${s.id}. ${esc(s.title)}<span class="small">${d.chapters.filter(c=>passed(c.id)).length} of ${d.chapters.length} passed${stageDone(s.id)?', stage complete':''}</span></summary><p style="margin-top:12px">${esc(d.intro)}</p>${bricks(s.id)}<ul class="stages">${d.chapters.map(c=>`<li><a href="#ch-${c.id}"><b>${c.id.replace('-','.')} ${esc(c.title)}</b></a><span class="small">about ${c.mins} min</span><span>${state(c.id)}</span></li>`).join('')}<li><a href="#tests"><b>${esc(d.exam.title)}</b></a><span class="small">${d.exam.minutes} min, timed</span><span>${state(s.id+'-exam')}</span></li></ul></details>`}).join('')}
  ${later.length?`<h2>Coming next</h2><ul class="stages">${later.map(s=>`<li><b>${s.id}. ${esc(s.title)}</b><span class="small">${s.sessions} sessions</span><span class="small">Not built yet</span></li>`).join('')}</ul>`:''}</div>`};
const state=k=>{const t=tries(k);return t.length?`<span class="${passed(k)?'ok':'no'}">${passed(k)?'Passed':'Try again'} ${Math.max(...t.map(a=>a.score))}%</span>`:'<span class="small">Not tested</span>'};
const TABS=['Learn','Example','Practise','Why','Cheat sheet','Test'];
const whyCards=c=>c.whys.map(w=>{const s=P().whys[w.id]||{};return`<div class="q"><p class="ask">${esc(w.q)}</p><label class="lab" for="w-${w.id}">Your answer</label><textarea id="w-${w.id}" data-why="${w.id}">${esc(s.text||'')}</textarea>${s.open?`<div class="fb"><p><strong>Model answer.</strong> ${esc(w.model)}</p><p>Be honest. Tick what your answer really says:</p>${w.checks.map((k,j)=>`<label class="chk"><input type="checkbox" id="k-${w.id}-${j}" data-tick="${w.id}:${j}" ${s.ticks?.[j]?'checked':''}> ${esc(k)}</label>`).join('')}<p id="ws-${w.id}"><strong>${whyScore(w,s)}</strong></p></div>`:`<p></p><button class="btn" data-open="${w.id}" ${(s.text||'').trim().length<15?'disabled':''}>Compare with the model answer</button>`}</div>`}).join('');
V.mock=c=>{const t=tabs[c.id]||0,i=chapters().indexOf(c),nx=chapters()[i+1],T=['Read the file','Numbers and verdict','Write it up'];
  const body=[()=>`<div class="read">${c.brief.map(b=>`<p>${md(b)}</p>`).join('')}</div>${docs(c.file).replace('class="docs"','class="docs wide"')}`,
    ()=>`<div class="read"><p>${c.test.length} questions with the file beside you. ${c.minutes} minutes, and the clock keeps running if you leave. Pass mark ${C.passMark}%.</p><p>${state(c.id)}</p><button class="btn" data-start="test" data-id="${c.id}">${tries(c.id).length?'Take it again':'Start the clock'}</button></div>`,
    ()=>`<p class="read">Do the numbers first. You mark this part yourself, so it stays apart from your test scores. Use the Submission note tool if you want to write the full note.</p><div class="file">${docs(c.file)}<div>${whyCards(c)}</div></div>`][t]();
  return`<div class="wrap"><p><a href="#course">All chapters</a></p><h1>${esc(c.title)}</h1><p>${esc(c.goal)} About ${c.mins} minutes.</p><div class="tabs" role="tablist">${T.map((n,j)=>`<button role="tab" aria-selected="${j===t}" data-tab="${j}">${n}</button>`).join('')}</div>${body}<div class="row" style="margin-top:30px">${t<2?`<button class="btn alt" data-tab="${t+1}">Next: ${T[t+1]}</button>`:nx?`<a class="btn alt" href="#ch-${nx.id}">Next file: ${esc(nx.title)}</a>`:''}</div></div>`};
V.ch=id=>{const c=chap(id);if(!c)return V.course();if(c.mock){P().read[id]=1;save();return V.mock(c)}const t=tabs[id]||0,p=P();p.read[id]=1;save();const i=chapters().indexOf(c),nx=chapters()[i+1];
  const body=[()=>`<div class="read">${c.lesson.map(s=>`<section><h3>${esc(s.h)}</h3>${s.p.map(x=>`<p>${md(x)}</p>`).join('')}</section>`).join('')}<h3>Words to know</h3><dl>${c.glossary.map(g=>`<dt>${esc(g[0])}</dt><dd>${esc(g[1])}</dd>`).join('')}</dl></div>`,
    ()=>`<div class="eg"><h3>${esc(c.example.h)}</h3>${c.example.p.map(x=>`<p>${md(x)}</p>`).join('')}</div><p class="read" style="margin-top:16px"><strong>Check yourself:</strong> ${md(c.example.check)}</p>`,
    ()=>{const qs=c.practice.map(q=>{const st=p.prac[q.id]||{};return`<div>${card(q,st,'prac',st.done)}${st.done?explain(q,st)+`<button class="link" data-redo="${q.id}">Try this one again</button>`:`<button class="btn" data-check="${q.id}" ${st.v==null||st.v===''||!st.v.length?'disabled':''}>Check my answer</button>`}<br><br></div>`}).join('');
      return`<p class="read">No timer. Practice does not change your scores.</p>${c.file?`<div class="file">${docs(c.file)}<div>${qs}</div></div>`:`<div style="max-width:760px">${qs}</div>`}`},
    ()=>{const qs=c.whys.map(w=>{const s=p.whys[w.id]||{};return`<div class="q"><p class="ask">${esc(w.q)}</p><label class="lab" for="w-${w.id}">Your answer. Aim for because, then so.</label><textarea id="w-${w.id}" data-why="${w.id}">${esc(s.text||'')}</textarea>${s.open?`<div class="fb"><p><strong>Model answer.</strong> ${esc(w.model)}</p><p>Be honest. Tick what your answer really says:</p>${w.checks.map((k,j)=>`<label class="chk"><input type="checkbox" id="k-${w.id}-${j}" data-tick="${w.id}:${j}" ${s.ticks?.[j]?'checked':''}> ${esc(k)}</label>`).join('')}<p id="ws-${w.id}"><strong>${whyScore(w,s)}</strong></p></div>`:`<p></p><button class="btn" data-open="${w.id}" ${(s.text||'').trim().length<15?'disabled':''}>Compare with the model answer</button>`}</div>`}).join('');
      return`<p class="read">You mark these yourself, so they are kept apart from your test scores.</p>${c.file?`<div class="file">${docs(c.file)}<div>${qs}</div></div>`:`<div style="max-width:760px">${qs}</div>`}`},
    ()=>`<div class="eg"><h3>${esc(c.title)} on one page</h3><ul>${c.cheat.map(x=>`<li>${md(x)}</li>`).join('')}</ul></div><h3 style="margin-top:24px">Read more</h3><ul>${c.links.map(l=>`<li><a href="${esc(l[1])}" target="_blank" rel="noopener">${esc(l[0])}</a></li>`).join('')}</ul>`,
    ()=>`<div class="read"><h3>Chapter test</h3><p>${c.test.length} questions, no timer. Pass mark ${C.passMark}%. You see the answers at the end.</p><p>${state(id)}</p><button class="btn" data-start="test" data-id="${id}">${tries(id).length?'Take it again':'Start the test'}</button></div>`][t]();
  return`<div class="wrap"><p><a href="#course">All chapters</a></p><h1>${esc(c.title)}</h1><p>${esc(c.goal)} About ${c.mins} minutes with practice.</p><div class="tabs" role="tablist">${TABS.map((n,j)=>`<button role="tab" aria-selected="${j===t}" data-tab="${j}">${n}</button>`).join('')}</div>${body}<div class="row" style="margin-top:30px">${t<5?`<button class="btn" data-tab="${t+1}">Next: ${TABS[t+1]}</button>`:nx?`<a class="btn alt" href="#ch-${nx.id}">Next chapter: ${esc(nx.title)}</a>`:''}</div></div>`};
const whyScore=(w,s)=>{const n=(s.ticks||[]).filter(Boolean).length;return n===w.checks.length?'Full answer. That is how an analyst explains it.':`${n} of ${w.checks.length} parts. ${n?'Add the missing part to your answer above.':'Tick the parts you covered.'}`};
V.tests=()=>{const any=chapters().some(c=>tries(c.id).length);return`<div class="wrap"><h1>Tests</h1><p>A retake uses the same questions. Only your first try counts towards job readiness.</p>
  ${P().run?`<div class="eg"><p>In progress: <strong>${esc(P().run.title)}</strong></p><a class="btn" href="#run">Carry on</a></div><br>`:''}
  <div class="two"><section><h2>Quick checks</h2><p>Questions from chapters you have tested. Ones you missed come first.</p><div class="row"><button class="btn" data-start="daily" ${any?'':'disabled'}>Daily 5</button><button class="btn alt" data-start="revision" ${any?'':'disabled'}>Mixed revision</button><button class="btn alt" data-start="wrong" ${wrongIds().length?'':'disabled'}>Missed questions</button></div>${any?'':'<p class="small">These open after your first chapter test.</p>'}</section>
  <section><h2>How exams work</h2><p>Each stage ends with a timed exam that has a whole file to read. The clock keeps running if you leave.</p></section></div><h2 style="margin-top:36px">Stage exams</h2><ul class="stages">${Object.values(stages).sort((a,b)=>a.id-b.id).map(s=>`<li><span><b>${s.id}. ${esc(s.exam.title)}</b><br><span class="small">${s.exam.questions.length} questions, ${s.exam.minutes} minutes</span></span><span>${state(s.id+'-exam')}</span><button class="btn alt" data-start="exam" data-id="${s.id}">Start</button></li>`).join('')}</ul>
  <h2 style="margin-top:36px">Chapter tests and mock files</h2>${Object.values(stages).sort((a,b)=>a.id-b.id).map(s=>`<details class="stage" ${s.id===nowStage()?'open':''}><summary>${s.id}. ${esc(s.title)}</summary><ul class="stages">${s.chapters.map(c=>`<li><b>${c.id.replace('-','.')} ${esc(c.title)}</b><span>${state(c.id)}</span><button class="btn alt" data-start="test" data-id="${c.id}">Start</button></li>`).join('')}</ul></details>`).join('')}</div>`};
V.run=()=>{const r=P().run;if(!r)return V.tests();const q=Q[r.qs[r.i]],st=r.a[q.id]||{},left=r.qs.filter(k=>!answered(r.a[k])).length,f=q.file&&q.fileId;
  const main=`<p class="row" style="justify-content:space-between"><span>Question ${r.i+1} of ${r.qs.length}</span>${r.end?'<span class="timer" id="timer" role="timer"></span>':''}</p><div class="meter" style="margin-bottom:16px"><i style="width:${100*(r.qs.length-left)/r.qs.length}%"></i></div>${card(q,st,'run',false)}
  <div class="row"><button class="btn alt" data-go="-1" ${r.i?'':'disabled'}>Back</button>${r.i<r.qs.length-1?'<button class="btn" data-go="1">Next</button>':`<button class="btn" data-finish>Finish${left?' with '+left+' blank':''}</button>`}</div><p style="margin-top:20px"><button class="link" data-quit>${r.sure?'Tap again to leave. This try will not be saved.':'Leave this test'}</button></p>`;
  return`<div class="wrap"><h1 style="font-size:30px">${esc(r.title)}</h1>${f?`<div class="file">${docs(f)}<div>${main}</div></div>`:`<div style="max-width:760px">${main}</div>`}</div>`};
const answered=s=>!!s&&s.v!=null&&s.v!==''&&(!Array.isArray(s.v)||s.v.length>0);
V.result=i=>{const a=P().att[i];if(!a)return V.tests();const ok=a.score>=C.passMark,full=a.kind==='test'||a.kind==='exam',bad=a.ans.filter(x=>!x.ok),sl=bad.filter(x=>x.err==='slip').length,sure=bad.filter(x=>x.c===0).length;
  const before=P().att.slice(0,i).filter(x=>x.key===a.key&&full),best=before.length?Math.max(...before.map(x=>x.score)):null;
  return`<div class="wrap"><p class="praise">${ok?'Beautiful work':'Good try, keep going'}</p><h1>${esc(a.title)}: ${a.score}%</h1><p>${full?(ok?'You laid another brick.':`You need ${C.passMark}% to pass. Read the answers below, then try again.`):'Every question you revisit sticks a little better.'} ${best!=null?(a.score>best?`You beat your best score of ${best}%.`:`Your best before this was ${best}%.`):''}</p>
  ${bad.length?`<p><strong>${sl}</strong> number slip${sl===1?'':'s'}, <strong>${bad.length-sl}</strong> concept gap${bad.length-sl===1?'':'s'}${sure?`, and <strong>${sure}</strong> where you felt sure but missed it`:''}.</p>`:'<p>Every answer right.</p>'}
  <div class="row"><a class="btn" href="#home">Back to home</a>${a.kind==='test'?`<a class="btn alt" href="#ch-${a.key}">Back to the chapter</a>`:''}</div><h2 style="margin-top:34px">Your answers, explained</h2>
  <div style="max-width:800px">${[...a.ans].sort((x,y)=>x.ok-y.ok).filter(x=>Q[x.q]).map(x=>`<div class="q"><p class="ask">${md(Q[x.q].q)}</p>${explain(Q[x.q],x)}${x.h?'<p class="small">Hint used: a quarter of the mark came off.</p>':''}</div>`).join('')}</div></div>`};

const bar=t=>`<span>${esc(t.name)}</span><div class="meter"><i style="width:${t.score}%"></i></div><b>${t.score}%</b>`;
/* progress */
V.progress=()=>{const p=P(),ts=topicScores(),all=p.att.flatMap(a=>a.ans),bad=all.filter(x=>!x.ok),sl=bad.filter(x=>x.err==='slip').length,tests=p.att.filter(a=>a.kind==='test'||a.kind==='exam'),ws=chapters().flatMap(c=>c.whys).filter(w=>p.whys[w.id]?.open),wp=ws.reduce((t,w)=>t+(p.whys[w.id].ticks||[]).filter(Boolean).length/w.checks.length,0);
  return`<div class="wrap"><h1>${esc(title())}: job readiness ${Math.round(readiness())} out of 100</h1><p>Your score counts first tries only, so it shows what you knew and not what you memorised.</p>
  <div class="two"><section><h2>Score by topic</h2>${ts.length?`<div class="bars">${ts.slice(0,8).map(bar).join('')}</div>${ts.length>8?`<details style="margin-top:14px"><summary>Show ${ts.length-8} stronger topics</summary><div class="bars" style="margin-top:10px">${ts.slice(8).map(bar).join('')}</div></details>`:''}`:'<p>Take a chapter test and your topics appear here.</p>'}</section>
  <section><h2>Trend over time</h2>${tests.length>1?'<svg id="trend" width="100%" height="200" role="img" aria-label="Test scores in order"></svg>':'<p>Your line starts after two tests.</p>'}</section>
  <section><h2>Slips and gaps</h2>${bad.length?`<p><strong>${sl}</strong> of ${bad.length} wrong answers were number slips. <strong>${bad.length-sl}</strong> were concept gaps. You felt sure on <strong>${bad.filter(x=>x.c===0).length}</strong> of them.</p><p class="small">${sl>bad.length-sl?'You mostly know the method. Do a size check before you commit.':'Go back to the lesson for your lowest topic first.'}</p>`:'<p>No wrong answers yet.</p>'}</section>
  <section><h2>Written answers</h2><p>${ws.length?`You gave yourself <strong>${Math.round(100*wp/ws.length)}%</strong> over ${ws.length} written answer${ws.length===1?'':'s'}.`:'None marked yet.'}</p><p class="small">You mark these, so they never count towards job readiness.</p></section></div>
  <h2 style="margin-top:36px">Past tests</h2><div class="scroll"><table class="tbl"><tr><th>Date</th><th>Test</th><th>Score</th></tr>${p.att.map((a,i)=>`<tr><td>${esc(a.d)}</td><td><a href="#result-${i}">${esc(a.title)}</a></td><td>${a.score}%</td></tr>`).reverse().join('')||'<tr><td colspan="3">None yet.</td></tr>'}</table></div>
  <div class="two" style="margin-top:36px"><section><h2>Keep it safe</h2><p>Progress lives in this browser. Clearing it deletes your work, so save a backup each week.</p><div class="row"><button class="btn" data-save="backup">Save a backup</button><button class="btn alt" data-save="scores">Save score file for my manager</button></div><p class="small" id="msg" role="status"></p><p class="small">The score file has your name, scores, progress, study days and weak topics. It does not include your written answers.</p><textarea id="dump" hidden readonly aria-label="File contents"></textarea>
  <label class="lab" for="restore">Restore from a backup (adds it as a profile)</label><input type="file" id="restore" accept=".json,application/json"></section>
  <section><h2>My rewards</h2><p>Make these yours. One opens with each stage.</p>${C.stages.map(s=>`<label class="lab" for="rw${s.id}">${s.id}. ${esc(s.title)} ${stageDone(s.id)?'(earned)':''}</label><input id="rw${s.id}" data-reward="${s.id}" maxlength="90" value="${esc(p.rewards[s.id]||s.reward)}">`).join('')}</section></div></div>`};
const drawTrend=()=>{const s=$('#trend');if(!s)return;const a=P().att.filter(x=>x.kind==='test'||x.kind==='exam').slice(-20),W=s.clientWidth,H=200,x=i=>40+i*(W-62)/(a.length-1),y=v=>168-v*1.48;
  s.setAttribute('viewBox',`0 0 ${W} ${H}`);s.innerHTML=[0,50,100].map(v=>`<path d="M40 ${y(v)}H${W-12}" stroke="var(--line)"/><text x="0" y="${y(v)+5}" font-size="13" fill="var(--mut)">${v}%</text>`).join('')+`<path d="M40 ${y(C.passMark)}H${W-12}" stroke="var(--head)" stroke-dasharray="5 5"/><text x="${W-12}" y="${y(C.passMark)+16}" text-anchor="end" font-size="13" fill="var(--mut)">Pass ${C.passMark}%</text><polyline fill="none" stroke="var(--head)" stroke-width="3" points="${a.map((t,i)=>x(i)+','+y(t.score)).join(' ')}"/>`+a.map((t,i)=>`<circle cx="${x(i)}" cy="${y(t.score)}" r="5" fill="var(--head)"><title>${esc(t.title)}: ${t.score}%</title></circle>`).join('')+`<text x="40" y="194" font-size="13" fill="var(--mut)">Older</text><text x="${W-12}" y="194" text-anchor="end" font-size="13" fill="var(--mut)">Latest</text>`};
const scoreFile=()=>({type:'credit-desk-scores',v:1,name:P().name,saved:day(),title:title(),readiness:Math.round(readiness()*10)/10,stagesPassed:C.stages.filter(s=>stageDone(s.id)).length,chaptersPassed:chapters().filter(c=>passed(c.id)).length,chaptersReady:chapters().length,studyDays:P().days.length,streak:streak().n,lastDay:[...P().days].sort().pop()||'',topics:topicScores().map(t=>({name:t.name,score:t.score})),exams:P().att.filter(a=>a.kind==='exam').map(a=>({title:a.title,score:a.score,date:a.d}))});
V.manager=()=>`<div class="wrap"><h1>Manager view</h1><p>Each learner saves a score file from their Progress page and sends it to you. Add the files here. They stay in this browser.</p><label class="lab" for="teamf">Add score files</label><input type="file" id="teamf" accept=".json,application/json" multiple><p id="msg" role="status" class="small"></p>
  ${S.team.length?`<div class="scroll"><table class="tbl"><tr><th>Learner</th><th>Job readiness</th><th>Stages</th><th>Chapters</th><th>Weakest topics</th><th>Latest exam</th><th>Last studied</th><th></th></tr>${[...S.team].sort((a,b)=>b.readiness-a.readiness).map(t=>`<tr><td><b>${esc(t.name)}</b><br><span class="small">${esc(t.title)}</span></td><td>${esc(t.readiness)} / 100</td><td>${esc(t.stagesPassed)} of 11</td><td>${esc(t.chaptersPassed)} of ${esc(t.chaptersReady)}</td><td>${(t.topics||[]).filter(x=>x.score<C.passMark).slice(0,3).map(x=>`${esc(x.name)} ${esc(x.score)}%`).join('<br>')||'None below '+C.passMark+'%'}</td><td>${t.exams?.length?esc(t.exams.at(-1).score)+'%':'None'}</td><td>${esc(t.lastDay)}<br><span class="small">file saved ${esc(t.saved)}</span></td><td><button class="link" data-drop="${esc(t.name)}">Remove</button></td></tr>`).join('')}</table></div>`:'<p><strong>No score files yet.</strong></p>'}
  <p class="small" style="margin-top:20px">Scores are marked by the app. They come from files learners save themselves, so treat them as a guide for coaching, not proof. Written answers are not included.</p></div>`;
V.profile=()=>`<div class="wrap"><h1>Who is studying?</h1><p>Each profile on this browser keeps its own progress.</p><ul class="stages">${Object.entries(S.profiles).map(([k,p])=>`<li><b>${esc(p.name)}</b><span class="small">since ${esc(p.made)}</span>${k===S.cur?'<span class="ok">Current</span>':`<button class="btn alt" data-use="${k}">Switch</button>`}</li>`).join('')}</ul><form id="newp"><label class="lab" for="pname">Add a learner</label><div class="row"><input class="num" id="pname" maxlength="40" required autocomplete="off"><button class="btn">Add</button></div></form>
  <p style="margin-top:40px"><button class="link" data-wipe>Delete ${esc(P().name)}’s progress</button></p></div>`;

/* ---------- tools ---------- */
const tax=g=>{let t=0,lo=0;for(const[hi,r]of C.tax.brackets){const top=hi??Infinity;if(g>lo)t+=(Math.min(g,top)-lo)*r;lo=top}return t+g*C.tax.medicare};
const pmt=(L,rate,yrs)=>{const r=rate/1200,n=yrs*12;return r?L*r/(1-(1+r)**-n):L/n};
const TOOLS={
 lvr:{t:'LVR and LMI',f:[['price','Purchase price',620000],['val','Valuation',600000],['sav','Savings',86400],['cost','Costs (duty, legal, other)',24300],['prem','LMI premium from the lender',14000],['cap','Lender’s cap including LMI',95,'%']],
  run:x=>{const cash=x.sav-x.cost,loan=x.price-cash,v=Math.min(x.price,x.val),b=100*loan/v,lmi=b>80?x.prem:0,tot=loan+lmi,tl=100*tot/v,room=v*x.cap/100-loan,out=Math.max(0,lmi-Math.max(0,room));
   return[[['Cash for the price',money(cash)],['Base loan',money(loan)],['Value used (the lower)',money(v)],['Base LVR',pct(b)],['LMI premium counted',money(lmi)],['Loan with LMI added',money(tot)],['Total LVR',pct(tl)]],b>x.cap?`Breach. Even before LMI, the loan is ${money(-room)} over the ${x.cap}% cap.`:tl>x.cap+1e-9?`Breach if all the LMI is added. ${money(out)} must be paid in cash.`:`Passes the ${x.cap}% cap.`]},n:'Get the real premium from the lender or insurer. This tool does not guess it.'},
 inc:{t:'Income annualiser',f:[['base','Base pay each period (gross)',3769.23],['per','Pays in a year (52, 26 or 12)',26,'#'],['ytd','Year-to-date gross',48999.99],['cnt','Pays so far this financial year',13,'#']],
  run:x=>{const a=x.base*x.per,b=x.ytd/x.cnt*x.per,d=100*(b-a)/a;return[[['Base pay for a year',money(a)],['Year to date, annualised',money(b)],['Difference',pct(d,1)]],Math.abs(d)<2?'The two agree. Base pay is supported.':d>0?'Year to date is higher. Look for overtime, bonuses or a pay rise.':'Year to date is lower. Ask about unpaid leave, a later start date or reduced hours.']},n:'Count the pays from the first pay date after 1 July.'},
 svc:{t:'Servicing',f:[['g1','Applicant 1 gross yearly income',98000],['g2','Applicant 2 gross yearly income',0],['hem','Living expenses a month (higher of HEM and declared)',2400],['card','Total card limits',5000],['oth','Other loan repayments a month',412],['bal','Other loan balances',14000],['loan','New home loan',450000],['rate','Actual rate',6.5,'%'],['yrs','Loan term (years)',30,'#'],['buf','Buffer',3,'%']],
  run:x=>{const net=(x.g1-tax(x.g1)+x.g2-tax(x.g2))/12,cd=x.card*C.training.cardPct/100,rp=pmt(x.loan,x.rate+x.buf,x.yrs),out=x.hem+cd+x.oth+rp,s=net-out,dti=(x.loan+x.bal+x.card)/(x.g1+x.g2);
   return[[['Net income a month',money(net,2)],['Living expenses',money(x.hem,2)],['Cards at '+C.training.cardPct+'% of limit',money(cd,2)],['Other repayments',money(x.oth,2)],[`New loan at ${+(x.rate+x.buf).toFixed(2)}%`,money(rp,2)],['Total going out',money(out,2)],['Net service ratio (NSR)',(net/out).toFixed(2)],['Debt to income (DTI)',dti.toFixed(2)+' times']],(s>=0?`Surplus of ${money(s,2)} a month.`:`Shortfall of ${money(-s,2)} a month.`)+(dti>=6?' DTI is 6 or more, so expect a closer look.':'')]},n:()=>C.training.cardNote+' '+C.training.bufferNote+' '+C.training.dtiNote+` Tax uses ${C.tax.year} resident rates plus the 2% Medicare levy, with no offsets or HELP. Enter shaded income. Each lender’s own calculator decides.`}};
const NOTE=[['Deal summary','Purpose, loan, LVR, LMI, product'],['Applicants','Ages, dependants, living situation'],['Requirements and objectives','What they want and why'],['Employment and income','Role, time in job, figures used, documents seen'],['Expenses and debts','HEM or declared, each debt, what is being closed'],['Serviceability','Surplus, NSR, DTI, rate used'],['Funds to complete','Savings, costs, source, what is left'],['Security','Property type, location, price, valuation'],['Credit history','Report result and any explanation'],['Risks and mitigants','Problem, but, facts. One for each risk'],['Why this lender, and conditions','Policy fit, then anything that must happen first']];
V.tools=(k='lvr')=>{const L=[...Object.entries(TOOLS).map(([i,t])=>[i,t.t]),['lenders','Lender policies'],['note','Submission note'],['glossary','Glossary']];const t=TOOLS[k];let b;
  if(t){const v=P().tools[k]||{};b=`<div class="tool"><div class="fields" id="tf" data-tool="${k}">${t.f.map(([i,l,d,u='$'])=>`<div><label for="t-${k}-${i}">${esc(l)}</label>${numBox(`t-${k}-${i}`,u,v[i]??d,`data-f="${i}"`)}</div>`).join('')}</div><div class="out" id="to" aria-live="polite"></div></div><p class="small" style="margin-top:18px;max-width:80ch">It opens with sample figures. Any box can do a sum: try 98000-2000, 20,000*12 or 620000*5%, then press Enter or Tab. ${esc(typeof t.n==='function'?t.n():t.n)}</p>`}
  else if(k==='lenders')b=`<p class="read">${esc(C.lenders.note)}</p><div class="scroll"><table class="tbl policy"><tr>${C.lenders.cols.map(x=>`<th>${esc(x)}</th>`).join('')}</tr>${C.lenders.rows.map(x=>`<tr>${x.map(y=>`<td>${esc(y)}</td>`).join('')}</tr>`).join('')}</table></div>`;
  else if(k==='note')b=`<p class="read">Use this for practice files. Keep real client names and account numbers out of it.</p><div class="two">${NOTE.map(([h,p],i)=>`<div><label class="lab" for="n${i}"><b>${esc(h)}</b><br><span class="small">${esc(p)}</span></label><textarea id="n${i}" data-note="${i}">${esc(P().note[i]||'')}</textarea></div>`).join('')}</div><div class="row" style="margin-top:20px"><button class="btn" data-copynote>Copy the note</button><button class="btn alt" data-clearnote>Clear it</button></div><p id="msg" role="status"></p>`;
  else b=`<label class="lab" for="gs">Search ${chapters().reduce((n,c)=>n+c.glossary.length,0)} terms</label><input id="gs" autocomplete="off"><dl id="gl" style="margin-top:22px;max-width:74ch"></dl>`;
  return`<div class="wrap"><h1>Tools</h1><div class="tabs" role="tablist">${L.map(([i,n])=>`<button role="tab" aria-selected="${i===k}" data-nav="tools-${i}">${n}</button>`).join('')}</div>${b}</div>`};
const runTool=()=>{const f=$('#tf');if(!f)return;const k=f.dataset.tool,x={},raw={};let bad=false;f.querySelectorAll('input').forEach(i=>{raw[i.dataset.f]=i.value;x[i.dataset.f]=toNum(i.value);if(!Number.isFinite(x[i.dataset.f])||x[i.dataset.f]<0)bad=true});P().tools[k]=raw;save();
  if(bad||['price','val','cnt','yrs','per','base'].some(z=>x[z]===0)||(k==='svc'&&!(x.g1+x.g2))){$('#to').innerHTML='<p>Fill every box with a number or a sum. Use 0 if something does not apply.</p>';return}
  const[r,v]=TOOLS[k].run(x);$('#to').innerHTML=`<h3>Workings</h3><table>${r.map(a=>`<tr><td>${esc(a[0])}</td><td>${esc(a[1])}</td></tr>`).join('')}</table><p class="verdict">${esc(v)}</p>`};
const runGloss=()=>{const g=$('#gl');if(!g)return;const s=$('#gs').value.trim().toLowerCase(),m=chapters().flatMap(c=>c.glossary.map(x=>[...x,c])).filter(x=>(x[0]+' '+x[1]).toLowerCase().includes(s)).sort((a,b)=>a[0].localeCompare(b[0]));
  g.innerHTML=m.map(x=>`<dt>${esc(x[0])}</dt><dd>${esc(x[1])} <a class="small" href="#ch-${x[2].id}">Chapter ${x[2].id.replace('-','.')}</a></dd>`).join('')||'<p>No match. Try a shorter word.</p>'};

/* ---------- runs ---------- */
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const start=(kind,id)=>{const p=P();if(p.run){location.hash='run';route();return}let r={kind,a:{},i:0,t0:Date.now()};
  if(kind==='test'){const c=chap(id);Object.assign(r,{key:id,title:c.title+(c.mock?'':' test'),qs:c.test.map(q=>q.id)},c.mock?{end:Date.now()+c.minutes*6e4}:{})}
  else if(kind==='exam'){const e=stages[id].exam;Object.assign(r,{key:id+'-exam',title:e.title,qs:e.questions.map(q=>q.id),end:Date.now()+e.minutes*6e4})}
  else{const w=shuffle(wrongIds().filter(q=>kind==='wrong'||!Q[q].fileId)),pool=shuffle(chapters().filter(c=>!c.mock&&tries(c.id).length).flatMap(c=>c.test.map(q=>q.id))).filter(q=>!w.includes(q)),n=kind==='daily'?C.dailyCount:C.revisionCount;
    const qs=(kind==='wrong'?w:kind==='daily'?[...w.slice(0,3),...pool,...w.slice(3)]:[...w.slice(0,2),...pool,...w.slice(2)]).slice(0,n);if(!qs.length)return;
    Object.assign(r,{key:kind,title:{daily:'Daily 5',revision:'Mixed revision',wrong:'Missed questions'}[kind],qs})}
  p.run=r;save();go('run')};
const finish=()=>{const p=P(),r=p.run;if(!r)return;const ans=r.qs.map(id=>{const q=Q[id],s=r.a[id]||{},m=answered(s)?mark(q,s.v):{ok:false,err:'concept'};return{q:id,t:q.topic,ok:m.ok,err:m.err||null,pts:m.ok?(s.h?1-C.hintCost:1):0,c:s.c??null,v:s.v??null,w:s.w||undefined,h:!!s.h}});
  p.att.push({key:r.key,kind:r.kind,title:r.title,d:day(),ans,score:Math.round(100*ans.reduce((t,x)=>t+x.pts,0)/ans.length)});p.run=null;studied();save();go('result-'+(p.att.length-1))};

/* ---------- router and events ---------- */
const go=h=>{if(location.hash==='#'+h)route();else location.hash=h};
const draw=(keep)=>{const y=scrollY,dy=$('.docs')?.scrollTop||0,h=(location.hash.slice(1)||'home'),[a,...rest]=h.split('-'),arg=rest.join('-');
  app.innerHTML=!P()?V.welcome():(V[a]&&a!=='welcome'?V[a](arg||undefined):V.home());
  document.querySelectorAll('#nav a').forEach(l=>{const k=l.hash.slice(1),on=k===a||(k==='course'&&a==='ch')||(k==='tests'&&(a==='run'||a==='result'));on?l.setAttribute('aria-current','page'):l.removeAttribute('aria-current')});
  $('#who').textContent=P()?.name||'Profile';runTool();runGloss();drawTrend();clock();if(keep){scrollTo(0,y);if($('.docs'))$('.docs').scrollTop=dy}else scrollTo(0,0)};
const route=()=>draw(false);
const clock=()=>{clearInterval(tick);const f=()=>{const r=P()?.run;if(!r?.end)return clearInterval(tick);const s=Math.max(0,Math.round((r.end-Date.now())/1000)),t=$('#timer');if(t)t.textContent=(s/60|0)+':'+String(s%60).padStart(2,'0')+' left';if(!s){clearInterval(tick);finish()}};if(P()?.run?.end){tick=setInterval(f,1000);f()}};
const stOf=el=>{const c=el.closest('.q'),id=c.dataset.q,box=c.dataset.scope==='run'?P().run.a:P().prac;return[box[id]??={},Q[id]]};
const put=async(name,obj)=>{const data=JSON.stringify(obj),m=$('#msg');let d=null;try{d=await window.claude?.use?.('downloads')}catch(e){}
  if(d)try{await d.save({filename:name,data});m.textContent='Saved as '+name+'.';return}catch(e){m.textContent='The save was cancelled or blocked. You can copy the text below into a file named '+name+'.'}
  else if(!window.claude){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);m.textContent='Saved as '+name+'. Look in your Downloads folder.';return}
  else m.textContent='Saving is not available here. Copy the text below into a file named '+name+'.';const t=$('#dump');t.hidden=false;t.value=data;t.select()};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset,p=P();
  if(b.id==='theme'){const dark=getComputedStyle(document.documentElement).colorScheme==='dark'||(!document.documentElement.dataset.theme&&matchMedia('(prefers-color-scheme:dark)').matches);S.theme=dark?'light':'dark';theme();save()}
  else if(d.conf!=null){const[s]=stOf(b);s.c=+d.conf;save();draw(true)}
  else if(d.opt!=null){const[s,q]=stOf(b),i=+d.opt,v=s.v||[];s.v=q.a?(v.includes(i)?v.filter(x=>x!==i):[...v,i]):[i];save();draw(true)}
  else if('hint' in d){const[s]=stOf(b);s.h=true;save();draw(true)}
  else if(d.check){const s=p.prac[d.check],m=mark(Q[d.check],s.v);Object.assign(s,{done:true,ok:m.ok,err:m.err});studied();save();draw(true)}
  else if(d.redo){delete p.prac[d.redo];save();draw(true)}
  else if(d.tab!=null){tabs[location.hash.slice(4)]=+d.tab;route()}
  else if(d.nav)go(d.nav)
  else if(d.start)start(d.start,d.id)
  else if(d.go){p.run.i+=+d.go;p.run.sure=false;save();route()}
  else if('finish' in d)finish();
  else if('quit' in d){if(p.run.sure){p.run=null;save();go('tests')}else{p.run.sure=true;draw(true)}}
  else if(d.open){p.whys[d.open].open=true;studied();save();draw(true)}
  else if(d.claim){p.claimed[d.claim]=day();save();route()}
  else if(d.save){const n=p.name.replace(/[^\p{L}\d]+/gu,'-');d.save==='backup'?put(`credit-desk-backup-${n}-${day()}.json`,{type:'credit-desk-backup',v:1,profile:p}):put(`credit-desk-scores-${n}.json`,scoreFile())}
  else if(d.drop){S.team=S.team.filter(t=>t.name!==d.drop);save();route()}
  else if(d.use){S.cur=d.use;save();go('home')}
  else if('wipe' in d){if(d.sure){delete S.profiles[S.cur];S.cur=Object.keys(S.profiles)[0]||null;save();go('home')}else{d.sure=1;b.textContent='Tap again to delete for good'}}
  else if('clearnote' in d){if(d.sure){p.note={};save();route()}else{d.sure=1;b.textContent='Tap again to clear'}}
  else if('copynote' in d){const t=NOTE.map(([h],i)=>h.toUpperCase()+'\n'+((p.note[i]||'').trim()||'(blank)')).join('\n\n'),empty=NOTE.filter((_,i)=>!(p.note[i]||'').trim()).length;
    const tip=(empty?` ${empty} section${empty===1?' is':'s are'} blank.`:'')+((p.note[9]||'').trim()&&!/\bbut\b/i.test(p.note[9])?' Your risks section has no ‘but’. Check each risk has a mitigant.':'');
    Promise.resolve().then(()=>navigator.clipboard.writeText(t)).then(()=>$('#msg').textContent='Copied.'+tip,()=>$('#msg').textContent='Copying is blocked here. Select the text in each box to copy it.'+tip)}});
const settle=t=>{const u=t.dataset.unit,raw=t.value.trim(),n=toNum(raw),c=$('#c-'+CSS.escape(t.id));c.textContent='';
  t.removeAttribute('aria-invalid');if(!raw)return;if(Number.isNaN(n)){t.setAttribute('aria-invalid','true');c.textContent='That sum does not work yet. Use numbers with + - * / and brackets.';return}
  const show=fmt(u,n);if('num' in t.dataset){const[s]=stOf(t);if(raw!==show){s.w=isSum(raw)?raw.replace(/\*/g,'×').replace(/\//g,'÷'):'';const w=$('#w-'+CSS.escape(t.id));if(w)w.textContent=s.w?'Your working: '+s.w:''}s.v=show;save()}
  t.value=show;if(t.dataset.f)runTool()};
document.addEventListener('focusout',e=>{if(e.target.dataset?.unit)settle(e.target)});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset?.unit){e.preventDefault();settle(e.target)}});
document.addEventListener('input',e=>{const t=e.target,d=t.dataset;
  if(d.unit){t.removeAttribute('aria-invalid');const n=isSum(t.value)?toNum(t.value):NaN;$('#c-'+CSS.escape(t.id)).textContent=Number.isNaN(n)?'':'= '+fmt(d.unit,n)}
  if('num' in d){const[s,q]=stOf(t);s.v=t.value;save();const c=$(`[data-check="${q.id}"]`);if(c)c.disabled=!t.value.trim()}
  else if(d.why){const s=P().whys[d.why]??={};s.text=t.value;save();const o=$(`[data-open="${d.why}"]`);if(o)o.disabled=t.value.trim().length<15}
  else if(d.tick){const[id,j]=d.tick.split(':'),s=P().whys[id];(s.ticks??=[])[j]=t.checked;save();$('#ws-'+id).firstChild.textContent=whyScore(chapters().flatMap(c=>c.whys).find(w=>w.id===id),s)}
  else if(d.f)runTool();else if(t.id==='gs')runGloss();
  else if(d.note!=null){P().note[d.note]=t.value;save()}
  else if(d.reward){P().rewards[d.reward]=t.value.trim();save()}});
document.addEventListener('change',async e=>{const t=e.target;if(t.type!=='file')return;let good=0,bad=0;
  for(const f of t.files){try{const o=JSON.parse(await f.text());
    if(t.id==='teamf'){if(o.type!=='credit-desk-scores'||!o.name||!Number.isFinite(o.readiness))throw 0;S.team=[...S.team.filter(x=>x.name!==o.name),o]}
    else{if(o.type!=='credit-desk-backup'||!Array.isArray(o.profile?.att)||!Array.isArray(o.profile?.days))throw 0;const id='p'+Date.now().toString(36);S.profiles[id]=Object.assign(fresh(''),o.profile);S.cur=id}good++}catch(x){bad++}}
  save();route();const m=$('#msg');if(m)m.textContent=(good?`${good} file${good===1?'':'s'} added. `:'')+(bad?`${bad} could not be read. Use a file saved by The Credit Desk.`:'')});
document.addEventListener('submit',e=>{e.preventDefault();if(e.target.id==='newp'){const n=$('#pname').value.trim();if(n){addProfile(n);go('home')}}});
addEventListener('hashchange',route);addEventListener('resize',drawTrend);
const theme=()=>{if(S.theme)document.documentElement.dataset.theme=S.theme;const t=S.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light');$('#theme').textContent=t==='dark'?'Light':'Dark'};

/* ---------- start ---------- */
const boot=async hot=>{try{const s=JSON.parse(localStorage.getItem(KEY));if(s?.profiles)S=Object.assign(S,s);else if(hot?.S)S=hot.S}catch(e){if(hot?.S)S=hot.S}if(hot?.tabs)tabs=hot.tabs;theme();
  try{const get=async u=>{const r=await fetch(u);if(!r.ok)throw Error(u);return r.json()};C=await get('data/settings.json');
    await Promise.all(C.stages.filter(s=>s.file).map(async s=>{stages[s.id]=await get(s.file)}))}catch(e){app.innerHTML='<div class="wrap"><h1>The lessons did not load</h1><p>Check your connection, then reload the page. Your progress is safe.</p></div>';return}
  for(const s of Object.values(stages)){for(const c of s.chapters)for(const q of[...c.practice,...c.test])Q[q.id]={...q,topic:q.topic||c.topic,...(c.mock?{file:1,fileId:c.file}:{})};for(const q of s.exam.questions)Q[q.id]={...q,fileId:s.exam.file}}
  route()};
/* installable app: offline copy, install button, and a request to keep saved progress */
if('serviceWorker' in navigator&&!window.claude)navigator.serviceWorker.register('sw.js').catch(()=>{});
let ask=null;const ib=$('#install');
if(ib){addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;ib.hidden=false});addEventListener('appinstalled',()=>{ib.hidden=true});
  ib.addEventListener('click',async()=>{if(!ask)return;ask.prompt();await ask.userChoice;ask=null;ib.hidden=true;navigator.storage?.persist?.()})}
window.claude?.hot?.snapshot?.(()=>({S,tabs}));
window.claude?.hot?.ready?window.claude.hot.ready(boot):boot(window.claude?.hot?.data);
}
