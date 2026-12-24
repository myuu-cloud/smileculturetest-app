// ================= organizations (inlined into public/app.html by port-client.py) =================
// /q/<slug> is one organization's quiz; /admin?org=<slug> is its Admin. Without either it is the home organization.
const HOME_ORG='smileculture',QTITLE='ในทีมนี้ คุณคือมนุษย์ออฟฟิศแบบไหน?',IN_ADMIN=/^\/admin/.test(location.pathname);
let QINFO={state:'open',org:null},DRAFT_REV=0;
const orgSlug=()=>ME.org?ME.org.slug:HOME_ORG,orgLink=s=>s===HOME_ORG?'':'/q/'+s,can=f=>!ME.can||ME.can[f]!==false;
const thDay=d=>new Date(d+'T00:00:00+07:00').toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Bangkok'});
const mailDomains=m=>String((m||{}).domains||'').toLowerCase().split(/[,;\s]+/).map(x=>x.replace(/^@/,'')).filter(Boolean);

// ---------- player
function orgCfg(){const m=CFG.meta||{},H=document.documentElement;H.classList.toggle('noteam',m.team===false);H.classList.toggle('once',m.once===true);if(m.team===false)PTEAM='';
 if(OBASE&&QINFO.org){const b=$('hBrand');let t=b.querySelector('.obn');if(!t){t=document.createElement('b');t.className='obn';b.appendChild(t);b.classList.add('org')}t.textContent=QINFO.org.name;document.title=QTITLE+' · '+QINFO.org.name}}
// an organization's own title and tagline replace the animated default once HR changes them
function orgHero(){const m=CFG.meta||{};if(!OBASE)return;if(m.title&&m.title!==QTITLE)$('hTitle').textContent=m.title;if(m.sub&&m.title!==QTITLE)$('hSub').textContent=m.sub}
// true = there is nothing to play here, and the page says why
function orgStop(){const T={noorg:['ไม่พบควิซนี้','ตรวจลิงก์อีกครั้ง หรือขอลิงก์ใหม่จาก HR'],unpublished:['ควิซนี้ยังไม่เปิดให้เล่น','รอ HR เปิดควิซ แล้วเข้าลิงก์เดิมได้เลย']}[QINFO.state];if(!T||IN_ADMIN)return false;
 document.querySelectorAll('#vHome,#vQuiz,#vResult,#playCta').forEach(x=>x.hidden=true);const d=document.createElement('main');d.className='qstop';d.innerHTML=`<h1>${T[0]}</h1><p>${T[1]}</p>${ME.isAdmin?'<a class="btn primary" href="/admin">เปิดหน้า Admin</a>':''}`;document.body.appendChild(d);document.title=T[0];return true}
// start page: closed, not open yet, wrong Google account, or already played once
function orgStart(answered){const m=CFG.meta||{},b=$('startBtn'),a=$('altBtn'),t=$('loginNote'),back=backTo(),stop=()=>{b.hidden=true;b.onclick=null;document.documentElement.classList.add('nostart')},say=x=>{stop();a.hidden=true;t.hidden=false;t.textContent=x};
 b.hidden=false;document.documentElement.classList.remove('nostart');const old=$('swapAcc');if(old)old.remove();t.textContent='ควิซนี้ต้องเข้าสู่ระบบก่อนเล่น';if(back)return;
 if(QINFO.state==='closed')return say('ควิซนี้ปิดรับคำตอบแล้ว');
 if(QINFO.state==='soon')return say('เปิดให้เล่น '+thDay(m.opens));
 if(m.login==='domain'){const D=mailDomains(m).map(x=>'@'+x).join(' หรือ '),mine=ME.signedIn&&mailDomains(m).includes(String(ME.email).split('@').pop());
  if(!mine){t.hidden=false;t.textContent=`ใช้อีเมล ${D} เพื่อเข้าเล่น`;if(ME.signedIn){stop();t.insertAdjacentHTML('afterend','<button type="button" class="altb" id="swapAcc">เปลี่ยนบัญชี</button>');$('swapAcc').onclick=signOutNow}}}
 const last=ls.get('cq-last');if(m.once&&last&&!answered){say('คุณเล่นควิซนี้แล้ว');const l=$('lastBtn');l.hidden=false}}
