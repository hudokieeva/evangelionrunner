// Evangelion Runner (Chrome Dino-style) — no assets included.
// Drop your own files into /assets, matching the expected names below.
// Works offline, deployable on GitHub Pages.
// Author: ChatGPT (GPT-5 Thinking)

(function(){
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const dpr = Math.max(1, Math.floor(window.devicePixelRatio || 1));
  const BASE_WIDTH = 900, BASE_HEIGHT = 300;
  canvas.width = BASE_WIDTH * dpr;
  canvas.height = BASE_HEIGHT * dpr;
  ctx.scale(dpr, dpr);

  const state = {
    started: false,
    paused: false,
    gameOver: false,
    time: 0,
    speed: 6, // initial scroll speed
    distance: 0,
    score: 0,
    hi: Number(localStorage.getItem('eva_runner_hi')||0),
    dayNight: false,
    evaKey: 'eva01',
  };

  const ui = {
    evaSelect: document.getElementById('evaSelect'),
    toggleDayNight: document.getElementById('toggleDayNight'),
    btnStart: document.getElementById('btnStart'),
    btnRestart: document.getElementById('btnRestart'),
    btnJump: document.getElementById('btnJump'),
    btnDuck: document.getElementById('btnDuck'),
    btnPause: document.getElementById('btnPause'),
  };

  const assets = {
    // Provide your own files with these names under /assets.
    bg: loadImage('assets/ui/background.png'), // optional
    ground: loadImage('assets/ui/ground.png'), // optional
    clouds: loadImage('assets/ui/clouds.png'), // optional
    // Characters (sprite sheets). Expected layout: horizontal strip of frames (w x h per frame).
    // Update frame counts in characterDefs if needed.
    eva00: loadImage('assets/characters/eva00.png'),
    eva01: loadImage('assets/characters/eva01.png'),
    eva02: loadImage('assets/characters/eva02.png'),
    // Obstacles
    groundObstacle: loadImage('assets/obstacles/ground_obstacle1.png'),
    flyingObstacle: loadImage('assets/obstacles/flying_obstacle1.png'),
    // Sounds (optional)
    sJump: loadAudio('assets/sounds/jump.mp3'),
    sHit: loadAudio('assets/sounds/hit.mp3'),
    sScore: loadAudio('assets/sounds/score.mp3')
  };

  const characterDefs = {
    eva00: { frameW: 88, frameH: 88, frames: 6, scale: 1.0, yOffset: 0 },
    eva01: { frameW: 88, frameH: 88, frames: 6, scale: 1.0, yOffset: 0 },
    eva02: { frameW: 88, frameH: 88, frames: 6, scale: 1.0, yOffset: 0 },
  };

  // Physics & gameplay
  const GROUND_Y = 240; // baseline where feet touch
  const GRAVITY = 0.9;
  const JUMP_VELOCITY = -13.5;
  const DUCK_SCALE = 0.8;
  const SPAWN_MIN = 650, SPAWN_MAX = 1200; // px between spawns at base speed
  const FLYING_CHANCE = 0.25;

  const player = {
    x: 80, y: GROUND_Y, w: 60, h: 60,
    vy: 0,
    jumping: false,
    ducking: false,
    animTime: 0,
    frame: 0,
  };

  const groundSegments = [
    { x: 0, w: BASE_WIDTH },
    { x: BASE_WIDTH, w: BASE_WIDTH }
  ];

  const clouds = Array.from({length: 4}, (_,i)=> ({
    x: i*260 + 100, y: 30 + Math.random()*60, w: 120, h: 40, speed: 0.5 + Math.random()*0.5
  }));

  let obstacles = [];
  let nextSpawnAt = 400;

  function loadImage(src){
    const img = new Image();
    img.src = src;
    img.onerror = ()=>{ /* falls back to shapes if missing */ };
    return img;
  }
  function loadAudio(src){
    const a = new Audio();
    a.src = src;
    a.preload = 'auto';
    a.onerror = ()=>{};
    return a;
  }

  function reset(){
    state.started = false;
    state.paused = false;
    state.gameOver = false;
    state.time = 0;
    state.speed = 6;
    state.distance = 0;
    state.score = 0;
    player.x = 80; player.y = GROUND_Y; player.vy = 0;
    player.jumping = false; player.ducking = false;
    player.animTime = 0; player.frame = 0;
    obstacles = [];
    nextSpawnAt = 400;
    groundSegments[0].x = 0;
    groundSegments[1].x = BASE_WIDTH;
  }

  function start(){
    if (state.gameOver) reset();
    state.started = true;
    state.paused = false;
  }

  function pauseToggle(){
    if (!state.started) return;
    state.paused = !state.paused;
  }

  function spawnObstacle(){
    const isFlying = Math.random() < FLYING_CHANCE;
    const base = {
      x: BASE_WIDTH + 50,
      w: isFlying ? 46 : 36,
      h: isFlying ? 32 : 50,
      passed: false,
      type: isFlying ? 'flying' : 'ground'
    };
    base.y = isFlying ? GROUND_Y - 80 - Math.random()*40 : GROUND_Y - base.h + 6;
    obstacles.push(base);
    const gap = randRange(SPAWN_MIN, SPAWN_MAX) / (state.speed/6);
    nextSpawnAt = state.distance + gap;
  }

  function randRange(a,b){ return a + Math.random()*(b-a); }

  function update(dt){
    if (!state.started || state.paused || state.gameOver) return;

    state.time += dt;
    state.distance += state.speed;

    // Increase difficulty over time
    if (state.speed < 16) state.speed += 0.0015 * dt;

    // Clouds (background parallax)
    clouds.forEach(c=>{
      c.x -= c.speed * (state.speed/6);
      if (c.x + c.w < 0){ c.x = BASE_WIDTH + randRange(0,100); c.y = 20 + Math.random()*80; }
    });

    // Ground scroll
    groundSegments.forEach(g=>{
      g.x -= state.speed;
      if (g.x + g.w < 0) g.x += g.w*2;
    });

    // Player physics
    if (player.jumping){
      player.vy += GRAVITY;
      player.y += player.vy;
      if (player.y >= GROUND_Y){
        player.y = GROUND_Y;
        player.vy = 0;
        player.jumping = false;
      }
    }
    // Animation
    player.animTime += dt;
    const animSpeed = player.ducking ? 0.06 : 0.1;
    if (player.animTime > animSpeed){
      player.animTime = 0;
      player.frame = (player.frame + 1) % (characterDefs[state.evaKey].frames);
    }

    // Spawn obstacles
    if (state.distance >= nextSpawnAt){
      spawnObstacle();
    }

    // Move obstacles and check collisions
    for (let i=obstacles.length-1;i>=0;i--){
      const o = obstacles[i];
      o.x -= state.speed;
      if (!o.passed && o.x + o.w < player.x){
        o.passed = true;
        state.score += 1;
        try{ assets.sScore.play(); }catch(_){}
        if (state.score > 0 && state.score % 10 === 0){
          // minor speed bump every 10
          state.speed += 0.7;
        }
      }
      if (o.x + o.w < -10){
        obstacles.splice(i,1);
        continue;
      }
      if (collides(o, playerRect())){
        gameOver();
      }
    }
  }

  function playerRect(){
    const scale = player.ducking ? DUCK_SCALE : 1;
    const w = 40*scale, h = 58*scale;
    return { x: player.x-10, y: player.y-h, w, h };
  }

  function collides(a, b){
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function gameOver(){
    state.gameOver = true;
    state.started = false;
    try{ assets.sHit.currentTime = 0; assets.sHit.play(); }catch(_){}
    if (state.score > state.hi){
      state.hi = state.score;
      localStorage.setItem('eva_runner_hi', String(state.hi));
    }
  }

  function jump(){
    if (state.gameOver) return;
    if (!state.started){ start(); }
    if (player.jumping) return;
    player.jumping = true;
    player.vy = JUMP_VELOCITY;
    try{ assets.sJump.currentTime = 0; assets.sJump.play(); }catch(_){}
  }
  function duck(down){
    if (state.gameOver || !state.started) return;
    player.ducking = down;
  }

  // Rendering
  function render(){
    // sky
    if (state.dayNight){
      // day->night based on time
      const t = (Math.sin(state.time*0.0005)+1)/2; // 0..1
      const day = {r:20,g:20,b:22}, night = {r:4,g:6,b:8};
      const c = {
        r:Math.round(lerp(day.r, night.r, t)),
        g:Math.round(lerp(day.g, night.g, t)),
        b:Math.round(lerp(day.b, night.b, t))
      };
      ctx.fillStyle = `rgb(${c.r},${c.g},${c.b})`;
    } else {
      ctx.fillStyle = '#0b0b0b';
    }
    ctx.fillRect(0,0,BASE_WIDTH,BASE_HEIGHT);

    // clouds
    clouds.forEach(c=>{
      if (assets.clouds && assets.clouds.complete){
        ctx.drawImage(assets.clouds, c.x, c.y, c.w, c.h);
      } else {
        ctx.globalAlpha = 0.6;
        roundedRect(c.x, c.y, c.w, c.h, 10);
        ctx.globalAlpha = 1;
      }
    });

    // ground
    groundSegments.forEach(g=>{
      if (assets.ground && assets.ground.complete){
        ctx.drawImage(assets.ground, g.x, GROUND_Y-8, g.w, 16);
      } else {
        ctx.fillStyle = '#2a2a2a';
        ctx.fillRect(g.x, GROUND_Y, g.w, 4);
      }
    });

    // obstacles
    obstacles.forEach(o=>{
      if (o.type==='ground' && assets.groundObstacle && assets.groundObstacle.complete){
        ctx.drawImage(assets.groundObstacle, o.x, o.y, o.w, o.h);
      } else if (o.type==='flying' && assets.flyingObstacle && assets.flyingObstacle.complete){
        ctx.drawImage(assets.flyingObstacle, o.x, o.y, o.w, o.h);
      } else {
        ctx.fillStyle = '#bb3434';
        roundedRect(o.x,o.y,o.w,o.h,4);
      }
    });

    // player
    const def = characterDefs[state.evaKey];
    const scale = (player.ducking?DUCK_SCALE:1) * def.scale;
    const frameW = def.frameW, frameH = def.frameH;
    const px = player.x, py = player.y;
    const img = assets[state.evaKey];

    if (img && img.complete){
      const fx = frameW * player.frame, fy = 0;
      const dw = frameW*scale, dh = frameH*scale;
      ctx.drawImage(img, fx, fy, frameW, frameH, px - 20, py - dh + def.yOffset, dw, dh);
    } else {
      // simple placeholder
      ctx.fillStyle = '#7f9cff';
      roundedRect(px-18, py-50, 36, 50, 6);
      ctx.fillStyle = '#9aa0a6';
      ctx.fillRect(px-18, py-10, 36, 8);
    }

    // HUD
    ctx.fillStyle = '#e5e5e5';
    ctx.font = '14px monospace';
    const scoreTxt = state.score.toString().padStart(5,'0');
    const hiTxt = state.hi.toString().padStart(5,'0');
    ctx.fillText(`HI ${hiTxt}  ${scoreTxt}`, BASE_WIDTH-180, 24);

    if (!state.started && !state.gameOver){
      centerText('Press Space / Tap to Start', BASE_WIDTH/2, BASE_HEIGHT/2 - 8);
      centerText('1/2/3 to switch EVA', BASE_WIDTH/2, BASE_HEIGHT/2 + 12);
    }
    if (state.paused){
      centerText('PAUSED', BASE_WIDTH/2, 70);
    }
    if (state.gameOver){
      centerText('GAME OVER', BASE_WIDTH/2, BASE_HEIGHT/2 - 8);
      centerText('Press R or click Restart', BASE_WIDTH/2, BASE_HEIGHT/2 + 12);
    }
  }

  function centerText(t, x, y){
    ctx.textAlign='center';
    ctx.fillText(t, x, y);
    ctx.textAlign='start';
  }
  function roundedRect(x,y,w,h,r){
    ctx.beginPath();
    ctx.moveTo(x+r,y);
    ctx.arcTo(x+w,y,x+w,y+h,r);
    ctx.arcTo(x+w,y+h,x,y+h,r);
    ctx.arcTo(x,y+h,x,y,r);
    ctx.arcTo(x,y,x+w,y,r);
    ctx.closePath();
    ctx.fill();
  }
  function lerp(a,b,t){ return a + (b-a)*t; }

  // Input
  window.addEventListener('keydown', (e)=>{
    if (e.code==='Space' || e.code==='ArrowUp'){ e.preventDefault(); jump(); }
    if (e.code==='ArrowDown'){ e.preventDefault(); duck(true); }
    if (e.code==='KeyP'){ pauseToggle(); }
    if (e.code==='KeyR'){ reset(); start(); }
    if (e.code==='Digit1'){ state.evaKey='eva00'; ui.evaSelect.value='eva00'; }
    if (e.code==='Digit2'){ state.evaKey='eva01'; ui.evaSelect.value='eva01'; }
    if (e.code==='Digit3'){ state.evaKey='eva02'; ui.evaSelect.value='eva02'; }
  });
  window.addEventListener('keyup', (e)=>{
    if (e.code==='ArrowDown'){ duck(false); }
  });

  // Touch / mobile buttons
  ui.btnJump.addEventListener('click', ()=>jump());
  ui.btnDuck.addEventListener('touchstart', ()=>duck(true));
  ui.btnDuck.addEventListener('touchend', ()=>duck(false));
  ui.btnPause.addEventListener('click', ()=>pauseToggle());
  ui.btnStart.addEventListener('click', ()=>start());
  ui.btnRestart.addEventListener('click', ()=>{ reset(); start(); });

  ui.evaSelect.addEventListener('change', ()=>{
    state.evaKey = ui.evaSelect.value;
  });
  ui.toggleDayNight.addEventListener('change', ()=>{
    state.dayNight = ui.toggleDayNight.checked;
  });

  // Game loop
  let last = performance.now();
  function loop(now){
    const dt = Math.min(48, now - last);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // Auto-start on tap
  canvas.addEventListener('pointerdown', ()=>{
    if (!state.started && !state.gameOver) start();
    else if (state.gameOver){ reset(); start(); }
    else { jump(); }
  });

  reset(); // initial state
})();
