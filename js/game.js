/* ===========================================================
   Game — state machine, turns, movement animation, CPU, win.
   =========================================================== */
const Game = (() => {
  const SAVE_KEY = 'snl_save_v1';

  let S = null;              // state
  let busy = false;          // blocks input during animation/CPU
  let cpuTimer = null;
  const svgNS = 'http://www.w3.org/2000/svg';

  const els = {};
  function cache(){
    els.board      = document.getElementById('board');
    els.paths      = document.getElementById('board-paths');
    els.cells      = document.getElementById('board-cells');
    els.nums       = document.getElementById('board-nums');
    els.tokens     = document.getElementById('tokens-layer');
    els.dice       = document.getElementById('dice');
    els.diceSvg    = document.getElementById('dice-svg');
    els.diceBadge  = document.getElementById('dice-badge');
    els.turnLabel  = document.getElementById('turn-label');
    els.top        = document.getElementById('players-top');
    els.bottom     = document.getElementById('players-bottom');
    els.confetti   = document.getElementById('confetti');
    els.deco       = document.getElementById('game-deco');
  }

  // scatter big, low-opacity theme emojis around the board background
  const DECO_SPOTS = [[8,10],[88,8],[6,40],[92,38],[12,72],[86,70],[20,92],[78,90],[50,5],[48,95]];
  function buildDeco(theme){
    if (!els.deco) return;
    const set = (Board.THEME_DECO && Board.THEME_DECO[theme]) || [];
    els.deco.innerHTML = '';
    DECO_SPOTS.forEach((pos,i)=>{
      if (i>=set.length) return;
      const d = document.createElement('div');
      d.className = 'deco-emoji';
      d.textContent = set[i];
      d.style.left = pos[0]+'%'; d.style.top = pos[1]+'%';
      d.style.animationDelay = (i*0.4)+'s';
      d.style.fontSize = (34 + (i%3)*10) + 'px';
      els.deco.appendChild(d);
    });
  }

  const STEP_MS = [380,290,210,140,85];
  const CPU_MS  = [1500,1050,720,470,280];
  const stepMs = () => STEP_MS[(S.rules.animSpeed||3)-1];
  const cpuMs  = () => CPU_MS[(S.rules.cpuSpeed||3)-1];
  const wait = ms => new Promise(r=>setTimeout(r,ms));

  /* ---------------- Setup ---------------- */
  function start(config){
    cache();
    S = {
      players: config.players.map((p,i)=>({
        id:i, name:p.name, avatar:p.avatar, color:p.color, isCPU:p.isCPU,
        pos:0, started:false, finished:false, rank:0
      })),
      theme: config.theme,
      layout: config.layout || Board.layoutForTheme(config.theme),
      rules: config.rules,
      turn: 0,
      finishedCount: 0,
      over: false,
      lastRoll: 0
    };
    Sound.setEnabled(!!S.rules.sound);
    buildBoard();
    buildTokens();
    renderPlayers();
    Board.diceFace(els.diceSvg, 1);
    positionTokens(false);
    S.turn = 0;
    beginTurn();
  }

  function resume(saved){
    cache();
    S = saved; S.over = false;
    S.banked = 0; S.sixCount = 0;
    S.players.forEach(p=>{ if (p.pos > 0) p.started = true; });
    Sound.setEnabled(!!S.rules.sound);
    buildBoard();
    buildTokens();
    renderPlayers();
    Board.diceFace(els.diceSvg, S.lastRoll||1);
    positionTokens(false);
    beginTurn();
  }

  function buildBoard(){
    Board.applyTheme(S.theme);
    Board.buildCells(els.cells, S.theme, els.nums);
    buildDeco(S.theme);
    Board.renderPaths(els.paths, S.layout, S.theme);
  }

  function buildTokens(){
    els.tokens.innerHTML = '';
    S.players.forEach(p=>{
      const d = document.createElement('div');
      d.className = 'token';
      d.id = 'tok'+p.id;
      d.innerHTML = Board.tokenSVG(p.color, p.id);
      els.tokens.appendChild(d);
    });
  }

  /* ---------------- Token placement ---------------- */
  // cluster offsets so several tokens on one square don't hide each other
  const CLUSTER = [[0,0],[-2.1,-2.1],[2.1,-2.1],[-2.1,2.1],[2.1,2.1],[0,2.6]];
  function positionTokens(animate=true){
    // group by position
    const groups = {};
    S.players.forEach(p=>{ (groups[p.pos] = groups[p.pos]||[]).push(p); });
    S.players.forEach(p=>{
      const tok = document.getElementById('tok'+p.id);
      if (!animate) tok.style.transition = 'none';
      const grp = groups[p.pos];
      const idx = grp.indexOf(p);
      const base = p.pos===0 ? startPct(p.id, S.players.length) : Board.centerPct(p.pos);
      const off = p.pos===0 ? [0,0] : (CLUSTER[idx % CLUSTER.length]);
      tok.style.left = (base.x + off[0]) + '%';
      tok.style.top  = (base.y + off[1]) + '%';
      if (!animate){ void tok.offsetWidth; tok.style.transition = ''; }
    });
  }
  // off-board starting area: tuck below bottom-left corner area
  function startPct(id, n){
    const x = 7 + (id % 5) * 4.6;
    const y = 96;
    return { x, y };
  }

  /* ---------------- Players bar ---------------- */
  function renderPlayers(){
    els.top.innerHTML = ''; els.bottom.innerHTML = '';
    S.players.forEach((p,i)=>{
      const card = document.createElement('div');
      card.className = 'pcard' + (i===S.turn?' active':'') + (p.finished?' done':'');
      card.id = 'pc'+p.id;
      const rank = p.finished ? `<span class="pc-rank">${medal(p.rank)}</span>` : '';
      card.innerHTML =
        `<span class="pc-av" style="background:${p.color}">${p.avatar}</span>`+
        `<span class="pc-meta"><span class="pc-name">${escapeHtml(p.name)}</span>`+
        `<span class="pc-sq">${p.finished?'Finished':(p.pos===0?'Start':('Sq '+p.pos))} ${p.isCPU?'· CPU':''}</span></span>`+
        rank;
      (i % 2 === 0 ? els.top : els.bottom).appendChild(card);
    });
  }
  function medal(r){ return r===1?'🥇':r===2?'🥈':r===3?'🥉':('#'+r); }
  function escapeHtml(s){ return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

  function updatePlayerCards(){
    S.players.forEach((p,i)=>{
      const card = document.getElementById('pc'+p.id);
      if (!card) return;
      card.classList.toggle('active', i===S.turn && !p.finished);
      card.classList.toggle('done', p.finished);
      const sq = card.querySelector('.pc-sq');
      if (sq) sq.textContent = (p.finished?'Finished':(p.pos===0?'Start':('Sq '+p.pos))) + (p.isCPU?' · CPU':'');
      if (p.finished && !card.querySelector('.pc-rank')){
        const r=document.createElement('span'); r.className='pc-rank'; r.textContent=medal(p.rank); card.appendChild(r);
      }
    });
  }

  /* ---------------- Turn flow ---------------- */
  function cur(){ return S.players[S.turn]; }

  function beginTurn(){
    if (S.over) return;
    if (allButOneFinished()){ endGame(); return; }
    const p = cur();
    if (p.finished){ advanceTurn(); return beginTurn(); }
    S.banked = 0; S.sixCount = 0;   // fresh turn: no banked sixes
    armDice();
  }

  // Arm the dice for the current player — used at the start of a turn AND
  // for a bonus re-roll after a six (which keeps the banked total).
  function armDice(){
    const p = cur();
    updatePlayerCards();
    const base = p.isCPU ? `${p.name} (CPU)` : `${p.name}'s turn`;
    const bonus = (S.banked>0 || S.sixCount>0);
    els.turnLabel.textContent = bonus
      ? `${p.name} · roll again${S.banked>0?` (+${S.banked})`:''}`
      : base;
    if (els.diceBadge){
      if (bonus){
        els.diceBadge.textContent = S.banked>0 ? `+${S.banked} · roll again` : '🎲 roll again';
        els.diceBadge.hidden = false;
      } else {
        els.diceBadge.hidden = true;
      }
    }
    els.dice.classList.remove('disabled','nudge','ready');
    setActiveToken();
    save();
    if (p.isCPU){
      els.dice.classList.add('disabled');
      cpuTimer = setTimeout(()=>doRoll(), S.banked>0 ? Math.max(350, cpuMs()*0.55) : cpuMs());
    } else if (S.rules.autoroll){
      els.dice.classList.add('disabled','ready');
      cpuTimer = setTimeout(()=>doRoll(), Math.max(400, cpuMs()*0.6));
    } else {
      els.dice.classList.add('nudge');
    }
  }

  function setActiveToken(){
    S.players.forEach(p=>{
      const t = document.getElementById('tok'+p.id);
      if (t) t.classList.toggle('bob', p.id===cur().id && !p.finished);
    });
  }
  function clearActiveToken(){
    S.players.forEach(p=>{ const t=document.getElementById('tok'+p.id); if(t) t.classList.remove('bob'); });
  }

  function allButOneFinished(){
    const active = S.players.filter(p=>!p.finished).length;
    if (S.rules.placings) return active <= 1;      // keep going until one remains
    return S.players.some(p=>p.finished);           // first to finish ends it
  }

  function onDiceClick(){
    if (busy || S.over) return;
    const p = cur();
    if (p.isCPU) return;
    doRoll();
  }

  async function doRoll(){
    if (busy || S.over) return;
    busy = true;
    clearActiveToken();
    if (els.diceBadge) els.diceBadge.hidden = true;
    els.dice.classList.add('disabled');
    els.dice.classList.remove('nudge');
    const value = 1 + Math.floor(Math.random()*6);   // fair, uniform
    S.lastRoll = value;
    Sound.dice();
    // realistic tumble: the die skips & spins around the screen, then settles
    const dur = 850;
    const anim = tumbleDice(dur);
    const t0 = performance.now();
    await new Promise(res=>{
      const iv = setInterval(()=>{
        Board.diceFace(els.diceSvg, 1+Math.floor(Math.random()*6));
        if (performance.now()-t0 > dur-140){ clearInterval(iv); Board.diceFace(els.diceSvg, value); res(); }
      }, 60);
    });
    try { if (anim) await anim.finished; } catch(e){}
    await resolveMove(value);
  }

  // Throw the die so it hops/spins across the board like a real one, more room in landscape.
  function tumbleDice(duration){
    const el = els.dice;
    if (!el || !el.animate) return null;
    const landscape = window.innerWidth > window.innerHeight;
    const reach = landscape ? Math.min(window.innerWidth*0.22, 260) : Math.min(window.innerWidth*0.14, 95);
    const hops = 5;
    const frames = [{ transform:'translate(0px,0px) rotate(0deg) scale(1)', offset:0 }];
    let rot = 0;
    for (let i=1;i<hops;i++){
      const off = i/hops;
      const x = (Math.random()*2-1) * reach * (1 - off*0.45);
      const y = -Math.abs(Math.random()) * reach * 0.55 * (1 - off);  // bounce upward, settling
      rot += 160 + Math.random()*260;
      const sc = 1 + (Math.random()*0.18 - 0.05);
      frames.push({ transform:`translate(${x|0}px,${y|0}px) rotate(${rot|0}deg) scale(${sc.toFixed(2)})`, offset:off });
    }
    rot = Math.ceil((rot+200)/360)*360;                 // land upright (multiple of 360)
    frames.push({ transform:`translate(0px,0px) rotate(${rot}deg) scale(1)`, offset:1 });
    return el.animate(frames, { duration, easing:'cubic-bezier(.2,.62,.3,1)' });
  }

  async function resolveMove(value){
    const p = cur();

    // ---- Opening: token stays off-board until a 1 or 6, then enters on square 1 ----
    if (S.rules.openStart && !p.started){
      if (value === 1 || value === 6){
        p.started = true;
        p.pos = 1;
        const tok = document.getElementById('tok'+p.id);
        if (tok) tok.style.setProperty('--step', stepMs()+'ms');
        if (tok) restartClass(tok, 'hop');
        positionTokens(true);
        updatePlayerCards();
        await wait(stepMs()+160);
        Sound.step();
        spawnEmoji(Board.centerPct(1), '✨');
        // Opening only places the token on square 1 (no climb/snake/win).
        // A 6 still earns another roll; opening with a 1 ends the turn.
        if (value === 6 && S.rules.sixBank){
          S.sixCount = 1;          // counts toward "three 6s in a row"
          busy = false;
          armDice();
          return;
        }
      } else {
        await wait(220);
      }
      return endTurn();
    }

    // ---- Sixes: bank and roll again; three in a row cancels the whole turn ----
    if (S.rules.sixBank && value === 6){
      S.sixCount++;
      if (S.sixCount >= 3){
        S.banked = 0; S.sixCount = 0;
        els.turnLabel.textContent = 'Three 6s — turn cancelled!';
        if (els.dice) restartClass(els.dice, 'nudge');
        await wait(800);
        return endTurn();          // no movement at all
      }
      S.banked += 6;
      busy = false;
      armDice();                   // same player rolls again, keeping the banked total
      return;
    }

    // ---- Move by banked sixes + this roll ----
    const total = (S.rules.sixBank ? S.banked : 0) + value;
    S.banked = 0; S.sixCount = 0;

    let target = p.pos + total;
    if (target > 100){
      if (S.rules.exact){ await wait(200); return endTurn(); }  // overshoot: no move
      target = 100;
    }

    await moveStepwise(p, p.pos, target);
    p.pos = target;
    positionTokens(true);
    updatePlayerCards();

    if (await resolveFeatures(p) === true) return;
    endTurn();
  }

  // Resolve whatever sits on the player's current square (finish / ladder / snake).
  // Returns true if the game ended, 'finished' if this player finished, else false.
  async function resolveFeatures(p){
    if (p.pos === 100){
      p.finished = true; p.rank = ++S.finishedCount;
      await celebrateFinish(p);
      if (allButOneFinished()){ endGame(); return true; }
      return 'finished';
    }
    if (S.layout.ladders[p.pos]){
      const to = S.layout.ladders[p.pos];
      await climbLadder(p, p.pos, to);
      p.pos = to; positionTokens(true); updatePlayerCards();
      if (p.pos === 100){
        p.finished = true; p.rank = ++S.finishedCount;
        await celebrateFinish(p);
        if (allButOneFinished()){ endGame(); return true; }
        return 'finished';
      }
    } else if (S.layout.snakes[p.pos]){
      const to = S.layout.snakes[p.pos];
      await slideSnake(p, p.pos, to);
      p.pos = to; positionTokens(true); updatePlayerCards();
    }
    return false;
  }

  function endTurn(extraTurn){
    save();
    busy = false;
    if (S.over) return;
    if (!extraTurn){ advanceTurn(); }
    beginTurn();
  }

  function advanceTurn(){
    let n = S.players.length, guard=0;
    do { S.turn = (S.turn+1) % n; guard++; }
    while (S.players[S.turn].finished && guard<=n);
  }

  /* ---------------- FX helpers (emojis, sparkles) ---------------- */
  function fxEl(cls, pct, setup){
    const d = document.createElement('div');
    d.className = cls;
    d.style.left = pct.x+'%'; d.style.top = pct.y+'%';
    if (setup) setup(d);
    els.board.appendChild(d);
    return d;
  }
  function spawnEmoji(pct, emoji){
    const d = fxEl('fx-emoji', pct, e=>e.textContent=emoji);
    setTimeout(()=>d.remove(), 1300);
  }
  function sparkleBurst(pct, n=8, color='#ffd23f'){
    for (let i=0;i<n;i++){
      const ang = Math.random()*Math.PI*2, dist = 16 + Math.random()*34;
      const d = fxEl('fx-spark', pct, e=>{
        e.style.setProperty('--spk', color);
        e.style.setProperty('--dx', Math.cos(ang)*dist+'px');
        e.style.setProperty('--dy', Math.sin(ang)*dist+'px');
      });
      setTimeout(()=>d.remove(), 760);
    }
  }
  function restartClass(elm, cls){
    elm.classList.remove(cls); void elm.getBoundingClientRect(); elm.classList.add(cls);
  }
  const CLIMB_EMOJI = ['😃','🤩','🚀','⬆️','🪜'];
  const rand = arr => arr[(Math.random()*arr.length)|0];

  /* ---------------- Movement animations ---------------- */
  async function moveStepwise(p, from, to){
    const tok = document.getElementById('tok'+p.id);
    tok.classList.add('lift');
    tok.style.setProperty('--step', stepMs()+'ms');
    for (let sq=from+1; sq<=to; sq++){
      const c = Board.centerPct(sq);
      tok.style.left = c.x+'%'; tok.style.top = c.y+'%';
      tok.classList.remove('jump'); void tok.offsetWidth; tok.classList.add('jump');
      Sound.step();
      await wait(stepMs()*0.9);
    }
    tok.classList.remove('jump','lift');
  }

  async function climbLadder(p, from, to){
    const tok = document.getElementById('tok'+p.id);
    tok.classList.add('lift');
    const a = Board.centerPct(from), b = Board.centerPct(to);
    const rungs = Math.max(3, Math.min(9, Math.round(Math.hypot(b.x-a.x, b.y-a.y)/9)));
    const hop = Math.max(130, stepMs()*1.35);
    tok.style.setProperty('--hop', hop+'ms');
    tok.style.setProperty('--step', hop+'ms');
    spawnEmoji(a, rand(CLIMB_EMOJI));
    Sound.ladder();
    for (let i=1;i<=rungs;i++){
      const t=i/rungs;
      const x=a.x+(b.x-a.x)*t, y=a.y+(b.y-a.y)*t;
      tok.style.left=x+'%'; tok.style.top=y+'%';
      restartClass(tok, 'climb');
      sparkleBurst({x,y}, 4, '#fff6c2');
      Sound.step();
      await wait(hop*0.82);
    }
    tok.classList.remove('climb','lift');
    sparkleBurst(b, 14, '#ffd23f');
    spawnEmoji(b, '🎉');
    await wait(120);
  }

  // slide along the actual curved snake body using path sampling
  let samplePath = null;
  function ensureSamplePath(){
    if (!samplePath){
      samplePath = document.createElementNS(svgNS,'path');
    }
    return samplePath;
  }
  async function slideSnake(p, head, tail){
    const tok = document.getElementById('tok'+p.id);
    tok.classList.add('lift');
    const hp = Board.centerPct(head), tp = Board.centerPct(tail);

    // 1) the snake chomps
    const headEl = els.paths.querySelector('#sh'+head);
    if (headEl) restartClass(headEl, 'chomp');
    Sound.snake();
    spawnEmoji(hp, '😋');

    // 2) token gets gulped (squish small)
    tok.classList.add('gulp');
    await wait(240);
    tok.classList.remove('gulp');
    spawnEmoji(hp, rand(['😱','😮','🙀']));

    // 3) slide down along the actual curved body, wiggling
    const { d } = Board.snakePath(head, tail);
    const path = ensureSamplePath();
    path.setAttribute('d', d);
    let total = 0; try { total = path.getTotalLength(); } catch(e){ total = 0; }
    tok.classList.add('sliding');
    if (total > 0){
      const steps = Math.max(16, Math.round(total/34));
      const per = Math.max(16, (stepMs()*3.4)/steps);
      tok.style.setProperty('--step', (per+10)+'ms');
      for (let i=1;i<=steps;i++){
        const pt = path.getPointAtLength((i/steps)*total);
        tok.style.left = (pt.x/10)+'%'; tok.style.top = (pt.y/10)+'%';
        await wait(per);
      }
    } else {
      tok.style.left=tp.x+'%'; tok.style.top=tp.y+'%'; await wait(400);
    }
    tok.classList.remove('sliding');

    // 4) dizzy spin + squash landing
    tok.classList.add('dizzy'); spawnEmoji(tp, '😵‍💫');
    await wait(680); tok.classList.remove('dizzy');
    restartClass(tok, 'squash');
    await wait(420); tok.classList.remove('squash');
    tok.classList.remove('lift');
  }

  async function celebrateFinish(p){
    const tok = document.getElementById('tok'+p.id);
    if (tok) tok.classList.add('celebrate');
    spawnEmoji(Board.centerPct(100), '🏆');
    sparkleBurst(Board.centerPct(100), 20, '#ffd23f');
    burstConfetti(els.confetti, 110);
    Sound.win();
    await wait(650);
  }

  /* ---------------- End game ---------------- */
  function endGame(){
    S.over = true;
    busy = false;
    clearTimeout(cpuTimer);
    // assign ranks to any not yet finished (by position)
    const remaining = S.players.filter(p=>!p.finished).sort((a,b)=>b.pos-a.pos);
    remaining.forEach(p=>{ p.finished=true; p.rank=++S.finishedCount; });
    updatePlayerCards();
    clearSave();
    recordHistory();
    if (typeof onGameOver === 'function') onGameOver(rankedPlayers());
  }
  function rankedPlayers(){ return [...S.players].sort((a,b)=>a.rank-b.rank); }

  /* ---------------- Confetti ---------------- */
  function burstConfetti(canvas, count){
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width; canvas.height = rect.height;
    const colors = ['#ffcf4a','#ff7eb3','#6be1ff','#7ed957','#b980ff','#ff914d'];
    const parts = [];
    for (let i=0;i<count;i++){
      parts.push({ x:canvas.width/2+(Math.random()-.5)*80, y:canvas.height*0.35,
        vx:(Math.random()-.5)*10, vy:-6-Math.random()*8, g:0.3+Math.random()*0.2,
        s:4+Math.random()*6, c:colors[(Math.random()*colors.length)|0], r:Math.random()*6, vr:(Math.random()-.5)*0.4 });
    }
    let frames=0;
    function tick(){
      ctx.clearRect(0,0,canvas.width,canvas.height);
      parts.forEach(pt=>{
        pt.vy+=pt.g; pt.x+=pt.vx; pt.y+=pt.vy; pt.r+=pt.vr;
        ctx.save(); ctx.translate(pt.x,pt.y); ctx.rotate(pt.r);
        ctx.fillStyle=pt.c; ctx.fillRect(-pt.s/2,-pt.s/2,pt.s,pt.s*0.6); ctx.restore();
      });
      frames++;
      if (frames<140) requestAnimationFrame(tick);
      else ctx.clearRect(0,0,canvas.width,canvas.height);
    }
    tick();
  }

  /* ---------------- Persistence ---------------- */
  function save(){ try { if(!S.over) localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch(e){} }
  function clearSave(){ try { localStorage.removeItem(SAVE_KEY); } catch(e){} }
  function hasSave(){ try { return !!localStorage.getItem(SAVE_KEY); } catch(e){ return false; } }
  function loadSave(){ try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch(e){ return null; } }

  function recordHistory(){
    try {
      const H = JSON.parse(localStorage.getItem('snl_hist_v1')||'{"games":[],"stats":{}}');
      const ranked = rankedPlayers();
      H.games.unshift({ when:Date.now(), theme:S.theme,
        results: ranked.map(p=>({name:p.name, rank:p.rank, cpu:p.isCPU})) });
      H.games = H.games.slice(0,30);
      ranked.forEach(p=>{
        const key = (p.isCPU?'🤖 ':'')+p.name;
        const st = H.stats[key] || {games:0,wins:0};
        st.games++; if (p.rank===1) st.wins++;
        H.stats[key]=st;
      });
      localStorage.setItem('snl_hist_v1', JSON.stringify(H));
    } catch(e){}
  }

  /* ---------------- Controls ---------------- */
  function restart(){
    clearTimeout(cpuTimer); busy=false;
    S.players.forEach(p=>{ p.pos=0; p.started=false; p.finished=false; p.rank=0; });
    S.finishedCount=0; S.over=false; S.turn=0;
    positionTokens(false); renderPlayers();
    beginTurn();
  }
  function quit(){ clearTimeout(cpuTimer); busy=false; clearSave(); }
  function pauseCPU(){ clearTimeout(cpuTimer); }
  function resumeFromPause(){ if (!S.over && (cur().isCPU || S.rules.autoroll) && !busy){ cpuTimer=setTimeout(()=>doRoll(), cpuMs()); } }

  let onGameOver = null;
  function setGameOverHandler(fn){ onGameOver = fn; }

  return { start, resume, restart, quit, pauseCPU, resumeFromPause,
           onDiceClick, hasSave, loadSave, clearSave, setGameOverHandler,
           get state(){ return S; } };
})();
