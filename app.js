(function () {
  // Register Network-First Service Worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  // State
  let capitalLocked = false;
  let exposureUsed = 2.5;
  const maxExposure = 5.0;
  let slip = [];
  let liveSec = 462; // 07:42
  let livePaused = false;
  let scoreHome = 74;
  let scoreAway = 71;

  const upcomingData = [
    {
      id: 'u1',
      sport: 'NBA',
      teams: 'Lakers vs Celtics',
      time: 'Today • 9:00 PM',
      pick: 'LAL vs BOS — Over 224.5',
      odds: '-110',
      dvp: 'SMASH SPOT',
      dvpClass: 'badge-lock',
      clv: '+1.8%'
    },
    {
      id: 'u2',
      sport: 'NBA',
      teams: 'Timberwolves vs Thunder',
      time: 'Today • 10:30 PM',
      pick: 'OKC -3.5',
      odds: '-108',
      dvp: 'NEUTRAL DvP',
      dvpClass: 'badge-cyan',
      clv: '+1.2%'
    },
    {
      id: 'u3',
      sport: 'TENNIS',
      teams: 'Alcaraz vs Sinner',
      time: 'Tomorrow • 2:00 AM',
      pick: 'Over 22.5 Games',
      odds: '-115',
      dvp: 'HOLD EDGE',
      dvpClass: 'badge-lock',
      clv: '+2.1%'
    },
    {
      id: 'u4',
      sport: 'NFL',
      teams: 'Chiefs vs Bills',
      time: 'Tomorrow • 5:25 AM',
      pick: 'Bills +2.5',
      odds: '-110',
      dvp: 'TOUGH MATCHUP',
      dvpClass: 'badge-amber',
      clv: '+0.9%'
    }
  ];

  const playersData = [
    {
      id: 'p1',
      name: 'LeBron James',
      team: 'LAL • SF',
      prop: 'Over 24.5 PTS',
      odds: '-112',
      hit: 85,
      dvp: 'SMASH SPOT',
      dvpClass: 'badge-lock',
      logs: [28, 26, 31, 22, 27, 29, 25, 30, 26, 24, 28, 27, 32, 25, 29, 21, 26, 27, 30, 26],
      line: 24.5
    },
    {
      id: 'p2',
      name: 'Jayson Tatum',
      team: 'BOS • PF',
      prop: 'Over 7.5 REB',
      odds: '-105',
      hit: 80,
      dvp: 'SMASH SPOT',
      dvpClass: 'badge-lock',
      logs: [9, 8, 10, 6, 9, 8, 11, 7, 8, 9, 10, 8, 7, 9, 8, 12, 6, 9, 8, 9],
      line: 7.5
    },
    {
      id: 'p3',
      name: 'Shai Gilgeous-Alexander',
      team: 'OKC • PG',
      prop: 'Over 29.5 PTS',
      odds: '-115',
      hit: 70,
      dvp: 'NEUTRAL DvP',
      dvpClass: 'badge-cyan',
      logs: [33, 28, 35, 31, 27, 30, 34, 29, 32, 31, 28, 36, 30, 25, 33, 31, 29, 32, 34, 30],
      line: 29.5
    },
    {
      id: 'p4',
      name: 'Anthony Edwards',
      team: 'MIN • SG',
      prop: 'Over 3.5 3PM',
      odds: '+105',
      hit: 55,
      dvp: 'TOUGH MATCHUP',
      dvpClass: 'badge-amber',
      logs: [4, 2, 5, 3, 4, 1, 4, 3, 5, 2, 4, 3, 2, 5, 4, 3, 2, 4, 5, 3],
      line: 3.5
    }
  ];

  let ledger = [
    {
      pick: 'BOS -2.5 vs MIA',
      odds: '-110',
      units: '1.0u',
      status: 'WIN',
      clv: '+2.0%',
      note: 'Edge confirmed: closing line moved to -4.5.'
    },
    {
      pick: 'LAL/PHX Under 231.5',
      odds: '-108',
      units: '0.5u',
      status: 'LOSS',
      clv: '+0.6%',
      note: 'Self-Critique: Garbage-time 3PT variance broke Under.'
    }
  ];

  // Tab Navigation
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-tab');
      document.querySelectorAll('.nav-item').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('view-' + target).classList.add('active');
    });
  });

  // Capital Lock Toggle
  const lockBadge = document.getElementById('capitalLockBadge');
  const toggleLockBtn = document.getElementById('toggleLockBtn');
  const exposureBar = document.getElementById('exposureBar');

  function updateExposureUI() {
    document.getElementById('exposureUsed').textContent = exposureUsed.toFixed(1);
    const pct = Math.min(100, (exposureUsed / maxExposure) * 100);
    exposureBar.style.width = pct + '%';
    exposureBar.classList.toggle('danger', capitalLocked || pct >= 85);
    if (capitalLocked) {
      lockBadge.textContent = 'CAPITAL LOCK';
      lockBadge.className = 'badge badge-rose';
    } else {
      lockBadge.textContent = 'SHIELD ACTIVE';
      lockBadge.className = 'badge badge-lock';
    }
  }

  toggleLockBtn.addEventListener('click', () => {
    capitalLocked = !capitalLocked;
    updateExposureUI();
  });

  // Render Upcoming
  function renderUpcoming(filter = 'ALL') {
    const wrap = document.getElementById('upcomingList');
    const items = filter === 'ALL' ? upcomingData : upcomingData.filter((i) => i.sport === filter);
    wrap.innerHTML = items.map((m) => `
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">${m.teams}</div>
            <div class="card-sub">${m.sport} • ${m.time}</div>
          </div>
          <span class="badge ${m.dvpClass}">${m.dvp}</span>
        </div>
        <button class="pick-btn" data-add-pick="${m.pick}" data-odds="${m.odds}" data-units="1.0">
          <span>${m.pick} (${m.odds})</span>
          <span class="badge badge-cyan">CLV ${m.clv}</span>
        </button>
      </div>
    `).join('');
  }

  document.querySelectorAll('#upcomingFilters .pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#upcomingFilters .pill-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderUpcoming(btn.getAttribute('data-sport'));
    });
  });

  // Render Players
  function renderPlayers() {
    const wrap = document.getElementById('playersList');
    wrap.innerHTML = playersData.map((p, idx) => `
      <div class="player-row" data-player-id="${p.id}">
        <div class="rank-num ${idx === 0 ? 'top' : ''} num">#${idx + 1}</div>
        <div class="player-info">
          <div class="player-name">${p.name}</div>
          <div class="player-sub">${p.team} • ${p.prop}</div>
        </div>
        <div style="text-align:right;">
          <div class="badge ${p.dvpClass}">${p.dvp}</div>
          <div class="player-sub num" style="margin-top:3px;">${p.hit}% HIT</div>
        </div>
      </div>
    `).join('');

    wrap.querySelectorAll('.player-row').forEach((row) => {
      row.addEventListener('click', () => openPlayerDrawer(row.getAttribute('data-player-id')));
    });
  }

  // Player Drawer
  let activePlayer = null;
  let activeRange = 5;
  const playerDrawer = document.getElementById('playerDrawer');

  function renderDrawerChart() {
    if (!activePlayer) return;
    const slice = activePlayer.logs.slice(-activeRange);
    const maxVal = Math.max(...slice, activePlayer.line + 4);
    const hits = slice.filter((v) => v > activePlayer.line).length;
    const pct = Math.round((hits / slice.length) * 100);
    document.getElementById('drawerHitText').textContent = `Hit Rate (L${activeRange}): ${pct}% (${hits}/${slice.length})`;
    document.getElementById('drawerChart').innerHTML = slice.map((val) => {
      const h = Math.max(10, Math.round((val / maxVal) * 76));
      const isHit = val > activePlayer.line;
      return `
        <div class="bar-col">
          <div class="bar-fill ${isHit ? 'hit' : 'miss'}" style="height:${h}px;"></div>
          <div class="bar-lbl num">${val}</div>
        </div>
      `;
    }).join('');
  }

  function openPlayerDrawer(id) {
    activePlayer = playersData.find((p) => p.id === id);
    if (!activePlayer) return;
    document.getElementById('drawerPlayerName').textContent = activePlayer.name;
    document.getElementById('drawerPlayerMeta').textContent = `${activePlayer.team} • ${activePlayer.prop} (${activePlayer.odds})`;
    document.getElementById('drawerAddWrap').innerHTML = `
      <button class="pick-btn" data-add-pick="${activePlayer.name} — ${activePlayer.prop}" data-odds="${activePlayer.odds}" data-units="0.5">
        <span>Add Prop to Slip (${activePlayer.odds})</span>
        <span>+ Add</span>
      </button>
    `;
    renderDrawerChart();
    playerDrawer.classList.add('open');
  }

  document.getElementById('closePlayerDrawer').addEventListener('click', () => {
    playerDrawer.classList.remove('open');
  });

  document.querySelectorAll('#drawerRangeRow .pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#drawerRangeRow .pill-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeRange = Number(btn.getAttribute('data-range'));
      renderDrawerChart();
    });
  });

  document.getElementById('drawerSyncBtn').addEventListener('click', () => {
    if (!activePlayer) return;
    const simulated = Math.round(activePlayer.line + (Math.random() > 0.35 ? 3 : -2));
    activePlayer.logs.push(simulated);
    renderDrawerChart();
  });

  // Render Ledger
  function renderLedger() {
    const wrap = document.getElementById('betsList');
    wrap.innerHTML = ledger.map((b) => `
      <div class="match-row">
        <div class="match-top">
          <span class="match-teams">${b.pick}</span>
          <span class="badge ${b.status === 'WIN' ? 'badge-lock' : b.status === 'LOSS' ? 'badge-rose' : 'badge-cyan'}">${b.status}</span>
        </div>
        <div class="match-meta num">${b.odds} • ${b.units} • CLV ${b.clv}</div>
        <div class="match-meta" style="color:var(--text-dim);">${b.note}</div>
      </div>
    `).join('');
  }

  // Bet Slip Logic
  function updateSlipUI() {
    document.getElementById('slipCount').textContent = slip.length;
    const wrap = document.getElementById('slipItemsWrap');
    if (slip.length === 0) {
      wrap.innerHTML = '<div class="match-meta" style="padding:10px 0;">Walang laman ang Bet Slip mo. Mag-add ng picks mula sa Home, Upcoming, Live, o Players.</div>';
      return;
    }
    wrap.innerHTML = slip.map((s, idx) => `
      <div class="match-row">
        <div class="match-top">
          <span class="match-teams">${s.pick}</span>
          <button class="action-btn" data-remove-idx="${idx}">Remove</button>
        </div>
        <div class="match-meta num">${s.odds} • ${s.units}u</div>
      </div>
    `).join('');
    wrap.querySelectorAll('[data-remove-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        slip.splice(Number(btn.getAttribute('data-remove-idx')), 1);
        updateSlipUI();
      });
    });
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-add-pick]');
    if (!btn) return;
    if (capitalLocked) {
      alert('CAPITAL LOCK is active. Disable lock in Home to add more picks.');
      return;
    }
    const pick = btn.getAttribute('data-add-pick');
    const odds = btn.getAttribute('data-odds');
    const units = btn.getAttribute('data-units');
    if (!slip.some((s) => s.pick === pick)) {
      slip.push({ pick, odds, units });
      btn.classList.add('added');
      updateSlipUI();
    }
  });

  const slipDrawer = document.getElementById('slipDrawer');
  document.getElementById('openSlipBtn').addEventListener('click', () => {
    updateSlipUI();
    slipDrawer.classList.add('open');
  });
  document.getElementById('closeSlipDrawer').addEventListener('click', () => {
    slipDrawer.classList.remove('open');
  });
  document.getElementById('clearSlipBtn').addEventListener('click', () => {
    slip = [];
    updateSlipUI();
  });
  document.getElementById('placeSlipBtn').addEventListener('click', () => {
    if (slip.length === 0) return;
    slip.forEach((s) => {
      exposureUsed += Number(s.units);
      ledger.unshift({
        pick: s.pick,
        odds: s.odds,
        units: s.units + 'u',
        status: 'PENDING',
        clv: 'Tracking',
        note: 'Logged via Virtual Bet Slip.'
      });
    });
    slip = [];
    updateSlipUI();
    updateExposureUI();
    renderLedger();
    slipDrawer.classList.remove('open');
  });

  // Live Clock & Simulator
  setInterval(() => {
    if (livePaused || liveSec <= 0) return;
    liveSec -= 1;
    const m = String(Math.floor(liveSec / 60)).padStart(2, '0');
    const s = String(liveSec % 60).padStart(2, '0');
    document.getElementById('liveClockLabel').textContent = `Q3 • ${m}:${s}`;
  }, 1000);

  document.getElementById('simScoreBtn').addEventListener('click', () => {
    if (Math.random() > 0.5) scoreHome += Math.random() > 0.4 ? 2 : 3;
    else scoreAway += Math.random() > 0.4 ? 2 : 3;
    document.getElementById('scoreHome').textContent = scoreHome;
    document.getElementById('scoreAway').textContent = scoreAway;
  });

  document.getElementById('toggleTimeoutBtn').addEventListener('click', () => {
    livePaused = !livePaused;
    document.getElementById('liveAlertBadge').textContent = livePaused ? 'TIMEOUT' : 'FOUL ALERT';
  });

  // Initial Render
  renderUpcoming('ALL');
  renderPlayers();
  renderLedger();
  updateExposureUI();
  updateSlipUI();
})();