const SUBMIT_MSG={closed:'ควิซนี้ปิดรับคำตอบแล้ว ผลนี้จึงไม่ถูกบันทึก',once:'ควิซนี้เล่นได้ครั้งเดียว ระบบเก็บผลครั้งแรกของคุณไว้แล้ว',noorg:'ไม่พบควิซนี้ ผลจึงไม่ถูกบันทึก'};
function submitRefused(e,note){const x=SUBMIT_MSG[e.code];if(x){ls.del('cq-pending');if(note)note.textContent=x;return true}
 if(e.code==='domain'){if(note){note.innerHTML=`ใช้อีเมล ${esc(mailDomains(CFG.meta).map(d=>'@'+d).join(' หรือ '))} ผลจึงจะถูกบันทึก <button class="link" id="retrySubmit">เปลี่ยนบัญชี</button>`;$('retrySubmit').onclick=signOutNow}return true}
 if(e.code==='name'){if(note){note.innerHTML='ใส่ชื่อเล่นก่อน ผลจึงจะถูกบันทึก <button class="link" id="retrySubmit">ใส่ชื่อ</button>';$('retrySubmit').onclick=async()=>{if(await askName())submitResult()}}return true}
 return false}

// ---------- dialogs
const SVG_X='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
function sheet(cls,label,html,onClose){document.querySelectorAll('.shsheet').forEach(x=>x.remove());const from=document.activeElement,d=document.createElement('div');d.className='shsheet '+cls;
 d.innerHTML=`<div class="shbg"></div><section role="dialog" aria-modal="true" aria-label="${esc(label)}"><button type="button" class="shx" aria-label="ปิด">${SVG_X}</button>${html}</section>`;
 const close=()=>{d.remove();removeEventListener('keydown',key);if(from&&from.isConnected)from.focus({preventScroll:true});if(onClose)onClose()};
 const key=e=>{if(e.key==='Escape')return close();if(e.key!=='Tab')return;const F=[...d.querySelectorAll('button,input,a[href],textarea,select')].filter(x=>x.offsetParent&&!x.disabled),n=F.indexOf(document.activeElement);if(e.shiftKey?n<=0:n===F.length-1){e.preventDefault();F[e.shiftKey?F.length-1:0].focus()}};
 addEventListener('keydown',key);d.querySelector('.shx').onclick=close;d.querySelector('.shbg').onclick=close;document.body.appendChild(d);return{el:d,close}}
// another admin saved first: nothing is overwritten until this person chooses
function askConflict(j){return new Promise(res=>{let pick='';const s=sheet('','มีคนบันทึกไปก่อนคุณ',`<h3>มีคนบันทึกไปก่อนคุณ</h3><p>${esc(j.by||'HR อีกคน')} บันทึกเมื่อ ${esc(fmtDT(j.at))} ถ้าบันทึกทับ งานของเขาจะหายไป</p><button type="button" class="btn primary" data-p="theirs">เปิดของล่าสุด</button><button type="button" class="btn quiet" data-p="mine">บันทึกทับด้วยของฉัน</button><p class="shs">ถ้าเปิดของล่าสุด สิ่งที่คุณแก้ค้างไว้จะหายไป</p>`,()=>res(pick));
 s.el.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{pick=b.dataset.p;s.close()});s.el.querySelector('[data-p]').focus()})}
async function saveConfig(path,config,method){const send=rev=>API(path,{config,rev},method);
 try{const r=await send(DRAFT_REV);if(r.rev)DRAFT_REV=r.rev;return r}
 catch(e){if(e.code!=='conflict')throw e;const p=await askConflict(e.info||{});if(p==='mine'){const r=await send(null);if(r.rev)DRAFT_REV=r.rev;return r}
  if(p==='theirs'){location.reload();return new Promise(()=>{})}throw e}}

