<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<script>document.documentElement.classList.add("js")</script>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Luxe Salon — Okara</title>
<meta name="description" content="Luxe Salon, Okara, Punjab. Haircut, beard trim, hair color and facial. Open every day 10am to 10pm. Book with our AI assistant.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz,wght@0,6..96,400;0,6..96,500;0,6..96,600;1,6..96,400;1,6..96,500&family=Manrope:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
/* VOICE: quiet luxury — few words, lots of air, fine gold lines
   IDEA: an evening at the salon: the arched mirror, the printed price card, the appointment book
   PICTURE: a tall arched gold mirror; inside it, the AI chat books an appointment
   COLOUR and TYPE: blush #fff5f6, white, rose gold #b76e79, deep rose text #4a1f2c; Bodoni Moda + Manrope
   LAYOUT: hero with mirror · price card with dotted leaders · three steps · booking · FAQ · footer */
:root{
  --ink:#fff5f6;--ink-2:#ffffff;--ink-3:#fdeef0;--line:rgba(183,110,121,.3);--line-2:rgba(107,46,62,.12);
  --ivory:#4a1f2c;--ivory-2:#6b2e3e;--mute:#8a6670;--gold:#b76e79;--gold-2:#a85a66;--gold-3:#8e4a56;
  --ok:#3f9a6b;--bad:#c0394b;--rose-dark:#6b2e3e;--soft-shadow:0 30px 60px -30px rgba(142,74,86,.45);
  --serif:'Bodoni Moda',Didot,Georgia,serif;--sans:'Manrope',system-ui,sans-serif;
}
*{box-sizing:border-box;margin:0;padding:0;min-width:0}
html{scroll-behavior:smooth;scroll-padding-top:84px;color-scheme:light}
body{background:var(--ink);color:var(--ivory);font:16px/1.65 var(--sans);overflow-x:clip;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}
button,input,select{font:inherit;color:inherit}
button{cursor:pointer}
:focus-visible{outline:2px solid var(--gold);outline-offset:3px;border-radius:6px}
.wrap{width:min(1200px,90vw);margin-inline:auto}
h1,h2,h3{font-family:var(--serif);font-weight:500;line-height:1.05;letter-spacing:-.01em;text-wrap:balance}
h2{font-size:clamp(2.2rem,4.6vw,3.6rem)}
.kicker{font-size:.82rem;color:var(--gold);font-weight:600;margin-bottom:1rem;display:flex;align-items:center;gap:.8rem}
.kicker::before{content:"";width:34px;height:1px;background:var(--gold)}
.lead{color:var(--mute);font-size:1.06rem;max-width:52ch}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:.6rem;min-height:50px;padding:0 1.7rem;border-radius:999px;font-weight:600;font-size:.95rem;border:1px solid transparent;transition:background .25s,color .25s,border-color .25s,transform .25s}
.btn-gold{background:linear-gradient(180deg,#c9858f,#a85a66);color:#fff;box-shadow:0 12px 28px -12px rgba(168,90,102,.8)}
.btn-gold:hover{transform:translateY(-2px)}
.btn-line{border-color:var(--line);color:var(--ivory)}
.btn-line:hover{border-color:var(--gold);color:var(--gold-2)}

/* nav */
.nav{position:sticky;top:0;z-index:40;background:rgba(255,245,246,.85);backdrop-filter:blur(14px);border-bottom:1px solid transparent;transition:border-color .3s}
.nav.scrolled{border-color:var(--line-2)}
.nav .wrap{display:flex;align-items:center;justify-content:space-between;height:76px;gap:1rem}
.logo{display:flex;align-items:baseline;gap:.55rem;font-family:var(--serif);font-size:1.7rem;letter-spacing:.02em}
.logo b{font-weight:500}.logo i{font-size:1rem;color:var(--gold)}
.links{display:flex;gap:2.2rem;font-size:.92rem;color:var(--mute)}
.links a:hover{color:var(--gold-2)}
.nav .btn{min-height:42px;padding:0 1.2rem;font-size:.88rem}
@media (max-width:860px){.links{display:none}}

/* hero */
.hero{position:relative;padding:4.5rem 0 6rem;overflow:hidden;background:radial-gradient(700px 520px at 78% 40%,rgba(232,180,184,.55),transparent 70%),radial-gradient(500px 400px at 0% 100%,rgba(247,214,219,.6),transparent 70%)}
.hero .wrap{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);gap:3.5rem;align-items:center}
.hero h1{font-size:clamp(3.2rem,7.4vw,6.2rem);margin-bottom:1.5rem}
.hero h1 em{color:var(--gold-2);font-style:italic}
.cta{display:flex;flex-wrap:wrap;gap:.8rem;margin-top:2.2rem}
.facts{display:flex;flex-wrap:wrap;gap:1.4rem 2.4rem;margin-top:3rem;padding-top:1.6rem;border-top:1px solid var(--line-2)}
.facts b{display:block;white-space:nowrap;font-family:var(--serif);font-size:clamp(1.25rem,4.4vw,1.6rem);font-weight:500;color:var(--ivory)}
.facts span{font-size:.85rem;color:var(--mute)}
.mirror{position:relative;justify-self:center;width:min(440px,100%);aspect-ratio:4/5.3;border-radius:999px 999px 28px 28px;padding:14px;background:linear-gradient(160deg,#f4cfd3,#b76e79 40%,#e8b4b8 65%,#a85a66);box-shadow:0 50px 90px -35px rgba(142,74,86,.55),0 0 0 1px rgba(232,180,184,.6)}
.mirror::after{content:"";position:absolute;left:12%;right:12%;bottom:-38px;height:30px;border-radius:50%;background:radial-gradient(closest-side,rgba(142,74,86,.35),transparent);z-index:-1}
.glass{position:relative;height:100%;border-radius:999px 999px 18px 18px;overflow:hidden;background:linear-gradient(170deg,#ffffff,#fde7ea 70%);display:flex;flex-direction:column;justify-content:flex-end;padding:2rem 1.3rem 1.3rem;gap:.6rem}
.glass::before{content:"";position:absolute;top:-10%;left:-30%;width:60%;height:130%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.7),transparent);transform:rotate(18deg)}
.glass .crest{position:absolute;top:13%;left:0;right:0;text-align:center;font-family:var(--serif);color:var(--gold);font-size:.9rem;letter-spacing:.3em}
.glass .crest b{display:block;font-size:2.6rem;letter-spacing:.04em;font-weight:400;color:var(--ivory);margin-top:.3rem}
.b{max-width:84%;padding:.65rem .95rem;border-radius:16px;font-size:.88rem;line-height:1.45;opacity:0;animation:rise .5s forwards}
.b.u{align-self:flex-end;background:linear-gradient(135deg,#b76e79,#8e4a56);color:#fff;border-bottom-right-radius:4px}
.b.a{align-self:flex-start;background:#fff;color:var(--ivory);border:1px solid var(--line);border-bottom-left-radius:4px}
.b:nth-of-type(1){animation-delay:.3s}.b:nth-of-type(2){animation-delay:1s}.b:nth-of-type(3){animation-delay:1.7s}.b:nth-of-type(4){animation-delay:2.4s}
.ev{display:flex;gap:.8rem;align-items:center;padding:.75rem .9rem;border-radius:14px;background:#fff;color:var(--ivory);box-shadow:0 10px 24px -14px rgba(142,74,86,.5);font-size:.82rem;opacity:0;animation:rise .5s 3.1s forwards}
.ev i{width:4px;align-self:stretch;border-radius:4px;background:var(--gold-3)}
.ev small{color:var(--mute)}
@keyframes rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@media (max-width:900px){.hero .wrap{grid-template-columns:1fr}.mirror{width:min(380px,100%)}.facts{gap:1.6rem}}

section{padding:6.5rem 0}
.head{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:2rem;align-items:end;margin-bottom:3.2rem}
@media (max-width:820px){.head{grid-template-columns:1fr}}

/* price card */
.menu{border:1px solid var(--line);border-radius:28px;padding:clamp(1.4rem,4vw,3rem);background:#fff;box-shadow:var(--soft-shadow)}
.item{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.3rem 1.5rem;align-items:baseline;padding:1.6rem 0;border-bottom:1px solid var(--line-2)}
.item:last-child{border-bottom:0}
.item h3{font-size:clamp(1.6rem,3vw,2.2rem);display:flex;align-items:baseline;gap:1rem}
.item h3::after{content:"";flex:1;border-bottom:1px dotted rgba(183,110,121,.6);transform:translateY(-.3em)}
.price{font-family:var(--serif);font-size:clamp(1.5rem,2.6vw,2rem);color:var(--gold-2);white-space:nowrap}
.price small{font-family:var(--sans);font-size:.75rem;color:var(--mute);margin-right:.3rem}
.item p{color:var(--mute);font-size:.92rem}
.item button{justify-self:end;background:none;border:0;color:var(--gold);font-weight:600;font-size:.88rem;padding:.4rem 0;border-bottom:1px solid transparent}
.item button:hover{border-color:var(--gold)}

/* steps */
.steps{background:linear-gradient(160deg,#8e4a56,#6b2e3e);color:#fff5f6}
.steps h2,.steps h3{color:#fff}
.steps .kicker{color:#f6c9cf}.steps .kicker::before{background:#f6c9cf}
.steps .lead{color:#f3d6da}
.grid3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:2.5rem}
.step{padding-top:1.6rem;border-top:1px solid rgba(255,255,255,.25)}
.step b{font-family:var(--serif);font-size:3.2rem;font-weight:400;color:#f6c9cf;line-height:1}
.step h3{font-size:1.8rem;margin:.8rem 0 .5rem}
.step p{color:#f3d6da}
@media (max-width:820px){.grid3{grid-template-columns:1fr;gap:1.5rem}}

/* booking */
.book{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:4rem;align-items:start}
.info{margin-top:2.2rem;display:grid;gap:1.3rem}
.info div{padding-left:1.1rem;border-left:1px solid var(--gold)}
.info b{display:block;font-weight:600}.info span{color:var(--mute);font-size:.92rem}
.card{background:var(--ink-2);border:1px solid var(--line);border-radius:28px;padding:clamp(1.3rem,3vw,2.2rem);box-shadow:var(--soft-shadow)}
.lbl{display:flex;justify-content:space-between;font-size:.85rem;font-weight:600;color:var(--ivory-2);margin:0 0 .7rem}
.lbl em{font-style:normal;color:var(--bad);font-weight:500}
.blk{margin-bottom:1.6rem}
.svcs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.6rem}
.opt{position:relative}
.opt input{position:absolute;opacity:0}
.opt span{display:flex;justify-content:space-between;gap:.5rem;padding:.9rem 1rem;border-radius:14px;border:1px solid var(--line-2);background:var(--ink-3);font-size:.92rem;cursor:pointer;transition:all .2s}
.opt span em{font-style:normal;color:var(--gold-3);font-weight:600;white-space:nowrap}
.opt input:checked+span{border-color:var(--gold);background:#fbe1e5}
.opt input:focus-visible+span{outline:2px solid var(--gold);outline-offset:2px}
.days{display:flex;gap:.5rem;overflow-x:auto;padding-bottom:.3rem;scroll-snap-type:x mandatory;scrollbar-width:thin}
.day{flex:none;width:66px;padding:.6rem 0;border-radius:14px;border:1px solid var(--line-2);background:var(--ink-3);text-align:center;scroll-snap-align:start;transition:all .2s}
.day small{display:block;font-size:.72rem;color:var(--mute)}
.day b{font-family:var(--serif);font-size:1.4rem;font-weight:500}
.day[aria-pressed=true]{background:linear-gradient(160deg,#b76e79,#8e4a56);color:#fff;border-color:transparent}
.day[aria-pressed=true] small{color:#fde4e8}
.slots{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:.45rem}
.slot{min-height:42px;border-radius:12px;border:1px solid var(--line-2);background:var(--ink-3);font-size:.85rem;font-weight:600;white-space:nowrap;transition:all .2s}
.slot:hover:not(:disabled){border-color:var(--gold)}
.slot[aria-pressed=true]{background:var(--gold-2);border-color:var(--gold-2);color:#fff}
.slot:disabled{opacity:.3;cursor:not-allowed}
.two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.8rem}
.inp{width:100%;min-height:50px;padding:0 1rem;border-radius:14px;border:1px solid var(--line-2);background:var(--ink-3);font-size:16px;transition:border-color .2s}
.inp:focus{outline:none;border-color:var(--gold)}
.inp::placeholder{color:#b9959c}
.total{display:flex;justify-content:space-between;align-items:center;gap:1rem;padding:1.1rem 0;margin:.4rem 0 1.2rem;border-top:1px solid var(--line-2);border-bottom:1px solid var(--line-2)}
.total span{color:var(--mute);font-size:.9rem}
.total b{font-family:var(--serif);font-size:1.9rem;font-weight:500;color:var(--gold-2);white-space:nowrap}
.card .btn{width:100%}
.note{font-size:.8rem;color:var(--mute);text-align:center;margin-top:.9rem}
.done{display:none;text-align:center;padding:2rem 0}
.done.show{display:block;animation:rise .5s both}
.done .tick{width:74px;height:74px;margin:0 auto 1.2rem;border-radius:50%;border:1px solid var(--gold);display:grid;place-items:center;color:var(--gold-2)}
.done h3{font-size:2.2rem;margin-bottom:.6rem}
@media (max-width:900px){.book{grid-template-columns:1fr;gap:2.5rem}}
@media (max-width:520px){.svcs,.two{grid-template-columns:1fr}}

/* faq */
.faq{max-width:820px}
details{border-bottom:1px solid var(--line-2)}
summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;gap:1rem;padding:1.4rem 0;font-family:var(--serif);font-size:1.35rem}
summary::-webkit-details-marker{display:none}
summary::after{content:"+";color:var(--gold);font-family:var(--sans);font-size:1.4rem;transition:transform .3s}
details[open] summary::after{transform:rotate(45deg)}
details p{padding:0 0 1.4rem;color:var(--mute)}

footer{border-top:1px solid var(--line-2);padding:3.5rem 0 2.5rem}
.foot{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;gap:2rem}
.foot h4{font-size:.85rem;color:var(--gold);font-weight:600;margin-bottom:.7rem}
.foot p,.foot a{color:var(--mute);font-size:.92rem;display:block}
.foot a:hover{color:var(--gold-2)}
.copy{margin-top:2.5rem;font-size:.8rem;color:var(--mute)}
@media (max-width:820px){.foot{grid-template-columns:1fr 1fr}}

/* chat widget */
.fab{position:fixed;right:22px;bottom:22px;z-index:60;display:flex;align-items:center;gap:.6rem;height:58px;padding:0 1.3rem 0 1.1rem;border-radius:999px;border:1px solid var(--gold);background:#fff;color:var(--gold-2);font-weight:600;box-shadow:0 18px 40px -16px rgba(142,74,86,.6);transition:transform .25s}
.fab:hover{transform:translateY(-2px)}
.fab .on{width:8px;height:8px;border-radius:50%;background:var(--ok);box-shadow:0 0 0 4px rgba(127,200,160,.2)}
.chat{position:fixed;right:22px;bottom:94px;z-index:60;width:min(390px,calc(100vw - 28px));height:min(600px,calc(100dvh - 120px));display:flex;flex-direction:column;border-radius:24px;overflow:hidden;background:var(--ink-2);border:1px solid var(--line);box-shadow:0 40px 90px -30px rgba(142,74,86,.55);transform-origin:bottom right;transform:translateY(16px) scale(.96);opacity:0;pointer-events:none;transition:transform .3s,opacity .25s}
.chat.open{transform:none;opacity:1;pointer-events:auto}
.ch{display:flex;align-items:center;gap:.8rem;padding:1rem 1.1rem;border-bottom:1px solid var(--line-2)}
.av{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font-family:var(--serif);font-size:1.2rem;color:#fff;background:linear-gradient(160deg,#c9858f,#8e4a56)}
.ch strong{display:block;font-size:.95rem}.ch small{color:var(--mute);font-size:.76rem}
.ch button{margin-left:auto;width:36px;height:36px;border-radius:50%;border:1px solid var(--line-2);background:none;display:grid;place-items:center}
.cb{flex:1;overflow-y:auto;padding:1rem;display:flex;flex-direction:column;gap:.55rem}
.m{max-width:84%;padding:.65rem .95rem;border-radius:16px;font-size:.9rem;line-height:1.5;white-space:pre-line;animation:rise .3s both}
.m.u{align-self:flex-end;background:linear-gradient(135deg,#b76e79,#8e4a56);color:#fff;border-bottom-right-radius:4px}
.m.a{align-self:flex-start;background:var(--ink-3);border:1px solid var(--line-2);border-bottom-left-radius:4px}
.tool{align-self:flex-start;font-size:.72rem;color:var(--gold);border:1px dashed var(--gold-3);border-radius:999px;padding:.2rem .7rem;font-family:ui-monospace,Menlo,monospace}
.typing{align-self:flex-start;display:flex;gap:4px;padding:.8rem .95rem;border-radius:16px;background:var(--ink-3)}
.typing i{width:6px;height:6px;border-radius:50%;background:var(--gold);animation:dot 1s infinite}
.typing i:nth-child(2){animation-delay:.15s}.typing i:nth-child(3){animation-delay:.3s}
@keyframes dot{0%,60%,100%{opacity:.3}30%{opacity:1}}
.qs{display:flex;gap:.4rem;overflow-x:auto;padding:.6rem 1rem 0;scrollbar-width:none}
.qs button{flex:none;padding:.4rem .8rem;border-radius:999px;border:1px solid var(--line);background:none;font-size:.78rem;color:var(--ivory-2)}
.qs button:hover{border-color:var(--gold);color:var(--gold-2)}
.cf{display:flex;gap:.5rem;padding:.8rem 1rem 1rem}
.cf input{flex:1;min-height:46px;padding:0 1rem;border-radius:999px;border:1px solid var(--line-2);background:var(--ink-3);font-size:16px}
.cf input:focus{outline:none;border-color:var(--gold)}
.cf button{width:46px;border-radius:50%;border:0;background:var(--gold-2);color:#fff;display:grid;place-items:center}

.js .rv{opacity:0;transform:translateY(22px);transition:opacity .8s,transform .8s}
.js .rv.in{opacity:1;transform:none}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}.b,.ev{opacity:1}.js .rv{opacity:1;transform:none}}
</style>
</head>
<body>
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <symbol id="i-chat" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/></symbol>
  <symbol id="send" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m22 2-7 20-4-9-9-4 20-7Z"/></symbol>
  <symbol id="x" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></symbol>
  <symbol id="tick" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="m5 12 5 5L20 7"/></symbol>
</svg>

<header class="nav" id="nav"><div class="wrap">
  <a href="#top" class="logo"><b>Luxe</b><i>Salon</i></a>
  <nav class="links" aria-label="Main"><a href="#menu">Services</a><a href="#how">How it works</a><a href="#book">Book</a><a href="#faq">FAQ</a><a href="/admin">Admin</a></nav>
  <a href="#book" class="btn btn-gold">Book a chair</a>
</div></header>

<main id="top">
  <section class="hero"><div class="wrap">
    <div>
      <p class="kicker">Okara, Punjab</p>
      <h1>Your chair <em>is ready.</em></h1>
      <p class="lead">Haircuts, beard work, color and facials — booked in seconds. Ask our assistant in English or Roman Urdu; it checks real free time and reserves your slot.</p>
      <div class="cta"><button class="btn btn-gold" data-chat><svg width="18" height="18"><use href="#i-chat"/></svg>Chat to book</button><a class="btn btn-line" href="#menu">View prices</a></div>
      <div class="facts"><div><b>7 days</b><span>a week</span></div><div><b>10am – 10pm</b><span>every day</span></div><div><b>From Rs. 300</b><span>beard trim</span></div></div>
    </div>
    <div class="mirror" aria-label="Example: booking a haircut by chat">
      <div class="glass">
        <div class="crest">— WELCOME TO —<b>Luxe</b></div>
        <div class="b u">Kal shaam 5 baje haircut ho sakta hai?</div>
        <div class="b a">Ji, kal 5:00 PM free hai. Apna naam aur number bata dein.</div>
        <div class="b u">Ali Raza, 0300 1234567</div>
        <div class="b a">Shukriya Ali! Booking confirm ho gayi.</div>
        <div class="ev"><i></i><div><b>Haircut · Ali Raza</b><br><small>Google Calendar · 5:00 – 5:30 PM</small></div></div>
      </div>
    </div>
  </div></section>

  <section id="menu"><div class="wrap">
    <div class="head rv"><div><p class="kicker">The menu</p><h2>Fixed prices.<br>Nothing hidden.</h2></div><p class="lead">These are the only prices our assistant will ever quote. It never guesses.</p></div>
    <div class="menu rv" id="menuList"></div>
  </div></section>

  <section id="how" class="steps"><div class="wrap">
    <div class="head rv"><div><p class="kicker">How it works</p><h2>Three messages<br>to your seat.</h2></div><p class="lead">Talk to the assistant the way you'd talk to the front desk.</p></div>
    <div class="grid3">
      <div class="step rv"><b>i.</b><h3>Ask</h3><p>Price, timing, anything. Write in English or Roman Urdu — the reply comes in your language.</p></div>
      <div class="step rv"><b>ii.</b><h3>Check</h3><p>The assistant looks at our Google Calendar for free time. It never invents a slot.</p></div>
      <div class="step rv"><b>iii.</b><h3>Book</h3><p>Share your name and phone. Your booking is saved and appears on our calendar.</p></div>
    </div>
  </div></section>

  <section id="book"><div class="wrap book">
    <div class="rv">
      <p class="kicker">Reservations</p><h2>Pick your time.</h2>
      <p class="lead" style="margin-top:1rem">Prefer a form? Book here — or open the chat and let the assistant do it.</p>
      <div class="info">
        <div><b>Open every day</b><span>Monday to Sunday, 10:00 AM – 10:00 PM</span></div>
        <div><b>Luxe Salon, Okara</b><span>Punjab, Pakistan</span></div>
        <div><b>Synced with Google Calendar</b><span>Each booking becomes a calendar event.</span></div>
      </div>
    </div>
    <div class="card rv">
      <form id="form" novalidate>
        <div class="blk"><p class="lbl">Service <em id="e-s"></em></p><div class="svcs" id="svcs"></div></div>
        <div class="blk"><p class="lbl">Day</p><div class="days" id="days" role="group" aria-label="Day"></div></div>
        <div class="blk"><p class="lbl">Time <em id="e-t"></em></p><div class="slots" id="slots" role="group" aria-label="Time"></div></div>
        <div class="blk two">
          <div><label class="lbl" for="name">Name <em id="e-n"></em></label><input class="inp" id="name" autocomplete="name" placeholder="Ali Raza"></div>
          <div><label class="lbl" for="phone">Phone <em id="e-p"></em></label><input class="inp" id="phone" type="tel" autocomplete="tel" placeholder="0300 1234567"></div>
        </div>
        <div class="total"><span id="sum">Choose a service</span><b id="amt">Rs. 0</b></div>
        <button class="btn btn-gold" type="submit">Confirm booking</button>
        <p class="note">Preview — saving to Google Calendar is added in Steps 3–5.</p>
      </form>
      <div class="done" id="done" role="status" aria-live="polite">
        <div class="tick"><svg width="30" height="30"><use href="#tick"/></svg></div>
        <h3>See you soon.</h3><p class="lead" style="margin:0 auto 1.5rem" id="doneText"></p>
        <button class="btn btn-line" id="again">Book another</button>
      </div>
    </div>
  </div></section>

  <section id="faq" style="padding-top:0"><div class="wrap">
    <div class="head rv"><div><p class="kicker">Questions</p><h2>Good to know.</h2></div></div>
    <div class="faq rv" id="faqList"></div>
  </div></section>
</main>

<footer><div class="wrap">
  <div class="foot">
    <div><a href="#top" class="logo"><b>Luxe</b><i>Salon</i></a><p style="margin-top:.8rem;max-width:30ch">Haircut, beard, color and facial in Okara.</p></div>
    <div><h4>Hours</h4><p>Monday – Sunday</p><p>10:00 AM – 10:00 PM</p></div>
    <div><h4>Visit</h4><p>Okara, Punjab</p><p>Pakistan</p></div>
    <div><h4>Explore</h4><a href="#menu">Prices</a><a href="#book">Book</a><a href="/admin">Admin</a></div>
  </div>
  <p class="copy">© <span id="yr"></span> Luxe Salon</p>
</div></footer>

<button class="fab" id="fab" aria-expanded="false" aria-controls="chat"><span class="on"></span>Ask Luxe</button>
<div class="chat" id="chat" role="dialog" aria-label="Luxe Salon assistant">
  <div class="ch"><span class="av">L</span><div><strong>Luxe Assistant</strong><small>Online · replies in your language</small></div><button id="close" aria-label="Close chat"><svg width="16" height="16"><use href="#x"/></svg></button></div>
  <div class="cb" id="cb" aria-live="polite"></div>
  <div class="qs" id="qs"></div>
  <form class="cf" id="cf"><input id="ci" placeholder="Write a message…" autocomplete="off" aria-label="Message"><button aria-label="Send"><svg width="17" height="17"><use href="#send"/></svg></button></form>
</div>

<script>
{
const SERVICES = [
  {k:'haircut', n:'Haircut',    p:500,  m:30, d:'Consultation, cut, wash and finish.'},
  {k:'beard',   n:'Beard Trim', p:300,  m:20, d:'Shape, line-up and hot-towel finish.'},
  {k:'color',   n:'Hair Color', p:1500, m:90, d:'Full color by our colour specialist.'},
  {k:'facial',  n:'Facial',     p:2000, m:60, d:'Deep cleanse, mask and glow.'},
];
const FAQS = [
  ['Haircut price?','Rs. 500'],['Beard trim price?','Rs. 300'],['Hair color time?','1.5 hours'],
  ['Facial price?','Rs. 2000'],['Booking ke liye kya chahiye?','Name, phone, service, date, time'],
];
const OPEN = 10, CLOSE = 22;
const $ = id => document.getElementById(id);
const rs = n => 'Rs. ' + n.toLocaleString('en-PK');
const hm = h => `${((Math.floor(h) + 11) % 12) + 1}:${h % 1 ? '30' : '00'} ${h >= 12 ? 'PM' : 'AM'}`;
const mins = m => m < 60 ? `${m} min` : `${m / 60} ${m === 60 ? 'hour' : 'hours'}`;

$('menuList').innerHTML = SERVICES.map(s => `<div class="item"><h3>${s.n}</h3><span class="price"><small>PKR</small>${s.p.toLocaleString('en-PK')}</span><p>${s.d} · about ${mins(s.m)}</p><button type="button" data-pick="${s.k}">Book →</button></div>`).join('');
$('svcs').innerHTML = SERVICES.map(s => `<label class="opt"><input type="radio" name="svc" value="${s.k}"><span>${s.n}<em>${rs(s.p)}</em></span></label>`).join('');
$('faqList').innerHTML = FAQS.map(([q,a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('');
$('yr').textContent = new Date().getFullYear();

/* booking */
const form = $('form');
const today = new Date(); today.setHours(0,0,0,0);
const DAYS = Array.from({length:14}, (_,i) => { const d = new Date(today); d.setDate(d.getDate() + i); return d; });
let dayI = 0, time = null;
function renderDays(){
  $('days').innerHTML = DAYS.map((d,i) => `<button type="button" class="day" data-i="${i}" aria-pressed="${i===dayI}"><small>${i===0?'Today':d.toLocaleDateString('en-GB',{weekday:'short'})}</small><b>${d.getDate()}</b><small>${d.toLocaleDateString('en-GB',{month:'short'})}</small></button>`).join('');
}
function renderSlots(){
  const now = new Date(), nowH = now.getHours() + now.getMinutes() / 60;
  let h = '';
  for (let t = OPEN; t < CLOSE; t += .5) h += `<button type="button" class="slot" data-t="${t}" aria-pressed="${time===t}" ${dayI===0 && t<=nowH ? 'disabled' : ''}>${hm(t)}</button>`;
  $('slots').innerHTML = h;
}
const svc = () => { const r = form.querySelector('input[name=svc]:checked'); return r && SERVICES.find(s => s.k === r.value); };
function sum(){
  const s = svc();
  $('sum').textContent = s ? `${s.n} · ${DAYS[dayI].toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})}${time!==null?' · '+hm(time):''}` : 'Choose a service';
  $('amt').textContent = rs(s ? s.p : 0);
}
$('days').addEventListener('click', e => { const b = e.target.closest('.day'); if (!b) return; dayI = +b.dataset.i; time = null; renderDays(); renderSlots(); sum(); });
$('slots').addEventListener('click', e => { const b = e.target.closest('.slot'); if (!b || b.disabled) return; time = +b.dataset.t; renderSlots(); sum(); });
form.addEventListener('change', sum);
form.addEventListener('submit', e => {
  e.preventDefault();
  const s = svc(), name = $('name').value.trim(), phone = $('phone').value.replace(/[\s-]/g,'');
  const errs = {s: s ? '' : 'Choose one', t: time !== null ? '' : 'Choose a time', n: name.length > 1 ? '' : 'Required', p: /^(\+92|0)3\d{9}$/.test(phone) ? '' : 'e.g. 03001234567'};
  Object.entries(errs).forEach(([k,v]) => $('e-' + k).textContent = v);
  if (Object.values(errs).some(Boolean)) return;
  $('doneText').textContent = `${name}, your ${s.n} (${rs(s.p)}) on ${DAYS[dayI].toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})} at ${hm(time)} is noted. This preview does not save to Google Calendar yet.`;
  form.hidden = true; $('done').classList.add('show');
});
$('again').addEventListener('click', () => { form.reset(); time = null; dayI = 0; renderDays(); renderSlots(); sum(); form.hidden = false; $('done').classList.remove('show'); });
document.addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (!b) return; form.querySelector(`input[value=${b.dataset.pick}]`).checked = true; sum(); $('book').scrollIntoView(); });
renderDays(); renderSlots(); sum();

/* chat */
const chat = $('chat'), fab = $('fab'), cb = $('cb'), ci = $('ci');
let greeted = false;
function add(cls, text){ const d = document.createElement('div'); d.className = cls; d.textContent = text; cb.appendChild(d); cb.scrollTop = cb.scrollHeight; }
function toggle(open){
  chat.classList.toggle('open', open); fab.setAttribute('aria-expanded', open);
  if (open && !greeted){ greeted = true; add('m a', 'Assalam o alaikum! Welcome to Luxe Salon.\nAsk me about prices, timing or booking — English or Roman Urdu.'); }
  if (open) setTimeout(() => ci.focus(), 250);
}
fab.addEventListener('click', () => toggle(!chat.classList.contains('open')));
$('close').addEventListener('click', () => toggle(false));
document.querySelectorAll('[data-chat]').forEach(b => b.addEventListener('click', () => toggle(true)));
document.addEventListener('keydown', e => { if (e.key === 'Escape') toggle(false); });
$('qs').innerHTML = ['Haircut price?','Timing kya hai?','Hair color time?','Booking ke liye kya chahiye?','Kal 5 baje free hai?'].map(q => `<button type="button">${q}</button>`).join('');
$('qs').addEventListener('click', e => { if (e.target.tagName === 'BUTTON') send(e.target.textContent); });
$('cf').addEventListener('submit', e => { e.preventDefault(); send(ci.value); });
function send(text){
  text = text.trim(); if (!text) return; ci.value = ''; add('m u', text);
  const r = reply(text), t = document.createElement('div');
  t.className = 'typing'; t.innerHTML = '<i></i><i></i><i></i>'; cb.appendChild(t); cb.scrollTop = cb.scrollHeight;
  setTimeout(() => { t.remove(); if (r.tool) add('tool', r.tool); add('m a', r.text); }, 700);
}
const URDU = /\b(kya|hai|hain|ka|ki|ke|kitna|kitne|kitni|mujhe|chahiye|kab|aap|karna|nahi|theek|salam|shukriya|baal|dari|rang|waqt|kal|aaj|baje|ho|sakta|sakti)\b/i;
function reply(text){
  const t = text.toLowerCase(), L = (en, ur) => URDU.test(t) ? ur : en;
  const s = SERVICES.find(x => (x.k==='haircut' && /hair ?cut|cutting|baal/.test(t)) || (x.k==='beard' && /beard|dari|daarhi/.test(t)) || (x.k==='color' && /colou?r|rang/.test(t)) || (x.k==='facial' && /facial/.test(t)));
  if (/^(hi|hello|hey|salam|assalam|aoa)\b/.test(t)) return {text:L('Hello! How can I help you?','Wa alaikum salam! Main aap ki kya madad karoon?')};
  if (/book|appointment|booking/.test(t) && /chahiye|need|kya/.test(t)) return {tool:'faq', text:L('For booking I need your name, phone, service, date and time.','Booking ke liye naam, phone, service, date aur time chahiye.')};
  if (/free|available|khali|baje|slot/.test(t)) return {tool:'check_availability', text:L('Live calendar check is added in Step 5. For now please use the booking form.','Live calendar check Step 5 mein aayega. Abhi booking form istemal karein.')};
  if (/book|appointment|booking/.test(t)){ setTimeout(() => { toggle(false); $('book').scrollIntoView(); }, 2200); return {text:L('Sure — opening the booking form for you.','Zaroor — main booking form khol raha hoon.')}; }
  if (s && /time|waqt|long|lagta|der/.test(t)) return {tool:'faq', text:L(`${s.n} takes about ${mins(s.m)}.`,`${s.n} mein taqreeban ${mins(s.m)} lagte hain.`)};
  if (s) return {tool:'faq', text:L(`${s.n} is ${rs(s.p)}.`,`${s.n} ${rs(s.p)} ka hai.`)};
  if (/price|rate|charges|menu/.test(t)) return {tool:'faq', text:SERVICES.map(x => `${x.n} — ${rs(x.p)}`).join('\n')};
  if (/timing|open|close|hours|kab|khula/.test(t)) return {text:L('We are open every day, 10am to 10pm.','Hum har roz subah 10 se raat 10 baje tak khule hain.')};
  if (/thank|shukriya/.test(t)) return {text:L('You are welcome!','Koi baat nahi!')};
  return {tool:'request_callback', text:L("I don't have that answer. Share your name and phone and our team will call you back.",'Is ka jawab mere paas nahi. Apna naam aur number dein — team aap ko call karegi.')};
}

/* polish */
const nav = $('nav');
addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 10), {passive:true});
if ('IntersectionObserver' in window){
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } }), {threshold:.1});
  document.querySelectorAll('.rv').forEach(el => io.observe(el));
}
setTimeout(() => document.querySelectorAll('.rv').forEach(el => el.classList.add('in')), 2500);
}
</script>
</body>
</html>
