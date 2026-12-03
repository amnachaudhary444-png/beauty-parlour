<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Luxe Salon — AI Console</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bodoni+Moda:opsz,wght@6..96,500;6..96,600&family=Manrope:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
/* VOICE: calm control desk for the owner of Luxe Salon
   IDEA: the salon's back office: a black lacquer sidebar, ivory paper, gold details
   PICTURE: the assistant editor itself, with a live test chat beside it
   COLOUR and TYPE: blush, white, rose gold, deep rose sidebar; Bodoni Moda titles, Manrope text
   LAYOUT: sidebar · assistant list · editor with tabs · slide-in test chat */
:root{color-scheme:light dark;
  --bg:light-dark(#fff5f6,#2a1820);--panel:light-dark(#ffffff,#341f28);--soft:light-dark(#fdecef,#402631);
  --ink:light-dark(#3d1a25,#fde8ec);--muted:light-dark(#8a6670,#d3aab3);--line:light-dark(#f2d9dd,#4e3240);
  --plum:light-dark(#a85a66,#f2b8c0);--plum-bg:light-dark(#a85a66,#e8a3ad);--plum-soft:light-dark(#fbe4e8,#4a2a37);
  --gold:light-dark(#b76e79,#e8a3ad);--ok:light-dark(#22764f,#7fc8a0);--ok-soft:light-dark(#e3f1e8,#1c3326);
  --warn:light-dark(#94600c,#f0c170);--warn-soft:light-dark(#fbefd9,#3a2e17);--bad:light-dark(#b23b3b,#f08a8a);
  --serif:'Bodoni Moda',Didot,Georgia,serif}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0;margin:0}
body{background:var(--bg);color:var(--ink);font:15px/1.55 Manrope,system-ui,sans-serif;overflow-x:clip;-webkit-font-smoothing:antialiased}
button,input,select,textarea{font:inherit;color:inherit}
button{cursor:pointer}
:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
svg{flex:none}
.app{display:grid;grid-template-columns:84px 300px minmax(0,1fr);height:100vh}

/* Rail */
.rail{background:linear-gradient(180deg,#8e4a56,#6b2e3e);color:#fde8ec;border-right:0;display:flex;flex-direction:column;align-items:center;padding:14px 0;gap:4px;overflow-y:auto}
.logo{width:46px;height:46px;border-radius:50%;background:linear-gradient(160deg,#fff,#f6c9cf);display:grid;place-items:center;margin-bottom:16px;color:#8e4a56;font-family:var(--serif);font-size:22px;font-weight:600;text-decoration:none}
.rail button{width:68px;padding:9px 0 7px;border:0;border-radius:12px;background:none;color:inherit;opacity:.72;display:grid;justify-items:center;gap:4px;font-size:11px;font-weight:500}
.rail button:hover{opacity:1;background:rgba(255,255,255,.08)}
.rail button.on{opacity:1;background:rgba(255,255,255,.2);color:#fff}
.rail .sp{flex:1}

/* List */
.list{background:var(--panel);border-right:1px solid var(--line);display:flex;flex-direction:column}
.list-head{display:flex;align-items:center;justify-content:space-between;padding:20px 18px 12px}
h1{font-family:var(--serif);font-size:24px;font-weight:600}
h2{font-family:var(--serif);font-size:30px;font-weight:600;line-height:1.1}
h3{font-size:15px;font-weight:600}
.search{margin:0 18px 10px;display:flex;align-items:center;gap:8px;padding:0 12px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--muted)}
.search input{border:0;background:none;padding:10px 0;width:100%;outline:none;font-size:14px}
.items{overflow-y:auto;padding:4px 10px 16px}
.item{width:100%;text-align:left;border:0;background:none;border-radius:12px;padding:12px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 8px;border-left:3px solid transparent}
.item:hover{background:var(--soft)}
.item.on{background:var(--plum-soft);border-left-color:var(--plum)}
.item b{font-weight:600;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.item small{grid-column:1;color:var(--muted);font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pill{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:600;padding:2px 9px;border-radius:999px;white-space:nowrap}
.pill.ok{background:var(--ok-soft);color:var(--ok)}.pill.draft{background:var(--warn-soft);color:var(--warn)}
.pill.ok::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}

/* Main */
.main{display:flex;flex-direction:column;overflow:hidden}
.top{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:22px 32px 0;flex-wrap:wrap}
.meta{color:var(--muted);font-size:13px;margin-top:4px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.acts{display:flex;gap:8px;align-items:center}
.btn{display:inline-flex;align-items:center;gap:7px;border-radius:10px;padding:9px 16px;font-weight:600;font-size:14px;border:1px solid var(--line);background:var(--panel);min-height:40px}
.btn:hover{background:var(--soft)}
.btn.pri{background:var(--plum-bg);border-color:transparent;color:light-dark(#fff,#2a1820)}
.btn.pri:hover{filter:brightness(1.1)}
.btn.sm{padding:6px 12px;min-height:34px;font-size:13px}
.btn.ghost{border-color:transparent;background:none}
.dirty{color:var(--warn);font-weight:600}
.tabs{display:flex;gap:4px;padding:16px 32px 0;border-bottom:1px solid var(--line);overflow-x:auto;scrollbar-width:none}
.tabs button{flex:none;border:0;background:none;padding:10px 12px;font-size:14px;font-weight:500;color:var(--muted);border-bottom:2px solid transparent;margin-bottom:-1px}
.tabs button:hover{color:var(--ink)}
.tabs button.on{color:var(--plum);border-bottom-color:var(--plum);font-weight:600}
.body{overflow-y:auto;padding:26px 32px 60px}
.wrap{max-width:860px}
.sec{margin-bottom:28px}
.sec>h3{margin-bottom:4px}
.hint{color:var(--muted);font-size:13px;margin-bottom:12px}
.f{display:grid;gap:6px;margin-bottom:16px}
.f label{font-size:13px;font-weight:600}
.f input,.f select,.f textarea{width:100%;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--panel);font-size:16px}
.f textarea{min-height:96px;resize:vertical;line-height:1.5;font-size:14.5px}
.f input:focus,.f select:focus,.f textarea:focus{outline:none;border-color:var(--plum);box-shadow:0 0 0 3px var(--plum-soft)}
.row2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.card{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:16px 18px}
.cards{display:grid;gap:12px}
.tog{display:flex;justify-content:space-between;align-items:center;gap:16px}
.tog p{color:var(--muted);font-size:13px}
.sw{position:relative;width:42px;height:24px;flex:none}
.sw input{position:absolute;inset:0;opacity:0;cursor:pointer;margin:0;z-index:1}
.sw span{position:absolute;inset:0;border-radius:99px;background:var(--line);transition:background .2s}
.sw span::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform .2s}
.sw input:checked+span{background:var(--ok)}
.sw input:checked+span::after{transform:translateX(18px)}
.sw input:focus-visible+span{outline:2px solid var(--gold);outline-offset:2px}
code,.mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px}
.params{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.params code{background:var(--soft);padding:3px 8px;border-radius:6px}
pre{overflow-x:auto;background:var(--soft);border-radius:10px;padding:12px;margin-top:12px;font-size:12.5px}
table{width:100%;border-collapse:collapse;font-size:14px}
th{text-align:left;font-size:12px;font-weight:600;color:var(--muted);padding:10px 12px;border-bottom:1px solid var(--line)}
td{padding:11px 12px;border-bottom:1px solid var(--line);vertical-align:top}
td.n,th.n{text-align:right;white-space:nowrap}
tr:last-child td{border-bottom:0}
.tbl{background:var(--panel);border:1px solid var(--line);border-radius:14px;overflow:hidden}
.ib{border:0;background:none;padding:6px;border-radius:8px;color:var(--muted)}
.ib:hover{background:var(--soft);color:var(--bad)}
.add{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;gap:8px;margin-top:12px}
.add input{padding:9px 12px;border-radius:10px;border:1px solid var(--line);background:var(--panel);font-size:16px}
.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:24px}
.stat b{display:block;font-family:var(--serif);font-size:34px;font-weight:600;margin-top:4px}
.stat span{color:var(--muted);font-size:13px}
.banner{display:flex;gap:12px;align-items:flex-start;padding:14px 16px;border-radius:12px;background:var(--warn-soft);color:var(--warn);font-size:14px;margin-bottom:20px}
.sample{font-size:12px;color:var(--muted);margin:8px 0 0}
.chk{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--line)}
.chk:last-child{border-bottom:0}
.chk input{width:18px;height:18px;accent-color:var(--plum)}
.chk span{flex:1}

/* Test drawer */
.drawer{position:fixed;top:0;right:0;bottom:0;width:min(400px,100vw);background:var(--panel);border-left:1px solid var(--line);box-shadow:-20px 0 60px -20px rgba(42,21,32,.35);display:flex;flex-direction:column;transform:translateX(105%);transition:transform .3s cubic-bezier(.2,.8,.2,1);z-index:30}
.drawer.open{transform:none}
.dh{display:flex;align-items:center;justify-content:space-between;padding:16px 18px;border-bottom:1px solid var(--line)}
.dh small{display:block;color:var(--muted);font-size:12px}
.chat{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:8px;background:var(--bg)}
.m{max-width:85%;padding:9px 13px;border-radius:16px;font-size:14px;white-space:pre-line}
.m.u{align-self:flex-end;background:var(--plum-bg);color:light-dark(#fff,#2a1820);border-bottom-right-radius:5px}
.m.a{align-self:flex-start;background:var(--panel);border:1px solid var(--line);border-bottom-left-radius:5px}
.t{align-self:flex-start;font-size:11.5px;font-family:ui-monospace,Menlo,monospace;color:var(--gold);border:1px dashed var(--gold);border-radius:8px;padding:3px 8px}
.sugg{display:flex;gap:6px;padding:10px 14px 0;overflow-x:auto;scrollbar-width:none}
.sugg button{flex:none;border:1px solid var(--line);background:var(--panel);border-radius:99px;padding:5px 11px;font-size:12.5px}
.cf{display:flex;gap:8px;padding:12px 14px 14px}
.cf input{flex:1;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--bg);font-size:16px}
.toast{position:fixed;left:50%;bottom:24px;transform:translate(-50%,120px);background:var(--ink);color:var(--bg);padding:10px 18px;border-radius:10px;font-weight:600;font-size:14px;transition:transform .3s;z-index:40}
.toast.show{transform:translate(-50%,0)}
.mob{display:none}
@media (max-width:1000px){.app{grid-template-columns:76px minmax(0,1fr)}.list{display:none}.mob{display:block;margin-top:10px}.stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:600px){
  .app{grid-template-columns:1fr;grid-template-rows:minmax(0,1fr) auto;height:100dvh}
  .rail{order:2;flex-direction:row;justify-content:space-around;padding:6px;overflow-x:auto}
  .rail .logo,.rail .sp{display:none}.rail button{width:auto;padding:6px 10px}
  .top,.tabs{padding-left:16px;padding-right:16px}.body{padding:20px 16px 40px}
  .row2,.add{grid-template-columns:1fr}
  .stack thead{display:none}.stack tr{display:grid;padding:8px 0;border-bottom:1px solid var(--line)}.stack td{border:0;padding:3px 12px 3px 7.5em;display:flow-root;text-align:left}.stack td::before{content:attr(data-l);float:left;width:6.8em;margin-left:-7em;color:var(--muted);font-size:12px}
}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
</style>
</head>
<body>
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <symbol id="scis" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/></symbol>
  <symbol id="home" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></symbol>
  <symbol id="bot" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="8" width="16" height="12" rx="4"/><path d="M12 4v4M9 14h.01M15 14h.01"/></symbol>
  <symbol id="cal" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></symbol>
  <symbol id="phone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></symbol>
  <symbol id="book" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2zM4 19V5M8 7h8"/></symbol>
  <symbol id="gear" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 9 3.1V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 20.9 9H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 2"/></symbol>
  <symbol id="srch" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></symbol>
  <symbol id="play" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4v16l13-8z"/></symbol>
  <symbol id="plus" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></symbol>
  <symbol id="x" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></symbol>
  <symbol id="trash" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></symbol>
  <symbol id="send" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m22 2-7 20-4-9-9-4 20-7Z"/></symbol>
  <symbol id="info" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/></symbol>
</svg>

<div class="app">
  <nav class="rail" aria-label="Main">
    <a class="logo" href="/" aria-label="Open the website">L</a>
    <button data-view="dash"><svg width="20" height="20"><use href="#home"/></svg>Dashboard</button>
    <button data-view="assist" class="on"><svg width="20" height="20"><use href="#bot"/></svg>Assistants</button>
    <button data-view="appts"><svg width="20" height="20"><use href="#cal"/></svg>Bookings</button>
    <button data-view="calls"><svg width="20" height="20"><use href="#phone"/></svg>Callbacks</button>
    <button data-view="faqs"><svg width="20" height="20"><use href="#book"/></svg>FAQs</button>
    <span class="sp"></span>
    <button data-view="settings"><svg width="20" height="20"><use href="#gear"/></svg>Settings</button>
  </nav>

  <aside class="list" aria-label="Assistants">
    <div class="list-head"><h1>Assistants</h1><button class="btn pri sm" id="newBtn"><svg width="14" height="14"><use href="#plus"/></svg>New</button></div>
    <label class="search"><svg width="16" height="16"><use href="#srch"/></svg><input id="q" placeholder="Search assistants" aria-label="Search assistants"></label>
    <div class="items" id="items"></div>
  </aside>

  <main class="main" id="main"></main>
</div>

<aside class="drawer" id="drawer" aria-label="Test assistant">
  <div class="dh"><div><h3 id="dTitle">Test</h3><small>Live preview using your current settings</small></div>
    <div class="acts"><button class="btn sm ghost" id="reset">Restart</button><button class="ib" id="closeD" aria-label="Close"><svg width="18" height="18"><use href="#x"/></svg></button></div></div>
  <div class="chat" id="chat" aria-live="polite"></div>
  <div class="sugg" id="sugg"></div>
  <form class="cf" id="cf"><input id="ci" placeholder="Type as a customer…" autocomplete="off" aria-label="Message"><button class="btn pri" aria-label="Send"><svg width="16" height="16"><use href="#send"/></svg></button></form>
</aside>
<div class="toast" id="toast" role="status"></div>

<script>
{
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rs = n => 'Rs. ' + Number(n).toLocaleString('en-PK');
const RULES = [
  ['sameLang','Reply in the customer\'s language','If the customer writes Roman Urdu, reply in Roman Urdu.'],
  ['short','Polite and short','Keep every answer to one or two sentences.'],
  ['noGuess','Never guess price, time or availability','Only use answers from FAQs, services and tools.'],
  ['useTools','Always use a tool for facts','Call check_availability before offering any time.'],
  ['callback','Unknown answer → request_callback','If the answer is not in the database, take name and phone for a callback.'],
];
const TOOLS = [
  {id:'check_availability', d:'Checks Google Calendar free/busy for a date and time.', p:['date','time'], ex:{date:'2026-12-20',time:'17:00'}, out:{available:true,slot:'17:00–17:30'}},
  {id:'book_appointment', d:'Creates a Google Calendar event and saves the booking in the database.', p:['name','phone','service','date','time'], ex:{name:'Ali Raza',phone:'03001234567',service:'Haircut',date:'2026-12-20',time:'17:00'}, out:{status:'confirmed',google_event_id:'(created in Step 5)'}},
  {id:'request_callback', d:'Saves a callback request so the team can phone the customer.', p:['name','phone','message'], ex:{name:'Sara',phone:'03111234567',message:'Bridal package?'}, out:{status:'saved'}},
];
const base = (name, lang, first) => ({name, lang, status:'Active', version:1, speaks:'assistant', first,
  tone:'Polite and short', model:'claude-sonnet-5-5', temp:0.3, maxTok:300,
  prompt:'You are the booking assistant for Luxe Salon, a hair salon in Okara, Punjab. Open Monday to Sunday, 10am to 10pm.\nAnswer only from the FAQs, the services list and tool results. Never guess. If you do not know, use request_callback.',
  rules:Object.fromEntries(RULES.map(r => [r[0], true])), tools:{check_availability:true, book_appointment:true, request_callback:true},
  fields:{name:true, phone:true, service:true, date:true, time:true, notes:false}});
let S;
try { S = JSON.parse(localStorage.getItem('luxeConsole') || 'null'); } catch(e) {}
if (!S) S = {
  cur:0, view:'assist', tab:'persona', dirty:false,
  assistants:[
    base('Salon Assistant — Roman Urdu','auto','Assalam o alaikum! Luxe Salon mein khush aamdeed. Main aap ki kya madad kar sakta hoon?'),
    base('Salon Assistant — English','en','Hello! Welcome to Luxe Salon. How can I help you today?'),
    Object.assign(base('Callback Follow-up','auto','Hello! You asked us to call you back. How can we help?'),{status:'Draft',speaks:'customer'}),
  ],
  services:[{n:'Haircut',p:500,m:30},{n:'Beard Trim',p:300,m:20},{n:'Hair Color',p:1500,m:90},{n:'Facial',p:2000,m:60}],
  faqs:[{q:'Haircut price?',a:'Rs. 500'},{q:'Beard trim price?',a:'Rs. 300'},{q:'Hair color time?',a:'1.5 hours'},{q:'Facial price?',a:'Rs. 2000'},{q:'Booking ke liye kya chahiye?',a:'Name, phone, service, date, time'}],
  cal:{connected:false, id:'', tz:'Asia/Karachi', open:'10:00', close:'22:00', slot:30},
};
const save = () => { try { localStorage.setItem('luxeConsole', JSON.stringify(S)); } catch(e) {} };
const A = () => S.assistants[S.cur];
const $ = id => document.getElementById(id);
const main = $('main');

function toast(t){ const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 2200); }
function markDirty(){ S.dirty = true; save(); const d = $('dirty'); if (d) d.hidden = false; }

/* ---------- assistant list ---------- */
function renderList(){
  const q = $('q').value.toLowerCase();
  $('items').innerHTML = S.assistants.map((a,i) => a.name.toLowerCase().includes(q) ? `
    <button class="item ${i===S.cur && S.view==='assist'?'on':''}" data-i="${i}">
      <b>${esc(a.name)}</b><span class="pill ${a.status==='Active'?'ok':'draft'}">${a.status}</span>
      <small>${esc(a.model)} · ${a.lang==='auto'?'Auto language':'English'}</small>
    </button>` : '').join('') || '<p class="hint" style="padding:12px">No assistant found.</p>';
}
$('items').addEventListener('click', e => { const b = e.target.closest('.item'); if (!b) return; S.cur = +b.dataset.i; S.view = 'assist'; render(); });
$('q').addEventListener('input', renderList);
$('newBtn').addEventListener('click', () => {
  S.assistants.push(Object.assign(base('New assistant','auto','Hello! How can I help?'),{status:'Draft'}));
  S.cur = S.assistants.length - 1; S.view = 'assist'; S.tab = 'persona'; save(); render(); toast('Draft assistant created');
});
document.querySelectorAll('.rail button').forEach(b => b.addEventListener('click', () => { S.view = b.dataset.view; save(); render(); }));

/* ---------- views ---------- */
const TABS = [['persona','Persona'],['model','Model'],['conv','Conversation'],['tools','Tools'],['kb','Knowledge'],['cal','Calendar'],['data','Data collection']];
function field(label, key, type='input', opts){
  const v = esc(A()[key]);
  if (type === 'textarea') return `<div class="f"><label for="f-${key}">${label}</label><textarea id="f-${key}" data-k="${key}">${v}</textarea></div>`;
  if (type === 'select') return `<div class="f"><label for="f-${key}">${label}</label><select id="f-${key}" data-k="${key}">${opts.map(([val,t]) => `<option value="${val}" ${String(A()[key])===val?'selected':''}>${t}</option>`).join('')}</select></div>`;
  return `<div class="f"><label for="f-${key}">${label}</label><input id="f-${key}" data-k="${key}" value="${v}"></div>`;
}
const sw = (attr, on, label) => `<label class="sw"><input type="checkbox" ${attr} ${on?'checked':''} aria-label="${esc(label)}"><span></span></label>`;

function tabBody(){
  const a = A();
  switch (S.tab){
  case 'persona': return `
    <div class="sec"><h3>Identity</h3><p class="hint">How the assistant introduces itself.</p>
      <div class="row2">${field('Name','name')}${field('Language','lang','select',[['auto','Auto — same as customer'],['en','English only'],['ur','Roman Urdu only']])}</div>
      <div class="row2">${field('Who speaks first','speaks','select',[['assistant','Assistant speaks first'],['customer','Customer speaks first']])}${field('Tone','tone','select',[['Polite and short','Polite and short'],['Friendly and warm','Friendly and warm'],['Formal','Formal']])}</div>
      ${field('First message','first','textarea')}</div>
    <div class="sec"><h3>Instructions</h3><p class="hint">The main prompt sent to the AI model.</p>${field('System prompt','prompt','textarea')}</div>`;
  case 'model': return `
    <div class="sec"><h3>AI model</h3><p class="hint">Model used by the Laravel backend in Step 5.</p>
      <div class="row2">${field('Model','model','select',[['claude-sonnet-5-5','Claude Sonnet 5.5 — balanced'],['claude-haiku-5-5','Claude Haiku 5.5 — fastest'],['claude-opus-5-5','Claude Opus 5.5 — smartest']])}
      <div class="f"><label for="f-maxTok">Max reply length (tokens)</label><input id="f-maxTok" data-k="maxTok" type="number" min="50" max="2000" step="50" value="${a.maxTok}"></div></div>
      <div class="f"><label for="f-temp">Creativity: <span id="tv">${a.temp}</span></label><input id="f-temp" data-k="temp" type="range" min="0" max="1" step="0.1" value="${a.temp}" style="padding:0;accent-color:var(--plum)"><span class="hint">Low is best for bookings: the same question gets the same answer.</span></div></div>`;
  case 'conv': return `
    <div class="sec"><h3>Rules</h3><p class="hint">The assistant follows these in every chat.</p><div class="cards">
      ${RULES.map(([k,t,d]) => `<div class="card tog"><div><h3>${t}</h3><p>${d}</p></div>${sw(`data-rule="${k}"`, a.rules[k], t)}</div>`).join('')}</div></div>`;
  case 'tools': return `
    <div class="sec"><h3>Tools</h3><p class="hint">Actions the assistant can run. Rule: use the tool, never guess.</p><div class="cards">
      ${TOOLS.map(t => `<div class="card"><div class="tog"><div><h3 class="mono" style="font-size:14px">${t.id}</h3><p>${t.d}</p></div>${sw(`data-tool="${t.id}"`, a.tools[t.id], t.id)}</div>
        <div class="params">${t.p.map(p => `<code>${p}</code>`).join('')}</div>
        <button class="btn sm" style="margin-top:12px" data-try="${t.id}"><svg width="12" height="12"><use href="#play"/></svg>Try with sample</button>
        <pre hidden id="out-${t.id}"></pre></div>`).join('')}</div></div>`;
  case 'kb': return `
    <div class="sec"><h3>Services and prices</h3><p class="hint">The only prices the assistant may say.</p>
      <div class="tbl"><table class="stack"><thead><tr><th>Service</th><th class="n">Price</th><th class="n">Time</th></tr></thead><tbody>
      ${S.services.map(s => `<tr><td data-l="Service">${esc(s.n)}</td><td class="n" data-l="Price">${rs(s.p)}</td><td class="n" data-l="Time">${s.m} min</td></tr>`).join('')}</tbody></table></div></div>
    ${faqBlock()}`;
  case 'cal': return `
    <div class="banner"><svg width="18" height="18"><use href="#info"/></svg><div><b>Google Calendar is not connected yet.</b> We connect it in Step 3 with a Google service account. Until then, bookings cannot reach your calendar.</div></div>
    <div class="sec"><h3>Calendar</h3><p class="hint">Where bookings are created.</p>
      <div class="f"><label for="c-id">Calendar ID</label><input id="c-id" data-c="id" placeholder="your-salon@group.calendar.google.com" value="${esc(S.cal.id)}"></div>
      <div class="row2"><div class="f"><label for="c-tz">Time zone</label><select id="c-tz" data-c="tz"><option>Asia/Karachi</option></select></div>
      <div class="f"><label for="c-slot">Slot length</label><select id="c-slot" data-c="slot">${[15,30,60].map(m => `<option value="${m}" ${S.cal.slot==m?'selected':''}>${m} minutes</option>`).join('')}</select></div></div>
      <div class="row2"><div class="f"><label for="c-open">Opens</label><input id="c-open" type="time" data-c="open" value="${S.cal.open}"></div>
      <div class="f"><label for="c-close">Closes</label><input id="c-close" type="time" data-c="close" value="${S.cal.close}"></div></div>
      <p class="hint">Open Monday to Sunday.</p></div>`;
  case 'data': return `
    <div class="sec"><h3>Data to collect</h3><p class="hint">The assistant asks for these before calling book_appointment.</p><div class="card">
      ${Object.entries({name:'Name',phone:'Phone number',service:'Service',date:'Date',time:'Time',notes:'Notes (optional)'}).map(([k,l]) =>
        `<label class="chk"><input type="checkbox" data-field="${k}" ${a.fields[k]?'checked':''}><span>${l}</span>${['name','phone','service','date','time'].includes(k)?'<span class="pill ok">Required</span>':''}</label>`).join('')}
    </div></div>`;
  }
}
function faqBlock(){ return `
  <div class="sec"><h3>FAQs</h3><p class="hint">Saved in the <code>faqs</code> table in Step 2.</p>
    <div class="tbl"><table class="stack"><thead><tr><th>Question</th><th>Answer</th><th></th></tr></thead><tbody>
    ${S.faqs.map((f,i) => `<tr><td data-l="Question">${esc(f.q)}</td><td data-l="Answer">${esc(f.a)}</td><td class="n"><button class="ib" data-del="${i}" aria-label="Delete FAQ"><svg width="16" height="16"><use href="#trash"/></svg></button></td></tr>`).join('') || '<tr><td colspan="3" class="hint">No FAQs yet.</td></tr>'}
    </tbody></table></div>
    <form class="add" id="addFaq"><input id="nq" placeholder="Question" aria-label="New question" required><input id="na" placeholder="Answer" aria-label="New answer" required><button class="btn pri">Add</button></form></div>`; }

const SAMPLE_APPTS = [
  ['Ali Raza','0300-1234567','Haircut','2026-12-04','5:00 PM','Confirmed'],
  ['Usman Tariq','0321-7654321','Beard Trim','2026-12-04','7:30 PM','Confirmed'],
  ['Hina Malik','0333-2468101','Facial','2026-12-05','2:00 PM','Pending'],
  ['Bilal Ahmed','0345-1122334','Hair Color','2026-12-06','11:00 AM','Confirmed'],
];
const SAMPLE_CALLS = [['Sara Khan','0311-1234567','Bridal package price?','Today'],['Imran Ali','0301-9988776','Do you have parking?','Yesterday']];
function table(head, rows){ return `<div class="tbl"><table class="stack"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>
  ${rows.map(r => `<tr>${r.map((c,i) => `<td data-l="${head[i]}">${c==='Confirmed'?'<span class="pill ok">Confirmed</span>':c==='Pending'?'<span class="pill draft">Pending</span>':esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; }

function render(){
  renderList();
  document.querySelectorAll('.rail button').forEach(b => b.classList.toggle('on', b.dataset.view === S.view));
  const a = A();
  if (S.view === 'assist'){
    main.innerHTML = `
      <div class="top"><div><h2>${esc(a.name)}</h2>
        <div class="meta"><span class="pill ${a.status==='Active'?'ok':'draft'}">${a.status}</span><span>Published v${a.version}</span><span class="dirty" id="dirty" ${S.dirty?'':'hidden'}>• Unsaved changes</span></div>
        <select class="mob f" id="mobPick" aria-label="Choose assistant" style="padding:8px;border-radius:10px;border:1px solid var(--line);background:var(--panel)">${S.assistants.map((x,i) => `<option value="${i}" ${i===S.cur?'selected':''}>${esc(x.name)}</option>`).join('')}</select></div>
        <div class="acts"><button class="btn" id="testBtn"><svg width="13" height="13"><use href="#play"/></svg>Test</button><button class="btn pri" id="pubBtn">Publish</button></div></div>
      <div class="tabs" role="tablist">${TABS.map(([k,t]) => `<button role="tab" aria-selected="${S.tab===k}" class="${S.tab===k?'on':''}" data-tab="${k}">${t}</button>`).join('')}</div>
      <div class="body"><div class="wrap">${tabBody()}</div></div>`;
  } else if (S.view === 'dash'){
    main.innerHTML = `<div class="top"><div><h2>Dashboard</h2><div class="meta">Luxe Salon · Monday to Sunday, 10am–10pm</div></div></div>
      <div class="body"><div class="wrap">
        <div class="stats">${[['Bookings this week','24'],['Chats today','61'],['Callbacks waiting','2'],['Booked by AI','78%']].map(([l,v]) => `<div class="card stat"><span>${l}</span><b>${v}</b></div>`).join('')}</div>
        <div class="sec"><h3 style="margin-bottom:12px">Next bookings</h3>${table(['Name','Service','Date','Time','Status'], SAMPLE_APPTS.map(r => [r[0],r[2],r[3],r[4],r[5]]))}</div>
        <p class="sample">Sample numbers and bookings. Real data comes from MySQL after Steps 2–5.</p></div></div>`;
  } else if (S.view === 'appts'){
    main.innerHTML = `<div class="top"><div><h2>Bookings</h2><div class="meta">From the <code>appointments</code> table · every row is also a Google Calendar event</div></div></div>
      <div class="body"><div class="wrap">${table(['Name','Phone','Service','Date','Time','Status'], SAMPLE_APPTS)}<p class="sample">Sample rows.</p></div></div>`;
  } else if (S.view === 'calls'){
    main.innerHTML = `<div class="top"><div><h2>Callbacks</h2><div class="meta">Questions the assistant could not answer · <code>callbacks</code> table</div></div></div>
      <div class="body"><div class="wrap">${table(['Name','Phone','Message','When'], SAMPLE_CALLS)}<p class="sample">Sample rows.</p></div></div>`;
  } else if (S.view === 'faqs'){
    main.innerHTML = `<div class="top"><div><h2>FAQs</h2><div class="meta">Shared by all assistants</div></div></div><div class="body"><div class="wrap">${faqBlock()}</div></div>`;
  } else {
    main.innerHTML = `<div class="top"><div><h2>Settings</h2><div class="meta">Salon details</div></div></div>
      <div class="body"><div class="wrap"><div class="card">
        <div class="f"><label>Salon name</label><input value="Luxe Salon" readonly></div>
        <div class="f"><label>City</label><input value="Okara, Punjab, Pakistan" readonly></div>
        <div class="f"><label>Hours</label><input value="Monday to Sunday, 10:00 AM – 10:00 PM" readonly></div>
        <button class="btn" id="resetAll">Reset demo data</button></div></div></div>`;
  }
}

/* ---------- events on main (delegated) ---------- */
main.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.k){ A()[t.dataset.k] = t.type === 'range' || t.type === 'number' ? +t.value : t.value; if (t.id === 'f-temp') $('tv').textContent = t.value; if (t.dataset.k === 'name') renderList(); markDirty(); }
  if (t.dataset.c){ S.cal[t.dataset.c] = t.value; markDirty(); }
});
main.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.k && t.tagName === 'SELECT') renderList();
  if (t.dataset.rule){ A().rules[t.dataset.rule] = t.checked; markDirty(); }
  if (t.dataset.tool){ A().tools[t.dataset.tool] = t.checked; markDirty(); }
  if (t.dataset.field){ A().fields[t.dataset.field] = t.checked; markDirty(); }
  if (t.id === 'mobPick'){ S.cur = +t.value; render(); }
});
main.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tab){ S.tab = b.dataset.tab; save(); render(); }
  if (b.id === 'pubBtn'){ const a = A(); a.version++; a.status = 'Active'; S.dirty = false; save(); render(); toast(`Published v${a.version}`); }
  if (b.id === 'testBtn') openTest();
  if (b.dataset.try){ const t = TOOLS.find(x => x.id === b.dataset.try), o = $('out-' + t.id);
    o.hidden = false; o.textContent = `→ ${t.id}(${JSON.stringify(t.ex, null, 1)})\n\n← ${JSON.stringify(t.out, null, 1)}\n\n(Sample result — the real call is built in Step 5.)`; }
  if (b.dataset.del){ S.faqs.splice(+b.dataset.del, 1); save(); render(); toast('FAQ deleted'); }
  if (b.id === 'resetAll'){ try { localStorage.removeItem('luxeConsole'); } catch(err) {} location.reload(); }
});
main.addEventListener('submit', e => {
  if (e.target.id !== 'addFaq') return; e.preventDefault();
  S.faqs.push({q:$('nq').value.trim(), a:$('na').value.trim()}); save(); render(); toast('FAQ added');
});

/* ---------- test chat (uses current settings) ---------- */
const chat = $('chat');
const URDU = /\b(kya|hai|hain|ka|ki|ke|kitna|kitne|kitni|mujhe|chahiye|kab|aap|karna|nahi|theek|salam|shukriya|baal|dari|rang|waqt|kal|aaj|baje|ho|sakta)\b/i;
function say(cls, text){ const d = document.createElement('div'); d.className = cls; d.textContent = text; chat.appendChild(d); chat.scrollTop = chat.scrollHeight; }
function openTest(){ $('drawer').classList.add('open'); $('dTitle').textContent = 'Test · ' + A().name; restart(); setTimeout(() => $('ci').focus(), 300); }
function restart(){ chat.innerHTML = ''; if (A().speaks === 'assistant') say('m a', A().first); }
$('closeD').addEventListener('click', () => $('drawer').classList.remove('open'));
$('reset').addEventListener('click', restart);
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('drawer').classList.remove('open'); });
$('sugg').innerHTML = ['Haircut price?','Timing kya hai?','Hair color time?','Kal 5 baje free hai?','Parking hai?'].map(s => `<button type="button">${s}</button>`).join('');
$('sugg').addEventListener('click', e => { if (e.target.tagName === 'BUTTON') send(e.target.textContent); });
$('cf').addEventListener('submit', e => { e.preventDefault(); send($('ci').value); });
function send(text){
  text = text.trim(); if (!text) return; $('ci').value = ''; say('m u', text);
  const r = reply(text); setTimeout(() => { if (r.tool) say('t', r.tool); say('m a', r.text); }, 450);
}
function reply(text){
  const a = A(), t = text.toLowerCase();
  const ur = a.lang === 'ur' || (a.lang === 'auto' && a.rules.sameLang && URDU.test(t));
  const L = (en, u) => ur ? u : en;
  const faq = S.faqs.find(f => { const w = f.q.toLowerCase().replace(/[?]/g,'').split(/\s+/).filter(x => x.length > 3); return w.length && w.every(x => t.includes(x)); });
  const svc = S.services.find(s => t.includes(s.n.toLowerCase()) || (s.n==='Haircut' && /baal|cutting/.test(t)) || (s.n==='Beard Trim' && /beard|dari/.test(t)) || (s.n==='Hair Color' && /colou?r|rang/.test(t)));
  const cb = () => a.tools.request_callback && a.rules.callback
      ? {tool:'request_callback(name, phone, message)', text:L("I don't have this answer. Please share your name and phone — our team will call you back.", 'Is ka jawab mere paas nahi. Apna naam aur phone number dein — team aap ko call karegi.')}
      : {text:L("Sorry, I don't know that.", 'Maaf kijiye, mujhe is ka pata nahi.')};
  if (/^(hi|hello|salam|assalam|aoa)\b/.test(t)) return {text:L('Hello! How can I help?', 'Wa alaikum salam! Main kya madad karoon?')};
  if (/free|available|khali|baje|slot/.test(t)){
    if (!a.tools.check_availability) return cb();
    return {tool:'check_availability(date, time)', text:L('Google Calendar is not connected yet, so I cannot check free time. (Step 3)', 'Google Calendar abhi connect nahi hai, is liye free time check nahi ho sakta. (Step 3)')};
  }
  if (faq) return {tool:'faq lookup', text:L(faq.a, faq.a)};
  if (svc && /time|waqt|long|lagta|der/.test(t)) return {tool:'faq lookup', text:L(`${svc.n} takes about ${svc.m} minutes.`, `${svc.n} mein taqreeban ${svc.m} minute lagte hain.`)};
  if (svc) return {tool:'faq lookup', text:L(`${svc.n} price is ${rs(svc.p)}.`, `${svc.n} ki price ${rs(svc.p)} hai.`)};
  if (/timing|open|close|hours|kab|khula/.test(t)) return {text:L('We are open Monday to Sunday, 10am to 10pm.', 'Hum Monday se Sunday, subah 10 se raat 10 baje tak khule hain.')};
  if (/price|rate|charges/.test(t)) return {tool:'faq lookup', text:S.services.map(s => `${s.n}: ${rs(s.p)}`).join('\n')};
  return cb();
}

render();
}
</script>
</body>
</html>