// ---------- settings: how people get in
function loginPanel(m){const k=m.login==='domain'?'domain':loginMode(m),g=m.first==='google',o=(n,v,on,t,s='')=>`<label><input type="radio" name="${n}" value="${v}" ${on?'checked':''}><span>${t}${s?`<small>${s}</small>`:''}</span></label>`;
 if(!can('settings'))return'<section class="panel"><h2>การเข้าเล่น</h2><p class="note">ผู้ดูแลระบบเป็นคนตั้งค่าส่วนนี้ให้องค์กรคุณ</p></section>';
 const S='เริ่มเล่น',G='เข้าสู่ระบบด้วย Google',D=mailDomains(m),pv=k==='google'||k==='domain'?`<span class="on">${G}</span><small>${k==='domain'?'ใช้อีเมล '+esc(D.length?D.map(x=>'@'+x).join(' หรือ '):'@company.com')+' เพื่อเข้าเล่น':'ควิซนี้ต้องเข้าสู่ระบบก่อนเล่น'}</small>`:k==='guest'?`<span class="on">${S}</span>`:`<span class="on">${g?G:S}</span><span>${g?S:G}</span>`;
 return`<section class="panel" id="lgPanel"><h2>การเข้าเล่น</h2><p class="note" style="margin-bottom:14px">มีผลกับคนที่เล่นหลังจากกดเผยแพร่ คนที่ไม่ล็อกอิน ช่องอีเมลในตารางผลจะเป็น -</p><div class="lgset"><div><fieldset><legend>ต้องล็อกอินไหม</legend>${o('login','both',k==='both','เล่นได้เลย หรือจะล็อกอินก็ได้')}${o('login','guest',k==='guest','เล่นได้เลย ไม่มีปุ่มล็อกอิน')}${o('login','google',k==='google','ต้องล็อกอินก่อนเล่น')}${o('login','domain',k==='domain','เฉพาะอีเมลบริษัท','ต้องเป็นอีเมลที่ใช้กับ Google ได้')}</fieldset>
 ${k==='domain'?`<div class="field"><label for="lgDom">อีเมลลงท้ายด้วย</label><input id="lgDom" data-lg="domains" value="${esc(m.domains||'')}" placeholder="company.com" autocomplete="off" spellcheck="false"></div>`:''}
 ${k==='both'?`<fieldset><legend>ปุ่มหลัก</legend>${o('first','guest',!g,S)}${o('first','google',g,G)}</fieldset>`:''}</div><div class="lgpv" aria-label="ตัวอย่างปุ่มหน้าแรก"><small>ตัวอย่างหน้าแรก</small>${pv}</div></div>
 <div class="lgset lg3"><fieldset><legend>ชื่อเล่น</legend>${o('nameReq','',!m.nameReq,'ข้ามได้')}${o('nameReq','1',m.nameReq,'ต้องใส่')}</fieldset><fieldset><legend>เล่นซ้ำ</legend>${o('once','',!m.once,'เล่นกี่ครั้งก็ได้')}${o('once','1',m.once,'เล่นได้ครั้งเดียว',k==='both'||k==='guest'?'คนไม่ล็อกอินนับตามเครื่อง':'')}</fieldset>${can('team')?`<fieldset><legend>ลิงก์ทีม</legend>${o('team','',m.team!==false,'เปิด')}${o('team','0',m.team===false,'ปิด')}</fieldset>`:''}</div>
 <div class="lgdays"><div class="field"><label for="lgOpen">เริ่มรับคำตอบ</label><input type="date" id="lgOpen" data-lg="opens" value="${esc(m.opens||'')}"></div><div class="field"><label for="lgClose">วันสุดท้ายที่รับคำตอบ</label><input type="date" id="lgClose" data-lg="closes" value="${esc(m.closes||'')}"></div><p class="note">เว้นว่างไว้ ถ้าไม่จำกัดเวลา</p></div></section>`}
