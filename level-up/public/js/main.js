(function(){
  // ---- Mobile nav ----
  var burger = document.getElementById('burgerBtn');
  var panel = document.getElementById('mobilePanel');
  burger.addEventListener('click', function(){
    panel.classList.toggle('open');
  });
  panel.querySelectorAll('a').forEach(function(a){
    a.addEventListener('click', function(){ panel.classList.remove('open'); });
  });

  // ---- Scroll spy ----
  var navLinks = document.querySelectorAll('[data-nav]');
  var sections = ['locations','trainers','diet','tracker','membership','contact'].map(function(id){return document.getElementById(id);});
  window.addEventListener('scroll', function(){
    var pos = window.scrollY + 120;
    var current = '';
    sections.forEach(function(s){ if(s && pos >= s.offsetTop) current = s.id; });
    navLinks.forEach(function(l){
      l.classList.toggle('active', l.getAttribute('href') === '#' + current);
    });
  });

  // ---- Trainers ----
  var trainers = [
    {name:'Trainer name', role:'Strength & Conditioning', loc:'IRON', bio:'Placeholder bio — real trainer details go here once photos and info are provided.'},
    {name:'Trainer name', role:'Weight Loss Coaching', loc:'IRON', bio:'Placeholder bio — real trainer details go here once photos and info are provided.'},
    {name:'Trainer name', role:'Bodybuilding', loc:'IGRIS', bio:'Placeholder bio — real trainer details go here once photos and info are provided.'},
    {name:'Trainer name', role:"Ladies' Floor Coach", loc:'Both locations', bio:'Placeholder bio — real trainer details go here once photos and info are provided.'}
  ];
  var trainerGrid = document.getElementById('trainerGrid');
  trainers.forEach(function(t){
    var card = document.createElement('div');
    card.className = 'trainer-card';
    card.innerHTML =
      '<div class="trainer-photo"><div class="ph-icon">＋</div>Photo added soon</div>' +
      '<div class="trainer-name-bar"><h4>'+t.name+'</h4><span>'+t.role+'</span></div>' +
      '<div class="trainer-overlay">' +
        '<h4>'+t.name+'</h4>' +
        '<div class="role">'+t.role+'</div>' +
        '<p>'+t.bio+'</p>' +
        '<span class="loc-pill">'+t.loc+'</span>' +
      '</div>';
    card.addEventListener('click', function(){
      // touch-friendly flip; harmless on desktop alongside hover
      card.classList.toggle('flipped');
    });
    trainerGrid.appendChild(card);
  });

  // ---- Diet plans ----
  var diets = [
    {name:'Weight Loss', kcal:'~1,600 kcal / day', p:'120g', c:'140g', f:'45g',
      items:['High protein, moderate carb','5 small meals a day','Cardio 3x per week paired with this plan','Cut sugary drinks entirely']},
    {name:'Muscle Gain', kcal:'~2,600 kcal / day', p:'160g', c:'300g', f:'70g',
      items:['Calorie surplus with clean sources','Protein with every meal','Carb-heavy pre/post workout','Progressive overload required alongside']},
    {name:'Maintenance', kcal:'~2,100 kcal / day', p:'110g', c:'220g', f:'60g',
      items:['Balanced macro split','Flexible meal timing','Good for general fitness goals','Review every 8 weeks with trainer']},
    {name:'Veg High-Protein', kcal:'~2,000 kcal / day', p:'130g', c:'210g', f:'55g',
      items:['Paneer, dal, soy, curd based','No meat or egg sources','Suits vegetarian members on gain or maintenance','Pair with a protein supplement if needed']}
  ];
  var dietGrid = document.getElementById('dietGrid');
  diets.forEach(function(d){
    var card = document.createElement('div');
    card.className = 'diet-card';
    card.innerHTML =
      '<h4>'+d.name+'</h4>' +
      '<div class="kcal">'+d.kcal+'</div>' +
      '<div class="macro-row"><span>Protein</span><b>'+d.p+'</b></div>' +
      '<div class="macro-row"><span>Carbs</span><b>'+d.c+'</b></div>' +
      '<div class="macro-row"><span>Fat</span><b>'+d.f+'</b></div>' +
      '<div class="diet-toggle"><span>Full plan notes</span><svg width="10" height="6" viewBox="0 0 10 6" fill="none"><path d="M1 1L5 5L9 1" stroke="#8A8B90" stroke-width="1.5"/></svg></div>' +
      '<div class="diet-detail"><ul>' + d.items.map(function(i){return '<li>'+i+'</li>';}).join('') + '</ul></div>';
    card.addEventListener('click', function(){ card.classList.toggle('open'); });
    dietGrid.appendChild(card);
  });

  // ---- Testimonials slider ----
  var slides = document.querySelectorAll('.test-slide');
  var track = document.getElementById('testTrack');
  var navHolder = document.getElementById('testNav');
  var idx = 0;
  slides.forEach(function(_, i){
    var dot = document.createElement('button');
    dot.className = 'test-dot' + (i===0 ? ' active' : '');
    dot.addEventListener('click', function(){ goTo(i); });
    navHolder.appendChild(dot);
  });
  function goTo(i){
    idx = i;
    track.style.transform = 'translateX(-' + (i*100) + '%)';
    navHolder.querySelectorAll('.test-dot').forEach(function(d,di){ d.classList.toggle('active', di===i); });
  }
  setInterval(function(){ goTo((idx+1) % slides.length); }, 5500);

  // ---- API helper ----
  function api(path, opts){
    opts = opts || {};
    var init = { method: opts.method || 'GET', credentials: 'same-origin', headers: {} };
    if(opts.body){ init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(opts.body); }
    return fetch('/api' + path, init).then(function(r){
      return r.json().catch(function(){ return {}; }).then(function(data){
        if(!r.ok){ var e = new Error(data.error || 'Something went wrong.'); e.status = r.status; throw e; }
        return data;
      });
    });
  }

  // ---- Auth state + UI ----
  var user = null;
  var authBtn = document.getElementById('authBtn');
  var authBtnMobile = document.getElementById('authBtnMobile');
  var userChip = document.getElementById('userChip');
  var trackerLock = document.getElementById('trackerLock');
  var lockLoginBtn = document.getElementById('lockLoginBtn');
  var fileWarn = document.getElementById('fileWarn');
  var modal = document.getElementById('authModal');
  var authForm = document.getElementById('authForm');
  var authTitle = document.getElementById('authTitle');
  var authName = document.getElementById('authName');
  var authEmail = document.getElementById('authEmail');
  var authPass = document.getElementById('authPass');
  var authError = document.getElementById('authError');
  var authSubmit = document.getElementById('authSubmit');
  var nameField = document.getElementById('nameField');
  var mode = 'login';

  if(location.protocol === 'file:'){ fileWarn.hidden = false; }

  function setMode(m){
    mode = m;
    modal.querySelectorAll('.auth-tab').forEach(function(t){ t.classList.toggle('active', t.getAttribute('data-mode') === m); });
    nameField.hidden = (m !== 'register');
    authTitle.textContent = (m === 'register') ? 'Join Level Up' : 'Welcome back';
    authSubmit.textContent = (m === 'register') ? 'Create account' : 'Login';
    authPass.setAttribute('autocomplete', m === 'register' ? 'new-password' : 'current-password');
    authError.textContent = '';
  }
  function openModal(m){
    setMode(m || 'login');
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    setTimeout(function(){ (mode === 'register' ? authName : authEmail).focus(); }, 50);
  }
  function closeModal(){
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    authForm.reset();
    authError.textContent = '';
  }
  modal.querySelectorAll('.auth-tab').forEach(function(t){
    t.addEventListener('click', function(){ setMode(t.getAttribute('data-mode')); });
  });
  document.getElementById('authClose').addEventListener('click', closeModal);
  modal.addEventListener('click', function(e){ if(e.target === modal) closeModal(); });
  document.addEventListener('keydown', function(e){ if(e.key === 'Escape' && modal.classList.contains('open')) closeModal(); });
  lockLoginBtn.addEventListener('click', function(){ openModal('login'); });

  function onAuthButton(e){
    if(e) e.preventDefault();
    if(user){
      api('/logout', {method:'POST'}).catch(function(){}).then(function(){ setUser(null); });
    } else {
      openModal('login');
    }
  }
  authBtn.addEventListener('click', onAuthButton);
  authBtnMobile.addEventListener('click', onAuthButton);

  function setUser(u){
    user = u;
    var label = u ? 'Logout' : 'Login';
    authBtn.textContent = label;
    authBtnMobile.textContent = label;
    if(u){
      userChip.innerHTML = 'Hi, <b></b>';
      userChip.querySelector('b').textContent = u.name.split(' ')[0];
      userChip.hidden = false;
      trackerLock.hidden = true;
      loadLogs();
    } else {
      userChip.hidden = true;
      trackerLock.hidden = false;
      logs = [];
      render();
    }
  }

  authForm.addEventListener('submit', function(e){
    e.preventDefault();
    authError.textContent = '';
    var body = { email: authEmail.value.trim(), password: authPass.value };
    if(mode === 'register') body.name = authName.value.trim();
    authSubmit.disabled = true;
    api(mode === 'register' ? '/register' : '/login', {method:'POST', body: body})
      .then(function(data){ closeModal(); setUser(data.user); })
      .catch(function(err){
        authError.textContent = (err instanceof TypeError)
          ? 'Cannot reach the server. Start it with "npm start" and open http://localhost:3000.'
          : err.message;
      })
      .then(function(){ authSubmit.disabled = false; });
  });

  // ---- Progress tracker (stored in the database) ----
  var dateInput = document.getElementById('logDate');
  var weightInput = document.getElementById('logWeight');
  var noteInput = document.getElementById('logNote');
  var saveBtn = document.getElementById('logSaveBtn');
  var status = document.getElementById('trackerStatus');
  var logListEl = document.getElementById('logList');
  var svg = document.getElementById('chartSvg');
  var statLatest = document.getElementById('statLatest');
  var statChange = document.getElementById('statChange');
  var statCount = document.getElementById('statCount');
  var logs = [];

  function todayLocal(){
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }
  dateInput.value = todayLocal();

  function flash(msg){
    status.textContent = msg;
    setTimeout(function(){ if(status.textContent === msg) status.textContent = ''; }, 2200);
  }
  function handleTrackerError(err){
    if(err.status === 401){ setUser(null); return; }
    flash(err.message);
  }

  function loadLogs(){
    api('/logs').then(function(data){ logs = data.logs; render(); }).catch(handleTrackerError);
  }

  function render(){
    statCount.textContent = logs.length;

    if(logs.length === 0){
      statLatest.textContent = '—';
      statChange.textContent = '—';
      svg.innerHTML = '<text x="300" y="115" text-anchor="middle" fill="#54555A" font-size="13" font-family="Work Sans">' +
        (user ? 'No entries yet — log your first weigh-in' : 'Log in to see your progress') + '</text>';
      logListEl.innerHTML = '<div class="tracker-empty">Nothing logged yet.</div>';
      return;
    }

    var latest = logs[logs.length - 1];
    var first = logs[0];
    statLatest.textContent = latest.weight;
    var diff = latest.weight - first.weight;
    statChange.textContent = (diff > 0 ? '+' : '') + diff.toFixed(1) + ' kg';

    var W = 600, H = 220, padL = 40, padR = 20, padT = 20, padB = 30;
    var weights = logs.map(function(l){ return l.weight; });
    var min = Math.min.apply(null, weights), max = Math.max.apply(null, weights);
    if(min === max){ min -= 1; max += 1; }
    var stepX = logs.length > 1 ? (W - padL - padR) / (logs.length - 1) : 0;
    function xAt(i){ return padL + stepX * i; }
    function yAt(v){ return H - padB - ((v - min) / (max - min)) * (H - padT - padB); }

    var pathD = logs.map(function(l, i){
      return (i === 0 ? 'M' : 'L') + xAt(i).toFixed(1) + ',' + yAt(l.weight).toFixed(1);
    }).join(' ');

    var gridLines = '';
    for(var g = 0; g <= 3; g++){
      var gy = padT + ((H - padT - padB) / 3) * g;
      gridLines += '<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="#2A2636" stroke-width="1"/>';
    }
    var dots = logs.map(function(l, i){
      return '<circle cx="' + xAt(i).toFixed(1) + '" cy="' + yAt(l.weight).toFixed(1) + '" r="4" fill="#8B5CF6" stroke="#0C0B10" stroke-width="2"/>';
    }).join('');
    var areaD = pathD + ' L' + xAt(logs.length - 1).toFixed(1) + ',' + (H - padB) + ' L' + xAt(0).toFixed(1) + ',' + (H - padB) + ' Z';

    svg.innerHTML =
      '<defs><linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0%" stop-color="#8B5CF6" stop-opacity="0.35"/>' +
        '<stop offset="100%" stop-color="#8B5CF6" stop-opacity="0"/>' +
      '</linearGradient></defs>' +
      gridLines +
      '<path d="' + areaD + '" fill="url(#areaFill)" stroke="none"/>' +
      '<path d="' + pathD + '" fill="none" stroke="#8B5CF6" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>' +
      dots;

    logListEl.innerHTML = logs.slice().reverse().map(function(l){
      var d = new Date(l.date + 'T00:00:00');
      var ds = isNaN(d) ? l.date : d.toLocaleDateString('en-GB', {day:'2-digit', month:'short', year:'2-digit'});
      return '<div class="log-row"><span>' + ds + ' · ' + l.note + '</span><span><b>' + l.weight + ' kg</b> <button data-id="' + l.id + '" aria-label="Delete entry">×</button></span></div>';
    }).join('');

    logListEl.querySelectorAll('button[data-id]').forEach(function(btn){
      btn.addEventListener('click', function(){
        var id = btn.getAttribute('data-id');
        api('/logs/' + id, {method:'DELETE'}).then(function(){
          logs = logs.filter(function(l){ return String(l.id) !== id; });
          render();
        }).catch(handleTrackerError);
      });
    });
  }

  saveBtn.addEventListener('click', function(){
    var w = parseFloat(weightInput.value);
    if(!dateInput.value){ flash('Pick a date first.'); return; }
    if(isNaN(w) || w <= 0){ flash('Enter a valid weight in kg.'); return; }
    saveBtn.disabled = true;
    api('/logs', {method:'POST', body:{ date: dateInput.value, weight: w, note: noteInput.value }})
      .then(function(data){
        logs.push(data.log);
        logs.sort(function(a, b){ return a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id; });
        weightInput.value = '';
        flash('Saved.');
        render();
      })
      .catch(handleTrackerError)
      .then(function(){ saveBtn.disabled = false; });
  });

  // ---- Start: am I already logged in? ----
  render();
  api('/me').then(function(data){ if(data.user) setUser(data.user); }).catch(function(){});
})();
