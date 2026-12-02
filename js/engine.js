window.Abyssal = window.Abyssal || {};

window.Abyssal.Engine = class Engine {
  constructor(level) {
    this.level = level;
    this.reset();
  }

  reset() {
    this.nodes = this.level.nodes.map(node => ({ ...node }));
    this.moves = 0;
    this.selectedId = null;
    this.history = [];
    this.startedAt = Date.now();
    this.elapsedBeforePause = 0;
    this.pausedAt = null;
    this.elapsedSeconds = 0;
    this.outcome = null;
  }

  getNodeAt(x, y) {
    return this.nodes.find(node => node.x === x && node.y === y) || null;
  }

  getNode(id) {
    return this.nodes.find(node => node.id === id) || null;
  }

  getRailCharges(column, nodes) {
    return nodes.filter(node => node.x === column).map(node => node.charge);
  }

  isRailValid(column, nodes) {
    const charges = this.getRailCharges(column, nodes);
    return new Set(charges).size === charges.length;
  }

  isValidLayout(nodes) {
    return Array.from({ length: this.level.width }, (_, column) => this.isRailValid(column, nodes)).every(Boolean);
  }

  pressureForRail(column) {
    const load = this.nodes.filter(node => node.x === column);
    return 50 + load.reduce((pressure, node) => pressure + ((node.charge - 2) * 12), 0) +
      Math.max(0, load.length - 2) * 40;
  }

  pressures() {
    return Array.from({ length: this.level.width }, (_, column) => this.pressureForRail(column));
  }

  isSafePressure(pressure) {
    return pressure >= 18 && pressure <= 82;
  }

  isStable() {
    const [low, high] = this.level.target;
    return this.pressures().every(pressure => pressure >= low && pressure <= high);
  }

  canMove(node, x, y, { barrierClosed = false } = {}) {
    if (!node || this.outcome || x < 0 || x >= this.level.width || y < 0 || y >= this.level.height) {
      return { ok: false, reason: "That shelf position is unavailable." };
    }
    if (node.x === x && node.y === y) return { ok: false, reason: "Select a neighboring cell to move." };
    if (Math.abs(node.x - x) + Math.abs(node.y - y) !== 1) {
      return { ok: false, reason: "Nodes can move one cell at a time." };
    }
    if (barrierClosed) return { ok: false, reason: "The calcifying tide has sealed that rail. Wait for the opening." };

    const occupant = this.getNodeAt(x, y);
    const candidate = this.nodes.map(other => {
      if (other.id === node.id) return { ...other, x, y };
      if (occupant && other.id === occupant.id) return { ...other, x: node.x, y: node.y };
      return other;
    });
    if (!this.isValidLayout(candidate)) {
      return { ok: false, reason: "That move would place identical charges on the same rail." };
    }

    const pressures = Array.from({ length: this.level.width }, (_, column) => {
      const load = candidate.filter(item => item.x === column);
      return 50 + load.reduce((sum, item) => sum + ((item.charge - 2) * 12), 0) +
        Math.max(0, load.length - 2) * 40;
    });
    return { ok: true, candidate, occupant, pressures };
  }

  move(nodeId, x, y, options) {
    const node = this.getNode(nodeId);
    const result = this.canMove(node, x, y, options);
    if (!result.ok) return result;
    this.history.push({
      nodes: this.nodes.map(item => ({ ...item })),
      moves: this.moves,
      selectedId: this.selectedId
    });
    this.nodes = result.candidate;
    this.moves += 1;
    this.selectedId = null;
    if (result.pressures.some(pressure => !this.isSafePressure(pressure))) this.outcome = "failure";
    else if (this.moves >= this.level.minMoves && this.isStable()) this.outcome = "success";
    return { ...result, outcome: this.outcome };
  }

  undo() {
    if (!this.history.length || this.outcome) return false;
    const previous = this.history.pop();
    this.nodes = previous.nodes;
    this.moves = previous.moves;
    this.selectedId = previous.selectedId;
    return true;
  }

  recoverFailure() {
    if (this.outcome !== "failure" || !this.history.length) return false;
    const previous = this.history.pop();
    this.nodes = previous.nodes;
    this.moves = previous.moves;
    this.selectedId = previous.selectedId;
    this.outcome = null;
    return true;
  }

  togglePause() {
    if (this.pausedAt === null) {
      this.pausedAt = Date.now();
      this.elapsedBeforePause = this.elapsedSeconds;
      return true;
    }
    this.startedAt += Date.now() - this.pausedAt;
    this.pausedAt = null;
    return false;
  }

  updateClock(now = Date.now()) {
    this.elapsedSeconds = Math.floor((now - this.startedAt) / 1000);
    return this.elapsedSeconds;
  }

  tideState(now = Date.now()) {
    if (!this.level.tide) return { closed: false, remaining: 0, columns: [] };
    const tide = this.level.tide;
    const cycle = tide.openSeconds + tide.closedSeconds;
    const phase = ((this.elapsedSeconds + tide.offset) % cycle + cycle) % cycle;
    const closed = phase >= tide.openSeconds;
    return {
      closed,
      remaining: Math.ceil(closed ? cycle - phase : tide.openSeconds - phase),
      columns: closed ? tide.columns : []
    };
  }
};