document.addEventListener('change',e=>{const i=e.target.closest&&e.target.closest('#lgPanel input');if(!i)return;const m=D().meta=D().meta||{},v=i.value,put=(k,x)=>{if(x===undefined||x==='')delete m[k];else m[k]=x};
 if(i.dataset.lg)put(i.dataset.lg,v.trim());else if(i.name==='login')put('login',v==='both'?'':v);else if(i.name==='first')put('first',v==='google'?v:'');else if(i.name==='team')put('team',v==='0'?false:undefined);else put(i.name,v==='1'?true:undefined);
 setDirty(true);const id=i.id;$('lgPanel').outerHTML=loginPanel(m);const n=id?$(id):document.querySelector(`#lgPanel input[name="${i.name}"][value="${v}"]`);if(n&&!id)n.focus({preventScroll:true})});
function accessErrs(m={}){const out=[];if(m.login==='domain'&&!mailDomains(m).length)out.push('ใส่โดเมนอีเมลบริษัท (ตั้งค่าและการแชร์ หัวข้อการเข้าเล่น)');if(m.opens&&m.closes&&m.opens>m.closes)out.push('วันเริ่มรับคำตอบต้องไม่เลยวันสุดท้าย');return out}

// ---------- Admin shell: which organization, what is left to do
function orgHead(){if(!ME.org)return;const top=document.querySelector('#vAdmin .adm-top>div:not(.adm-crew)'),bar=$('admTabs');if(!top||$('orgBar'))return;
 const many=(ME.orgs||[]).length>1;top.querySelector('.eyebrow').textContent=ME.superAdmin?'ผู้ดูแลระบบ':'สำหรับ HR';
 top.insertAdjacentHTML('beforeend',`<div id="orgBar" class="orgbar">${many?`<label for="orgSel">องค์กร</label><select id="orgSel">${ME.orgs.map(o=>`<option value="${esc(o.slug)}" ${o.slug===ME.org.slug?'selected':''}>${esc(o.name)}</option>`).join('')}</select>`:`<b>${esc(ME.org.name)}</b>`}<button type="button" class="link" id="howBtn">วิธีใช้</button></div>`);
 if(many)$('orgSel').onchange=e=>{const s=e.target.value;if(ADM.dirty&&!confirmLeave(e.target))return;goOrg(s)};
 $('howBtn').onclick=()=>hrGuide(false);
 if(ME.superAdmin)bar.insertAdjacentHTML('afterbegin','<button data-tab="orgs">องค์กรทั้งหมด</button>');
 if(!can('edit'))['cultures','chars','questions'].forEach(t=>bar.querySelector(`[data-tab=${t}]`).hidden=true);
 bar.insertAdjacentHTML('afterend','<div id="orgProg" hidden></div>')}
const goOrg=(s,path='/admin')=>{location.href=path+'?org='+encodeURIComponent(s)};
function confirmLeave(sel){sheet('','ยังไม่ได้บันทึก','<h3>ยังไม่ได้บันทึกสิ่งที่แก้ไว้</h3><p>ถ้าเปลี่ยนองค์กรตอนนี้ สิ่งที่แก้ค้างไว้จะหายไป</p><button type="button" class="btn primary" data-stay>อยู่หน้านี้ต่อ</button><button type="button" class="btn quiet" data-go>เปลี่ยนองค์กร</button>',()=>{sel.value=ME.org.slug});
 const d=document.querySelector('.shsheet'),s=sel.value;d.querySelector('[data-stay]').onclick=()=>d.querySelector('.shx').click();d.querySelector('[data-go]').onclick=()=>goOrg(s);return false}
const isLive=()=>QINFO.state!=='unpublished',seenKey=k=>'cq-hr-'+k+'-'+orgSlug();
function orgProg(){const el=$('orgProg');if(!el)return;document.documentElement.classList.toggle('orgs-tab',ADM.tab==='orgs');if(ADM.tab==='settings')ls.set(seenKey('set'),1);
 if(isLive()||ADM.tab==='orgs'||!ADM.draft){el.hidden=true;return}
 const cs=D().cultures,S=[['cultures','ใส่ Culture',cs.length>=MIN_C&&cs.every(c=>String(c.name||'').trim()&&String(c.def||'').trim())],['questions','ตรวจคำถาม',!missingSlots().length&&cs.length>=MIN_C],['settings','ตั้งค่าการเล่น',!!ls.get(seenKey('set'))],['','เผยแพร่',false]],left=S.filter(x=>!x[2]).length;
 el.hidden=false;el.innerHTML=`<b>เหลืออีก ${left} ขั้น</b><ol>${S.map(([t,n,ok])=>`<li class="${ok?'ok':''}">${t&&can(t==='settings'?'settings':'edit')?`<button type="button" class="link" data-step="${t}">${n}</button>`:`<span>${n}</span>`}</li>`).join('')}</ol>`;
 el.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>goTab(b.dataset.step))}

