window.Abyssal = window.Abyssal || {};

window.Abyssal.levels = [
  {
    id: 1, name: "First Light", region: "The Luminous Shelf", difficulty: "GUIDED DIVE",
    description: "Pair opposing charges on one rail to bring both tanks into balance.",
    width: 5, height: 5, minMoves: 1, tide: null, target: [42, 58],
    nodes: [
      { id: "n1", charge: 1, x: 1, y: 1 }, { id: "n2", charge: 3, x: 2, y: 2 }
    ]
  },
  {
    id: 2, name: "Crossflow", region: "The Glass Garden", difficulty: "CURRENT STUDY",
    description: "Every shelf rail has its own pressure tank. Shift the split pairs without repeating a charge on any rail.",
    width: 5, height: 5, minMoves: 3, tide: null, target: [42, 58],
    nodes: [
      { id: "n1", charge: 1, x: 0, y: 0 }, { id: "n2", charge: 3, x: 3, y: 0 },
      { id: "n3", charge: 1, x: 4, y: 4 }, { id: "n4", charge: 3, x: 1, y: 4 },
      { id: "n5", charge: 2, x: 2, y: 2 }
    ]
  },
  {
    id: 3, name: "Calcifying Tide", region: "The Silt Cathedral", difficulty: "TIDE WARNING",
    description: "A calcifying barrier periodically seals two rails. Read the cycle and move between openings.",
    width: 5, height: 5, minMoves: 4, tide: { columns: [1, 3], openSeconds: 8, closedSeconds: 4, offset: 0 },
    target: [40, 60],
    nodes: [
      { id: "n1", charge: 1, x: 0, y: 0 }, { id: "n2", charge: 3, x: 3, y: 0 },
      { id: "n3", charge: 1, x: 4, y: 4 }, { id: "n4", charge: 3, x: 1, y: 4 },
      { id: "n5", charge: 2, x: 2, y: 2 }, { id: "n6", charge: 2, x: 4, y: 2 }
    ]
  },
  {
    id: 4, name: "Deep Equilibrium", region: "The Hadal Crown", difficulty: "DEEP CURRENT",
    description: "A denser network leaves little room for error. Keep every gauge stable while the tide shifts.",
    width: 5, height: 5, minMoves: 5, tide: { columns: [0, 4], openSeconds: 7, closedSeconds: 5, offset: 3 },
    target: [42, 58],
    nodes: [
      { id: "n1", charge: 1, x: 0, y: 0 }, { id: "n2", charge: 3, x: 4, y: 0 },
      { id: "n3", charge: 1, x: 4, y: 4 }, { id: "n4", charge: 3, x: 0, y: 4 },
      { id: "n5", charge: 2, x: 2, y: 0 }, { id: "n6", charge: 2, x: 3, y: 4 },
      { id: "n7", charge: 1, x: 1, y: 2 }, { id: "n8", charge: 3, x: 3, y: 2 }
    ]
  }
];
