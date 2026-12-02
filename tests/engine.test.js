const test = require("node:test");
const assert = require("node:assert/strict");

global.window = global;
require("../js/levels.js");
require("../js/engine.js");

const { Engine, levels } = global.Abyssal;

test("authored levels start with unique charges per rail and safe tanks", () => {
  for (const level of levels) {
    const engine = new Engine(level);
    assert.equal(engine.isValidLayout(engine.nodes), true, level.name);
    assert(engine.pressures().every(pressure => engine.isSafePressure(pressure)), level.name);
  }
});

test("guided shelf stabilizes in one move and records a successful outcome", () => {
  const engine = new Engine(levels[0]);
  const result = engine.move("n1", 2, 1);

  assert.equal(result.outcome, "success");
  assert.deepEqual(engine.pressures(), [50, 50, 50, 50, 50]);
});

test("same-charge rail conflicts are rejected while legal swaps work", () => {
  const duplicate = new Engine({
    width: 3, height: 3, minMoves: 99, target: [42, 58],
    nodes: [
      { id: "a", charge: 1, x: 0, y: 0 },
      { id: "b", charge: 1, x: 2, y: 1 }
    ]
  });
  assert.equal(duplicate.move("a", 1, 0).ok, true);
  assert.equal(duplicate.move("b", 1, 1).ok, false);

  const swap = new Engine({
    width: 3, height: 3, minMoves: 99, target: [42, 58],
    nodes: [
      { id: "a", charge: 1, x: 0, y: 0 },
      { id: "b", charge: 3, x: 1, y: 0 }
    ]
  });
  assert.equal(swap.move("a", 1, 0).ok, true);
  assert.deepEqual(swap.nodes.map(node => [node.id, node.x]), [["a", 1], ["b", 0]]);
});

test("overload causes a recoverable failure and undo restores the prior state", () => {
  const engine = new Engine({
    width: 3, height: 3, minMoves: 99, target: [42, 58],
    nodes: [
      { id: "a", charge: 1, x: 1, y: 0 },
      { id: "b", charge: 2, x: 1, y: 1 },
      { id: "c", charge: 3, x: 2, y: 2 }
    ]
  });

  assert.equal(engine.move("c", 1, 2).outcome, "failure");
  assert.equal(engine.pressureForRail(1), 90);
  assert.equal(engine.recoverFailure(), true);
  assert.equal(engine.moves, 0);
  assert.equal(engine.outcome, null);
});

test("tide barrier follows its open and closed cycle", () => {
  const engine = new Engine(levels[2]);
  engine.elapsedSeconds = 7;
  assert.equal(engine.tideState().closed, false);
  engine.elapsedSeconds = 8;
  assert.deepEqual(engine.tideState(), { closed: true, remaining: 4, columns: [1, 3] });
});
