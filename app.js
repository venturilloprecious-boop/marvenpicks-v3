(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const STORAGE_KEY = 'marvenpicks_v4_reports';

  const sampleMatches = [
    { id:'m1', sport:'NBA', teams:'Lakers vs Celtics', time:'Sample fixture · 9:00 PM', tag:'PACE & FORM', note:'Compare recent pace, scoring distribution, turnovers and rebounding before drawing conclusions.' },
    { id:'m2', sport:'NBA', teams:'Timberwolves vs Thunder', time:'Sample fixture · 10:30 PM', tag:'TEAM TRENDS', note:'Review transition frequency, defensive rebounds and recent team efficiency.' },
    { id:'m3', sport:'TENNIS', teams:'Alcaraz vs Sinner', time:'Sample fixture · 2:00 AM', tag:'COURT PROFILE', note:'Consider surface, serve points won, return points won and recent workload.' },
    { id:'m4', sport:'NFL', teams:'Chiefs vs Bills', time:'Sample fixture · 5:25 AM', tag:'MATCHUP NOTES', note:'Compare passing efficiency, pressure rate, red-zone performance and availability.' }
  ];

  const players = [
    {id:'p1',name:'LeBron James',team:'LAL · Forward',role:'Forward',logs:[28,26,31,22,27,29,25,30,26,24,28,27,32,25,29,21,26,27,30,26]},
    {id:'p2',name:'Jayson Tatum',team:'BOS · Forward',role:'Forward',logs:[9,8,10,6,9,8,11,7,8,9,10,8,7,9,8,12,6,9,8,9]},
    {id:'p3',name:'Shai Gilgeous-Alexander',team:'OKC · Guard',role:'Guard',logs:[33,28,35,31,27,30,34,29,32,31,28,36,30,25,33,31,29,32,34,30]},
    {id:'p4',name:'Anthony Edwards',team:'MIN · Guard',role:'Guard',logs:[4,2,5,3,4,1,4,3,5,2,4,3,2,5,4,3,2,4,5,3]}
  ];

  let activeTab = 'home';
  let activePlayer = null;
  let activeRange = 5;
  let playerSort = 'form';
  let clockSeconds = 462;
  let clockPaused = false;
  let homeScore = 74;
  let awayScore = 71;
  let events = [];
  let reports = loadReports();
  let toastTimer;

  function loadReports() {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(data) ? data : [];
    } catch (_) {
      return [];
    }
  }

  function persistReports() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
    } catch (_) {
      showToast('Could not save: browser storage is unavailable.');
    }
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, c => ({
      '&':'&amp;',
      '<':'&lt;',
      '>':'&gt;',
      '"':'&quot;',
      "'":'&#39;'
    }[c]));
  }

  function showToast(message) {
    const el = $('#toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function navigate(tab) {
    if (!$('#view-' + tab)) return;
    activeTab = tab;
    $$('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + tab));
    window.scrollTo({top:0,behavior:'smooth'});
  }

  function renderMatches(filter = 'ALL') {
    const items = filter === 'ALL'
      ? sampleMatches
      : sampleMatches.filter(m => m.sport === filter);

    $('#upcomingList').innerHTML = items.length
      ? items.map(m => `
        <article class="match-card">
          <div class="match-card-top">
            <div>
              <span class="sport-label">${escapeHTML(m.sport)}</span>
              <h3>${escapeHTML(m.teams)}</h3>
              <p class="match-time">${escapeHTML(m.time)}</p>
            </div>
            <span class="tag">${escapeHTML(m.tag)}</span>
          </div>
          <p class="match-note">${escapeHTML(m.note)}</p>
        </article>
      `).join('')
      : '<p class="empty-state">No sample fixtures in this category.</p>';
  }

  function average(values) {
    return values.length
      ? values.reduce((a,b)=>a+b,0)/values.length
      : 0;
  }

  function stdDev(values) {
    if (!values.length) return 0;
    const mean = average(values);
    return Math.sqrt(average(values.map(v => (v-mean)**2)));
  }

  function playerMetrics(p) {
    const recent = p.logs.slice(-10);
    const mean = average(recent);
    const sd = stdDev(recent);
    const consistency = Math.max(
      0,
      Math.min(100, Math.round(100 - (sd / Math.max(mean,1))*100))
    );
    const trend = average(recent.slice(-5)) - average(recent.slice(0,5));
    const form = Math.max(
      0,
      Math.min(100, Math.round(50 + trend*3 + consistency*.25))
    );
    return {mean,consistency,trend,form};
  }

  function renderPlayers() {
    const query = ($('#playerSearch')?.value || '').trim().toLowerCase();
    let list = players.filter(p =>
      `${p.name} ${p.team}`.toLowerCase().includes(query)
    );

    list.sort((a,b) =>
      playerSort === 'name'
        ? a.name.localeCompare(b.name)
        : playerSort === 'consistency'
          ? playerMetrics(b).consistency-playerMetrics(a).consistency
          : playerMetrics(b).form-playerMetrics(a).form
    );

    $('#playersList').innerHTML = list.length
      ? list.map(p => {
          const m = playerMetrics(p);
          const initials = p.name.split(' ').map(x=>x[0]).slice(0,2).join('');

          return `
            <article class="player-card"
              data-player="${p.id}"
              tabindex="0"
              role="button"
              aria-label="Open ${escapeHTML(p.name)} profile">
              <div class="player-avatar">${escapeHTML(initials)}</div>
              <div class="player-main">
                <strong>${escapeHTML(p.name)}</strong>
                <small>${escapeHTML(p.team)} · ${p.logs.length} sample games</small>
                <div class="trend-track">
                  <div class="trend-fill" style="width:${m.form}%"></div>
                </div>
              </div>
              <div class="player-score">
                <strong>${m.form}</strong>
                <small>FORM INDEX</small>
              </div>
            </article>
          `;
        }).join('')
      : '<p class="empty-state">No player matches your search.</p>';
  }

  function openPlayer(id) {
    activePlayer = players.find(p=>p.id===id);
    if (!activePlayer) return;

    $('#drawerPlayerName').textContent = activePlayer.name;
    $('#drawerPlayerMeta').textContent =
      `${activePlayer.team} · sample performance profile`;

    renderPlayerDrawer();
    $('#playerDrawer').classList.add('open');
    $('#playerDrawer').setAttribute('aria-hidden','false');
    document.body.style.overflow='hidden';
  }

  function closePlayer() {
    $('#playerDrawer').classList.remove('open');
    $('#playerDrawer').setAttribute('aria-hidden','true');
    document.body.style.overflow='';
  }

  function renderPlayerDrawer() {
    if (!activePlayer) return;

    const values = activePlayer.logs.slice(-activeRange);
    const m = playerMetrics(activePlayer);

    $('#drawerStats').innerHTML = `
      <div class="profile-stat">
        <small>L10 average</small>
        <strong>${m.mean.toFixed(1)}</strong>
      </div>
      <div class="profile-stat">
        <small>Consistency</small>
        <strong>${m.consistency}%</strong>
      </div>
      <div class="profile-stat">
        <small>Trend</small>
        <strong>${m.trend>=0?'+':''}${m.trend.toFixed(1)}</strong>
      </div>
    `;

    const max = Math.max(...values,1);

    $('#drawerChart').innerHTML = values.map((v,i)=>`
      <div class="bar-col">
        <div class="bar-fill ${v < m.mean*.75?'low':''}"
          style="height:${Math.max(7,v/max*92)}px"
          title="Sample game ${i+1}: ${v}">
        </div>
        <span class="bar-lbl">${v}</span>
      </div>
    `).join('');

    $('#drawerSummary').textContent =
      `L${activeRange} average: ${average(values).toFixed(1)} · Range: ${Math.min(...values)}–${Math.max(...values)} · Descriptive sample only.`;
  }

  function renderReports() {
    $('#reportCount').textContent = `${reports.length} SAVED`;

    $('#reportsList').innerHTML = reports.length
      ? reports.map(r=>`
        <article class="report-card">
          <div class="report-card-top">
            <div>
              <h3>${escapeHTML(r.title)}</h3>
              <span class="match-time">${escapeHTML(r.date)}</span>
            </div>
            <button class="delete-btn" data-delete-report="${escapeHTML(r.id)}">
              Delete
            </button>
          </div>
          <p>${escapeHTML(r.body)}</p>
        </article>
      `).join('')
      : '<p class="empty-state">No saved observations yet. Add your first report above.</p>';
  }

  function addEvent(label) {
    const clock =
      `${String(Math.floor(clockSeconds/60)).padStart(2,'0')}:${String(clockSeconds%60).padStart(2,'0')}`;

    events.unshift({id:Date.now(),label,clock});

    $('#eventTimeline').innerHTML = events.map(e=>`
      <div class="timeline-item">
        <i class="timeline-dot"></i>
        <div>
          <strong>${escapeHTML(e.label)}</strong>
          <small>Q3 · ${e.clock} · demo event</small>
        </div>
      </div>
    `).join('');

    $('#eventCount').textContent = `${events.length} EVENTS`;
  }

  function updateClock() {
    $('#livePeriod').textContent =
      `Q3 · ${String(Math.floor(clockSeconds/60)).padStart(2,'0')}:${String(clockSeconds%60).padStart(2,'0')}`;
  }

  function resetDemo() {
    clockSeconds=462;
    clockPaused=false;
    homeScore=74;
    awayScore=71;
    events=[];

    $('#scoreHome').textContent=homeScore;
    $('#scoreAway').textContent=awayScore;
    $('#gameStatus').textContent =
      'Sample game state. Scores are manually controlled demo values.';
    $('#toggleClockBtn').textContent='Pause clock';
    $('#eventTimeline').innerHTML =
      '<p class="empty-state">No events yet. Add a demo event to explore the timeline.</p>';
    $('#eventCount').textContent='0 EVENTS';

    updateClock();
  }

  // Main navigation and shortcut cards.
  $$('.nav-item').forEach(btn =>
    btn.addEventListener('click',()=>navigate(btn.dataset.tab))
  );

  $$('[data-go]').forEach(btn =>
    btn.addEventListener('click',()=>navigate(btn.dataset.go))
  );

  $('#refreshBtn').addEventListener('click',()=>{
    renderMatches(
      $('.filter-btn.active', $('#upcomingFilters'))?.dataset.sport || 'ALL'
    );
    renderPlayers();
    renderReports();
    showToast('Workspace refreshed. Sample data remains unchanged.');
  });

  $('#upcomingFilters').addEventListener('click',e=>{
    const btn=e.target.closest('[data-sport]');
    if(!btn)return;

    $$('#upcomingFilters .filter-btn').forEach(b =>
      b.classList.toggle('active',b===btn)
    );

    renderMatches(btn.dataset.sport);
  });

  $('#playerSort').addEventListener('click',e=>{
    const btn=e.target.closest('[data-sort]');
    if(!btn)return;

    playerSort=btn.dataset.sort;

    $$('#playerSort .filter-btn').forEach(b =>
      b.classList.toggle('active',b===btn)
    );

    renderPlayers();
  });

  $('#playerSearch').addEventListener('input',renderPlayers);

  $('#playersList').addEventListener('click',e=>{
    const card=e.target.closest('[data-player]');
    if(card)openPlayer(card.dataset.player);
  });

  $('#playersList').addEventListener('keydown',e=>{
    if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-player]')){
      e.preventDefault();
      openPlayer(e.target.dataset.player);
    }
  });

  $('#closePlayerDrawer').addEventListener('click',closePlayer);

  $('#playerDrawer').addEventListener('click',e=>{
    if(e.target===$('#playerDrawer'))closePlayer();
  });

  $('#drawerRangeRow').addEventListener('click',e=>{
    const btn=e.target.closest('[data-range]');
    if(!btn)return;

    activeRange=Number(btn.dataset.range);

    $$('#drawerRangeRow .filter-btn').forEach(b =>
      b.classList.toggle('active',b===btn)
    );

    renderPlayerDrawer();
  });

  $('#demoEventBtn').addEventListener('click',()=>{
    const options=[
      'LAL made field goal · +2',
      'BOS defensive rebound',
      'LAL turnover',
      'BOS made three-pointer · +3',
      'Timeout · sample event'
    ];

    const label=options[events.length%options.length];
    addEvent(label);

    if(label.includes('field goal'))homeScore+=2;
    if(label.includes('three-pointer'))awayScore+=3;

    $('#scoreHome').textContent=homeScore;
    $('#scoreAway').textContent=awayScore;
    $('#gameStatus').textContent =
      'Demo event added. This scoreboard is not connected to a live feed.';
  });

  $('#toggleClockBtn').addEventListener('click',()=>{
    clockPaused=!clockPaused;
    $('#toggleClockBtn').textContent=clockPaused?'Resume clock':'Pause clock';
    $('#gameStatus').textContent=clockPaused
      ? 'Demo clock paused.'
      : 'Demo clock running. Score is still sample data.';
  });

  $('#resetDemoBtn').addEventListener('click',()=>{
    resetDemo();
    showToast('Demo tracker reset.');
  });

  setInterval(()=>{
    if(!clockPaused&&clockSeconds>0){
      clockSeconds--;
      updateClock();
    }
  },1000);

  $('#saveReportBtn').addEventListener('click',()=>{
    const title=$('#reportTitle').value.trim();
    const body=$('#reportBody').value.trim();

    if(!title||!body){
      showToast('Add a title and observation first.');
      return;
    }

    reports.unshift({
      id:String(Date.now()),
      title,
      body,
      date:new Date().toLocaleString()
    });

    persistReports();
    renderReports();

    $('#reportTitle').value='';
    $('#reportBody').value='';

    showToast('Observation saved on this device.');
  });

  $('#reportsList').addEventListener('click',e=>{
    const btn=e.target.closest('[data-delete-report]');
    if(!btn)return;

    reports=reports.filter(r=>r.id!==btn.dataset.deleteReport);
    persistReports();
    renderReports();
    showToast('Observation deleted.');
  });

  // Local-only dashboard metrics, explicitly marked as sample.
  const allForms=players.map(playerMetrics);

  $('#metricForm').textContent =
    average(allForms.map(x=>x.form)).toFixed(1);

  $('#metricPlayers').textContent=players.length;
  $('#metricGames').textContent=players[0].logs.length;

  renderMatches();
  renderPlayers();
  renderReports();
  resetDemo();
})();