// ---------- first visit guide for HR: five short scenes, then a choice
function hrGuide(first){const ai=can('ai'),two=(a,b)=>`<div class="hg2">${ai?`<span class="ai">✦ ${a}</span>`:''}<span>${b}</span></div>`,cs=CFG.cultures.slice(0,3),face=c=>{const u=thumb(c);return u?`<img src="${u}" alt="" style="--c:${esc(c.color)}">`:`<i style="--c:${esc(c.color)}"></i>`};
 const G=[
  ['ใส่ Culture ของบริษัท','พิมพ์เอง หรือนำเข้าจากไฟล์',`<div class="hgl">${['กล้าลอง','ช่วยกัน','ทำให้ดีกว่าเดิม'].map((t,i)=>`<span style="--i:${i}">${t}</span>`).join('')}</div>`,two('ให้ AI เขียนความหมาย','เขียนเอง')],
  ['แต่งตัวละคร','Culture ละ 1 ตัว เปลี่ยนผม เสื้อ และท่าทางได้',`<div class="hgf">${cs.map(face).join('')}</div>`,two('ให้ AI ออกแบบ','แต่งเอง')],
  ['ตรวจคำถาม','แก้ให้ตรงกับงานจริงของบริษัทคุณ','<div class="hgq"><b>ลูกค้าขอแก้งานตอนห้าโมงเย็น</b><span>ทำให้เลย</span><span>ขอเช็กคิวก่อน</span></div>',two('ให้ AI ร่างคำถาม','ตั้งคำถามเอง')],
  ['ตั้งค่าการเล่น','เลือกได้ว่าต้องล็อกอินไหม และรับคำตอบถึงวันไหน','<div class="hgt"><span>ต้องล็อกอิน<i></i></span><span>ต้องใส่ชื่อเล่น<i class="on"></i></span><span>ลิงก์ทีม<i class="on"></i></span></div>',''],
  ['ส่งลิงก์ แล้วรอดูผล','กดเผยแพร่ ส่งลิงก์ให้ทีม ผลจะขึ้นในแท็บผลรวมองค์กร',`<div class="hgr">${[72,48,30].map((w,i)=>`<span style="--w:${w}%;--i:${i};--c:${['#ffd36b','#5fd39a','#8fb8ff'][i]}"></span>`).join('')}</div>`,'']];
 let k=0;const s=sheet('hg','วิธีสร้างควิซ','<div class="hgb" aria-live="polite"></div><div class="hgd" aria-hidden="true"></div><div class="hgn"></div>',()=>ls.set(seenKey('guide'),1)),el=s.el;
 const draw=()=>{const[t,p,a,x]=G[k],end=k===G.length-1;el.querySelector('.hgb').innerHTML=`<div class="hga" aria-hidden="true">${a}</div><small>ขั้นที่ ${k+1} จาก ${G.length}</small><h3>${t}</h3><p>${p}</p>${x}`;el.querySelector('.hgd').innerHTML=G.map((_,i)=>`<i class="${i===k?'on':''}"></i>`).join('');
  el.querySelector('.hgn').innerHTML=end&&first?'<button type="button" class="btn primary" data-g="copy">เริ่มจากตัวอย่าง<small>แก้จากควิซของ smileCULTURE</small></button><button type="button" class="btn quiet" data-g="blank">เริ่มจากศูนย์</button><button type="button" class="hgbk" data-g="back">ย้อนกลับ</button>':`<button type="button" class="btn primary" data-g="${end?'close':'next'}">${end?'เข้าใจแล้ว':'ต่อไป'}</button>${k?'<button type="button" class="hgbk" data-g="back">ย้อนกลับ</button>':first?'<button type="button" class="hgbk" data-g="skip">ข้าม</button>':''}`;
  el.querySelector('.hgn .btn').focus({preventScroll:true})};
 el.addEventListener('click',e=>{const b=e.target.closest('[data-g]');if(!b)return;const g=b.dataset.g;if(g==='next')k++;else if(g==='back')k--;else if(g==='skip')k=G.length-1;else{s.close();if(g==='blank')blankDraft();else if(g==='copy')goTab('cultures');return}draw()});draw()}
