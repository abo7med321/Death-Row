// Death Row — Clean V3 (No audio/No transitions)
// Features: Animated bg, visitor counter, Leaflet maps (image/gta-map.jpg), external Accounts link,
// pages: Clothing / Goals / Blacklist, responsibilities, news/ads, social links,
// members quick add (name only, default role), instant show.

(() => {
  // Helpers
  const Q = (s, r=document) => r.querySelector(s);
  const QA = (s, r=document) => [...r.querySelectorAll(s)];
  const el = (t, p={}, ...ch) => { const e=document.createElement(t); Object.entries(p||{}).forEach(([k,v])=>{
    if(k==='class') e.className=v; else if(k==='dataset') Object.assign(e.dataset,v);
    else if(k.startsWith('on')&&typeof v==='function') e.addEventListener(k.slice(2),v);
    else if(k==='html') e.innerHTML=v; else e.setAttribute(k,v);
  }); ch.forEach(c=> c!=null && e.appendChild(typeof c==='string'?document.createTextNode(c):c)); return e; };

  // Load Leaflet
  function addCSS(h){return new Promise((res,rej)=>{const l=el('link',{rel:'stylesheet',href:h});l.onload=res;l.onerror=rej;document.head.appendChild(l);});}
  function addScript(s){return new Promise((res,rej)=>{const sc=el('script',{src:s});sc.onload=res;sc.onerror=rej;document.head.appendChild(sc);});}
  async function loadLeaflet(){ if(window.L) return; await addCSS('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'); await addScript('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'); }

  // Roles + Perms
  const ROLES = ["DeathRow Leader","DeathRow Co Leader","DeathRow Manger","Director of Exemption and Registration","DeathRow Supervisor","Army Responsible","Gang War Leader","Access Fighters","Spray Leader","Manufacturing team","DeathRow Gang","Ticket Manager","Delivery official","Death Row Army","Ticket Team","Fighter","Weed"];
  const rolePerms = (()=>{ const m={}; ROLES.forEach(r=> m[r]=new Set(['members.view']));
    const g=(r,...p)=>p.forEach(x=>m[r].add(x)), gm=(rs,...p)=>rs.forEach(r=>g(r,...p));
    const ADM=["DeathRow Leader","DeathRow Co Leader","DeathRow Manger"];
    gm(ADM,'admin.all','pages.admin.view','settings.manage','users.manage','members.manage','top.manage','meetings.manage','gangwar.manage','gangwar.view','sprays.manage','sprays.view','chat.delete','applications.view','blacklist.manage','clothes.manage','goals.manage','resp.manage','news.manage');
    g("Director of Exemption and Registration",'members.manage','blacklist.manage','resp.manage','news.manage');
    g("DeathRow Supervisor",'members.manage','meetings.manage','blacklist.manage','resp.manage','news.manage');
    g("Gang War Leader",'gangwar.manage','gangwar.view'); g("Spray Leader",'sprays.manage','sprays.view');
    g("Army Responsible",'gangwar.manage','gangwar.view'); g("Death Row Army",'gangwar.view'); g("Access Fighters",'gangwar.view'); g("Fighter",'gangwar.view');
    return m; })();

  // Storage / Data
  const DB_KEY='drData.v2', CUR_KEY='drCurrentUser.v2';
  const defaultData = () => ({
    settings:{
      gangName:'Death Row', theme:{primary:'#8a2be2'},
      logoUrl:'image/logo.png', bannerUrl:'image/banner.jpg', meetingCoverUrl:'image/meeting.jpg',
      mapEngine:'leaflet', mapUrl:'image/gta-map.jpg',
      publicIndex:true, publicApply:true, discordCount:0,
      social:{ accountsHub:'https://solo.to/drmt', tiktok:'https://www.tiktok.com/@d_row1?_t=ZS-8yxhxBbiBT6&_r=1', twitter:'https://x.com/d_roww1?s=21' },
      webhookURL:''
    },
    users:[{id:uid(),username:'admin',displayName:'Admin',pwhash:null,role:'DeathRow Leader',avatar:'image/logo.png',createdAt:Date.now()}],
    members:[{id:uid(),name:'Reaper',role:'DeathRow Gang',avatar:'https://i.pravatar.cc/150?img=12',joinedAt:Date.now()}],
    top:{weekly:[],monthly:[]},
    meetings:[],
    chat:{global:[], gangwar:[]},
    gangwar:{markers:[], participants:[], weapons:['Assault Rifle','SMG','Sniper','Shotgun','Pistol','Body Armor','Grenades'], tasks:[]},
    sprays:{areas:[]},
    applications:[],
    accounts:{members:[],streams:[]},
    blacklist:[], // {id,name,reason,ts,addedBy}
    clothes:{ official:[
      {part:'Undershirt', code:366, color:0},
      {part:'Pants', code:420, color:9},
      {part:'Vests', code:144, color:1}
    ], note:'مسموح بتغيير الـ Undershirt فقط' },
    goals:{ items:[], bank:0, image:'img/goal.png' }, // {id,title,amount,image}
    responsibilities:[], // {id,name,responsibility}
    news:{ private:[], ads:[] }, // private: للأعضاء / ads: عامة
    stats:{visits:0}
  });
  let db=null, currentUser=null;
  function uid(){ return 'id-'+Math.random().toString(36).slice(2)+Date.now().toString(36); }
  function saveDB(){ localStorage.setItem(DB_KEY, JSON.stringify(db)); }
  function loadDB(){ const s=localStorage.getItem(DB_KEY); db = s? JSON.parse(s): defaultData(); migrate(); }
  async function sha256(s){ const buf=await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join(''); }
  function loadCurrentUser(){ const s=localStorage.getItem(CUR_KEY); currentUser = s? JSON.parse(s): null; }
  function saveCurrentUser(u){ localStorage.setItem(CUR_KEY, JSON.stringify(u)); currentUser=u; }
  function isLogged(){ return !!currentUser; }
  function hasPerm(p){ if(!isLogged()) return false; if(rolePerms[currentUser.role]?.has('admin.all')) return true; return rolePerms[currentUser.role]?.has(p)||false; }

  async function ensureSeed(){ if(!db.users[0].pwhash){ db.users[0].pwhash=await sha256('admin123'); saveDB(); } }
  function migrate(){
    db.settings = db.settings || {};
    db.settings.mapUrl = db.settings.mapUrl || 'image/gta-map.jpg';
    db.settings.social = db.settings.social || {accountsHub:'https://solo.to/drmt'};
    db.blacklist = db.blacklist || [];
    db.clothes = db.clothes || {official:[], note:''};
    db.goals = db.goals || {items:[], bank:0, image:'img/goal.png'};
    db.responsibilities = db.responsibilities || [];
    db.news = db.news || {private:[], ads:[]};
    db.stats = db.stats || {visits:0};
  }

  // Theme
  function applyTheme(){
    document.documentElement.style.setProperty('--accent', db.settings.theme?.primary || '#8a2be2');
    document.documentElement.style.setProperty('--accent2','#b15cff');
    document.documentElement.style.setProperty('--logo-url', `url('${db.settings.logoUrl||'image/logo.png'}')`);
    document.documentElement.style.setProperty('--banner-url', `url('${db.settings.bannerUrl||'image/banner.jpg'}')`);
    document.documentElement.style.setProperty('--meeting-url', `url('${db.settings.meetingCoverUrl||'image/meeting.jpg'}')`);
  }

  // Navbar + footer + visitor badge
  function renderNavbar(active){
    const nav = el('div',{class:'nav'});
    const brand = el('a',{class:'brand',href:'index.html'},
      el('img',{class:'brand-logo',src:db.settings.logoUrl||'image/logo.png'}),
      el('div',{class:'brand-title'}, db.settings.gangName||'Death Row')
    );
    const menu = el('nav',{class:'menu'});
    const links = [
      {href:'index.html',text:'الرئيسية',page:'index',public:true},
      {href:'clothing.html',text:'Clothing',page:'clothing',public:true},
      {href:'goal.html',text:'Goals',page:'goal',public:true},
      {href:'blacklist.html',text:'Black List',page:'blacklist',public:true},
      {href:db.settings.social?.accountsHub||'https://solo.to/drmt',text:'Account',external:true,public:true},
      {href:'visitors.html',text:'الأعضاء',page:'visitors',need:'members.view'},
      {href:'gangwar.html',text:'Gang War',page:'gangwar',need:'gangwar.view'},
      {href:'spray.html',text:'Sprays',page:'spray',need:'sprays.view'},
      {href:'applay.html',text:'التقديم',page:'applay',public:true},
      {href:'admin.html',text:'Admin',page:'admin',need:'pages.admin.view'},
    ];
    links.forEach(l=>{
      const allow = l.public || (isLogged() && (l.need? hasPerm(l.need): true));
      if(!allow) return;
      const a = el('a',{href:l.href, class: active===l.page?'active':'', ...(l.external? {target:'_blank', rel:'noopener'}:{})}, l.text);
      menu.appendChild(a);
    });
    const user = el('div',{class:'userbox'});
    if (isLogged()){
      user.append(el('img',{src: currentUser.avatar||db.settings.logoUrl||'image/logo.png'}),
        el('div',{class:'chip'}, currentUser.displayName+' — '+currentUser.role),
        el('button',{class:'btn sm', onclick:()=> logout()}, 'خروج'));
    } else user.append(el('a',{href:'login.html',class:'btn sm'},'دخول'));
    nav.append(brand, menu, user);
    const bar = Q('#navbar'); if(bar){ bar.innerHTML=''; bar.appendChild(nav); }
    const foot = Q('#footer'); if(foot){ foot.innerHTML=''; foot.append(el('div',{class:'container'}, `© ${new Date().getFullYear()} — ${db.settings.gangName||'Death Row'}`)); }
    drawVisitorBadge();
  }
  function drawVisitorBadge(){
    let b = Q('#visitor-badge');
    if(!b){ b = el('div',{id:'visitor-badge',class:'visitor-badge'}); document.body.append(b); }
    b.textContent = `زوار الموقع: ${db.stats?.visits||0}`;
  }

  // Visitor counter (unique per browser)
  function trackVisitorOnce(){
    if(!localStorage.getItem('dr.visitorId')){
      localStorage.setItem('dr.visitorId', uid());
      db.stats = db.stats || {visits:0};
      db.stats.visits = (db.stats.visits||0)+1;
      saveDB();
    }
  }

  // Auth
  async function login(username, password){
    const u = db.users.find(x=>x.username.toLowerCase()===username.toLowerCase());
    if(!u) throw new Error('المستخدم غير موجود');
    const h = await sha256(password);
    if(h!==u.pwhash) throw new Error('كلمة المرور غير صحيحة');
    saveCurrentUser({id:u.id,username:u.username,displayName:u.displayName||u.username,role:u.role,avatar:u.avatar||db.settings.logoUrl||'',lastLogin:Date.now()});
  }
  function logout(){ localStorage.removeItem(CUR_KEY); currentUser=null; location.href='login.html'; }

  // Guards
  function pageGuard(page){
    if(page==='login') return true;
    if(page==='index' && db.settings.publicIndex) return true;
    if(page==='applay' && db.settings.publicApply){ renderNavbar(page); return true; }
    if(['blacklist','clothing','goal'].includes(page)){ renderNavbar(page); return true; } // عامة
    if(!isLogged()){ location.href='login.html'; return false; }
    const need = {admin:'pages.admin.view', visitors:'members.view', gangwar:'gangwar.view', spray:'sprays.view'}[page];
    if(need && !hasPerm(need)){
      renderNavbar(page);
      const root=Q('#page-root'); if(root) root.innerHTML = `<div class="card"><h2>🚫 ما عندك صلاحية</h2><a class="btn" href="index.html">الرجوع</a></div>`;
      return false;
    }
    return true;
  }

  // Pages
  function renderLogin(){
    const root = Q('#page-root'); root.innerHTML='';
    root.append(
      el('div',{class:'card'},
        el('h2',{class:'mono'},'تسجيل الدخول'),
        el('div',{class:'hr'}),
        el('div',{class:'row'},
          el('div',{class:'col'}, el('label',{},'اسم المستخدم'), el('input',{id:'lg-u',class:'input'})),
          el('div',{class:'col'}, el('label',{},'كلمة المرور'), el('input',{id:'lg-p',type:'password',class:'input'}))
        ),
        el('div',{style:'margin-top:10px'},
          el('button',{class:'btn primary', onclick:async()=>{ try{ await login(Q('#lg-u').value.trim(), Q('#lg-p').value.trim()); location.href='index.html'; }catch(e){ alert(e.message); } }},'دخول'),
          ' ',
          el('a',{href:'index.html',class:'btn'},'الرئيسية')
        ),
        el('div',{class:'note',style:'margin-top:8px'},)
      )
    );
  }

  function renderIndex(){
    renderNavbar('index');
    const root = Q('#page-root'); root.innerHTML='';
    root.append(
      el('div',{class:'hero-banner'},
        el('div',{class:'bg'}), el('div',{class:'glow'}),
        el('div',{class:'content'},
          el('img',{class:'hero-logo',src:db.settings.logoUrl||'image/logo.png'}),
          el('div',{}, el('h1',{class:'hero-title'}, `${db.settings.gangName||'Death Row'}💀`), el('div',{class:'hero-sub'}, 'بوابة العصابة الرسمية: أعضاء، حروب، سبراي، أهداف، بلاك ليست.')),
          el('div',{style:'margin-inline-start:auto; display:flex; gap:8px; flex-wrap:wrap;'},
            el('a',{href:'goal.html',class:'btn primary'},'الاهداف'),
            el('a',{href:'blacklist.html',class:'btn'},'Black List'),
            el('a',{href:db.settings.social?.accountsHub||'https://solo.to/drmt',class:'btn',target:'_blank'},'Accounts')
          )
        )
      )
    );

    // KPIs
    root.append(
      el('div',{class:'grid cols-3',style:'margin-top:16px'},
        el('div',{class:'card'}, el('h3',{},'أعضاء العصابة'), el('div',{class:'mono',style:'font-size:28px'}, String(db.members.length))),
        el('div',{class:'card'}, el('h3',{},'عدد الديسكورد'), el('div',{class:'mono',style:'font-size:28px'}, String(db.settings.discordCount||300))),
        el('div',{class:'card'}, el('h3',{},'الزوار'), el('div',{class:'mono',style:'font-size:28px'}, String(db.stats?.visits||0)))
      )
    );

    // Social links
    root.append(
      el('div',{class:'card',style:'margin-top:16px'},
        el('h3',{},'حساباتنا الرسمية'),
        el('div',{class:'chips',style:'margin-top:8px'},
          el('a',{href:db.settings.social?.tiktok,target:'_blank',class:'link-chip pf-TikTok'}, el('span',{class:'dot'}),'TikTok'),
          el('a',{href:db.settings.social?.twitter,target:'_blank',class:'link-chip pf-Twitter'}, el('span',{class:'dot'}),'Twitter/X'),
          el('a',{href:db.settings.social?.accountsHub,target:'_blank',class:'link-chip'}, el('span',{class:'dot'}),'Accounts Hub')
        )
      )
    );

    // Responsibilities & Private News (for logged users)
    if (isLogged()){
      const resp = db.responsibilities||[];
      if (resp.length){
        const g = el('div',{class:'card',style:'margin-top:16px'});
        g.append(el('h3',{},'المسؤوليات'), el('div',{class:'hr'}));
        const t=el('table',{class:'table'}); t.append(el('tr',{}, el('th','الاسم'), el('th','المسؤولية')));
        resp.forEach(r=> t.append(el('tr',{}, el('td',{},r.name), el('td',{},r.responsibility))));
        g.append(t); root.append(g);
      }
      const priv = db.news?.private||[];
      const nbox = el('div',{class:'card',style:'margin-top:16px'}); nbox.append(el('h3',{},'أخبار داخلية'));
      if (!priv.length) nbox.append(el('div',{class:'note'},'لا يوجد أخبار.'));
      else {
        const g=el('div',{class:'grid cols-3'});
        priv.forEach(n=> g.append(el('div',{class:'card'}, el('div',{class:'mono'}, n.title||''), el('div',{}, n.text||''))));
        nbox.append(g);
      }
      root.append(nbox);
    }

    // Public Ads
    const ads = db.news?.ads||[];
    const adsBox = el('div',{class:'card',style:'margin-top:16px'});
    adsBox.append(el('h3',{},'إعلانات عامة'));
    if(!ads.length) adsBox.append(el('div',{class:'note'},'لا يوجد إعلانات حالياً.'));
    else{
      const g = el('div',{class:'grid cols-3'});
      ads.forEach(a=> g.append(el('div',{class:'card'}, el('div',{class:'mono'}, a.title||''), el('div',{}, a.text||''), a.link? el('a',{href:a.link,target:'_blank',class:'btn sm',style:'margin-top:6px'},'فتح'): null)));
      adsBox.append(g);
    }
    root.append(adsBox);
  }

  function renderVisitors(){
    renderNavbar('visitors');
    const root=Q('#page-root'); root.innerHTML='';
    const listWrap = el('div',{});
    const topCard = el('div',{class:'card'}, el('h2',{class:'mono'},'الأعضاء'), el('div',{class:'hr'}));
    const search = el('input',{id:'mem-q',class:'input',placeholder:'ابحث بالاسم...'});
    topCard.append(el('div',{class:'row'}, search), el('div',{class:'hr'}));
    if (hasPerm('members.manage')){
      const addRow = el('div',{class:'row'},
        el('input',{id:'m-name',class:'input',placeholder:'اسم العضو'}),
        el('input',{id:'m-avatar',class:'input',placeholder:'الصورة (اختياري) https://...'}),
        el('button',{class:'btn primary', onclick:()=> {
          const name=Q('#m-name').value.trim(); if(!name) return alert('اكتب الاسم');
          const avatar=Q('#m-avatar').value.trim()||'https://i.pravatar.cc/150?u='+encodeURIComponent(name);
          db.members.push({id:uid(), name, role:'DeathRow Gang', avatar, joinedAt:Date.now()});
          saveDB(); renderList(); Q('#m-name').value=''; Q('#m-avatar').value='';
        }},'إضافة')
      );
      topCard.insertBefore(addRow, topCard.children[2]); // قبل الـ hr الثاني
    }
    topCard.append(listWrap);
    root.append(topCard);
    search.oninput = renderList; renderList();

    function renderList(){
      const q=search.value.trim().toLowerCase();
      const members = db.members.filter(m=>!q || m.name.toLowerCase().includes(q));
      listWrap.innerHTML='';
      if(!members.length){ listWrap.append(el('div',{class:'note'},'لا يوجد نتائج')); return; }
      const t=el('table',{class:'table'}); t.append(el('tr',{}, el('th',''), el('th','الاسم'), el('th','الرتبة'), el('th','')));
      members.forEach(m=> t.append(el('tr',{},
        el('td',{}, el('img',{src:m.avatar, style:'width:36px;height:36px;border-radius:10px;object-fit:cover'})),
        el('td',{}, m.name),
        el('td',{}, el('span',{class:'badge'}, m.role || '')),
        el('td',{}, hasPerm('members.manage')? el('div',{class:'row'},
          el('button',{class:'btn sm', onclick:()=> editMember(m)},'تعديل'),
          el('button',{class:'btn sm bad', onclick:()=>{ if(!confirm('حذف العضو؟'))return; db.members=db.members.filter(x=>x.id!==m.id); saveDB(); renderList(); }},'حذف')
        ): '')
      )));
      listWrap.append(t);
    }
    function editMember(m){
      const box = el('div',{class:'card'},
        el('h3',{},'تعديل: '+m.name),
        el('div',{class:'row'},
          el('input',{id:'em-name',class:'input',value:m.name}),
          el('select',{id:'em-role',class:'input'}, ...ROLES.map(r=>{ const o=el('option',{value:r},r); if(r===(m.role||'')) o.selected=true; return o; })),
          el('input',{id:'em-avatar',class:'input',value:m.avatar})
        ),
        el('div',{style:'margin-top:8px'}, el('button',{class:'btn primary',onclick:()=>{ m.name=Q('#em-name').value.trim()||m.name; m.role=Q('#em-role').value; m.avatar=Q('#em-avatar').value.trim()||m.avatar; saveDB(); renderVisitors(); }},'حفظ'))
      );
      root.prepend(box);
    }
  }

  // Blacklist (public)
  function renderBlacklist(){
    renderNavbar('blacklist');
    const root=Q('#page-root'); root.innerHTML='';
    const list=el('div',{});
    const card=el('div',{class:'card'},
      el('h2',{class:'mono'},'Black List — القائمة السوداء'),
      el('div',{class:'note'},'تُعرض علناً: الاسم + السبب.'),
      list
    );
    root.append(card);
    if (hasPerm('blacklist.manage')){
      const adder=el('div',{class:'card',style:'margin-top:12px'},
        el('h3',{},'إضافة إلى البلاك ليست'),
        el('div',{class:'row'},
          el('input',{id:'bl-name',class:'input',placeholder:'الاسم'}),
          el('input',{id:'bl-reason',class:'input',placeholder:'السبب'}),
          el('button',{class:'btn primary',onclick:()=>{ const name=Q('#bl-name').value.trim(); const reason=Q('#bl-reason').value.trim(); if(!name||!reason) return alert('أكمل البيانات'); db.blacklist.push({id:uid(),name,reason,ts:Date.now(),addedBy:currentUser?.displayName||'admin'}); saveDB(); render(); Q('#bl-name').value=''; Q('#bl-reason').value=''; }},'إضافة')
        )
      );
      root.append(adder);
    }
    render();
    function render(){
      list.innerHTML='';
      if(!db.blacklist.length){ list.append(el('div',{class:'note'},'لا يوجد أسماء.')); return; }
      const t=el('table',{class:'table'}); t.append(el('tr',{}, el('th','الاسم'), el('th','السبب'), el('th','')));
      db.blacklist.forEach(b=> t.append(el('tr',{},
        el('td',{}, b.name),
        el('td',{}, b.reason),
        el('td',{}, hasPerm('blacklist.manage')? el('button',{class:'btn sm bad',onclick:()=>{ if(!confirm('حذف؟'))return; db.blacklist=db.blacklist.filter(x=>x.id!==b.id); saveDB(); render(); }},'حذف'): '')
      )));
      list.append(t);
    }
  }

  // Clothing (public)
  function renderClothing(){
    renderNavbar('clothing');
    const root=Q('#page-root'); root.innerHTML='';
    const box=el('div',{class:'card'},
      el('h2',{class:'mono'},'Clothing — اللبس الرسمي'),
      el('div',{class:'note'},'الالتزام باللبس الرسمي؛ مسموح تغيير الـ Undershirt فقط.'),
      el('div',{class:'hr'}),
      el('div',{}, '# اللبس الرسمي على العموم الالتزام به'),
      el('div',{style:'margin-top:8px'}, ...db.clothes.official.map(c=> el('div',{}, `# ${c.part} : ${c.code} | Color ${c.color}`)))
    );
    root.append(box);
    if (hasPerm('clothes.manage')){
      const add=el('div',{class:'card',style:'margin-top:12px'},
        el('h3',{},'إضافة/تعديل عنصر'),
        el('div',{class:'row'},
          el('input',{id:'cl-part',class:'input',placeholder:'Part (مثال: Mask)'}),
          el('input',{id:'cl-code',class:'input',placeholder:'Code رقم'}),
          el('input',{id:'cl-color',class:'input',placeholder:'Color رقم'}),
          el('button',{class:'btn primary',onclick:()=>{ const part=Q('#cl-part').value.trim(); const code=parseInt(Q('#cl-code').value,10); const color=parseInt(Q('#cl-color').value,10); if(!part||isNaN(code)||isNaN(color)) return alert('أكمل البيانات'); db.clothes.official.push({part,code,color}); saveDB(); renderClothing(); }},'حفظ')
        ),
        el('div',{class:'note',style:'margin-top:6px'}, db.clothes.note || 'مسموح بتغيير الـ Undershirt فقط')
      );
      root.append(add);
    }
  }

  // Goals (public) + Bank (admin only write)
  function renderGoal(){
    renderNavbar('goal');
    const root=Q('#page-root'); root.innerHTML='';
    const list = el('div',{class:'grid cols-3'});
    const head = el('div',{class:'card'},
      el('h2',{class:'mono'},'Goals — أهداف العصابة'),
      el('div',{class:'note'},'العرض عام، الحذف/الإضافة للأدمن فقط.'),
      el('div',{style:'margin-top:8px'}, el('span',{},'بنك العصابة: '), el('span',{class:'mono'}, String(db.goals.bank||0)))
    );
    root.append(head, el('div',{class:'hr'}), el('div',{class:'card'}, list));

    function render(){
      list.innerHTML='';
      if(!db.goals.items.length){ list.append(el('div',{class:'note'},'لا توجد أهداف حالياً.')); return; }
      db.goals.items.forEach(g=>{
        list.append(
          el('div',{class:'card'},
            el('img',{src:g.image||db.goals.image, style:'width:100%;border-radius:10px;object-fit:cover;aspect-ratio:16/9'}),
            el('div',{class:'mono',style:'margin-top:6px'}, g.title||''),
            el('div',{}, 'القيمة: ', String(g.amount||0)),
            hasPerm('goals.manage')? el('button',{class:'btn sm bad',style:'margin-top:6px',onclick:()=>{ if(!confirm('حذف الهدف؟'))return; db.goals.items=db.goals.items.filter(x=>x.id!==g.id); saveDB(); render(); }},'حذف'): null
          )
        );
      });
    }
    render();

    if (hasPerm('goals.manage')){
      const adminBox = el('div',{class:'card',style:'margin-top:12px'},
        el('h3',{},'إدارة الأهداف/البنك'),
        el('div',{class:'row'},
          el('input',{id:'gl-title',class:'input',placeholder:'عنوان الهدف'}),
          el('input',{id:'gl-amount',class:'input',placeholder:'القيمة رقم'}),
          el('input',{id:'gl-image',class:'input',placeholder:'رابط صورة (اختياري)، الافتراضي img/goal.png'})
        ),
        el('div',{style:'margin-top:8px'}, el('button',{class:'btn primary',onclick:()=>{ const title=Q('#gl-title').value.trim(); const amount=parseInt(Q('#gl-amount').value,10); const image=(Q('#gl-image').value.trim()||db.goals.image); if(!title||isNaN(amount)) return alert('أكمل البيانات'); db.goals.items.push({id:uid(), title, amount, image}); saveDB(); Q('#gl-title').value=''; Q('#gl-amount').value=''; Q('#gl-image').value=''; render(); }},'إضافة هدف')),
        el('div',{class:'hr'}),
        el('div',{class:'row'},
          el('input',{id:'gl-bank',class:'input',placeholder:'تعديل بنك العصابة', value:String(db.goals.bank||0)}),
          el('button',{class:'btn',onclick:()=>{ const v=parseInt(Q('#gl-bank').value,10); if(isNaN(v)) return alert('رقم غير صحيح'); db.goals.bank=v; saveDB(); renderGoal(); }},'حفظ البنك')
        )
      );
      root.append(adminBox);
    }
  }

  // GangWar (Leaflet only)
  function renderGangWar(){
    renderNavbar('gangwar');
    const root=Q('#page-root'); root.innerHTML='';
    const left=el('div',{class:'card',style:'min-width:280px;'}), right=el('div',{class:'card',style:'flex:1;'});
    root.append(el('div',{class:'row'}, left, right));

    left.append(
      el('h3',{},'التحكم'),
      el('label',{},'نوع العلامة'),
      (()=>{const s=el('select',{id:'gw-type',class:'input'}); ['ITEM','TEAM','ENEMY'].forEach(t=> s.append(el('option',{value:t},t))); return s;})(),
      el('label',{},'عنوان (اختياري)'), el('input',{id:'gw-label',class:'input'}),
      el('div',{class:'note',style:'margin-top:6px'},'انقر على الخريطة لإضافة علامة. Shift+Click يحذف.')
    );
    const mapWrap=el('div',{class:'map-wrap'}); right.append(el('h3',{},'الخريطة'), mapWrap);
    (async()=>{
      await loadLeaflet();
      const mapDiv=el('div',{class:'leaflet-map',id:'gw-map'}); mapWrap.append(mapDiv);
      const bounds=[[0,0],[100,100]];
      const map=L.map(mapDiv,{crs:L.CRS.Simple,minZoom:-1,maxZoom:4,zoomSnap:.25,attributionControl:false});
      L.imageOverlay(db.settings.mapUrl||'image/gta-map.jpg', bounds).addTo(map);
      map.fitBounds(bounds); map.setMaxBounds(bounds);
      let group=L.layerGroup().addTo(map);
      map.on('click',(e)=>{ if(!hasPerm('gangwar.manage')) return; if(e.originalEvent.shiftKey) return;
        db.gangwar.markers.push({id:uid(), xPerc:e.latlng.lng, yPerc:e.latlng.lat, type:Q('#gw-type').value, label:Q('#gw-label').value.trim()});
        saveDB(); draw(); });
      draw();
      function draw(){ group.clearLayers(); db.gangwar.markers.forEach(m=>{ const html=`<div class="marker ${m.type} ${hasPerm('gangwar.manage')?'can-delete':''}"><span class="x">✖</span>${m.label||m.type}</div>`; const ic=L.divIcon({className:'',html}); const mk=L.marker([m.yPerc,m.xPerc],{icon:ic,interactive:true}); mk.on('click',(ev)=>{ const oe=ev.originalEvent; if(oe.shiftKey || oe.target.closest('.x')){ if(!hasPerm('gangwar.manage'))return; db.gangwar.markers=db.gangwar.markers.filter(x=>x.id!==m.id); saveDB(); draw(); } }); group.addLayer(mk); }); }
    })();
  }

  function renderSpray(){
    renderNavbar('spray');
    const root=Q('#page-root'); root.innerHTML='';
    const left=el('div',{class:'card',style:'min-width:280px;'}), right=el('div',{class:'card',style:'flex:1;'});
    root.append(el('div',{class:'row'}, left, right));
    left.append(
      el('h3',{},'المناطق (Sprays)'),
      el('div',{class:'row'},
        el('input',{id:'sp-name',class:'input',placeholder:'اسم المنطقة'}),
        el('input',{id:'sp-color',class:'input',type:'color',value:'#8a2be2'})
      ),
      el('div',{class:'row',style:'margin-top:8px'},
        el('button',{class:'btn sm',onclick:startPolygon},'ابدأ رسم'),
        el('button',{class:'btn sm good',onclick:finishPolygon},'إنهاء'),
        el('button',{class:'btn sm bad',onclick:cancelPolygon},'إلغاء')
      )
    );
    const mapWrap=el('div',{class:'map-wrap'}); right.append(el('h3',{},'الخريطة'), mapWrap);
    let map,polyGroup,drawing=null;
    (async()=>{ await loadLeaflet(); const div=el('div',{class:'leaflet-map',id:'sp-map'}); mapWrap.append(div);
      const bounds=[[0,0],[100,100]]; map=L.map(div,{crs:L.CRS.Simple,minZoom:-1,maxZoom:4,zoomSnap:.25,attributionControl:false});
      L.imageOverlay(db.settings.mapUrl||'image/gta-map.jpg',bounds).addTo(map); map.fitBounds(bounds); map.setMaxBounds(bounds); polyGroup=L.layerGroup().addTo(map);
      map.on('click',(e)=>{ if(!hasPerm('sprays.manage')) return; if(!drawing) return; drawing.points.push({xPerc:e.latlng.lng, yPerc:e.latlng.lat}); draw(); });
      draw(); })();
    function draw(){ if(!polyGroup) return; polyGroup.clearLayers(); db.sprays.areas.forEach(a=>{ const ll=a.points.map(p=>[p.yPerc,p.xPerc]); const poly=L.polygon(ll,{color:a.color,weight:2,fillColor:a.color,fillOpacity:.25}); polyGroup.addLayer(poly); }); if(drawing&&drawing.points.length){ const ll=drawing.points.map(p=>[p.yPerc,p.xPerc]); const poly=L.polygon(ll,{color:drawing.color,weight:2,fillColor:drawing.color,fillOpacity:.25}); polyGroup.addLayer(poly); } }
    function startPolygon(){ if(!hasPerm('sprays.manage')) return alert('ما عندك صلاحية'); const name=Q('#sp-name').value.trim()||`منطقة ${db.sprays.areas.length+1}`; const color=Q('#sp-color').value||'#8a2be2'; drawing={name,color,points:[]}; draw(); }
    function finishPolygon(){ if(!drawing||drawing.points.length<3) return alert('أضف 3 نقاط على الأقل'); db.sprays.areas.push({id:uid(), name:drawing.name, color:drawing.color, points:drawing.points, owner:'Death Row', createdAt:Date.now()}); drawing=null; saveDB(); draw(); }
    function cancelPolygon(){ drawing=null; draw(); }
  }

function renderApplay(){
  renderNavbar('applay');
  const root=Q('#page-root'); root.innerHTML='';
  root.append(
    el('div',{class:'card'},
      el('h2',{class:'mono'},'التقديم للانضمام'),
      el('div',{class:'row'},
        el('input',{id:'ap-name',class:'input',placeholder:'اسمك'}),
        el('input',{id:'ap-age',class:'input',type:'number',min:'16',placeholder:'العمر 16+'})
      ),
      el('textarea',{id:'ap-exp',class:'input',placeholder:'خبراتك'}),
      el('textarea',{id:'ap-gear',class:'input',placeholder:'معداتك'}),
      el('input',{id:'ap-availability',class:'input',placeholder:'الأوقات المتاحة'}),
      el('textarea',{id:'ap-reason',class:'input',placeholder:'سبب الانضمام'}),
      el('input',{id:'ap-discord',class:'input',placeholder:'يوزر ديسكورد'}),
      el('div',{style:'margin-top:8px'}, el('button',{class:'btn primary',onclick:submit},'إرسال'))
    )
  );

  async function submit(){
    const name=Q('#ap-name').value.trim(); 
    const age=parseInt(Q('#ap-age').value,10); 
    const discord=Q('#ap-discord').value.trim();

    if(!name||!age||age<16||!discord) 
      return alert('أكمل الاسم/العمر (16+)/الديسكورد');

    // تجهيز الـ Embed
    const embed = {
      username: "Death Row Applay",
      embeds: [{
        title: "New Applay",
        color: 0x9b59b6, // بنفسجي
        fields: [
          { name: "الاسم", value: name, inline: true },
          { name: "العمر", value: age.toString(), inline: true },
          { name: "ديسكورد", value: discord, inline: false },
          { name: "الخبرة", value: Q('#ap-exp').value.trim() || "لا يوجد", inline: false },
          { name: "العتاد", value: Q('#ap-gear').value.trim() || "غير مذكور", inline: false },
          { name: "الأوقات المتاحة", value: Q('#ap-availability').value.trim() || "غير مذكور", inline: false },
          { name: "سبب الانضمام", value: Q('#ap-reason').value.trim() || "غير مذكور", inline: false }
        ],
        footer: {
          text: "🕒 أُرسل في",
        },
        timestamp: new Date()
      }]
    };

    try {
      await fetch("https://discord.com/api/webhooks/1406750617027739698/PGmHM86wBZWoIpg-pEq1fjUwwIc9WhvA3uT0cfOKVCxqQentRLJL5iIVXvMDMzFUNPNk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(embed)
      });
      alert('تم الإرسال!');
      location.href='index.html';
    } catch (err) {
      console.error(err);
      alert('صار خطأ أثناء الإرسال');
    }
  }
}


  // Admin
  function renderAdmin(){
    renderNavbar('admin');
    const root=Q('#page-root'); root.innerHTML='';
    if(!hasPerm('pages.admin.view')){ root.innerHTML='<div class="card"><h2>🚫 ما عندك صلاحية</h2></div>'; return; }
    const tabs=[
      {id:'users',name:'المستخدمون'},
      {id:'members',name:'الأعضاء'},
      {id:'blacklist',name:'Black List'},
      {id:'clothes',name:'Clothing'},
      {id:'goals',name:'Goals/Bank'},
      {id:'resp',name:'المسؤوليات'},
      {id:'news',name:'News & Ads'},
      {id:'settings',name:'الإعدادات'},
      {id:'backup',name:'النسخ الاحتياطي'}
    ];
    const bar=el('div',{class:'row',style:'gap:8px;flex-wrap:wrap'}, ...tabs.map(t=> el('button',{class:'btn sm',onclick:()=> showTab(t.id)}, t.name)));
    const content=el('div',{}); root.append(el('div',{class:'card'}, el('h2',{class:'mono'},'لوحة التحكم'), el('div',{class:'hr'}), bar, el('div',{class:'hr'}), content)); showTab('members');

    function showTab(id){
      content.innerHTML='';
      if(id==='users') return tabUsers();
      if(id==='members') return tabMembers();
      if(id==='blacklist') return tabBlacklist();
      if(id==='clothes') return tabClothes();
      if(id==='goals') return tabGoals();
      if(id==='resp') return tabResp();
      if(id==='news') return tabNews();
      if(id==='settings') return tabSettings();
      if(id==='backup') return tabBackup();
    }

    function tabUsers(){
      if(!hasPerm('users.manage')){ content.append(el('div',{class:'note'},'لا صلاحية')); return; }
      content.append(
        el('h3',{},'إضافة/تعديل مستخدم'),
        el('div',{class:'row'},
          el('input',{id:'u-display',class:'input',placeholder:'الاسم الظاهر'}),
          el('input',{id:'u-username',class:'input',placeholder:'username'}),
          el('input',{id:'u-pass',class:'input',type:'password',placeholder:'كلمة مرور'}),
          (()=>{const s=el('select',{id:'u-role',class:'input'}); ROLES.forEach(r=> s.append(el('option',{value:r},r))); return s;})(),
          el('input',{id:'u-avatar',class:'input',placeholder:'الصورة (اختياري) https://...'}),
          el('button',{class:'btn primary',onclick:save},'حفظ')
        ),
        el('div',{class:'hr'}),
        el('div',{id:'ulist'})
      );
      renderList();
      async function save(){
        const username=Q('#u-username').value.trim(); if(!username) return alert('username مطلوب');
        const pass=Q('#u-pass').value; const display=Q('#u-display').value.trim()||username; const role=Q('#u-role').value; const avatar=Q('#u-avatar').value.trim()||db.settings.logoUrl;
        let u=db.users.find(x=>x.username.toLowerCase()===username.toLowerCase());
        if(!u){ u={id:uid(),username,displayName:display,role,avatar,pwhash:null,createdAt:Date.now()}; db.users.push(u); }
        else{ u.displayName=display; u.role=role; u.avatar=avatar; }
        if(pass) u.pwhash=await sha256(pass); saveDB(); renderList(); alert('تم');
      }
      function renderList(){
        const wrap=Q('#ulist'); wrap.innerHTML='';
        const t=el('table',{class:'table'}); t.append(el('tr',{}, el('th',''), el('th','المستخدم'), el('th','الدور'), el('th','')));
        db.users.forEach(u=> t.append(el('tr',{},
          el('td',{}, el('img',{src:u.avatar,style:'width:32px;height:32px;border-radius:50%'})),
          el('td',{}, u.displayName, el('div',{class:'note'}, u.username)),
          el('td',{}, el('span',{class:'badge'},u.role)),
          el('td',{}, el('button',{class:'btn sm bad',onclick:()=>{ if(!confirm('حذف؟'))return; db.users=db.users.filter(x=>x.id!==u.id); saveDB(); renderList(); }},'حذف'))
        )));
        wrap.append(t);
      }
    }

    function tabMembers(){
      if(!hasPerm('members.manage')){ content.append(el('div',{class:'note'},'لا صلاحية')); return; }
      content.append(
        el('h3',{},'إضافة عضو سريع (الرتبة افتراضي: DeathRow Gang)'),
        el('div',{class:'row'},
          el('input',{id:'am-name',class:'input',placeholder:'الاسم'}),
          el('input',{id:'am-avatar',class:'input',placeholder:'الصورة (اختياري) https://...'}),
          el('button',{class:'btn primary',onclick:()=>{ const name=Q('#am-name').value.trim(); if(!name) return alert('الاسم'); const avatar=Q('#am-avatar').value.trim()||'https://i.pravatar.cc/150?u='+encodeURIComponent(name); db.members.push({id:uid(),name,role:'DeathRow Gang',avatar,joinedAt:Date.now()}); saveDB(); renderList(); Q('#am-name').value=''; Q('#am-avatar').value=''; }},'إضافة')
        ),
        el('div',{class:'hr'}), el('div',{id:'mlist'})
      ); renderList();
      function renderList(){
        const wrap=Q('#mlist'); wrap.innerHTML='';
        const t=el('table',{class:'table'}); t.append(el('tr',{}, el('th',''), el('th','الاسم'), el('th','الرتبة'), el('th','')));
        db.members.forEach(m=> t.append(el('tr',{},
          el('td',{}, el('img',{src:m.avatar,style:'width:36px;height:36px;border-radius:10px;object-fit:cover'})),
          el('td',{}, m.name),
          el('td',{}, el('span',{class:'badge'},m.role||'')),
          el('td',{}, el('div',{class:'row'},
            el('button',{class:'btn sm',onclick:()=> edit(m)},'تعديل'),
            el('button',{class:'btn sm bad',onclick:()=>{ if(!confirm('حذف؟'))return; db.members=db.members.filter(x=>x.id!==m.id); saveDB(); renderList(); }},'حذف')
          ))
        ))); wrap.append(t);
      }
      function edit(m){
        const box=el('div',{class:'card'}, el('h3',{},'تعديل: '+m.name),
          el('div',{class:'row'},
            el('input',{id:'em-name',class:'input',value:m.name}),
            (()=>{const s=el('select',{id:'em-role',class:'input'}); ROLES.forEach(r=>{ const o=el('option',{value:r},r); if(r===(m.role||'')) o.selected=true; s.append(o); }); return s;})(),
            el('input',{id:'em-avatar',class:'input',value:m.avatar})
          ),
          el('div',{style:'margin-top:8px'}, el('button',{class:'btn primary',onclick:()=>{ m.name=Q('#em-name').value.trim()||m.name; m.role=Q('#em-role').value; m.avatar=Q('#em-avatar').value.trim()||m.avatar; saveDB(); tabMembers(); }},'حفظ'))
        ); content.prepend(box);
      }
    }

    function tabBlacklist(){
      if(!hasPerm('blacklist.manage')){ content.append(el('div',{class:'note'},'لا صلاحية')); return; }
      content.append(
        el('h3',{},'إدارة Black List'),
        el('div',{class:'row'},
          el('input',{id:'bl-name',class:'input',placeholder:'الاسم'}),
          el('input',{id:'bl-reason',class:'input',placeholder:'السبب'}),
          el('button',{class:'btn primary',onclick:()=>{ const n=Q('#bl-name').value.trim(); const r=Q('#bl-reason').value.trim(); if(!n||!r) return alert('أكمل'); db.blacklist.push({id:uid(),name:n,reason:r,ts:Date.now(),addedBy:currentUser.displayName}); saveDB(); tabBlacklist(); }},'إضافة')
        ),
        el('div',{class:'hr'}), renderList()
      );
      function renderList(){
        const wrap=el('div',{}); if(!db.blacklist.length) wrap.append(el('div',{class:'note'},'فارغة.'));
        else{ const t=el('table',{class:'table'}); t.append(el('tr',{}, el('th','الاسم'), el('th','السبب'), el('th',''))); db.blacklist.forEach(b=> t.append(el('tr',{}, el('td',{},b.name), el('td',{},b.reason), el('td',{}, el('button',{class:'btn sm bad',onclick:()=>{ db.blacklist=db.blacklist.filter(x=>x.id!==b.id); saveDB(); tabBlacklist(); }},'حذف'))))); wrap.append(t); }
        return wrap;
      }
    }

    function tabClothes(){
      if(!hasPerm('clothes.manage')){ content.append(el('div',{class:'note'},'لا صلاحية')); return; }
      content.append(el('h3',{},'اللبس الرسمي'), el('div',{class:'note'}, db.clothes.note||''), el('div',{class:'hr'}));
      const list=el('div',{}); render(); content.append(list, el('div',{class:'hr'}),
        el('div',{class:'row'},
          el('input',{id:'cl-part',class:'input',placeholder:'Part'}),
          el('input',{id:'cl-code',class:'input',placeholder:'Code'}),
          el('input',{id:'cl-color',class:'input',placeholder:'Color'}),
          el('button',{class:'btn primary',onclick:()=>{ const p=Q('#cl-part').value.trim(), c=parseInt(Q('#cl-code').value,10), col=parseInt(Q('#cl-color').value,10); if(!p||isNaN(c)||isNaN(col)) return alert('أكمل'); db.clothes.official.push({part:p,code:c,color:col}); saveDB(); tabClothes(); }},'إضافة')
        )
      );
      function render(){
        list.innerHTML='';
        if(!db.clothes.official.length) list.append(el('div',{class:'note'},'لا يوجد عناصر.'));
        else list.append(...db.clothes.official.map(c=> el('div',{class:'card'}, `${c.part}: ${c.code} | Color ${c.color}`)));
      }
    }

    function tabGoals(){
      if(!hasPerm('goals.manage')){ content.append(el('div',{class:'note'},'لا صلاحية')); return; }
      content.append(el('h3',{},'الأهداف/البنك'), el('div',{class:'note'},`البنك الحالي: ${db.goals.bank||0}`), el('div',{class:'hr'}),
        el('div',{class:'row'},
          el('input',{id:'g-title',class:'input',placeholder:'عنوان'}),
          el('input',{id:'g-amount',class:'input',placeholder:'قيمة'}),
          el('input',{id:'g-image',class:'input',placeholder:'صورة (افتراضي img/goal.png)'}),
          el('button',{class:'btn primary',onclick:()=>{ const t=Q('#g-title').value.trim(); const a=parseInt(Q('#g-amount').value,10); const img=Q('#g-image').value.trim()||db.goals.image; if(!t||isNaN(a)) return alert('أكمل'); db.goals.items.push({id:uid(),title:t,amount:a,image:img}); saveDB(); tabGoals(); }},'إضافة')
        ),
        el('div',{class:'row',style:'margin-top:8px'},
          el('input',{id:'g-bank',class:'input',placeholder:'تعديل البنك',value:String(db.goals.bank||0)}),
          el('button',{class:'btn',onclick:()=>{ const v=parseInt(Q('#g-bank').value,10); if(isNaN(v)) return alert('رقم'); db.goals.bank=v; saveDB(); tabGoals(); }},'حفظ')
        ),
        el('div',{class:'hr'}), renderList()
      );
      function renderList(){
        const wrap=el('div',{}); if(!db.goals.items.length) wrap.append(el('div',{class:'note'},'لا يوجد أهداف.'));
        else { const t=el('table',{class:'table'}); t.append(el('tr',{}, el('th',''), el('th','الهدف'), el('th','القيمة'), el('th',''))); db.goals.items.forEach(g=> t.append(el('tr',{}, el('td',{}, el('img',{src:g.image||db.goals.image,style:'width:64px;height:36px;object-fit:cover;border-radius:6px'})), el('td',{}, g.title), el('td',{}, String(g.amount)), el('td',{}, el('button',{class:'btn sm bad',onclick:()=>{ db.goals.items=db.goals.items.filter(x=>x.id!==g.id); saveDB(); tabGoals(); }},'حذف'))))); wrap.append(t); }
        return wrap;
      }
    }

    function tabResp(){
      if(!hasPerm('resp.manage')){ content.append(el('div',{class:'note'},'لا صلاحية')); return; }
      content.append(el('h3',{},'المسؤوليات'), el('div',{class:'row'},
        el('input',{id:'rs-name',class:'input',placeholder:'الاسم'}),
        el('input',{id:'rs-resp',class:'input',placeholder:'المسؤولية'}),
        el('button',{class:'btn primary',onclick:()=>{ const n=Q('#rs-name').value.trim(); const r=Q('#rs-resp').value.trim(); if(!n||!r) return alert('أكمل'); db.responsibilities.push({id:uid(),name:n,responsibility:r}); saveDB(); tabResp(); }},'إضافة')
      ), el('div',{class:'hr'}), renderList());
      function renderList(){
        const wrap=el('div',{}); if(!db.responsibilities.length) wrap.append(el('div',{class:'note'},'لا يوجد.'));
        else { const t=el('table',{class:'table'}); t.append(el('tr',{}, el('th','الاسم'), el('th','المسؤولية'), el('th',''))); db.responsibilities.forEach(r=> t.append(el('tr',{}, el('td',{},r.name), el('td',{},r.responsibility), el('td',{}, el('button',{class:'btn sm bad',onclick:()=>{ db.responsibilities=db.responsibilities.filter(x=>x.id!==r.id); saveDB(); tabResp(); }},'حذف'))))); wrap.append(t); }
        return wrap;
      }
    }

    function tabNews(){
      if(!hasPerm('news.manage')){ content.append(el('div',{class:'note'},'لا صلاحية')); return; }
      content.append(
        el('h3',{},'Private News (للأعضاء فقط)'),
        el('div',{class:'row'}, el('input',{id:'nw-title',class:'input',placeholder:'عنوان'}), el('input',{id:'nw-text',class:'input',placeholder:'نص'}), el('button',{class:'btn',onclick:()=>{ const t=Q('#nw-title').value.trim(); const x=Q('#nw-text').value.trim(); if(!t||!x) return alert('أكمل'); db.news.private.push({id:uid(),title:t,text:x,ts:Date.now()}); saveDB(); tabNews(); }},'إضافة')),
        el('div',{class:'hr'}),
        renderList('private'),
        el('div',{class:'hr'}),
        el('h3',{},'Public Ads (تظهر للجميع)'),
        el('div',{class:'row'}, el('input',{id:'ad-title',class:'input',placeholder:'عنوان'}), el('input',{id:'ad-text',class:'input',placeholder:'نص'}), el('input',{id:'ad-link',class:'input',placeholder:'رابط (اختياري)'}), el('button',{class:'btn',onclick:()=>{ const t=Q('#ad-title').value.trim(); const x=Q('#ad-text').value.trim(); const l=Q('#ad-link').value.trim(); if(!t||!x) return alert('أكمل'); db.news.ads.push({id:uid(),title:t,text:x,link:l,ts:Date.now()}); saveDB(); tabNews(); }},'إضافة')),
        el('div',{class:'hr'}),
        renderList('ads')
      );
      function renderList(type){
        const arr=db.news[type]||[]; const wrap=el('div',{}); if(!arr.length) wrap.append(el('div',{class:'note'},'فارغ.'));
        else{ const t=el('table',{class:'table'}); t.append(el('tr',{}, el('th','العنوان'), el('th','النص'), el('th',''))); arr.forEach(n=> t.append(el('tr',{}, el('td',{},n.title), el('td',{},n.text), el('td',{}, el('button',{class:'btn sm bad',onclick:()=>{ db.news[type]=db.news[type].filter(x=>x.id!==n.id); saveDB(); tabNews(); }},'حذف'))))); wrap.append(t); }
        return wrap;
      }
    }

    function tabSettings(){
      if(!hasPerm('settings.manage')){ content.append(el('div',{class:'note'},'لا صلاحية')); return; }
      content.append(
        el('h3',{},'الإعدادات'),
        el('div',{class:'row'},
          el('input',{id:'st-name',class:'input',placeholder:'اسم العصابة',value:db.settings.gangName||''}),
          el('input',{id:'st-color',class:'input',type:'color',value:db.settings.theme?.primary||'#8a2be2'})
        ),
        el('div',{class:'row'},
          el('input',{id:'st-logo',class:'input',placeholder:'شعار',value:db.settings.logoUrl||''}),
          el('input',{id:'st-banner',class:'input',placeholder:'بنر',value:db.settings.bannerUrl||''}),
          el('input',{id:'st-meet',class:'input',placeholder:'صورة الاجتماعات',value:db.settings.meetingCoverUrl||''})
        ),
        el('div',{class:'row'},
          el('input',{id:'st-map',class:'input',placeholder:'صورة خريطة GTA',value:db.settings.mapUrl||''})
        ),
        el('div',{class:'row'},
          el('input',{id:'st-acc',class:'input',placeholder:'Accounts Hub',value:db.settings.social?.accountsHub||''}),
          el('input',{id:'st-tt',class:'input',placeholder:'TikTok',value:db.settings.social?.tiktok||''}),
          el('input',{id:'st-tw',class:'input',placeholder:'Twitter/X',value:db.settings.social?.twitter||''})
        ),
        el('div',{style:'margin-top:8px'}, el('button',{class:'btn primary',onclick:()=>{ 
          db.settings.gangName=Q('#st-name').value.trim()||'Death Row';
          db.settings.theme.primary=Q('#st-color').value||'#8a2be2';
          db.settings.logoUrl=Q('#st-logo').value.trim()||'image/logo.png';
          db.settings.bannerUrl=Q('#st-banner').value.trim()||'image/banner.jpg';
          db.settings.meetingCoverUrl=Q('#st-meet').value.trim()||'image/meeting.jpg';
          db.settings.mapUrl=Q('#st-map').value.trim()||'image/gta-map.jpg';
          db.settings.social={accountsHub:Q('#st-acc').value.trim()||'https://solo.to/drmt', tiktok:Q('#st-tt').value.trim()||'', twitter:Q('#st-tw').value.trim()||''};
          saveDB(); applyTheme(); alert('تم الحفظ');
        }},'حفظ'))
      );
    }

    function tabBackup(){
      content.append(
        el('h3',{},'نسخ احتياطي'),
        el('div',{class:'row'},
          el('button',{class:'btn',onclick:()=>{ const blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='deathrow-backup.json'; a.click(); }},'تصدير JSON'),
          el('label',{class:'btn'},'استيراد JSON<input type="file" accept="application/json" style="display:none" onchange="DR.importBackup(this)"/>'),
          el('button',{class:'btn bad',onclick:()=>{ if(!confirm('إعادة تعيين؟')) return; localStorage.removeItem(DB_KEY); location.reload(); }},'إعادة تعيين')
        )
      );
      window.DR=window.DR||{}; window.DR.importBackup=(i)=>{ const f=i.files[0]; if(!f) return; const r=new FileReader(); r.onload=()=>{ try{ db=JSON.parse(r.result); saveDB(); alert('تم الاستيراد'); location.reload(); }catch(e){ alert('ملف غير صالح'); } }; r.readAsText(f); };
    }
  }

  // Boot
  document.addEventListener('DOMContentLoaded', async ()=>{
    loadDB(); await ensureSeed(); loadCurrentUser(); applyTheme();
    trackVisitorOnce();

    const page = document.body.dataset.page;
    if (!pageGuard(page)) return;

    if (page==='login') renderLogin();
    if (page==='index') renderIndex();
    if (page==='admin') renderAdmin();
    if (page==='visitors') renderVisitors();
    if (page==='gangwar') renderGangWar();
    if (page==='spray') renderSpray();
    if (page==='applay') renderApplay();
    if (page==='blacklist') renderBlacklist();
    if (page==='clothing') renderClothing();
    if (page==='goal') renderGoal();

    renderNavbar(page);
  });

})();