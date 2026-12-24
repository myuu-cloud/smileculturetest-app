// ================= full-screen guide for whoever builds the quiz (inlined by port-client.py) =================
// Opens by itself each time someone comes to build, until they choose not to see it again. The คู่มือ button always opens it.
const GUIDE_TABS=['cultures','chars','questions'],guideKey=()=>'cq-guide-off-'+(ME.email||'');let guideShown=false;
function guideAuto(){if(guideShown||!ME.org||!can('edit')||!ADM.draft||!GUIDE_TABS.includes(ADM.tab)||$('vAdmin').hidden||document.querySelector('.shsheet'))return;guideShown=true;if(ls.get(guideKey()))startChoice();else hrGuide(true)}
const GCUR='<svg class="gc" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 2.5l14 11.2-6.300.9 3.700 6.900-2.900 1.500-3.600-7L5 20.500z" fill="#fff" stroke="#24267a" stroke-width="1.6" stroke-linejoin="round"/></svg>';
function guideScenes(){const ai=can('ai'),base=DEFAULT_CFG.cultures[0],hero=(style,over)=>thumb({id:'learning',char:'learning',color:base.color,look:{style,over}},220,277),pic=(u,k)=>u?`<img class="v${k}" src="${u}" alt="">`:'',faces=DEFAULT_CFG.cultures.slice(1,4);
 return[
 {t:'ใส่ Culture ของบริษัท',p:'พิมพ์ชื่อ แล้วเขียนความหมายสั้นๆ จะนำเข้าจากไฟล์ก็ได้',ways:['ให้ AI ช่วยเขียน','เขียนเอง'],
  s:()=>`<div class="gs g1${ai?'':' noai'}"><div class="gcard"><small>ชื่อ Culture</small><div class="gin"><span class="ty a">กล้าลอง</span></div><small>ความหมาย</small><div class="gin mean"><span class="ty b">ลองวิธีใหม่ก่อน</span><span class="ty c">แล้วค่อยปรับให้ดีขึ้น</span></div>${ai?'<span class="gbt">✦ ให้ AI เขียน</span>':''}</div><div class="gchips"><span>กล้าลอง</span><span>ช่วยกัน</span><span>ใส่ใจลูกค้า</span></div>${GCUR}</div>`},
 {t:'แต่งตัวละคร',p:'Culture ละ 1 ตัว เลือกผม เสื้อ และท่าทางได้เอง',ways:['ให้ AI ออกแบบ','แต่งเอง'],
  s:()=>`<div class="gs g2"><div class="gfig">${pic(hero({},{}),0)}${pic(hero({hair:'bun'},{}),1)}${pic(hero({hair:'bun',top:'hoodie0'},{top:'#f7b51e'}),2)}${pic(hero({hair:'bun',top:'hoodie0',pose:'bothup'},{top:'#f7b51e'}),3)}</div><div class="gcard"><small>ผม</small><div class="gop"><i>ถักเปีย</i><i class="on o1">มวยผม</i></div><small>เสื้อ</small><div class="gop"><b style="--s:#4fa3e0"></b><b class="on o2" style="--s:#f7b51e"></b><b style="--s:#d9467c"></b></div><small>ท่าทาง</small><div class="gop"><i>ยืน</i><i class="on o3">ชู 2 แขน</i></div></div>${GCUR}</div>`},
 {t:'ตรวจคำถาม',p:'แก้สถานการณ์และคำตอบให้ตรงกับงานจริงของทีม',ways:['ให้ AI ร่างให้ก่อน','ตั้งคำถามเอง'],
  s:()=>`<div class="gs g3"><div class="gcard"><small>สถานการณ์</small><div class="gin"><span class="old">มีงานด่วนเข้ามา</span><span class="ty n">ลูกค้าขอแก้งานตอนห้าโมงเย็น</span></div><div class="gans"><span class="l">ทำให้เลย</span><span class="r">ขอเช็กคิวก่อน</span></div><div class="gsl"><i></i></div></div>${GCUR}</div>`},
 {t:'ตั้งค่าการเล่น',p:'เลือกว่าต้องล็อกอินไหม และรับคำตอบถึงวันไหน',ways:null,
  s:()=>`<div class="gs g4"><div class="gcard"><div class="gsw s1"><span>ต้องล็อกอิน</span><i></i></div><div class="gsw s2"><span>ต้องใส่ชื่อเล่น</span><i></i></div><div class="gsw s3"><span>วันสุดท้าย</span><em>31 ม.ค.</em></div></div><div class="gph"><b>คุณคือมนุษย์<br>ออฟฟิศแบบไหน?</b><span class="p0">เริ่มเล่น</span><span class="p1">เข้าสู่ระบบ</span><small>ปิดรับ 31 ม.ค.</small></div>${GCUR}</div>`},
 {t:'ส่งลิงก์ แล้วรอดูผล',p:'กดเผยแพร่ ส่งลิงก์ให้ทีม แล้วเปิดดูที่แท็บผลรวมองค์กร',ways:null,
  s:()=>`<div class="gs g5"><span class="gbt">เผยแพร่</span><div class="gmsg"><b>ทีมเราเป็นแบบไหนกันบ้าง</b><u>${esc(location.host.replace(/^www\./,'').slice(0,22))}…</u></div><div class="gres">${faces.map((c,i)=>`<span style="--h:${[7.2,4.8,3][i]}em;--c:${['#ffd36b','#5fd39a','#ff9dbf'][i]};--i:${i}"><img src="${thumb(c)}" alt=""><i></i></span>`).join('')}</div>${GCUR}</div>`}]}
