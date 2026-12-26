/* ===========================================================
   Board — serpentine geometry, themes, layout generation,
   and all SVG rendering (snakes, ladders, dice, tokens).
   Coordinate space for SVG paths: 1000 x 1000 (10 cells of 100).
   =========================================================== */
const Board = (() => {

  /* ---------- Serpentine numbering ---------- */
  // Grid position (rowTop 0..9 from top, col 0..9 from left) -> square number
  function squareAt(rowTop, col){
    const r = 9 - rowTop;              // row from bottom
    return (r % 2 === 0) ? r*10 + col + 1 : r*10 + (9 - col) + 1;
  }
  // Square number -> {col, rowTop}
  function gridOf(n){
    const i = n - 1;
    const r = Math.floor(i / 10);      // row from bottom
    const idx = i % 10;
    const col = (r % 2 === 0) ? idx : 9 - idx;
    return { col, rowTop: 9 - r };
  }
  // Center of a square in SVG 1000-space
  function center(n){
    const g = gridOf(n);
    return { x: g.col*100 + 50, y: g.rowTop*100 + 50 };
  }
  // Center in percentage (for token placement on tokens-layer)
  function centerPct(n){
    const c = center(n);
    return { x: c.x/10, y: c.y/10 };
  }

  /* ---------- Seeded RNG (mulberry32) ---------- */
  function rng(seed){
    let a = seed >>> 0;
    return function(){
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- Layout generation with validation ---------- */
  function rowOf(n){ return Math.floor((n-1)/10); }

  function generateLayout(seed, nLadders=8, nSnakes=8){
    const rand = rng(seed);
    const ri = (lo, hi) => lo + Math.floor(rand()*(hi-lo+1));
    const used = new Set([1, 100]); // keep start & finish clean of endpoints
    const ladders = {}, snakes = {};

    function addLadder(minSpan, maxSpan){
      for (let g=0; g<400; g++){
        const bottom = ri(2, 90), span = ri(minSpan, maxSpan), top = bottom + span;
        if (top > 99) continue;
        if (rowOf(top) === rowOf(bottom)) continue;
        if (used.has(bottom) || used.has(top)) continue;
        ladders[bottom] = top; used.add(bottom); used.add(top); return true;
      }
      return false;
    }
    function addSnake(minSpan, maxSpan){
      for (let g=0; g<400; g++){
        const head = ri(12, 99), span = ri(minSpan, maxSpan), tail = head - span;
        if (tail < 2) continue;
        if (rowOf(head) === rowOf(tail)) continue;
        if (used.has(head) || used.has(tail)) continue;
        snakes[head] = tail; used.add(head); used.add(tail); return true;
      }
      return false;
    }

    // guaranteed dramatic giants first, then fill with a spread of medium pieces
    addLadder(35, 55);
    addSnake(35, 55);
    let guard = 0;
    while (Object.keys(ladders).length < nLadders && guard++ < 5000) addLadder(9, 40);
    guard = 0;
    while (Object.keys(snakes).length < nSnakes && guard++ < 5000) addSnake(9, 40);
    return { ladders, snakes };
  }

  // Each theme gets its own curated board. Every board has at least one GIANT ladder
  // (span >= 35) and one GIANT snake (span >= 35) for big risk/reward drama, plus a
  // spread of medium pieces. classic = the authentic traditional board.
  const THEME_LAYOUTS = {
    classic: {
      ladders: {1:38, 4:14, 9:31, 21:42, 28:84, 36:44, 51:67, 71:91, 80:100},
      snakes:  {16:6, 47:26, 49:11, 56:53, 62:19, 64:60, 87:24, 93:73, 95:75, 98:78}
    },
    jungle: {
      ladders: {2:41, 8:26, 15:35, 33:54, 46:64, 52:88, 63:81, 71:90},
      snakes:  {98:9, 95:77, 84:58, 74:32, 66:45, 62:19, 49:11, 24:5}
    },
    candy: {
      ladders: {5:47, 12:31, 18:38, 27:46, 42:61, 54:72, 63:83, 70:91},
      snakes:  {99:62, 96:57, 89:68, 76:44, 66:23, 53:34, 49:11, 24:7}
    },
    dino: {
      ladders: {3:44, 9:27, 14:34, 25:45, 40:59, 48:66, 57:76, 62:81},
      snakes:  {98:61, 94:75, 88:69, 72:53, 64:42, 51:30, 46:8, 19:2}
    },
    space: {
      ladders: {4:43, 7:25, 13:32, 24:44, 38:58, 50:70, 60:80, 69:88},
      snakes:  {97:59, 95:76, 85:64, 74:33, 66:47, 54:12, 48:9, 22:3}
    }
  };

  /* ---------- Themes ---------- */
  // Each theme: css vars + visual styling for snakes/ladders + default token colors.
  // Big bright cartoon colours. cellColors = the quilt of square colours.
  const THEMES = {
    classic: {
      name:'Classic', emoji:'🎲',
      vars:{ '--bg1':'#3a2b7a','--bg2':'#140e38','--accent':'#ffd21f','--accent2':'#ff5a8a','--frame':'#ffffff','--board-bg':'#ffffff' },
      swatch:'linear-gradient(135deg,#ff5a4d,#ffd21f,#3da5ff,#2ecc71)',
      cellColors:['#ff5a4d','#ffd21f','#3da5ff','#2ecc71'],
      snakeColors:[['#ffd21f','#e0a400'],['#ff5a4d','#c62f22'],['#3da5ff','#1f6fc9'],['#2ecc71','#1a9d52'],['#b06bff','#7a3fd0'],['#ff914d','#d9661f']],
      ladder:{rail:'#c07a2e', rung:'#f0b24a'},
      tokens:['#ff3b6b','#1f8bff','#ffc01f','#21c36b','#a24bff','#ff8a1f']
    },
    jungle: {
      name:'Jungle', emoji:'🐵',
      vars:{ '--bg1':'#1d5e2a','--bg2':'#07260f','--accent':'#ffd21f','--accent2':'#8ee63f','--frame':'#ffffff','--board-bg':'#eafbe0' },
      swatch:'linear-gradient(135deg,#8ee63f,#2f9e3f,#ffd21f)',
      cellColors:['#8ee63f','#45b54a','#ffd21f','#2f9e5a'],
      snakeColors:[['#8ee63f','#3f8a28'],['#ff914d','#d9661f'],['#ffd21f','#d9a400'],['#5ad1b0','#1f8a72'],['#b06bff','#7a3fd0'],['#ff5a8a','#c62f5f']],
      ladder:{rail:'#8a5a2a', rung:'#c08a3f'},
      tokens:['#ff3b6b','#ffc01f','#21c36b','#1f8bff','#ff8a1f','#a24bff']
    },
    candy: {
      name:'Candy', emoji:'🍭',
      vars:{ '--bg1':'#ff6fb3','--bg2':'#7a1f5e','--accent':'#ffe14a','--accent2':'#5ce1ff','--frame':'#ffffff','--board-bg':'#fff3fa' },
      swatch:'linear-gradient(135deg,#ff7fc4,#ffe14a,#7fe0ff,#b088ff)',
      cellColors:['#ff7fc4','#ffe14a','#7fe0ff','#b088ff'],
      snakeColors:[['#ff5fae','#c62f7f'],['#5ce1ff','#1f9cc9'],['#b06bff','#7a3fd0'],['#ffd21f','#d9a400'],['#ff914d','#d9661f'],['#5ad17a','#1f8a52']],
      ladder:{rail:'#ff8fc7', rung:'#ffe14a'},
      tokens:['#ff2d8f','#1fc5ff','#ffc01f','#21c36b','#a24bff','#ff8a1f']
    },
    dino: {
      name:'Dino', emoji:'🦕',
      vars:{ '--bg1':'#3f6b2a','--bg2':'#1a2a12','--accent':'#ffb13f','--accent2':'#8ee63f','--frame':'#ffffff','--board-bg':'#f3ecd9' },
      swatch:'linear-gradient(135deg,#8ee63f,#ffb13f,#5ad1b0)',
      cellColors:['#8ec63f','#f0a93f','#5ad1b0','#e8c45a'],
      snakeColors:[['#7bc93f','#3f8a28'],['#ff914d','#d9661f'],['#5ad1b0','#1f8a72'],['#ffd21f','#d9a400'],['#b06bff','#7a3fd0'],['#ff5a8a','#c62f5f']],
      ladder:{rail:'#8a5a2a', rung:'#c08a3f'},
      tokens:['#ff8a1f','#21c36b','#ffc01f','#1f8bff','#ff3b6b','#a24bff']
    },
    space: {
      name:'Space', emoji:'🚀',
      vars:{ '--bg1':'#10184a','--bg2':'#03030d','--accent':'#5ce1ff','--accent2':'#b980ff','--frame':'#2a3aa0','--board-bg':'#0a1333' },
      swatch:'linear-gradient(135deg,#3d6bff,#9b5cff,#2ec5d3,#ff6fae)',
      cellColors:['#3d6bff','#9b5cff','#2ec5d3','#ff6fae'],
      snakeColors:[['#5ce1ff','#1f7ac9'],['#b980ff','#6a33c9'],['#ff6fae','#c62f7f'],['#5ad17a','#1f8a52'],['#ffd21f','#d9a400'],['#ff914d','#d9661f']],
      ladder:{rail:'#8a9bd8', rung:'#5ce1ff'},
      tokens:['#5ce1ff','#b980ff','#ff6fae','#ffd21f','#8ef06a','#ff914d']
    },
    random: {
      name:'Random', emoji:'🎰',
      vars:{ '--bg1':'#43286b','--bg2':'#120a30','--accent':'#ffd21f','--accent2':'#5ce1ff','--frame':'#ffffff','--board-bg':'#ffffff' },
      swatch:'linear-gradient(135deg,#ff5a4d,#ffd21f,#3da5ff,#b06bff)',
      cellColors:['#ff5a4d','#ffd21f','#3da5ff','#2ecc71','#b06bff'],
      snakeColors:[['#ffd21f','#e0a400'],['#ff5a4d','#c62f22'],['#3da5ff','#1f6fc9'],['#2ecc71','#1a9d52'],['#b06bff','#7a3fd0'],['#ff914d','#d9661f']],
      ladder:{rail:'#c07a2e', rung:'#f0b24a'},
      tokens:['#ff3b6b','#1f8bff','#ffc01f','#21c36b','#a24bff','#ff8a1f']
    }
  };
  const THEME_ORDER = ['classic','jungle','candy','dino','space','random'];

  // Playful background decorations scattered behind the board per theme.
  const THEME_DECO = {
    classic:['🎲','⭐','🎈','🏆','🎯','🎲','⭐','🎈'],
    jungle: ['🌴','🐒','🌿','🦜','🍌','🌺','🐍','🌴','🌿','🦋'],
    candy:  ['🍭','🍬','🧁','🍩','🌈','🍭','🍬','🧁','⭐'],
    dino:   ['🦕','🦖','🌋','🥚','🌴','🦴','🦕','🌿'],
    space:  ['⭐','🪐','🚀','🌟','☄️','🛸','✨','⭐','🌙'],
    random: ['🎲','⭐','🎈','🌈','🎯','🏆','✨']
  };

  // Stable "designed" seeds so each fixed theme always looks the same.
  const THEME_SEED = { jungle:70011, candy:91234, dino:30577, space:58842 };

  function layoutForTheme(theme){
    if (theme === 'random') return generateLayout((Math.random()*1e9)|0);
    return THEME_LAYOUTS[theme] || THEME_LAYOUTS.classic;
  }

  /* ---------- Cell DOM ---------- */
  function buildCells(container, theme, numsContainer){
    const pal = (THEMES[theme] && THEMES[theme].cellColors) || ['#ff5a4d','#ffd21f','#3da5ff','#2ecc71'];
    container.innerHTML = '';
    if (numsContainer) numsContainer.innerHTML = '';
    for (let rowTop=0; rowTop<10; rowTop++){
      for (let col=0; col<10; col++){
        const n = squareAt(rowTop, col);
        const cell = document.createElement('div');
        cell.className = 'cell' + (n===100?' c100':'') + (n===1?' c1':'');
        cell.dataset.sq = n;
        if (n!==100) cell.style.background = pal[(col + rowTop) % pal.length];
        container.appendChild(cell);
        if (numsContainer){
          // numbers live on their own layer ABOVE the snakes/ladders so they're never hidden
          const chip = document.createElement('div');
          chip.className = 'numcell';
          chip.innerHTML = '<span class="num">'+n+'</span>';
          numsContainer.appendChild(chip);
        }
      }
    }
  }

  /* ---------- SVG helpers ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs){
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  function snakePath(head, tail){
    const h = center(head), t = center(tail);
    const dx = t.x-h.x, dy = t.y-h.y, dist = Math.hypot(dx,dy);
    const segs = Math.max(3, Math.round(dist/90));   // always several bends — never straight
    const px = -dy/dist, py = dx/dist;          // perpendicular unit
    const amp = Math.max(42, Math.min(80, dist*0.26));
    const pts = [];
    for (let i=0;i<=segs;i++){
      const tt = i/segs;
      const bx = h.x + dx*tt, by = h.y + dy*tt;
      // alternate side each segment, taper to 0 at the ends -> smooth S-curve, never straight
      const off = ((i%2) ? -1 : 1) * amp * Math.sin(tt*Math.PI);
      pts.push({ x: bx + px*off, y: by + py*off });
    }
    // smooth path through points (quadratic via midpoints)
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i=1;i<pts.length-1;i++){
      const mx=(pts[i].x+pts[i+1].x)/2, my=(pts[i].y+pts[i+1].y)/2;
      d += ` Q ${pts[i].x} ${pts[i].y} ${mx} ${my}`;
    }
    const last = pts[pts.length-1];
    d += ` T ${last.x} ${last.y}`;
    return { d, head:h, tail:t, angle: Math.atan2(pts[1].y-h.y, pts[1].x-h.x) };
  }

  function drawSnake(svg, head, tail, colors, idx){
    const { d, head:h, tail:t, angle } = snakePath(head, tail);
    const gid = `sg${idx}`;
    const defs = svg.querySelector('defs') || svg.appendChild(el('defs',{}));
    const grad = el('linearGradient',{ id:gid, gradientUnits:'userSpaceOnUse',
      x1:h.x, y1:h.y, x2:t.x, y2:t.y });
    grad.appendChild(el('stop',{ offset:'0', 'stop-color':colors[0] }));
    grad.appendChild(el('stop',{ offset:'1', 'stop-color':colors[1] }));
    defs.appendChild(grad);

    const w = 32;
    const OUT = '#15202b';                              // bold cartoon outline
    svg.appendChild(el('path',{ d, fill:'none', stroke:OUT, 'stroke-width':w+9, 'stroke-linecap':'round','stroke-linejoin':'round' }));
    svg.appendChild(el('path',{ d, fill:'none', stroke:`url(#${gid})`, 'stroke-width':w, 'stroke-linecap':'round','stroke-linejoin':'round' }));
    // glossy highlight stripe + belly spots
    svg.appendChild(el('path',{ d, fill:'none', stroke:'rgba(255,255,255,.4)', 'stroke-width':w*0.3, 'stroke-linecap':'round','stroke-dasharray':'1 '+ (w*0.95) }));
    svg.appendChild(el('path',{ d, fill:'none', stroke:'rgba(255,255,255,.55)', 'stroke-width':7, 'stroke-linecap':'round','stroke-dasharray':'3 34' }));

    // head: outer g positions/rotates, inner g (chomp target) holds the art
    const outer = el('g',{ transform:`translate(${h.x} ${h.y}) rotate(${angle*180/Math.PI})` });
    const g = el('g',{ class:'snake-head', id:'sh'+head });
    g.appendChild(el('ellipse',{ cx:2, cy:0, rx:30, ry:25, fill:colors[0], stroke:OUT,'stroke-width':4 }));
    // big googly eyes (raised on top of head for cartoon look)
    [[-4,-13],[-4,13]].forEach(([ex,ey])=>{
      g.appendChild(el('circle',{ cx:ex, cy:ey, r:12, fill:'#fff', stroke:OUT,'stroke-width':3 }));
      g.appendChild(el('circle',{ cx:ex+3, cy:ey, r:5.5, fill:'#111' }));
      g.appendChild(el('circle',{ cx:ex+5, cy:ey-2.2, r:2, fill:'#fff' }));
    });
    // rosy cheek
    g.appendChild(el('circle',{ cx:-2, cy:16, r:4, fill:'rgba(255,255,255,.3)' }));
    // forked tongue with flick animation (SMIL, offline-safe)
    const tongue = el('path',{ d:'M30 0 L58 -8 M48 0 L58 8 M30 0 L58 0', stroke:'#ff3b5b','stroke-width':4.5,'stroke-linecap':'round', fill:'none' });
    const anim = el('animateTransform',{ attributeName:'transform', type:'translate',
      values:'0 0; 8 0; 0 0', dur:(1.5+ (idx%5)*0.2)+'s', repeatCount:'indefinite' });
    tongue.appendChild(anim);
    g.appendChild(tongue);
    outer.appendChild(g);
    svg.appendChild(outer);
  }

  function drawLadder(svg, bottom, top, style){
    const b = center(bottom), t = center(top);
    const dx=t.x-b.x, dy=t.y-b.y, dist=Math.hypot(dx,dy);
    const px=-dy/dist, py=dx/dist;
    const OUT = '#3a2410';
    const halfW = 20;
    const rail1b={x:b.x+px*halfW,y:b.y+py*halfW}, rail1t={x:t.x+px*halfW,y:t.y+py*halfW};
    const rail2b={x:b.x-px*halfW,y:b.y-py*halfW}, rail2t={x:t.x-px*halfW,y:t.y-py*halfW};
    const rails = [[rail1b,rail1t],[rail2b,rail2t]];
    const rungs = Math.max(3, Math.round(dist/46));
    // dark outlines first (rails + rungs), then coloured on top
    rails.forEach(([p0,p1])=> svg.appendChild(el('line',{ x1:p0.x,y1:p0.y,x2:p1.x,y2:p1.y, stroke:OUT,'stroke-width':16,'stroke-linecap':'round' })));
    for (let i=1;i<rungs;i++){
      const tt=i/rungs;
      const a={x:rail1b.x+(rail1t.x-rail1b.x)*tt, y:rail1b.y+(rail1t.y-rail1b.y)*tt};
      const c={x:rail2b.x+(rail2t.x-rail2b.x)*tt, y:rail2b.y+(rail2t.y-rail2b.y)*tt};
      svg.appendChild(el('line',{ x1:a.x,y1:a.y,x2:c.x,y2:c.y, stroke:OUT,'stroke-width':11,'stroke-linecap':'round', 'data-r':tt }));
    }
    rails.forEach(([p0,p1])=> svg.appendChild(el('line',{ x1:p0.x,y1:p0.y,x2:p1.x,y2:p1.y, stroke:style.rail,'stroke-width':11,'stroke-linecap':'round' })));
    for (let i=1;i<rungs;i++){
      const tt=i/rungs;
      const a={x:rail1b.x+(rail1t.x-rail1b.x)*tt, y:rail1b.y+(rail1t.y-rail1b.y)*tt};
      const c={x:rail2b.x+(rail2t.x-rail2b.x)*tt, y:rail2b.y+(rail2t.y-rail2b.y)*tt};
      svg.appendChild(el('line',{ x1:a.x,y1:a.y,x2:c.x,y2:c.y, stroke:style.rung,'stroke-width':6,'stroke-linecap':'round' }));
    }
  }

  function renderPaths(svg, layout, theme){
    svg.innerHTML = '';
    svg.appendChild(el('defs',{}));
    const th = THEMES[theme];
    // ladders first (under snakes)
    let i=0;
    for (const b in layout.ladders){ drawLadder(svg, +b, layout.ladders[b], th.ladder); i++; }
    i=0;
    for (const h in layout.snakes){
      drawSnake(svg, +h, layout.snakes[h], th.snakeColors[i % th.snakeColors.length], i); i++;
    }
  }

  /* ---------- Token SVG ---------- */
  function tokenSVG(color, uid=0){
    const gid = 'tg'+uid+'_'+Math.floor(Math.random()*1e6);
    return `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
      <defs><radialGradient id="${gid}" cx="0.35" cy="0.3" r="0.8">
        <stop offset="0" stop-color="#ffffff" stop-opacity=".85"/>
        <stop offset="0.35" stop-color="${color}"/>
        <stop offset="1" stop-color="${shade(color,-40)}"/>
      </radialGradient></defs>
      <ellipse cx="20" cy="35" rx="11" ry="3.2" fill="rgba(0,0,0,.28)"/>
      <path d="M20 5 a8 8 0 0 1 8 8 c0 5 -4 7 -5 10 l-6 0 c-1 -3 -5 -5 -5 -10 a8 8 0 0 1 8 -8 z" fill="url(#${gid})" stroke="${shade(color,-55)}" stroke-width="1.3"/>
      <ellipse cx="20" cy="30" rx="8" ry="4.5" fill="url(#${gid})" stroke="${shade(color,-55)}" stroke-width="1.3"/>
      <circle cx="17" cy="11" r="2.4" fill="#fff" opacity=".65"/>
    </svg>`;
  }

  /* ---------- Dice SVG ---------- */
  const PIPS = {
    1:[[50,50]],
    2:[[28,28],[72,72]],
    3:[[28,28],[50,50],[72,72]],
    4:[[28,28],[72,28],[28,72],[72,72]],
    5:[[28,28],[72,28],[50,50],[28,72],[72,72]],
    6:[[28,28],[72,28],[28,50],[72,50],[28,72],[72,72]]
  };
  function diceFace(svg, value){
    svg.innerHTML = '';
    const r = el('rect',{ x:6,y:6,width:88,height:88,rx:18, fill:'#fff' });
    svg.appendChild(r);
    (PIPS[value]||PIPS[1]).forEach(([cx,cy])=> svg.appendChild(el('circle',{ cx,cy,r:9, class:'pip' })));
  }

  /* ---------- color util ---------- */
  function shade(hex, amt){
    let c = hex.replace('#','');
    if (c.length===3) c = c.split('').map(x=>x+x).join('');
    let r=parseInt(c.slice(0,2),16), g=parseInt(c.slice(2,4),16), b=parseInt(c.slice(4,6),16);
    r=Math.max(0,Math.min(255,r+amt)); g=Math.max(0,Math.min(255,g+amt)); b=Math.max(0,Math.min(255,b+amt));
    return '#'+[r,g,b].map(x=>x.toString(16).padStart(2,'0')).join('');
  }

  function applyTheme(theme){
    const th = THEMES[theme];
    const root = document.documentElement;
    for (const k in th.vars) root.style.setProperty(k, th.vars[k]);
    document.body.dataset.theme = theme;
  }

  return {
    squareAt, gridOf, center, centerPct, buildCells,
    THEMES, THEME_ORDER, THEME_DECO, layoutForTheme, renderPaths,
    tokenSVG, diceFace, diceFaceValue:PIPS, applyTheme, shade, snakePath
  };
})();
