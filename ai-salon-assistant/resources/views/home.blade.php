<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<script>document.documentElement.classList.add("js")</script>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Okara Hair Salon — AI Booking Assistant</title>
<meta name="description" content="Hair salon in Okara, Punjab. Haircut, beard trim, hair color and facial. Open every day 10am to 10pm. Book with our AI assistant.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
:root{
  --plum:#5a2a3a; --plum-2:#7a3a50; --rose:#8e3b56; --rose-2:#c9707f;
  --blush:#fbe9ea; --blush-2:#f4cfd3; --gold:#b8865b; --gold-2:#d9b48c;
  --ink:#2a1520; --muted:#7a6068; --line:rgba(90,42,58,.12);
  --bg:#fffaf9; --card:#ffffff; --ok:#2f7d5b;
  --radius:20px; --shadow:0 20px 50px -20px rgba(90,42,58,.35);
  --serif:'Cormorant Garamond',Georgia,serif; --sans:'Inter',system-ui,sans-serif;
}
*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth}
body{font-family:var(--sans);color:var(--ink);background:var(--bg);line-height:1.6;-webkit-font-smoothing:antialiased}
img,svg{display:block}
a{color:inherit;text-decoration:none}
button,input,select{font:inherit;color:inherit}
:focus-visible{outline:3px solid var(--gold);outline-offset:3px;border-radius:8px}
.wrap{width:min(1160px,92vw);margin-inline:auto}
.eyebrow{display:inline-flex;align-items:center;gap:.6rem;font-size:.75rem;font-weight:600;letter-spacing:.22em;text-transform:uppercase;color:var(--gold)}
.eyebrow::before{content:"";width:28px;height:1.5px;background:currentColor}
h1,h2,h3{font-family:var(--serif);color:var(--plum);line-height:1.05;font-weight:600}
h2{font-size:clamp(2.2rem,4.5vw,3.4rem);margin:.6rem 0 1rem}
.lead{color:var(--muted);font-size:1.05rem;max-width:56ch}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:.55rem;padding:.95rem 1.6rem;border-radius:999px;border:0;cursor:pointer;font-weight:600;transition:transform .2s,box-shadow .2s,background .2s}
.btn-primary{background:linear-gradient(135deg,var(--rose),var(--plum));color:#fff6f4;box-shadow:0 12px 30px -10px rgba(142,59,86,.7)}
.btn-primary:hover{transform:translateY(-2px);box-shadow:0 18px 36px -12px rgba(142,59,86,.8)}
.btn-ghost{background:rgba(255,255,255,.7);color:var(--plum);border:1px solid var(--line);backdrop-filter:blur(8px)}
.btn-ghost:hover{background:#fff}

/* ---------- Nav ---------- */
.nav{position:sticky;top:0;z-index:40;background:rgba(255,250,249,.75);backdrop-filter:saturate(1.4) blur(14px);border-bottom:1px solid transparent;transition:border-color .3s}
.nav.scrolled{border-color:var(--line)}
.nav .wrap{display:flex;align-items:center;justify-content:space-between;height:72px}
.brand{display:flex;align-items:center;gap:.7rem;font-family:var(--serif);font-size:1.5rem;font-weight:700;color:var(--plum)}
.brand-mark{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;background:linear-gradient(135deg,var(--rose),var(--plum));color:var(--gold-2)}
.nav-links{display:flex;gap:2rem;font-size:.92rem;font-weight:500;color:var(--muted)}
.nav-links a:hover{color:var(--rose)}
.nav .btn{padding:.65rem 1.2rem;font-size:.9rem}
@media (max-width:820px){.nav-links{display:none}}

/* ---------- Hero ---------- */
.hero{position:relative;overflow:hidden;padding:5rem 0 6rem;background:
  radial-gradient(900px 500px at 85% 10%,var(--blush-2),transparent 60%),
  radial-gradient(700px 500px at 0% 100%,var(--blush),transparent 60%)}
.hero .wrap{display:grid;grid-template-columns:1.1fr .9fr;gap:4rem;align-items:center}
.hero h1{font-size:clamp(3rem,7vw,5.6rem);margin:1rem 0 1.2rem;letter-spacing:-.01em}
.hero h1 em{font-style:italic;color:var(--rose)}
.hero-cta{display:flex;flex-wrap:wrap;gap:.8rem;margin-top:2rem}
.hero-meta{display:flex;flex-wrap:wrap;gap:1.6rem;margin-top:2.6rem;font-size:.9rem;color:var(--muted)}
.hero-meta strong{display:block;font-family:var(--serif);font-size:1.6rem;color:var(--plum)}
.hero-card{position:relative;border-radius:28px;padding:1.6rem;background:rgba(255,255,255,.75);border:1px solid rgba(255,255,255,.9);backdrop-filter:blur(16px);box-shadow:var(--shadow)}
.hero-card .row{display:flex;gap:.7rem;margin:.7rem 0}
.bubble{max-width:82%;padding:.7rem 1rem;border-radius:18px;font-size:.92rem;animation:pop .5s both}
.bubble.u{margin-left:auto;background:linear-gradient(135deg,var(--rose),var(--plum));color:#fff;border-bottom-right-radius:6px}
.bubble.a{background:var(--blush);color:var(--plum);border-bottom-left-radius:6px}
.hero-card .bubble:nth-child(2){animation-delay:.4s}.hero-card .bubble:nth-child(3){animation-delay:.9s}.hero-card .bubble:nth-child(4){animation-delay:1.4s}
.cal-chip{display:flex;align-items:center;gap:.8rem;margin-top:1rem;padding:.8rem 1rem;border-radius:14px;background:#fff;border:1px solid var(--line);font-size:.85rem;animation:pop .5s 1.9s both}
.cal-chip i{width:10px;height:36px;border-radius:6px;background:var(--rose)}
.float-badge{position:absolute;top:-18px;right:24px;background:var(--plum);color:var(--gold-2);font-size:.72rem;font-weight:600;letter-spacing:.12em;text-transform:uppercase;padding:.45rem .9rem;border-radius:999px;box-shadow:var(--shadow)}
.petal{position:absolute;border-radius:60% 0 60% 0;background:var(--rose-2);opacity:.18;filter:blur(.5px)}
@keyframes pop{from{opacity:0;transform:translateY(10px) scale(.97)}to{opacity:1;transform:none}}
@media (max-width:900px){.hero .wrap{grid-template-columns:1fr}.hero{padding-top:3rem}}

/* ---------- Sections ---------- */
section{padding:6rem 0}
.section-head{display:flex;justify-content:space-between;align-items:end;gap:2rem;flex-wrap:wrap;margin-bottom:3rem}

/* Services */
.services{display:grid;grid-template-columns:repeat(4,1fr);gap:1.2rem}
.svc{position:relative;padding:1.8rem 1.5rem;border-radius:var(--radius);background:var(--card);border:1px solid var(--line);transition:transform .3s,box-shadow .3s,border-color .3s;overflow:hidden}
.svc:hover{transform:translateY(-6px);box-shadow:var(--shadow);border-color:transparent}
.svc::after{content:"";position:absolute;inset:auto -40% -60% auto;width:180px;height:180px;border-radius:50%;background:var(--blush);transition:transform .4s;z-index:0}
.svc:hover::after{transform:scale(1.3)}
.svc>*{position:relative;z-index:1}
.svc-icon{width:52px;height:52px;border-radius:16px;display:grid;place-items:center;background:var(--blush);color:var(--rose);margin-bottom:1.4rem}
.svc h3{font-size:1.7rem}
.svc p{color:var(--muted);font-size:.9rem;margin:.3rem 0 1.4rem}
.price{display:flex;align-items:baseline;gap:.35rem;font-family:var(--serif);font-size:2.1rem;font-weight:700;color:var(--rose)}
.price small{font-family:var(--sans);font-size:.8rem;font-weight:600;color:var(--gold)}
.svc .dur{font-size:.8rem;color:var(--muted)}
.svc button{margin-top:1.2rem;width:100%;padding:.7rem;border-radius:12px;border:1px solid var(--line);background:#fff;font-weight:600;color:var(--plum);cursor:pointer;transition:background .2s,color .2s}
.svc button:hover{background:var(--plum);color:#fff}
@media (max-width:980px){.services{grid-template-columns:repeat(2,1fr)}}
@media (max-width:520px){.services{grid-template-columns:1fr}}

/* How it works */
.how{background:linear-gradient(180deg,var(--plum),#3e1c28);color:#f6e7ea;border-radius:36px;margin-inline:auto;width:min(1240px,96vw)}
.how h2{color:#fff}.how .lead{color:#d8bcc4}
.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:1.2rem}
.step{padding:1.8rem;border-radius:var(--radius);background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1)}
.step b{display:inline-grid;place-items:center;width:40px;height:40px;border-radius:12px;background:var(--gold);color:var(--plum);font-family:var(--serif);font-size:1.3rem;margin-bottom:1rem}
.step h3{color:#fff;font-size:1.5rem;margin-bottom:.4rem}
.step p{color:#d8bcc4;font-size:.92rem}
@media (max-width:820px){.steps{grid-template-columns:1fr}}

/* Booking */
.book-grid{display:grid;grid-template-columns:.85fr 1.15fr;gap:3rem;align-items:start}
.info-list{display:grid;gap:1rem;margin-top:2rem}
.info{display:flex;gap:1rem;align-items:flex-start;padding:1.1rem 1.2rem;border-radius:16px;background:#fff;border:1px solid var(--line)}
.info .ic{flex:none;width:42px;height:42px;border-radius:12px;display:grid;place-items:center;background:var(--blush);color:var(--rose)}
.info strong{display:block;color:var(--plum)}
.info span{font-size:.9rem;color:var(--muted)}
.form-card{padding:2rem;border-radius:28px;background:#fff;border:1px solid var(--line);box-shadow:var(--shadow)}
.stepper{display:flex;gap:.5rem;margin-bottom:1.6rem}
.stepper span{flex:1;height:5px;border-radius:9px;background:var(--blush-2);transition:background .3s}
.stepper span.on{background:linear-gradient(90deg,var(--rose),var(--gold))}
.field{display:grid;gap:.4rem;margin-bottom:1.1rem}
.field label{font-size:.82rem;font-weight:600;color:var(--plum)}
.field input,.field select{width:100%;padding:.85rem 1rem;border-radius:12px;border:1.5px solid var(--line);background:var(--bg);transition:border-color .2s,box-shadow .2s}
.field input:focus,.field select:focus{outline:none;border-color:var(--rose);box-shadow:0 0 0 4px rgba(142,59,86,.12)}
.field .err{font-size:.78rem;color:#b23b4e;min-height:1em}
.two{display:grid;grid-template-columns:1fr 1fr;gap:1rem}
.chips{display:grid;grid-template-columns:repeat(2,1fr);gap:.6rem}
.chip{position:relative;cursor:pointer}
.chip input{position:absolute;opacity:0}
.chip span{display:flex;justify-content:space-between;align-items:center;padding:.85rem 1rem;border-radius:12px;border:1.5px solid var(--line);font-size:.9rem;font-weight:500;transition:all .2s}
.chip span em{font-style:normal;font-weight:700;color:var(--rose)}
.chip input:checked+span{border-color:var(--rose);background:var(--blush);color:var(--plum);box-shadow:0 0 0 4px rgba(142,59,86,.08)}
.chip input:focus-visible+span{outline:3px solid var(--gold);outline-offset:2px}
.slots{display:grid;grid-template-columns:repeat(4,1fr);gap:.5rem;max-height:200px;overflow:auto;padding-right:.25rem}
.slot{padding:.6rem .3rem;border-radius:10px;border:1.5px solid var(--line);background:#fff;font-size:.82rem;font-weight:600;cursor:pointer;transition:all .2s}
.slot:hover{border-color:var(--rose-2)}
.slot[aria-pressed="true"]{background:var(--plum);border-color:var(--plum);color:#fff}
.slot:disabled{opacity:.35;cursor:not-allowed;text-decoration:line-through}
.summary{display:flex;justify-content:space-between;align-items:center;padding:1rem 1.2rem;margin:1.2rem 0;border-radius:14px;background:var(--blush);color:var(--plum);font-size:.9rem}
.summary strong{font-family:var(--serif);font-size:1.5rem}
.form-card .btn{width:100%}
.success{display:none;text-align:center;padding:1rem 0}
.success.show{display:block;animation:pop .5s both}
.success .tick{width:72px;height:72px;margin:0 auto 1rem;border-radius:50%;display:grid;place-items:center;background:#e5f3ec;color:var(--ok)}
.demo-note{margin-top:1rem;font-size:.78rem;color:var(--muted);text-align:center}
@media (max-width:900px){.book-grid{grid-template-columns:1fr}.slots{grid-template-columns:repeat(3,1fr)}}

/* FAQ */
.faq{display:grid;gap:.8rem;max-width:820px}
details{border-radius:16px;background:#fff;border:1px solid var(--line);padding:0 1.3rem;transition:box-shadow .2s}
details[open]{box-shadow:var(--shadow)}
summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;padding:1.15rem 0;font-weight:600;color:var(--plum)}
summary::-webkit-details-marker{display:none}
summary::after{content:"+";font-size:1.4rem;color:var(--rose);transition:transform .3s}
details[open] summary::after{transform:rotate(45deg)}
details p{padding-bottom:1.15rem;color:var(--muted)}

footer{padding:3rem 0;border-top:1px solid var(--line);color:var(--muted);font-size:.88rem}
footer .wrap{display:flex;justify-content:space-between;flex-wrap:wrap;gap:1rem}

/* ---------- Chat widget ---------- */
.fab{position:fixed;right:24px;bottom:24px;z-index:60;width:64px;height:64px;border-radius:50%;border:0;cursor:pointer;display:grid;place-items:center;color:#fff;background:linear-gradient(135deg,var(--rose),var(--plum));box-shadow:0 16px 40px -10px rgba(90,42,58,.7);transition:transform .25s}
.fab:hover{transform:scale(1.06)}
.fab .dot{position:absolute;top:6px;right:6px;width:14px;height:14px;border-radius:50%;background:var(--gold);border:2px solid #fff}
.fab::before{content:"";position:absolute;inset:0;border-radius:50%;border:2px solid var(--rose-2);animation:ring 2.4s infinite}
@keyframes ring{from{transform:scale(1);opacity:.8}to{transform:scale(1.6);opacity:0}}
.chat{position:fixed;right:24px;bottom:100px;z-index:60;width:min(390px,calc(100vw - 32px));height:min(620px,calc(100vh - 130px));display:flex;flex-direction:column;border-radius:26px;overflow:hidden;background:#fff;box-shadow:0 30px 80px -20px rgba(42,21,32,.55);transform-origin:bottom right;transform:scale(.6) translateY(30px);opacity:0;pointer-events:none;transition:transform .35s cubic-bezier(.2,.9,.3,1.2),opacity .25s}
.chat.open{transform:none;opacity:1;pointer-events:auto}
.chat-head{display:flex;align-items:center;gap:.8rem;padding:1.1rem 1.2rem;color:#fff;background:linear-gradient(135deg,var(--rose),var(--plum))}
.avatar{position:relative;width:42px;height:42px;border-radius:14px;display:grid;place-items:center;background:rgba(255,255,255,.15);color:var(--gold-2)}
.avatar::after{content:"";position:absolute;bottom:-2px;right:-2px;width:12px;height:12px;border-radius:50%;background:#4ade80;border:2px solid var(--plum)}
.chat-head strong{display:block;font-size:.98rem}
.chat-head small{opacity:.8;font-size:.76rem}
.chat-head button{margin-left:auto;background:rgba(255,255,255,.15);border:0;border-radius:10px;width:34px;height:34px;color:#fff;cursor:pointer}
.chat-body{flex:1;overflow-y:auto;padding:1.1rem;display:flex;flex-direction:column;gap:.6rem;background:linear-gradient(180deg,#fff7f7,#fff)}
.msg{max-width:84%;padding:.7rem .95rem;border-radius:18px;font-size:.9rem;line-height:1.5;animation:pop .3s both;white-space:pre-line}
.msg.u{align-self:flex-end;background:linear-gradient(135deg,var(--rose),var(--plum));color:#fff;border-bottom-right-radius:6px}
.msg.a{align-self:flex-start;background:var(--blush);color:var(--plum);border-bottom-left-radius:6px}
.tool{align-self:flex-start;display:inline-flex;align-items:center;gap:.4rem;font-size:.72rem;font-weight:600;letter-spacing:.04em;padding:.3rem .65rem;border-radius:999px;background:#fff;border:1px dashed var(--gold);color:var(--gold)}
.typing{align-self:flex-start;display:flex;gap:4px;padding:.85rem 1rem;border-radius:18px;background:var(--blush)}
.typing i{width:7px;height:7px;border-radius:50%;background:var(--rose-2);animation:bounce 1s infinite}
.typing i:nth-child(2){animation-delay:.15s}.typing i:nth-child(3){animation-delay:.3s}
@keyframes bounce{0%,60%,100%{transform:none;opacity:.5}30%{transform:translateY(-5px);opacity:1}}
.quick{display:flex;gap:.45rem;overflow-x:auto;padding:.7rem 1rem 0;scrollbar-width:none}
.quick button{flex:none;padding:.45rem .85rem;border-radius:999px;border:1px solid var(--line);background:#fff;font-size:.78rem;font-weight:500;color:var(--plum);cursor:pointer;transition:all .2s}
.quick button:hover{background:var(--blush);border-color:var(--rose-2)}
.chat-form{display:flex;gap:.5rem;padding:.8rem 1rem 1rem}
.chat-form input{flex:1;padding:.8rem 1rem;border-radius:14px;border:1.5px solid var(--line);background:var(--bg)}
.chat-form input:focus{outline:none;border-color:var(--rose)}
.chat-form button{width:46px;border-radius:14px;border:0;background:var(--plum);color:#fff;cursor:pointer;display:grid;place-items:center}

.js .reveal{opacity:0;transform:translateY(24px);transition:opacity .8s,transform .8s}
.js .reveal.in{opacity:1;transform:none}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}.reveal{opacity:1;transform:none}}
</style>
</head>
<body>

<!-- SVG icons -->
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <symbol id="i-scissors" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/></symbol>
  <symbol id="i-beard" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 6v4a8 8 0 0 0 16 0V6"/><path d="M9 14c1 .8 2 1 3 1s2-.2 3-1"/><path d="M12 22v-3"/></symbol>
  <symbol id="i-drop" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 2.5S5 10 5 15a7 7 0 0 0 14 0c0-5-7-12.5-7-12.5Z"/><path d="M9 15a3 3 0 0 0 3 3"/></symbol>
  <symbol id="i-spark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/></symbol>
  <symbol id="i-chat" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/></symbol>
  <symbol id="i-clock" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></symbol>
  <symbol id="i-pin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12Z"/><circle cx="12" cy="9" r="2.5"/></symbol>
  <symbol id="i-cal" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></symbol>
  <symbol id="i-send" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m22 2-7 20-4-9-9-4 20-7Z"/></symbol>
  <symbol id="i-x" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></symbol>
  <symbol id="i-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m5 12 5 5L20 7"/></symbol>
</svg>

<header class="nav" id="nav">
  <div class="wrap">
    <a href="#top" class="brand"><span class="brand-mark"><svg width="20" height="20"><use href="#i-scissors"/></svg></span>Okara Hair Salon</a>
    <nav class="nav-links" aria-label="Main">
      <a href="#services">Services</a><a href="#how">How it works</a><a href="#book">Book</a><a href="#faq">FAQ</a><a href="/admin">Admin</a>
    </nav>
    <a href="#book" class="btn btn-primary">Book now</a>
  </div>
</header>

<main id="top">
  <!-- Hero -->
  <section class="hero">
    <span class="petal" style="width:120px;height:120px;top:60px;left:-30px;transform:rotate(20deg)"></span>
    <span class="petal" style="width:70px;height:70px;bottom:40px;right:40%;transform:rotate(-30deg)"></span>
    <div class="wrap">
      <div>
        <span class="eyebrow">Okara · Punjab · Pakistan</span>
        <h1>Look sharp.<br><em>Book in seconds.</em></h1>
        <p class="lead">Ask our AI assistant anything — in English or Roman Urdu. It checks real free time and books your seat straight into our calendar.</p>
        <div class="hero-cta">
          <button class="btn btn-primary" data-open-chat><svg width="18" height="18"><use href="#i-chat"/></svg>Chat with AI</button>
          <a href="#services" class="btn btn-ghost">See prices</a>
        </div>
        <div class="hero-meta">
          <div><strong>7 days</strong>a week</div>
          <div><strong>10am–10pm</strong>every day</div>
          <div><strong>Rs. 300+</strong>starting price</div>
        </div>
      </div>
      <div class="hero-card" aria-label="Example chat">
        <span class="float-badge">AI Assistant</span>
        <div class="bubble u">Salam! Kal 5 baje haircut ho sakta hai?</div>
        <div class="bubble a">Wa alaikum salam! Kal 5:00 PM free hai ✅ Apna naam aur phone number bata dein.</div>
        <div class="bubble u">Ali, 0300-1234567</div>
        <div class="bubble a">Shukriya Ali! Aap ki booking confirm ho gayi. 💇‍♂️</div>
        <div class="cal-chip"><i></i><div><strong style="color:var(--plum)">Haircut — Ali</strong><br><span style="color:var(--muted)">Added to Google Calendar · 5:00–5:30 PM</span></div></div>
      </div>
    </div>
  </section>

  <!-- Services -->
  <section id="services">
    <div class="wrap">
      <div class="section-head reveal">
        <div><span class="eyebrow">Services</span><h2>Simple prices. No surprises.</h2></div>
        <p class="lead">Every price is fixed. Our AI only tells you prices from this list — it never guesses.</p>
      </div>
      <div class="services" id="serviceGrid"></div>
    </div>
  </section>

  <!-- How it works -->
  <section id="how" class="how">
    <div class="wrap">
      <div class="section-head reveal">
        <div><span class="eyebrow">How it works</span><h2>Three steps. That's it.</h2></div>
        <p class="lead">Talk to the assistant like you talk to a person.</p>
      </div>
      <div class="steps">
        <div class="step reveal"><b>1</b><h3>Ask</h3><p>Ask about price, timing or anything else. English or Roman Urdu — it replies in your language.</p></div>
        <div class="step reveal"><b>2</b><h3>Check</h3><p>The assistant checks Google Calendar for free time. It never guesses a slot.</p></div>
        <div class="step reveal"><b>3</b><h3>Book</h3><p>Give your name and phone. Your booking is saved and added to our calendar.</p></div>
      </div>
    </div>
  </section>

  <!-- Booking -->
  <section id="book">
    <div class="wrap book-grid">
      <div class="reveal">
        <span class="eyebrow">Book a visit</span>
        <h2>Pick a time that suits you.</h2>
        <p class="lead">Prefer a form? Fill it here. Or tap the chat button and let the AI do it for you.</p>
        <div class="info-list">
          <div class="info"><span class="ic"><svg width="20" height="20"><use href="#i-clock"/></svg></span><div><strong>Open every day</strong><span>Monday to Sunday, 10:00 AM – 10:00 PM</span></div></div>
          <div class="info"><span class="ic"><svg width="20" height="20"><use href="#i-pin"/></svg></span><div><strong>Okara, Punjab</strong><span>Pakistan</span></div></div>
          <div class="info"><span class="ic"><svg width="20" height="20"><use href="#i-cal"/></svg></span><div><strong>Synced with Google Calendar</strong><span>Your booking shows on our calendar instantly.</span></div></div>
        </div>
      </div>

      <div class="form-card reveal">
        <form id="bookForm" novalidate>
          <div class="stepper" aria-hidden="true"><span class="on"></span><span></span><span></span></div>
          <div class="field"><label>1. Choose a service</label><div class="chips" id="serviceChips"></div><span class="err" id="e-service"></span></div>
          <div class="two">
            <div class="field"><label for="date">2. Date</label><input type="date" id="date" required><span class="err" id="e-date"></span></div>
            <div class="field"><label>Selected time</label><input id="timeShow" readonly placeholder="Pick below"><span class="err" id="e-time"></span></div>
          </div>
          <div class="field"><label>Available times</label><div class="slots" id="slots" role="group" aria-label="Time slots"></div></div>
          <div class="two">
            <div class="field"><label for="name">3. Your name</label><input id="name" autocomplete="name" placeholder="e.g. Ali Raza" required><span class="err" id="e-name"></span></div>
            <div class="field"><label for="phone">Phone</label><input id="phone" type="tel" autocomplete="tel" placeholder="03XX-XXXXXXX" required><span class="err" id="e-phone"></span></div>
          </div>
          <div class="summary"><span id="sumText">No service chosen</span><strong id="sumPrice">Rs. 0</strong></div>
          <button class="btn btn-primary" type="submit"><svg width="18" height="18"><use href="#i-cal"/></svg>Confirm booking</button>
          <p class="demo-note">Design preview — real booking and Google Calendar sync are added in Step 5–6.</p>
        </form>
        <div class="success" id="success" role="status" aria-live="polite">
          <div class="tick"><svg width="34" height="34"><use href="#i-check"/></svg></div>
          <h3 style="font-size:2rem">Booking received!</h3>
          <p class="lead" style="margin:0.5rem auto 1.4rem" id="successText"></p>
          <button class="btn btn-ghost" id="again">Book another</button>
        </div>
      </div>
    </div>
  </section>

  <!-- FAQ -->
  <section id="faq">
    <div class="wrap">
      <div class="section-head reveal"><div><span class="eyebrow">FAQ</span><h2>Quick answers</h2></div></div>
      <div class="faq" id="faqList"></div>
    </div>
  </section>
</main>

<footer>
  <div class="wrap">
    <span>© <span id="yr"></span> Okara Hair Salon · AI Salon Booking Assistant</span>
    <span>Laravel 11 · Livewire 3 · Tailwind · Google Calendar</span>
  </div>
</footer>

<!-- Chat widget -->
<button class="fab" id="fab" aria-label="Open chat" aria-expanded="false" aria-controls="chat"><svg width="28" height="28"><use href="#i-chat"/></svg><span class="dot"></span></button>
<div class="chat" id="chat" role="dialog" aria-label="AI salon assistant">
  <div class="chat-head">
    <span class="avatar"><svg width="22" height="22"><use href="#i-scissors"/></svg></span>
    <div><strong>Salon Assistant</strong><small>Online · replies in your language</small></div>
    <button id="closeChat" aria-label="Close chat"><svg width="16" height="16" style="margin:auto"><use href="#i-x"/></svg></button>
  </div>
  <div class="chat-body" id="chatBody" aria-live="polite"></div>
  <div class="quick" id="quick"></div>
  <form class="chat-form" id="chatForm">
    <input id="chatInput" placeholder="Type a message…" autocomplete="off" aria-label="Message">
    <button aria-label="Send"><svg width="18" height="18"><use href="#i-send"/></svg></button>
  </form>
</div>

<script>
/* ---------- Data (same as the database in Step 2) ---------- */
const SERVICES = [
  {key:'haircut',  name:'Haircut',    price:500,  mins:30, icon:'i-scissors', desc:'Clean cut, wash and style.'},
  {key:'beard',    name:'Beard Trim', price:300,  mins:20, icon:'i-beard',    desc:'Shape, line-up and finish.'},
  {key:'color',    name:'Hair Color', price:1500, mins:90, icon:'i-drop',     desc:'Full color by our expert.'},
  {key:'facial',   name:'Facial',     price:2000, mins:60, icon:'i-spark',    desc:'Deep clean and fresh glow.'},
];
const FAQS = [
  {q:'Haircut price?', a:'Rs. 500'},
  {q:'Beard trim price?', a:'Rs. 300'},
  {q:'Hair color time?', a:'1.5 hours'},
  {q:'Facial price?', a:'Rs. 2000'},
  {q:'Booking ke liye kya chahiye?', a:'Name, phone, service, date, time'},
];
const OPEN = 10, CLOSE = 22;
const rs = n => 'Rs. ' + n.toLocaleString('en-PK');
const fmtTime = h => { const hh = Math.floor(h), m = h % 1 ? '30' : '00'; const ap = hh >= 12 ? 'PM' : 'AM'; return `${((hh + 11) % 12) + 1}:${m} ${ap}`; };
const fmtMins = m => m < 60 ? `${m} min` : (m % 60 ? `${m/60} hours` : `${m/60} hour${m>60?'s':''}`);

/* ---------- Render services / chips / FAQ ---------- */
document.getElementById('serviceGrid').innerHTML = SERVICES.map(s => `
  <article class="svc reveal">
    <div class="svc-icon"><svg width="24" height="24"><use href="#${s.icon}"/></svg></div>
    <h3>${s.name}</h3><p>${s.desc}</p>
    <div class="price">${s.price.toLocaleString('en-PK')}<small>PKR</small></div>
    <span class="dur">≈ ${fmtMins(s.mins)}</span>
    <button type="button" data-pick="${s.key}">Book ${s.name}</button>
  </article>`).join('');
document.getElementById('serviceChips').innerHTML = SERVICES.map(s => `
  <label class="chip"><input type="radio" name="service" value="${s.key}"><span>${s.name}<em>${rs(s.price)}</em></span></label>`).join('');
document.getElementById('faqList').innerHTML = FAQS.map((f,i) => `
  <details class="reveal"${i===0?' open':''}><summary>${f.q}</summary><p>${f.a}</p></details>`).join('');
document.getElementById('yr').textContent = new Date().getFullYear();

/* ---------- Booking form ---------- */
const form = document.getElementById('bookForm'), dateEl = document.getElementById('date'), slotsEl = document.getElementById('slots');
const timeShow = document.getElementById('timeShow'), stepper = document.querySelectorAll('.stepper span');
let chosenTime = null;
const todayISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0,10); };
dateEl.min = todayISO(); dateEl.value = todayISO();

function renderSlots(){
  const isToday = dateEl.value === todayISO(), now = new Date(), nowH = now.getHours() + now.getMinutes()/60;
  let html = '';
  for (let h = OPEN; h < CLOSE; h += 0.5){
    const past = isToday && h <= nowH;
    html += `<button type="button" class="slot" data-h="${h}" aria-pressed="${chosenTime===h}" ${past?'disabled':''}>${fmtTime(h)}</button>`;
  }
  slotsEl.innerHTML = html;
}
slotsEl.addEventListener('click', e => {
  const b = e.target.closest('.slot'); if (!b || b.disabled) return;
  chosenTime = +b.dataset.h; timeShow.value = fmtTime(chosenTime); renderSlots(); updateSummary();
});
dateEl.addEventListener('change', () => { chosenTime = null; timeShow.value = ''; renderSlots(); updateSummary(); });
form.addEventListener('change', updateSummary);
form.addEventListener('input', updateSummary);

function selected(){ const r = form.querySelector('input[name=service]:checked'); return r && SERVICES.find(s => s.key === r.value); }
function updateSummary(){
  const s = selected();
  document.getElementById('sumText').textContent = s ? `${s.name} · ${fmtMins(s.mins)}${chosenTime!==null?' · '+fmtTime(chosenTime):''}` : 'No service chosen';
  document.getElementById('sumPrice').textContent = rs(s ? s.price : 0);
  const filled = [!!s, chosenTime!==null && !!dateEl.value, !!form.name.value.trim() && !!form.phone.value.trim()];
  stepper.forEach((el,i) => el.classList.toggle('on', filled.slice(0,i+1).every(Boolean) || i===0));
}
function setErr(id,msg){ document.getElementById('e-'+id).textContent = msg || ''; }
form.addEventListener('submit', e => {
  e.preventDefault();
  const s = selected(), name = form.name.value.trim(), phone = form.phone.value.replace(/[\s-]/g,'');
  let ok = true;
  setErr('service', s ? '' : (ok=false, 'Please choose a service.'));
  setErr('date', dateEl.value ? '' : (ok=false, 'Please pick a date.'));
  setErr('time', chosenTime!==null ? '' : (ok=false, 'Please pick a time.'));
  setErr('name', name.length >= 2 ? '' : (ok=false, 'Please enter your name.'));
  setErr('phone', /^(\+92|0)3\d{9}$/.test(phone) ? '' : (ok=false, 'Use a Pakistan mobile, e.g. 03001234567.'));
  if (!ok) return;
  const d = new Date(dateEl.value + 'T00:00').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'});
  document.getElementById('successText').textContent = `${name}, your ${s.name} (${rs(s.price)}) on ${d} at ${fmtTime(chosenTime)} is noted. (Demo — not yet saved to Google Calendar.)`;
  form.style.display = 'none'; document.getElementById('success').classList.add('show');
});
document.getElementById('again').addEventListener('click', () => {
  form.reset(); chosenTime = null; timeShow.value = ''; dateEl.value = todayISO(); renderSlots(); updateSummary();
  form.style.display = ''; document.getElementById('success').classList.remove('show');
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-pick]'); if (!b) return;
  form.querySelector(`input[value=${b.dataset.pick}]`).checked = true; updateSummary();
  document.getElementById('book').scrollIntoView();
});
renderSlots(); updateSummary();

/* ---------- Chat widget (demo brain — the real AI comes in Step 5) ---------- */
const chat = document.getElementById('chat'), fab = document.getElementById('fab'), body = document.getElementById('chatBody');
const input = document.getElementById('chatInput');
let greeted = false;
function toggleChat(open){
  chat.classList.toggle('open', open); fab.setAttribute('aria-expanded', open);
  if (open){ if (!greeted){ greeted = true; add('msg a', 'Assalam o alaikum! 👋 I am the salon assistant.\nAsk me about prices, timing or booking — in English or Roman Urdu.'); } setTimeout(() => input.focus(), 300); }
}
fab.addEventListener('click', () => toggleChat(!chat.classList.contains('open')));
document.getElementById('closeChat').addEventListener('click', () => toggleChat(false));
document.querySelectorAll('[data-open-chat]').forEach(b => b.addEventListener('click', () => toggleChat(true)));
document.addEventListener('keydown', e => { if (e.key === 'Escape') toggleChat(false); });

const QUICK = ['Haircut price?', 'Timing kya hai?', 'Hair color time?', 'Booking ke liye kya chahiye?', 'I want to book'];
document.getElementById('quick').innerHTML = QUICK.map(q => `<button type="button">${q}</button>`).join('');
document.getElementById('quick').addEventListener('click', e => { if (e.target.tagName === 'BUTTON') send(e.target.textContent); });
document.getElementById('chatForm').addEventListener('submit', e => { e.preventDefault(); send(input.value); });

function add(cls, text){ const d = document.createElement('div'); d.className = cls; d.textContent = text; body.appendChild(d); body.scrollTop = body.scrollHeight; return d; }
function botSay(text, tool){
  if (tool) add('tool', '⚙ ' + tool);
  const t = document.createElement('div'); t.className = 'typing'; t.innerHTML = '<i></i><i></i><i></i>'; body.appendChild(t); body.scrollTop = body.scrollHeight;
  setTimeout(() => { t.remove(); add('msg a', text); }, 650 + Math.min(text.length * 8, 900));
}
function send(text){
  text = text.trim(); if (!text) return;
  add('msg u', text); input.value = '';
  const r = reply(text); botSay(r.text, r.tool);
}

const URDU_WORDS = /\b(kya|hai|hain|ka|ki|ke|kitna|kitne|kitni|mujhe|chahiye|kab|aap|karna|karwana|nahi|theek|salam|shukriya|baal|dari|daarhi|rang|waqt|kal|aaj|baje|bataen|batayen|hoga|ho|sakta|sakti)\b/i;
function reply(text){
  const t = text.toLowerCase(), ur = URDU_WORDS.test(t);
  const L = (en, rU) => ur ? rU : en;
  const svc = SERVICES.find(s =>
    (s.key==='haircut' && /hair ?cut|cutting|baal kat|haircut/.test(t)) ||
    (s.key==='beard'   && /beard|dari|daarhi|shave/.test(t)) ||
    (s.key==='color'   && /colou?r|rang|dye/.test(t)) ||
    (s.key==='facial'  && /facial/.test(t)));

  if (/^(hi|hello|hey|salam|assalam|aoa)\b/.test(t))
    return {text: L('Hello! How can I help you today?', 'Wa alaikum salam! Main aap ki kya madad kar sakta hoon?')};
  if (/book|appointment|booking|reserve/.test(t) && /chahiye|need|require|kya/.test(t))
    return {tool:'faq lookup', text: L('For booking I need: name, phone, service, date and time.', 'Booking ke liye chahiye: naam, phone, service, date aur time.')};
  if (/book|appointment|booking|reserve/.test(t)){
    setTimeout(() => { toggleChat(false); document.getElementById('book').scrollIntoView(); }, 2600);
    return {text: L('Sure! Please share your name, phone, service, date and time. I am opening the booking form for you now.', 'Zaroor! Apna naam, phone, service, date aur time bata dein. Main booking form khol raha hoon.')};
  }
  if (svc && /time|kitna waqt|der|long|duration|lagta|lagega|waqt/.test(t))
    return {tool:'faq lookup', text: L(`${svc.name} takes about ${fmtMins(svc.mins)}.`, `${svc.name} mein taqreeban ${fmtMins(svc.mins)} lagte hain.`)};
  if (svc)
    return {tool:'faq lookup', text: L(`${svc.name} price is ${rs(svc.price)}.`, `${svc.name} ki price ${rs(svc.price)} hai.`)};
  if (/price|rate|cost|charges|kitne|list|menu/.test(t))
    return {tool:'faq lookup', text: L('Our prices:\n', 'Hamari prices:\n') + SERVICES.map(s => `• ${s.name}: ${rs(s.price)}`).join('\n')};
  if (/timing|open|close|hours|kab|khula|band|time/.test(t))
    return {text: L('We are open Monday to Sunday, 10am to 10pm.', 'Hum Monday se Sunday, subah 10 se raat 10 baje tak khule hain.')};
  if (/free|available|slot|khali/.test(t))
    return {tool:'check_availability', text: L('I will check Google Calendar for free time. (Live check comes in Step 5.) Which date and time do you want?', 'Main Google Calendar check karta hoon. (Live check Step 5 mein aayega.) Kaunsi date aur time chahiye?')};
  if (/thank|shukriya|thanks/.test(t))
    return {text: L('You are welcome! 😊', 'Koi baat nahi! 😊')};
  return {tool:'request_callback', text: L("I don't have this answer. Please share your name and phone — our team will call you back.", 'Is ka jawab mere paas nahi hai. Apna naam aur phone number dein — hamari team aap ko call karegi.')};
}

/* ---------- Small UX touches ---------- */
const nav = document.getElementById('nav');
addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 10), {passive:true});
if ('IntersectionObserver' in window){
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } }), {threshold:.12});
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));
}
setTimeout(() => document.querySelectorAll('.reveal').forEach(el => el.classList.add('in')), 2500);
</script>
</body>
</html>