function blankDraft(){const m=D().meta;D().cultures=[];D().questions=[];D().perPair=1;for(let i=0;i<MIN_C;i++)newCultureDef();D().meta=m;setDirty(true);goTab('cultures');toast('เริ่มจาก 3 Culture เปล่า ยังไม่บันทึกจนกว่าจะกดบันทึกร่าง')}
function afterAdmin(){if(ME.org&&!isLive()&&can('edit')&&!ME.superAdmin&&!ls.get(seenKey('guide'))&&ADM.tab!=='orgs')hrGuide(true)}

// ---------- super admin: all organizations
const FEAT=[['edit','แก้ Culture ตัวละคร และคำถาม'],['settings','ตั้งค่าการเข้าเล่น'],['team','ใช้ลิงก์ทีม'],['ai','ใช้ AI ช่วย']];
async function loadOrgs(){try{ADM.orgs=(await API('/api/admin/orgs')).orgs;ADM.orgErr=''}catch(e){ADM.orgErr='โหลดรายชื่อองค์กรไม่สำเร็จ'}if(ADM.tab==='orgs')renderAdmin()}
function admOrgs(){if(ADM.orgErr)return`<p class="empty">${ADM.orgErr} <button class="link" data-act="orgReload">ลองใหม่</button></p>`;if(!ADM.orgs){loadOrgs();return'<p class="empty">กำลังโหลด…</p>'}
 const L=ADM.orgs,sum=L.reduce((a,o)=>a+o.people,0);
 return`<div class="adm-sec"><div class="kpis"><div class="kpi"><b>${L.length}</b><span>องค์กร</span></div><div class="kpi"><b>${sum}</b><span>คนที่เล่นแล้วทั้งหมด</span></div><div class="kpi"><b>${L.filter(o=>o.active&&o.published).length}</b><span>องค์กรที่เปิดให้เล่นอยู่</span></div></div>
 <div class="row"><button class="btn primary sm" data-act="orgNew">+ เพิ่มองค์กร</button></div>
 ${L.map((o,i)=>{const st=!o.active?['off','ปิดอยู่']:!o.published?['wait','ยังไม่เผยแพร่']:['on','เปิดอยู่'],link=location.origin+orgLink(o.slug);
 return`<section class="panel orgc"><div class="orgt"><h2>${esc(o.name)}</h2><span class="ost ${st[0]}">${st[1]}</span></div><p class="note">${o.people} คนเล่นแล้ว${o.lastAt?' · ล่าสุด '+esc(fmtDT(o.lastAt)):''} · HR ${o.emails.length?esc(o.emails.join(', ')):o.slug===HOME_ORG?'ตามรายชื่อที่ตั้งไว้บนเซิร์ฟเวอร์':'ยังไม่ได้เพิ่ม'}</p>
 <div class="share"><div class="ln"><code>${esc(link)}</code><button class="btn quiet sm" data-copy="${esc(orgLink(o.slug))}">คัดลอกลิงก์</button></div></div>
 <div class="row"><button class="btn quiet sm" data-orgres="${esc(o.slug)}">ดูผล</button><button class="btn quiet sm" data-orggo="${esc(o.slug)}">จัดการควิซ</button><button class="btn quiet sm" data-orgedit="${i}">HR และสิทธิ์</button></div></section>`}).join('')}</div>`}
