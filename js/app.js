(() => {
  const { levels, Engine, Audio } = window.Abyssal;
  const app = document.getElementById("app");
  const toast = document.getElementById("toast");
  const audio = new Audio();
  const saveKey = "abyssal-current-save";
  let screen = "home";
  let engine = null;
  let currentLevel = null;
  let toastTimer = null;
  let clockTimer = null;
  let dragStart = null;
  let ignoreNextCellClick = false;
  let railConflict = null;
  let pressureChanges = null;
  let invalidAttempts = 0;
  let reducedMotion = localStorage.getItem("abyssal-motion") === "true";

  function readSave() {
    try {
      const saved = JSON.parse(localStorage.getItem(saveKey) || "{}");
      return {
        unlocked: Math.max(1, Math.min(levels.length, Number(saved.unlocked) || 1)),
        completed: Array.isArray(saved.completed) ? saved.completed.filter(id => Number.isInteger(id) && id > 0 && id <= levels.length) : [],
        bestMoves: saved.bestMoves && typeof saved.bestMoves === "object" ? saved.bestMoves : {},
        bestScore: saved.bestScore && typeof saved.bestScore === "object" ? saved.bestScore : {}
      };
    } catch (error) {
      console.warn("Could not read saved game progress.", error);
      return { unlocked: 1, completed: [], bestMoves: {}, bestScore: {} };
    }
  }

  function showCredits() {
    showModal(`<div class="eyebrow">CORAL MANOMETER // Credits</div><h2>Built for the deep</h2>
      <p>An original underwater puzzle about careful routing, shifting pressure, and timing a living reef.</p>
      <p><b>Design &amp; engineering</b><br>Thilak-maker · Vanilla JavaScript, HTML Canvas, CSS, and Web Audio API</p>
      <p><b>Visuals &amp; sound</b><br>Procedural reef atmosphere and synthesized sonar tones. No third-party game assets.</p>
      <div class="modal-actions"><button class="button primary" data-modal-action="resume">Back to base</button></div>`);
  }

  function writeSave(save) {
    try {
      localStorage.setItem(saveKey, JSON.stringify(save));
    } catch (error) {
      console.warn("Could not save game progress.", error);
      showToast("Progress could not be saved on this device.");
    }
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function header() {
    return `<header class="topbar">
      <a class="brand" href="#" data-action="home" aria-label="CORAL MANOMETER home">
        <span class="brand-mark" aria-hidden="true"><i></i></span>
        <span class="brand-name">CORAL MANOMETER<span>REEF SYSTEMS // 07</span></span>
      </a>
      <div class="header-right"><span class="header-status"><i class="status-light"></i>ALL SYSTEMS NOMINAL</span>
        <button class="icon-button" data-action="settings" aria-label="Settings" title="Settings">⚙</button>
      </div>
    </header>`;
  }

  function renderHome() {
    screen = "home";
    clearDragState();
    stopClock();
    app.innerHTML = `${header()}<section class="main-content">
      <div class="hero">
        <div class="eyebrow">A deep-sea pressure puzzle</div>
        <h1>CORAL<span>MANOMETER</span></h1>
        <p class="hero-copy">The reef's pressure network is drifting out of balance. Read the currents, route each charge, and keep the tanks breathing.</p>
        <div class="button-row">
          <button class="button primary" data-action="play">Begin descent <span aria-hidden="true">↗</span></button>
          <button class="button" data-action="continue">Continue</button>
          <button class="button subtle" data-action="sound" aria-pressed="${audio.enabled}">Sound: ${audio.enabled ? "On" : "Off"}</button>
          <button class="button subtle" data-action="howto">How to play</button>
          <button class="button subtle" data-action="credits">Credits</button>
        </div>
      </div>
      <div class="home-foot"><span>4 reef trials</span><span>one cell at a time</span><span>the tide is turning</span></div>
      <p class="footer-note">An original tactical puzzle // No current is quite the same</p>
    </section>`;
    const continueButton = app.querySelector('[data-action="continue"]');
    continueButton.disabled = readSave().completed.length === 0;
    if (continueButton.disabled) continueButton.title = "Complete a reef trial to unlock Continue.";
  }

  function renderLevels() {
    screen = "levels";
    clearDragState();
    stopClock();
    const save = readSave();
    app.innerHTML = `${header()}<section class="main-content">
      <div class="screen-title"><div><div class="eyebrow">Navigation // Reef shelves</div><h1>Choose your descent</h1><p>Each shelf brings a new pressure pattern. Stabilize the tanks to open the next route.</p></div>
        <button class="button small subtle" data-action="home">← Main menu</button></div>
      <div class="level-grid">${levels.map(level => {
        const unlocked = level.id <= save.unlocked;
        const done = save.completed.includes(level.id);
        const bestMoves = Number(save.bestMoves[level.id]);
        const bestScore = Number(save.bestScore[level.id]);
        const tideProfile = level.tide ? `${level.tide.openSeconds}s open / ${level.tide.closedSeconds}s sealed` : "calm tide";
        return `<button class="level-card" data-action="level" data-level="${level.id}" ${unlocked ? "" : "disabled"}>
          <span class="level-number">TRIAL 0${level.id}</span><span class="card-status">${done ? "STABLE ✓" : unlocked ? level.difficulty : "LOCKED"}</span>
          <h3>${escapeHtml(level.name)}</h3><p>${escapeHtml(level.region)}</p>
          <p class="level-profile">${level.nodes.length} nodes · ${tideProfile}</p>
          ${done ? `<p class="level-best">BEST ${Number.isFinite(bestMoves) ? `${bestMoves} MOVES` : ""}${Number.isFinite(bestScore) ? ` · ${bestScore.toLocaleString()} PTS` : ""}</p>` : ""}</button>`;
      }).join("")}</div>
      <p class="footer-note">Select an unlocked shelf to begin // ${save.completed.length} of ${levels.length} stabilized</p>
    </section>`;
  }

  function renderGame() {
    screen = "game";
    const level = currentLevel;
    if (!engine) engine = new Engine(level);
    const tide = engine.tideState();
    const selected = engine.selectedId ? engine.getNode(engine.selectedId) : null;
    const pressures = engine.pressures();
    const [targetLow, targetHigh] = level.target;
    const score = calculateScore(level, engine.moves, engine.elapsedSeconds, invalidAttempts);
    const tideWarning = level.tide && !tide.closed && tide.remaining <= 3;
    const pressureStable = engine.isStable();
    const networkValid = engine.isValidLayout(engine.nodes);
    const moveRequirementMet = engine.moves >= level.minMoves;
    const cells = [];
    for (let y = 0; y < level.height; y += 1) {
      for (let x = 0; x < level.width; x += 1) {
        const node = engine.getNodeAt(x, y);
        const closed = tide.closed && tide.columns.includes(x);
        const isSelected = node && node.id === engine.selectedId;
        const isConflicting = node && railConflict && node.charge === railConflict.charge &&
          (node.x === railConflict.column || node.id === engine.selectedId);
        const canTarget = selected && (!node || node.id !== selected.id) &&
          Math.abs(selected.x - x) + Math.abs(selected.y - y) === 1;
        const validation = selected && canTarget ? engine.canMove(selected, x, y, { barrierClosed: closed }) : null;
        const prospective = validation && validation.ok;
        const invalidReason = validation && !validation.ok ? validation.reason : "";
        const classNames = ["cell", isSelected ? "selected" : "", closed ? "blocked" : "",
          railConflict && railConflict.column === x ? "conflict-rail" : "",
          prospective ? "valid-target" : canTarget ? "invalid-target" : ""].filter(Boolean).join(" ");
        const moveLabel = canTarget ? prospective ? ", valid adjustment target" : `, invalid target: ${escapeHtml(invalidReason)}` : "";
        cells.push(`<button class="${classNames}" data-cell="${x},${y}" title="${escapeHtml(invalidReason)}" aria-label="Rail ${String.fromCharCode(65 + x)}, cell ${y + 1}${node ? `, charge ${node.charge}${isConflicting ? ", conflicting charge" : ""}` : ""}${closed ? ", tide barrier closed" : ""}${moveLabel}" ${closed && !node ? "aria-disabled=\"true\"" : ""}>
          <span class="cell-reef" aria-hidden="true"></span>
          ${node ? `<span class="node charge-${node.charge} ${isSelected ? "selected-node" : ""} ${isConflicting ? "conflict-node" : ""}" aria-hidden="true">${node.charge}</span>` : ""}
        </button>`);
      }
    }

    app.innerHTML = `${header()}<section class="main-content">
      <div class="game-head">
        <div><div class="eyebrow">${escapeHtml(level.region)} // TRIAL 0${level.id}</div>
          <h1>${escapeHtml(level.name)}</h1><div class="subtitle">${escapeHtml(level.description)}</div></div>
        <div class="game-controls">
          <button class="icon-button" data-action="undo" aria-label="Undo move" title="Undo (Z)" ${engine.history.length ? "" : "disabled"}>↶</button>
          <button class="icon-button" data-action="restart" aria-label="Restart level" title="Restart (R)">⟳</button>
          <button class="icon-button" data-action="pause" aria-label="Pause game" title="Pause (P)">Ⅱ</button>
        </div>
      </div>
      <div class="game-layout">
        <div>
          <div class="game-card">
            <div class="rail-labels" style="--rail-count:${level.width}">${Array.from({ length: level.width }, (_, x) => `<div class="rail-label ${railConflict && railConflict.column === x ? "conflict-rail" : ""}" aria-label="Rail ${String.fromCharCode(65 + x)} connects to tank ${String.fromCharCode(65 + x)}"><i class="rail-dot" style="${tide.closed && tide.columns.includes(x) ? "background:var(--coral)" : ""}"></i>RAIL ${String.fromCharCode(65 + x)}<span class="rail-connection" aria-hidden="true">↕ TANK ${String.fromCharCode(65 + x)}</span></div>`).join("")}</div>
            <div class="reef-grid" style="--rail-count:${level.width}" role="group" aria-label="Interactive reef grid, ${level.width} rails by ${level.height} cells">${cells.join("")}</div>
            <div class="grid-hint"><span>${selected ? `<strong>Charge ${selected.charge} selected</strong> · Choose an adjacent cell` : "Select a pressure node, then choose an adjacent cell"}</span><span>← → ↑ ↓</span></div>
            <div class="charge-legend" aria-label="Node charge key">
              <span><i class="charge-swatch charge-1">1</i>Draw</span>
              <span><i class="charge-swatch charge-2">2</i>Neutral</span>
              <span><i class="charge-swatch charge-3">3</i>Push</span>
            </div>
          </div>
          <div class="game-footer">
            <div class="button-row"><button class="button small subtle" data-action="levels">All trials</button><button class="button small subtle" data-action="howto">Rules</button></div>
            <span class="eyebrow">STABLE BAND ${targetLow}–${targetHigh}</span>
          </div>
        </div>
        <aside class="side-panel">
          <section class="panel-section"><div class="panel-label">Tank pressure // rail</div>
            <div class="tank-list">${pressures.map((pressure, index) => {
              const isSafe = pressure >= targetLow && pressure <= targetHigh;
              const isCritical = !engine.isSafePressure(pressure);
              const state = isCritical ? "CRITICAL" : isSafe ? "STABLE" : "WARNING";
              const stateClass = isCritical ? "critical" : isSafe ? "stable" : "warning";
              const change = pressureChanges && pressureChanges[index];
              const changeLabel = change === undefined ? "" : ` <small class="pressure-change ${change > 0 ? "rising" : change < 0 ? "falling" : ""}">${change > 0 ? "+" : ""}${change}</small>`;
              return `<div class="tank-row"><span class="tank-name">TANK ${String.fromCharCode(65 + index)}</span>
                <div class="tank-track" role="img" aria-label="Rail ${String.fromCharCode(65 + index)} pressure ${pressure}, ${state.toLowerCase()}"><div class="tank-fill ${stateClass}" style="width:${Math.max(3, Math.min(100, pressure))}%"></div></div>
                <span class="tank-value ${stateClass}">${pressure}${changeLabel}<small>${state}</small></span></div>`;
            }).join("")}</div>
            <p class="objective">Balance every tank into <b>${targetLow}–${targetHigh}</b>. Charge 1 pulls pressure down; charge 3 pushes it up. Three nodes overload a rail.</p>
          </section>
          <section class="panel-section"><div class="panel-label">Dive telemetry</div>
            <div class="stat-grid"><div class="stat-box"><span>Moves</span><strong>${engine.moves}</strong></div><div class="stat-box"><span>Elapsed</span><strong class="clock">${formatTime(engine.elapsedSeconds)}</strong></div><div class="stat-box"><span>Invalid attempts</span><strong>${invalidAttempts}</strong></div></div>
            <div class="stat-box score-stat"><span>Current score</span><strong class="score">${score.toLocaleString()}</strong></div>
          </section>
          <section class="panel-section"><div class="panel-label">Tide barrier</div>
            <div class="tide-state"><span>${level.tide ? tide.closed ? "Rails sealed" : "Rails open" : "No active barrier"}</span>
              <strong class="${tide.closed ? "closed" : tideWarning ? "closing" : ""}">${level.tide ? `${tide.remaining}s ${tide.closed ? "TO OPEN" : "TO SEAL"}` : "CLEAR"}</strong></div>
            ${level.tide ? `<div class="progress-track"><div class="progress-fill" style="width:${(tide.remaining / (tide.closed ? level.tide.closedSeconds : level.tide.openSeconds)) * 100}%"></div></div><p class="objective">Sealed rails: ${level.tide.columns.map(column => String.fromCharCode(65 + column)).join(", ")} · The cycle is predictable.</p>` : ""}
          </section>
          <section class="panel-section"><div class="panel-label">Trial objectives</div>
            <div class="objective-checks">
              <p class="${pressureStable ? "complete" : ""}">${pressureStable ? "✓" : "○"} All tanks in the ${targetLow}–${targetHigh} stable band</p>
              <p class="${networkValid ? "complete" : ""}">${networkValid ? "✓" : "○"} Unique charges on every rail</p>
              <p class="${moveRequirementMet ? "complete" : ""}">${moveRequirementMet ? "✓" : "○"} Minimum adjustments: ${level.minMoves}</p>
            </div>
            <p class="objective">${readSave().completed.includes(level.id) ? "This shelf has been stabilized. Improve your move count or continue exploring." : "Meet every listed condition to secure this shelf."}</p>
          </section>
        </aside>
      </div>
    </section>`;
    app.querySelectorAll(".cell").forEach(cell => cell.addEventListener("click", () => onCell(cell)));
    startClock();
  }

  function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    return `${String(mins).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  }

  function calculateScore(level, moves, elapsedSeconds, mistakes = 0) {
    return Math.max(100, 1000 - Math.max(0, moves - level.minMoves) * 100 - Math.floor(elapsedSeconds / 10) * 10 - mistakes * 25);
  }

  function startClock() {
    stopClock();
    clockTimer = window.setInterval(() => {
      if (screen !== "game" || !engine || engine.pausedAt || engine.outcome) return;
      const previousTide = engine.tideState().closed;
      engine.updateClock();
      const nextTide = engine.tideState().closed;
      if (previousTide !== nextTide) renderGame();
      else {
        const clock = app.querySelector(".clock");
        if (clock) clock.textContent = formatTime(engine.elapsedSeconds);
        const score = app.querySelector(".score");
        if (score) score.textContent = calculateScore(currentLevel, engine.moves, engine.elapsedSeconds, invalidAttempts).toLocaleString();
        const timer = app.querySelector(".tide-state strong");
        const tide = engine.tideState();
        if (timer && currentLevel.tide) {
          timer.textContent = `${tide.remaining}s ${tide.closed ? "TO OPEN" : "TO SEAL"}`;
          timer.classList.toggle("closed", tide.closed);
          timer.classList.toggle("closing", !tide.closed && tide.remaining <= 3);
        }
        const progress = app.querySelector(".progress-fill");
        if (progress && currentLevel.tide) progress.style.width = `${(tide.remaining / (tide.closed ? currentLevel.tide.closedSeconds : currentLevel.tide.openSeconds)) * 100}%`;
      }
    }, 250);
  }

  function stopClock() {
    if (clockTimer) window.clearInterval(clockTimer);
    clockTimer = null;
  }

  function clearDragState() {
    dragStart = null;
    ignoreNextCellClick = false;
  }

  function onCell(cell) {
    if (ignoreNextCellClick) {
      ignoreNextCellClick = false;
      return;
    }
    if (!engine || engine.pausedAt || engine.outcome) return;
    const [x, y] = cell.dataset.cell.split(",").map(Number);
    const node = engine.getNodeAt(x, y);
    if (engine.selectedId && engine.selectedId !== (node && node.id)) {
      const movingNode = engine.getNode(engine.selectedId);
      engine.updateClock();
      const tide = engine.tideState();
      const closed = tide.closed && tide.columns.includes(x);
      const previousPressures = engine.pressures();
      const result = engine.move(engine.selectedId, x, y, { barrierClosed: closed });
      if (!result.ok) {
        invalidAttempts += 1;
        markRailConflict(movingNode, x, result.reason);
        audio.play("invalid");
        renderGame();
        showToast(result.reason);
        return;
      }
      railConflict = null;
      pressureChanges = result.pressures.map((pressure, index) => pressure - previousPressures[index]);
      audio.play(result.pressures.some(pressure => pressure <= 30 || pressure >= 70) ? "invalid" : "move");
      if (result.outcome === "success") {
        renderGame();
        finishLevel(true);
      } else if (result.outcome === "failure") {
        renderGame();
        finishLevel(false);
      } else renderGame();
      return;
    }
    if (node) {
      engine.selectedId = node.id;
      audio.play("select");
      renderGame();
    } else if (engine.selectedId) {
      showToast("Choose an adjacent cell to move the selected node.");
    }
  }

  function markRailConflict(node, column, reason) {
    if (node && reason.includes("identical charges")) railConflict = { column, charge: node.charge };
  }

  function beginLevel(id) {
    currentLevel = levels.find(level => level.id === id);
    if (!currentLevel || id > readSave().unlocked) return;
    clearDragState();
    railConflict = null;
    pressureChanges = null;
    invalidAttempts = 0;
    engine = new Engine(currentLevel);
    renderGame();
  }

  function finishLevel(success) {
    clearDragState();
    stopClock();
    if (!success) {
      audio.play("invalid");
      const score = calculateScore(currentLevel, engine.moves, engine.elapsedSeconds, invalidAttempts);
      const breaches = engine.pressures()
        .map((pressure, index) => ({ rail: String.fromCharCode(65 + index), pressure }))
        .filter(item => !engine.isSafePressure(item.pressure))
        .map(item => `Rail ${item.rail}: ${item.pressure}`)
        .join(" · ");
      showModal(`<div class="completion-mark">!</div><div class="eyebrow">Pressure breach</div><h2>Tank safety limit exceeded</h2>
        <p>${escapeHtml(breaches)}. Recover the move and reroute the current, or restart the trial.</p>
        <div class="stat-grid"><div class="stat-box"><span>Final score</span><strong>${score.toLocaleString()}</strong></div><div class="stat-box"><span>Moves</span><strong>${engine.moves}</strong></div><div class="stat-box"><span>Time</span><strong>${formatTime(engine.elapsedSeconds)}</strong></div><div class="stat-box"><span>Invalid attempts</span><strong>${invalidAttempts}</strong></div></div>
        <div class="modal-actions"><button class="button subtle" data-modal-action="levels">Leave trial</button>
        <button class="button" data-modal-action="retry">Restart</button><button class="button primary" data-modal-action="recover">Undo &amp; recover</button></div>`, "failure");
      return;
    }
    const save = readSave();
    if (!save.completed.includes(currentLevel.id)) save.completed.push(currentLevel.id);
    const existing = Number(save.bestMoves[currentLevel.id]) || Infinity;
    save.bestMoves[currentLevel.id] = Math.min(existing, engine.moves);
    const score = calculateScore(currentLevel, engine.moves, engine.elapsedSeconds, invalidAttempts);
    save.bestScore[currentLevel.id] = Math.max(Number(save.bestScore[currentLevel.id]) || 0, score);
    save.unlocked = Math.max(save.unlocked, Math.min(levels.length, currentLevel.id + 1));
    writeSave(save);
    audio.play("win");
    showModal(`<div class="completion-mark">✓</div><div class="eyebrow">Network stabilized</div><h2>${escapeHtml(currentLevel.name)} secured</h2>
      <p>Every tank is within its stable band. The reef can breathe again.</p>
      <div class="stat-grid"><div class="stat-box"><span>Moves</span><strong>${engine.moves}</strong></div><div class="stat-box"><span>Time</span><strong>${formatTime(engine.elapsedSeconds)}</strong></div><div class="stat-box"><span>Invalid attempts</span><strong>${invalidAttempts}</strong></div></div>
      <div class="stat-box" style="margin-top:10px"><span>Dive score</span><strong>${score.toLocaleString()}</strong></div>
      <div class="modal-actions"><button class="button subtle" data-modal-action="levels">All trials</button>
      ${currentLevel.id < levels.length ? `<button class="button primary" data-modal-action="next">Next shelf ↗</button>` : `<button class="button primary" data-modal-action="home">Return to base</button>`}</div>`);
  }

  function showModal(content, extraClass = "") {
    closeModal();
    const wrapper = document.createElement("div");
    wrapper.className = "modal-backdrop";
    wrapper.innerHTML = `<section class="modal-card ${extraClass}" role="dialog" aria-modal="true">${content}</section>`;
    const dialog = wrapper.querySelector(".modal-card");
    const heading = dialog.querySelector("h2");
    if (heading) {
      heading.id = "modal-title";
      dialog.setAttribute("aria-labelledby", heading.id);
    }
    wrapper.addEventListener("click", event => {
      if (event.target === wrapper) {
        if (engine && engine.pausedAt) resumeGame();
        else if (!engine || !engine.outcome) closeModal();
      }
      const button = event.target.closest("[data-modal-action]");
      if (!button) return;
      closeModal();
      const action = button.dataset.modalAction;
      if (action === "home") renderHome();
      else if (action === "levels") renderLevels();
      else if (action === "next") beginLevel(currentLevel.id + 1);
      else if (action === "resume") resumeGame();
      else if (action === "retry") beginLevel(currentLevel.id);
      else if (action === "recover" && engine && engine.recoverFailure()) renderGame();
    });
    document.body.appendChild(wrapper);
    const firstButton = wrapper.querySelector("button");
    if (firstButton) firstButton.focus();
  }

  function closeModal() {
    const existing = document.querySelector(".modal-backdrop");
    if (existing) existing.remove();
  }

  function showHowTo() {
    showModal(`<div class="eyebrow">Field manual // Pressure routing</div><h2>Read the current</h2>
      <p><b>1. Select a node.</b> Nodes move one neighboring cell at a time. Click or tap the glowing shelf cell next to it, or drag it to an adjacent cell.</p>
      <p><b>2. Mind the rail.</b> Each vertical column feeds one tank. Two nodes with the same charge may never share a rail; swaps obey the same rule.</p>
      <p><b>3. Balance pressure.</b> Every tank starts at 50. Charge 1 shifts its rail by −12; charge 3 shifts it by +12; charge 2 is neutral. A third node on one rail adds dangerous overload. Keep all tanks in the trial's stable band and inside the 18–82 safety limits.</p>
      <p><b>4. Watch the tide.</b> Later shelves temporarily seal marked rails on a visible repeating cycle. Undo a move with <b>Z</b>, restart with <b>R</b>, and pause with <b>P</b>.</p>
      <div class="modal-actions"><button class="button primary" data-modal-action="resume">Understood</button></div>`);
  }

  function showSettings() {
    showModal(`<div class="eyebrow">Dive systems</div><h2>Settings</h2>
      <label class="setting-row"><span>Sonar sound effects</span><input type="checkbox" data-setting="sound" ${audio.enabled ? "checked" : ""}></label>
      <label class="setting-row"><span>Reduced motion</span><input type="checkbox" data-setting="motion" ${reducedMotion ? "checked" : ""}></label>
      <p>Settings are saved on this device.</p><div class="modal-actions"><button class="button primary" data-modal-action="resume">Done</button></div>`);
    const modal = document.querySelector(".modal-backdrop");
    modal.addEventListener("change", event => {
      if (event.target.dataset.setting === "sound") audio.setEnabled(event.target.checked);
      if (event.target.dataset.setting === "motion") {
        reducedMotion = event.target.checked;
        localStorage.setItem("abyssal-motion", String(reducedMotion));
        document.documentElement.classList.toggle("reduced-motion", reducedMotion);
        window.dispatchEvent(new Event("abyssal-motion-change"));
      }
    });
  }

  function pauseGame() {
    if (!engine || engine.pausedAt || engine.outcome) return;
    clearDragState();
    engine.togglePause();
    stopClock();
    showModal(`<div class="eyebrow">Dive paused</div><h2>Take a breath</h2><p>Your current shelf and pressure network are held in place.</p>
      <div class="modal-actions"><button class="button subtle" data-modal-action="levels">Leave trial</button><button class="button primary" data-modal-action="resume">Resume dive</button></div>`);
  }

  function resumeGame() {
    if (engine && engine.pausedAt) engine.togglePause();
    closeModal();
    if (screen === "game") {
      renderGame();
      return;
    }
    if (screen === "home") renderHome();
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2600);
  }

  function restartLevel() {
    if (!engine || !currentLevel) return;
    clearDragState();
    showModal(`<div class="eyebrow">Reset reef trial</div><h2>Restart this shelf?</h2><p>Your current layout and move history will be cleared.</p>
      <div class="modal-actions"><button class="button subtle" data-modal-action="resume">Keep playing</button><button class="button danger" data-modal-action="retry">Restart trial</button></div>`);
  }

  app.addEventListener("click", event => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const action = button.dataset.action;
    if (action === "home") renderHome();
    else if (action === "play" || action === "levels") renderLevels();
    else if (action === "level") beginLevel(Number(button.dataset.level));
    else if (action === "continue") {
      const save = readSave();
      const next = Math.min(save.unlocked, levels.length);
      beginLevel(save.completed.includes(next) && next < levels.length ? next + 1 : next);
    } else if (action === "howto") showHowTo();
    else if (action === "credits") showCredits();
    else if (action === "settings") showSettings();
    else if (action === "sound") {
      audio.setEnabled(!audio.enabled);
      button.setAttribute("aria-pressed", String(audio.enabled));
      button.textContent = `Sound: ${audio.enabled ? "On" : "Off"}`;
      if (audio.enabled) audio.play("tap");
    }
    else if (action === "undo" && engine && engine.undo()) {
      pressureChanges = null;
      audio.play("tap");
      renderGame();
    } else if (action === "restart") restartLevel();
    else if (action === "pause") pauseGame();
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      if (document.querySelector(".modal-backdrop")) {
        if (engine && engine.pausedAt) resumeGame();
        else if (!engine || !engine.outcome) closeModal();
      }
      else if (screen === "game") pauseGame();
      return;
    }
    if (screen !== "game" || document.querySelector(".modal-backdrop") || !engine || engine.pausedAt) return;
    const key = event.key.toLowerCase();
    if (key === "p") pauseGame();
    if (key === "r") restartLevel();
    if (key === "z" && engine.undo()) renderGame();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key) && engine.selectedId) {
      event.preventDefault();
      const node = engine.getNode(engine.selectedId);
      const delta = { arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0] }[key];
      const x = node.x + delta[0];
      const y = node.y + delta[1];
      engine.updateClock();
      const tide = engine.tideState();
      const previousPressures = engine.pressures();
      const result = engine.move(node.id, x, y, { barrierClosed: tide.closed && tide.columns.includes(x) });
      if (result.ok) {
        railConflict = null;
        pressureChanges = result.pressures.map((pressure, index) => pressure - previousPressures[index]);
        audio.play(result.pressures.some(pressure => pressure <= 30 || pressure >= 70) ? "invalid" : "move");
        renderGame();
        if (result.outcome === "success") finishLevel(true);
        else if (result.outcome === "failure") finishLevel(false);
      } else {
        invalidAttempts += 1;
        markRailConflict(node, x, result.reason);
        renderGame();
        showToast(result.reason);
      }
    }
  });

  document.addEventListener("pointerdown", event => {
    if (screen !== "game" || !engine || event.button !== 0) return;
    const cell = event.target.closest(".cell");
    if (!cell) return;
    const [x, y] = cell.dataset.cell.split(",").map(Number);
    const node = engine.getNodeAt(x, y);
    if (node) {
      engine.selectedId = node.id;
      dragStart = { x: event.clientX, y: event.clientY, id: node.id, pointerId: event.pointerId };
    } else dragStart = null;
  });

  document.addEventListener("pointerup", event => {
    if (!dragStart || screen !== "game") {
      dragStart = null;
      return;
    }
    if (event.pointerId !== dragStart.pointerId) return;
    const moved = Math.hypot(event.clientX - dragStart.x, event.clientY - dragStart.y) > 10;
    dragStart = null;
    if (!moved) return;
    const destination = document.elementFromPoint(event.clientX, event.clientY)?.closest(".cell");
    if (destination) {
      onCell(destination);
      ignoreNextCellClick = true;
      window.setTimeout(() => { ignoreNextCellClick = false; }, 0);
    }
  });

  document.addEventListener("pointercancel", event => {
    if (dragStart && event.pointerId === dragStart.pointerId) dragStart = null;
  });

  function setupOcean() {
    const canvas = document.getElementById("ocean");
    if (!canvas) throw new Error("The ocean canvas element is missing.");
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      console.warn("The ocean canvas is unavailable; continuing without particle effects.");
      return;
    }
    const particles = [];
    const motionOff = () => reducedMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let frame = 0;
    let frameRequest = null;
    function resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      particles.length = 0;
      for (let i = 0; i < Math.min(72, Math.floor(width * height / 18000)); i += 1) {
        particles.push({ x: Math.random() * width, y: Math.random() * height, size: .5 + Math.random() * 1.5, drift: .12 + Math.random() * .32, phase: Math.random() * Math.PI * 2 });
      }
    }
    function draw() {
      frameRequest = null;
      frame += 1;
      ctx.clearRect(0, 0, width, height);
      particles.forEach(particle => {
        if (!motionOff()) {
          particle.y -= particle.drift;
          particle.x += Math.sin(frame * .008 + particle.phase) * .12;
          if (particle.y < -4) { particle.y = height + 4; particle.x = Math.random() * width; }
        }
        const alpha = .12 + (Math.sin(frame * .018 + particle.phase) + 1) * .11;
        ctx.fillStyle = `rgba(124, 234, 218, ${alpha})`;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        ctx.fill();
      });
      if (!motionOff() && !document.hidden) frameRequest = requestAnimationFrame(draw);
    }
    function startAnimation() {
      if (frameRequest === null && !motionOff() && !document.hidden) frameRequest = requestAnimationFrame(draw);
    }
    function stopAnimation() {
      if (frameRequest !== null) window.cancelAnimationFrame(frameRequest);
      frameRequest = null;
    }
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stopAnimation();
      else startAnimation();
    });
    window.addEventListener("abyssal-motion-change", () => {
      if (motionOff()) stopAnimation();
      else startAnimation();
    });
    resize();
    draw();
  }

  document.documentElement.classList.toggle("reduced-motion", reducedMotion);
  setupOcean();
  renderHome();
})();
