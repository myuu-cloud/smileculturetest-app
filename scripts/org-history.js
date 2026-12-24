// ================= who changed what (inlined by port-client.py) =================
// ADM.hist: {all, by, items, more, people}. It is loaded again each time the tab opens, so other admins' changes show up.
const HACT={save:'บันทึกร่าง',publish:'เผยแพร่ให้พนักงาน',org_create:'สร้างองค์กร',org_edit:'แก้ข้อมูลองค์กร'};
const histDay=d=>{const k=x=>new Date(x).toLocaleDateString('en-CA',{timeZone:'Asia/Bangkok'}),n=Date.now();return k(d)===k(n)?'วันนี้':k(d)===k(n-864e5)?'เมื่อวาน':new Date(d).toLocaleDateString('th-TH',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Bangkok'})};
const histTime=d=>new Date(d).toLocaleTimeString('th-TH',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Bangkok'});
const histDid=e=>HACT[e.action]+(e.changes.length?' · '+e.changes[0].what+(e.changes.length>1?` และอีก ${e.changes.length-1} อย่าง`:''):'');
const histRole=e=>`<i class="hrole${e.system?' sys':''}">${e.system?'Admin System':'Admin'}</i>`;
async function loadHistory(more){const h=ADM.hist,q=new URLSearchParams();if(h.all)q.set('all','1');if(h.by)q.set('by',h.by);if(more)q.set('before',h.items[h.items.length-1].id);
 try{const j=await API('/api/admin/history'+(String(q)?'?'+q:''));if(ADM.hist!==h)return;h.items=more?h.items.concat(j.items):j.items;h.more=j.more;if(j.people)h.people=j.people;h.err=false}catch(e){if(ADM.hist!==h)return;h.err=true}
 if(ADM.tab==='history')renderAdmin()}
const openHistory=o=>{ADM.hist={all:false,by:'',items:null,...o};renderAdmin()};
function histEntry(e){const long=e.changes.length>4,li=c=>`<li>${esc(c.what)}${c.from||c.to?`<span class="hft">${c.from?`<del>${esc(c.from)}</del>`:''}${c.to?`<ins>${esc(c.to)}</ins>`:''}</span>`:''}</li>`;
 return`<article class="hent"><time datetime="${esc(e.at)}">${histTime(e.at)}</time><div><p class="hwho"><b>${esc(e.email)}</b>${histRole(e)}${ADM.hist.all?`<span>${esc(e.orgName)}</span>`:''}</p><p class="hact ${e.action}">${HACT[e.action]}</p>${e.changes.length?`<ul>${e.changes.slice(0,long?3:4).map(li).join('')}</ul>${long?`<details><summary>ดูอีก ${e.changes.length-3} รายการ</summary><ul>${e.changes.slice(3).map(li).join('')}</ul></details>`:''}`:''}</div></article>`}
function admHistory(){if(!ADM.hist)ADM.hist={all:false,by:'',items:null};const h=ADM.hist;if(h.err)return'<p class="empty">โหลดประวัติไม่สำเร็จ <button class="link" data-hre>ลองใหม่</button></p>';if(!h.items){if(!h.busy){h.busy=true;loadHistory()}return'<p class="empty">กำลังโหลด…</p>'}
 const P=h.people||{active:[],idle:[]};let day='';
 const list=h.items.map(e=>{const d=histDay(e.at),t=d===day?'':`<h3 class="hday">${d}</h3>`;day=d;return t+histEntry(e)}).join('');
 return`<div class="adm-sec">${ME.superAdmin?`<div class="hscope" role="group" aria-label="องค์กร"><button type="button" data-hall="" aria-pressed="${!h.all}">${esc(ME.org.name)}</button><button type="button" data-hall="1" aria-pressed="${h.all}">ทุกองค์กร</button></div>`:''}
 <section class="panel"><h2>ใครทำอะไรล่าสุด</h2>${P.active.length?`<ul class="hppl">${P.active.map(e=>`<li><button type="button" data-hby="${esc(e.email)}" aria-pressed="${h.by===e.email}"><span class="hwho"><b>${esc(e.email)}</b>${histRole(e)}</span><span>${esc(histDid(e))}${h.all?' · '+esc(e.orgName):''}</span><time datetime="${esc(e.at)}">${histDay(e.at)} ${histTime(e.at)}</time></button></li>`).join('')}</ul>`:'<p class="note">ยังไม่มีใครแก้ไข</p>'}${P.idle.length?`<p class="note hidle">ยังไม่เคยแก้ไข: ${esc(P.idle.join(', '))}</p>`:''}</section>
 <section class="panel"><div class="orgt"><h2>${h.by?'การแก้ไขของ '+esc(h.by):'การแก้ไขทั้งหมด'}</h2>${h.by?'<button type="button" class="btn quiet sm" data-hby="">ดูทุกคน</button>':''}</div>${list||'<p class="note">รายการจะขึ้นที่นี่ทุกครั้งที่มีคนบันทึกหรือเผยแพร่</p>'}${h.more?'<button type="button" class="btn quiet sm hmore" data-hmore>ดูรายการก่อนหน้า</button>':''}</section>
 <p class="note">ระบบเก็บอีเมล เวลา และสิ่งที่แก้ ตั้งแต่ 24 ธ.ค. 2569</p></div>`}
function wireHistory(){const b=$('admBody'),on=(q,f)=>b.querySelectorAll(q).forEach(x=>x.onclick=()=>f(x)),h=ADM.hist;
 on('[data-hre]',()=>openHistory({all:h.all,by:h.by}));on('[data-hall]',x=>openHistory({all:!!x.dataset.hall}));
 on('[data-hby]',x=>openHistory({all:h.all,by:x.dataset.hby===h.by?'':x.dataset.hby}));on('[data-hmore]',x=>{x.disabled=true;loadHistory(true)})}
$('admTabs').addEventListener('click',e=>{if(e.target.closest('[data-tab=history]'))ADM.hist=null},true);
