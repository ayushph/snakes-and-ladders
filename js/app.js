/* ===========================================================
   App — menu setup, modals, responsive board fit, PWA glue.
   =========================================================== */
(() => {
  const AVATARS = ['🦊','🐼','🐸','🐵','🦁','🐶','🐱','🐧','🦄','🐯','🐨','🐷','🐙','🦖','🚀','⭐️'];
  const COLORS  = ['#ff5470','#2bb3ff','#ffd23f','#49d49d','#b980ff','#ff914d'];
  const $ = id => document.getElementById(id);
  const PREFS_KEY = 'snl_prefs_v1';

  // ----- menu player model -----
  let players = [
    { name:'Player 1', avatar:'🦊', color:COLORS[0], isCPU:false },
    { name:'Player 2', avatar:'🐼', color:COLORS[1], isCPU:true  }
  ];
  let theme = 'classic';

  /* ---------------- Screens ---------------- */
  function show(screen){
    document.querySelectorAll('.screen').forEach(s=>s.classList.remove('is-active'));
    $(screen).classList.add('is-active');
    if (screen==='screen-game') requestAnimationFrame(fitBoard);
  }

  /* ---------------- Player list ---------------- */
  function renderPlayers(){
    const list = $('player-list');
    list.innerHTML = '';
    players.forEach((p,i)=>{
      const row = document.createElement('div');
      row.className = 'player-row';
      row.innerHTML =
        `<button class="player-avatar" data-i="${i}" style="background:${p.color}">${p.avatar}</button>`+
        `<input class="player-name" data-i="${i}" value="${escapeAttr(p.name)}" maxlength="14" />`+
        `<select class="player-type" data-i="${i}">
           <option value="human" ${!p.isCPU?'selected':''}>Human</option>
           <option value="cpu" ${p.isCPU?'selected':''}>CPU</option>
         </select>`;
      const dots = document.createElement('div');
      dots.className = 'color-dots';
      COLORS.forEach(c=>{
        const d = document.createElement('button');
        d.className = 'color-dot'+(c===p.color?' sel':'');
        d.style.background = c; d.dataset.i=i; d.dataset.c=c;
        dots.appendChild(d);
      });
      row.appendChild(dots);
      list.appendChild(row);
    });
    $('player-count-label').textContent = players.length+' players';
    $('remove-player').disabled = players.length<=1;
    $('add-player').disabled = players.length>=4;
  }

  function onListClick(e){
    const av = e.target.closest('.player-avatar');
    if (av){ const i=+av.dataset.i; cycleAvatar(i); Sound.click(); return; }
    const dot = e.target.closest('.color-dot');
    if (dot){ const i=+dot.dataset.i; assignColor(i, dot.dataset.c); Sound.click(); return; }
  }
  function cycleAvatar(i){
    const idx = AVATARS.indexOf(players[i].avatar);
    players[i].avatar = AVATARS[(idx+1)%AVATARS.length];
    renderPlayers(); savePrefs();
  }
  function assignColor(i, c){
    // swap if another player already uses it
    const other = players.findIndex((p,j)=>j!==i && p.color===c);
    if (other>=0) players[other].color = players[i].color;
    players[i].color = c;
    renderPlayers(); savePrefs();
  }
  function onListInput(e){
    if (e.target.classList.contains('player-name')){ players[+e.target.dataset.i].name = e.target.value || ('Player '+(+e.target.dataset.i+1)); }
  }
  function onListChange(e){
    if (e.target.classList.contains('player-type')){ players[+e.target.dataset.i].isCPU = e.target.value==='cpu'; }
  }

  function addPlayer(){
    if (players.length>=4) return;
    const used = players.map(p=>p.color);
    const color = COLORS.find(c=>!used.includes(c)) || COLORS[players.length%COLORS.length];
    const av = AVATARS.find(a=>!players.map(p=>p.avatar).includes(a)) || AVATARS[players.length];
    players.push({ name:'Player '+(players.length+1), avatar:av, color, isCPU:true });
    renderPlayers(); savePrefs(); Sound.click();
  }
  function removePlayer(){
    if (players.length<=1) return;
    players.pop(); renderPlayers(); savePrefs(); Sound.click();
  }

  /* ---------------- Theme grid ---------------- */
  function renderThemes(){
    const grid = $('theme-grid'); grid.innerHTML='';
    Board.THEME_ORDER.forEach(key=>{
      const th = Board.THEMES[key];
      const c = document.createElement('button');
      c.className = 'theme-card'+(key===theme?' sel':'');
      c.dataset.k = key;
      c.innerHTML = `<div class="swatch" style="background:${th.swatch}"></div>${th.emoji} ${th.name}`;
      grid.appendChild(c);
    });
  }
  function onThemeClick(e){
    const card = e.target.closest('.theme-card');
    if (!card) return;
    theme = card.dataset.k;
    renderThemes(); savePrefs(); Sound.click();
  }

  /* ---------------- Rules ---------------- */
  function readRules(){
    return {
      needSix:  $('rule-need-six').checked,
      extraSix: $('rule-extra-six').checked,
      exact:    $('rule-exact').checked,
      placings: $('rule-placings').checked,
      autoroll: $('rule-autoroll').checked,
      animSpeed:+$('rule-anim').value,
      cpuSpeed: +$('rule-cpu').value,
      sound:    $('rule-sound').checked
    };
  }

  /* ---------------- Remember settings per device ---------------- */
  function savePrefs(){
    try { localStorage.setItem(PREFS_KEY, JSON.stringify({ players, theme, rules: readRules() })); } catch(e){}
  }
  function loadPrefs(){
    let p; try { p = JSON.parse(localStorage.getItem(PREFS_KEY)); } catch(e){}
    if (!p) return;
    if (Array.isArray(p.players) && p.players.length>=1 && p.players.length<=4){
      players = p.players.map((x,i)=>({
        name:x.name||('Player '+(i+1)),
        avatar:x.avatar||AVATARS[i%AVATARS.length],
        color:x.color||COLORS[i%COLORS.length],
        isCPU:!!x.isCPU
      }));
    }
    if (p.theme && Board.THEMES[p.theme]) theme = p.theme;
    const r = p.rules || {};
    const setC=(id,v)=>{ const e=$(id); if(e && v!=null) e.checked=!!v; };
    const setV=(id,v)=>{ const e=$(id); if(e && v!=null) e.value=v; };
    setC('rule-need-six',r.needSix); setC('rule-extra-six',r.extraSix); setC('rule-exact',r.exact);
    setC('rule-placings',r.placings); setC('rule-autoroll',r.autoroll); setC('rule-sound',r.sound);
    setV('rule-anim',r.animSpeed); setV('rule-cpu',r.cpuSpeed);
  }

  /* ---------------- Start / modals ---------------- */
  function startGame(){
    Sound.unlock();
    savePrefs();
    const cfg = {
      players: players.map(p=>({...p})),
      theme,
      rules: readRules(),
      layout: Board.layoutForTheme(theme)
    };
    show('screen-game');
    Game.start(cfg);
  }

  function openModal(id){ $(id).classList.add('open'); }
  function closeModal(id){ $(id).classList.remove('open'); }

  Game.setGameOverHandler(ranked=>{
    const podium = $('podium'); podium.innerHTML='';
    ranked.forEach(p=>{
      const row = document.createElement('div');
      row.className = 'podium-row'+(p.rank===1?' first':'');
      row.innerHTML = `<span class="medal">${p.rank===1?'🥇':p.rank===2?'🥈':p.rank===3?'🥉':'#'+p.rank}</span>`+
        `<span class="pav" style="background:${p.color}">${p.avatar}</span>`+
        `<span class="pnm">${escapeHtml(p.name)}${p.isCPU?' <small style="opacity:.6">CPU</small>':''}</span>`;
      podium.appendChild(row);
    });
    openModal('modal-win');
    burstWin();
  });

  function burstWin(){
    const canvas = $('confetti-win'); if(!canvas) return;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    canvas.width=rect.width; canvas.height=rect.height;
    const colors=['#ffcf4a','#ff7eb3','#6be1ff','#7ed957','#b980ff','#ff914d'];
    const parts=[];
    for(let i=0;i<120;i++) parts.push({x:Math.random()*canvas.width,y:-20-Math.random()*canvas.height,
      vy:2+Math.random()*4,vx:(Math.random()-.5)*2,s:5+Math.random()*7,c:colors[(Math.random()*colors.length)|0],
      r:Math.random()*6,vr:(Math.random()-.5)*0.3});
    let f=0;
    (function tick(){
      ctx.clearRect(0,0,canvas.width,canvas.height);
      parts.forEach(p=>{p.y+=p.vy;p.x+=p.vx;p.r+=p.vr; if(p.y>canvas.height){p.y=-10;p.x=Math.random()*canvas.width;}
        ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.r);ctx.fillStyle=p.c;ctx.fillRect(-p.s/2,-p.s/2,p.s,p.s*0.6);ctx.restore();});
      f++; if(f<260 && $('modal-win').classList.contains('open')) requestAnimationFrame(tick);
      else ctx.clearRect(0,0,canvas.width,canvas.height);
    })();
  }

  /* ---------------- Stats ---------------- */
  function openStats(){
    const body = $('stats-body');
    const H = (()=>{ try{return JSON.parse(localStorage.getItem('snl_hist_v1')||'{"games":[],"stats":{}}');}catch(e){return {games:[],stats:{}};} })();
    let html = '<div class="stat-sect"><h3>Player stats</h3>';
    const keys = Object.keys(H.stats);
    if (!keys.length) html += '<div class="hist-item">No games played yet.</div>';
    keys.sort((a,b)=>H.stats[b].wins-H.stats[a].wins).forEach(k=>{
      const s=H.stats[k];
      html += `<div class="stat-line"><span>${escapeHtml(k)}</span><span>${s.wins}🏆 / ${s.games} games</span></div>`;
    });
    html += '</div><div class="stat-sect"><h3>Recent matches</h3>';
    if (!H.games.length) html += '<div class="hist-item">—</div>';
    H.games.slice(0,12).forEach(g=>{
      const date = new Date(g.when).toLocaleDateString(undefined,{month:'short',day:'numeric'});
      const win = g.results.find(r=>r.rank===1);
      html += `<div class="hist-item">${date} · ${Board.THEMES[g.theme]?.name||g.theme} · 🥇 ${escapeHtml(win?win.name:'?')}</div>`;
    });
    html += '</div>';
    body.innerHTML = html;
    openModal('modal-stats');
  }

  /* ---------------- Responsive board fit ---------------- */
  function fitBoard(){
    const wrap = document.querySelector('.game-wrap');
    const area = document.querySelector('.board-area');
    const stage = $('board-stage');
    if (!wrap || !area || !stage) return;
    const landscape = wrap.clientWidth > wrap.clientHeight;
    let size;
    if (landscape){
      // board is height-limited; reserve just enough width for the two side panels
      const H = area.clientHeight;
      const sideReserve = 2 * Math.max(128, Math.round(wrap.clientWidth * 0.14));
      const maxW = wrap.clientWidth - sideReserve;
      size = Math.min(H, maxW);
    } else {
      size = Math.min(area.clientWidth, area.clientHeight);
    }
    size = Math.max(160, Math.floor(size));
    stage.style.width = size+'px';
    stage.style.height = size+'px';
  }

  /* ---------------- No accidental zoom ---------------- */
  function preventZoom(){
    document.addEventListener('gesturestart', e=>e.preventDefault());
    document.addEventListener('gesturechange', e=>e.preventDefault());
    let lastTouch = 0;
    document.addEventListener('touchend', e=>{
      const now = Date.now();
      if (now - lastTouch <= 320) e.preventDefault();
      lastTouch = now;
    }, { passive:false });
    document.addEventListener('dblclick', e=>e.preventDefault());
  }

  /* ---------------- utils ---------------- */
  function escapeHtml(s){ return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
  function escapeAttr(s){ return escapeHtml(s); }

  /* ---------------- Wire up ---------------- */
  function init(){
    loadPrefs();
    renderPlayers();
    renderThemes();
    // persist any setting change
    $('player-list').addEventListener('input', savePrefs);
    $('player-list').addEventListener('change', savePrefs);
    document.querySelectorAll('#rule-need-six,#rule-extra-six,#rule-exact,#rule-placings,#rule-autoroll,#rule-sound,#rule-anim,#rule-cpu')
      .forEach(el=>el.addEventListener('change', savePrefs));

    $('player-list').addEventListener('click', onListClick);
    $('player-list').addEventListener('input', onListInput);
    $('player-list').addEventListener('change', onListChange);
    $('add-player').addEventListener('click', addPlayer);
    $('remove-player').addEventListener('click', removePlayer);
    $('theme-grid').addEventListener('click', onThemeClick);
    $('start-game').addEventListener('click', startGame);
    $('open-stats').addEventListener('click', openStats);

    // dice
    $('dice').addEventListener('click', ()=>{ Sound.unlock(); Game.onDiceClick(); });

    // pause modal
    $('btn-pause').addEventListener('click', ()=>{ Game.pauseCPU(); openModal('modal-pause'); });
    $('btn-menu').addEventListener('click', ()=>{ Game.pauseCPU(); openModal('modal-pause'); });
    $('pause-resume').addEventListener('click', ()=>{ closeModal('modal-pause'); Game.resumeFromPause(); });
    $('pause-restart').addEventListener('click', ()=>{ closeModal('modal-pause'); Game.restart(); });
    $('pause-quit').addEventListener('click', ()=>{ closeModal('modal-pause'); Game.quit(); show('screen-menu'); refreshResume(); });

    // win modal
    $('win-rematch').addEventListener('click', ()=>{ closeModal('modal-win'); Game.restart(); });
    $('win-menu').addEventListener('click', ()=>{ closeModal('modal-win'); show('screen-menu'); refreshResume(); });

    // stats modal
    $('stats-close').addEventListener('click', ()=>closeModal('modal-stats'));
    $('stats-clear').addEventListener('click', ()=>{
      try{ localStorage.removeItem('snl_hist_v1'); }catch(e){}
      openStats();
    });

    // resume
    $('resume-saved').addEventListener('click', ()=>{
      const saved = Game.loadSave();
      if (saved){ show('screen-game'); Game.resume(saved); }
    });
    refreshResume();

    // responsive
    window.addEventListener('resize', fitBoard);
    window.addEventListener('orientationchange', ()=>setTimeout(fitBoard,200));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', fitBoard);

    preventZoom();

    // hide install tip if already installed
    const standalone = window.navigator.standalone || window.matchMedia('(display-mode: standalone)').matches;
    if (standalone) $('install-tip').hidden = true;
  }

  function refreshResume(){
    $('resume-saved').hidden = !Game.hasSave();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