function wireOrgs(){const b=$('admBody'),on=(q,f)=>b.querySelectorAll(q).forEach(x=>x.onclick=()=>f(x));
 on('[data-act=orgReload]',()=>{ADM.orgErr='';ADM.orgs=null;renderAdmin()});on('[data-act=orgNew]',()=>orgForm());on('[data-orgedit]',x=>orgForm(ADM.orgs[+x.dataset.orgedit]));on('[data-orgres]',x=>goOrg(x.dataset.orgres,'/admin/results'));on('[data-orggo]',x=>goOrg(x.dataset.orggo))}
const ORG_ERR={slug:'ลิงก์ใช้ได้แค่ a-z 0-9 และ - ยาว 2 ตัวขึ้นไป',taken:'มีองค์กรใช้ลิงก์นี้แล้ว',name:'ใส่ชื่อองค์กร'};
function orgForm(o){const neu=!o,home=o&&o.slug===HOME_ORG;o=o||{name:'',slug:'',emails:[],features:{},active:true};
 const s=sheet('orgf',neu?'เพิ่มองค์กร':o.name,`<form novalidate><h3>${neu?'เพิ่มองค์กร':esc(o.name)}</h3>
 <div><label for="ofN">ชื่อองค์กร</label><input id="ofN" maxlength="60" value="${esc(o.name)}" autocomplete="off"></div>
 ${neu?`<div><label for="ofS">ลิงก์</label><div class="ofs"><span>${esc(location.host)}/q/</span><input id="ofS" maxlength="30" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="company"></div></div>`:''}
 <div><label for="ofE">อีเมล HR</label><textarea id="ofE" rows="3" placeholder="hr@company.com" spellcheck="false">${esc(o.emails.join('\n'))}</textarea><p class="shs">บรรทัดละ 1 อีเมล ต้องเป็นอีเมลที่ใช้กับ Google ได้</p></div>
 <fieldset><legend>HR ทำอะไรได้บ้าง</legend>${FEAT.map(([k,t])=>`<label class="ck"><input type="checkbox" name="${k}" ${o.features[k]!==false?'checked':''}><span>${t}</span></label>`).join('')}</fieldset>
 ${neu||home?'':`<fieldset><legend>สถานะ</legend><label class="ck"><input type="checkbox" name="active" ${o.active?'checked':''}><span>เปิดให้เล่น</span></label></fieldset>`}
 <p class="ofe" role="alert" hidden></p><button class="btn primary">${neu?'สร้างองค์กร':'บันทึก'}</button></form>`),f=s.el.querySelector('form'),er=s.el.querySelector('.ofe'),n=$('ofN'),sl=$('ofS');
 if(sl){let own=false;sl.oninput=()=>{own=true;sl.value=sl.value.toLowerCase().replace(/[^a-z0-9-]/g,'')};n.oninput=()=>{if(!own)sl.value=n.value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,30)}}
 n.focus();f.onsubmit=async e=>{e.preventDefault();const btn=f.querySelector('.btn'),raw=$('ofE').value.split(/[,;\s]+/).filter(Boolean),bad=raw.find(x=>!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)),fail=t=>{er.textContent=t;er.hidden=false;btn.disabled=false};
  if(bad)return fail('อีเมลนี้ไม่ถูกต้อง: '+bad);btn.disabled=true;
  const features=Object.fromEntries(FEAT.map(([k])=>[k,f.elements[k].checked])),slug=neu?sl.value:o.slug;
  try{ADM.orgs=(await API('/api/admin/orgs',{create:neu,slug,name:n.value.trim(),emails:raw,features,active:f.elements.active?f.elements.active.checked:true})).orgs}catch(x){return fail(ORG_ERR[x.code]||'บันทึกไม่สำเร็จ ลองอีกครั้ง')}
  s.close();if(neu&&ME.orgs&&!ME.orgs.some(x=>x.slug===slug)){ME.orgs.push({slug,name:n.value.trim()});const b=$('orgBar');if(b){b.remove();document.querySelector('#admTabs [data-tab=orgs]').remove();$('orgProg').remove();orgHead();document.querySelector('#admTabs [data-tab=orgs]').classList.add('on')}}
  renderAdmin();toast(neu?'สร้างแล้ว ส่งลิงก์ '+location.host+'/admin ให้ HR เข้าไปตั้งควิซได้เลย':'บันทึกแล้ว')}}