function hrGuide(auto){const G=guideScenes(),ai=can('ai'),H=document.documentElement;let k=0,done=false;H.classList.add('gd-open');
 const s=sheet('gd','คู่มือสร้างควิซ','<div class="gdp" role="tablist" aria-label="ขั้นตอน"></div><div class="gdst" aria-hidden="true"></div><div class="gdt" aria-live="polite"></div><div class="gdn"></div>',()=>{H.classList.remove('gd-open');removeEventListener('keydown',arrows);if(auto||done)startChoice()}),el=s.el,q=x=>el.querySelector(x);
 q('.shx').textContent=auto?'ไว้ดูครั้งหน้า':'ปิด';q('.shx').removeAttribute('aria-label');
 const go=(n,keep)=>{if(n<0||n>=G.length)return;const dir=n<k?-1:1;k=n;const x=G[k],end=k===G.length-1;el.style.setProperty('--dir',dir);
  q('.gdp').innerHTML=G.map((g,i)=>`<button type="button" role="tab" aria-selected="${i===k}" aria-label="ขั้นที่ ${i+1} ${esc(g.t)}" class="${i<=k?'on':''}" data-to="${i}"><i></i></button>`).join('');
  q('.gdst').innerHTML=x.s();
  q('.gdt').innerHTML=`<small>ขั้นที่ ${k+1} จาก ${G.length}</small><h3>${x.t}</h3><p>${x.p}</p>${x.ways?`<div class="gdw">${ai?`<span class="ai">✦ ${x.ways[0]}</span><em>หรือ</em>`:''}<span>${x.ways[1]}</span></div>`:''}`;
  q('.gdn').innerHTML=end?(auto?'<button type="button" class="btn primary" data-g="ok">เข้าใจแล้ว ไม่ต้องแสดงอีก</button><button type="button" class="btn quiet" data-g="later">ไว้ดูครั้งหน้า</button>':`<button type="button" class="btn primary" data-g="close">เข้าใจแล้ว</button><label class="gda"><input type="checkbox" ${ls.get(guideKey())?'':'checked'}><span>แสดงคู่มือทุกครั้งที่เข้ามาสร้างควิซ</span></label>`)+'<button type="button" class="gdb" data-g="back">ย้อนกลับ</button>'
   :`<button type="button" class="btn primary" data-g="next">ต่อไป</button>${k?'<button type="button" class="gdb" data-g="back">ย้อนกลับ</button>':''}`;
  if(!keep)q('.gdn .btn').focus({preventScroll:true})};
 const arrows=e=>{if(e.target.type==='checkbox')return;if(e.key==='ArrowRight')go(k+1);else if(e.key==='ArrowLeft')go(k-1)};addEventListener('keydown',arrows);
 el.addEventListener('change',e=>{if(e.target.closest('.gda')){if(e.target.checked)ls.del(guideKey());else ls.set(guideKey(),1)}});
 el.addEventListener('click',e=>{const t=e.target.closest('[data-to]');if(t)return go(+t.dataset.to);const b=e.target.closest('[data-g]');if(!b)return;const g=b.dataset.g;
  if(g==='next')return go(k+1);if(g==='back')return go(k-1);if(g==='ok')ls.set(guideKey(),1);s.close();
  if(g==='ok')toast('เปิดดูอีกครั้งได้ที่ปุ่มคู่มือ')});
 let x0=null;el.addEventListener('touchstart',e=>x0=e.touches[0].clientX,{passive:true});el.addEventListener('touchend',e=>{const d=e.changedTouches[0].clientX-x0;if(x0!==null&&Math.abs(d)>60)go(k+(d<0?1:-1));x0=null});
 go(0)}
// a new organization that nobody has edited yet: start from the sample or from nothing
function startChoice(){if(isLive()||DRAFT_REV!==1||ls.get(seenKey('start')))return;const cs=DEFAULT_CFG.cultures.slice(0,3).map(c=>`<img src="${thumb(c)}" alt="">`).join('');
 const s=sheet('gst','เริ่มจากอะไรดี',`<h3>เริ่มจากอะไรดี</h3><button type="button" class="gso" data-s="copy"><span class="gsi">${cs}</span><b>เริ่มจากตัวอย่าง</b><small>8 Culture พร้อมคำถาม แก้ต่อได้</small></button><button type="button" class="gso" data-s="blank"><span class="gsi"><i></i><i></i><i></i></span><b>เริ่มจากศูนย์</b><small>ใส่ Culture ของบริษัทเองทั้งหมด</small></button>`);
 s.el.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{ls.set(seenKey('start'),1);s.close();if(b.dataset.s==='blank')blankDraft();else goTab('cultures')})}
