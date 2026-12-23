import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SIZE, EMPTY, BLACK, WHITE,
  createGame, isLegal, legalMoves, applyMove, undo,
  stoneCounts, notation, serialize, deserialize,
} from "../src/engine.js";

// Play a sequence of [row,col] moves; returns final state (asserts each legal).
function playSeq(moves) {
  let state = createGame();
  for (const [row, col] of moves) {
    const next = applyMove(state, row, col);
    assert.ok(next, `move ${row},${col} should be legal`);
    state = next;
  }
  return state;
}

test("new game: empty 15x15, Black to move, 225 legal moves", () => {
  const s = createGame();
  assert.equal(s.board.length, SIZE);
  assert.equal(s.turn, BLACK);
  assert.equal(s.winner, EMPTY);
  assert.equal(legalMoves(s).length, 225);
});

test("horizontal five wins for Black, winLine is the five cells", () => {
  const s = playSeq([
    [7, 3], [0, 0], [7, 4], [0, 2], [7, 5], [0, 4], [7, 6], [0, 6], [7, 7],
  ]);
  assert.equal(s.winner, BLACK);
  assert.deepEqual(s.winLine, [3, 4, 5, 6, 7].map((col) => ({ row: 7, col })));
  assert.equal(legalMoves(s).length, 0);
});

test("vertical five wins for White", () => {
  const s = playSeq([
    [0, 0], [3, 7], [0, 2], [4, 7], [0, 4], [5, 7], [0, 6], [6, 7], [2, 0], [7, 7],
  ]);
  assert.equal(s.winner, WHITE);
  assert.equal(s.winLine.length, 5);
  assert.ok(s.winLine.every((p) => p.col === 7));
});

test("diagonal down-right five wins", () => {
  const s = playSeq([
    [3, 3], [0, 0], [4, 4], [0, 2], [5, 5], [0, 4], [6, 6], [0, 6], [7, 7],
  ]);
  assert.equal(s.winner, BLACK);
  assert.deepEqual(s.winLine, [3, 4, 5, 6, 7].map((n) => ({ row: n, col: n })));
});

test("diagonal down-left five wins", () => {
  const s = playSeq([
    [3, 11], [0, 0], [4, 10], [0, 2], [5, 9], [0, 4], [6, 8], [0, 6], [7, 7],
  ]);
  assert.equal(s.winner, BLACK);
  assert.equal(s.winLine.length, 5);
});

test("overline (six in a row) also wins — freestyle", () => {
  const s = playSeq([
    [7, 3], [0, 0], [7, 4], [0, 2], [7, 5], [0, 4],
    [7, 7], [0, 6], [7, 8], [2, 0], [7, 6], // fills the gap -> six
  ]);
  assert.equal(s.winner, BLACK);
  assert.equal(s.winLine.length, 6);
});

test("four in a row is not a win; blocked line is not a win", () => {
  const s = playSeq([
    [7, 3], [7, 2], [7, 4], [0, 0], [7, 5], [0, 2], [7, 6],
  ]);
  assert.equal(s.winner, EMPTY);
  assert.equal(s.turn, WHITE);
});

test("illegal moves rejected: occupied, out of bounds, after game over", () => {
  let s = playSeq([[7, 7]]);
  assert.equal(isLegal(s, 7, 7), false);
  assert.equal(applyMove(s, 7, 7), null);
  assert.equal(applyMove(s, -1, 0), null);
  assert.equal(applyMove(s, 0, 15), null);
  assert.equal(applyMove(s, 15, 15), null);
  s = playSeq([
    [7, 3], [0, 0], [7, 4], [0, 2], [7, 5], [0, 4], [7, 6], [0, 6], [7, 7],
  ]);
  assert.equal(applyMove(s, 9, 9), null);
});

test("applyMove is immutable and alternates turns", () => {
  const s0 = createGame();
  const s1 = applyMove(s0, 7, 7);
  assert.equal(s0.board[7][7], EMPTY);
  assert.equal(s1.board[7][7], BLACK);
  assert.equal(s1.turn, WHITE);
  const s2 = applyMove(s1, 7, 8);
  assert.equal(s2.board[7][8], WHITE);
  assert.equal(s2.turn, BLACK);
  assert.deepEqual(stoneCounts(s2), { black: 1, white: 1 });
});

test("undo steps back exactly, including undoing a win", () => {
  const won = playSeq([
    [7, 3], [0, 0], [7, 4], [0, 2], [7, 5], [0, 4], [7, 6], [0, 6], [7, 7],
  ]);
  const back = undo(won);
  assert.equal(back.winner, EMPTY);
  assert.equal(back.turn, BLACK);
  assert.equal(back.board[7][7], EMPTY);
  assert.equal(back.history.length, 8);
  // Undo to empty, then undo is a no-op.
  let s = back;
  while (s.history.length) s = undo(s);
  assert.equal(s.turn, BLACK);
  assert.equal(undo(s), s);
});

test("full board with no five is a draw", () => {
  // Fill pattern with runs of at most 2 in every direction:
  // color = ((col + 2*row) % 4) < 2 ? Black : White, adjusted for move order.
  const blacks = [];
  const whites = [];
  for (let row = 0; row < SIZE; row++)
    for (let col = 0; col < SIZE; col++)
      (((col + 2 * row) % 4) < 2 ? blacks : whites).push([row, col]);
  assert.equal(blacks.length, 113); // 225 cells, Black moves first/last
  assert.equal(whites.length, 112);
  const moves = [];
  for (let i = 0; i < whites.length; i++) moves.push(blacks[i], whites[i]);
  moves.push(blacks[112]);
  const s = playSeq(moves);
  assert.equal(s.winner, EMPTY);
  assert.equal(s.draw, true);
  assert.equal(legalMoves(s).length, 0);
});

test("notation: H8 center, A15 top-left, O1 bottom-right", () => {
  assert.equal(notation(7, 7), "H8");
  assert.equal(notation(0, 0), "A15");
  assert.equal(notation(14, 14), "O1");
});

test("serialize/deserialize round-trip; corrupt saves rejected", () => {
  const s = playSeq([[7, 7], [7, 8], [8, 7]]);
  const restored = deserialize(serialize(s));
  assert.deepEqual(restored.board, s.board);
  assert.equal(restored.turn, s.turn);
  assert.equal(deserialize("not json"), null);
  assert.equal(deserialize('{"history":[{"row":7,"col":7,"color":2}]}'), null); // White first
  assert.equal(deserialize('{"history":[{"row":7,"col":7,"color":1},{"row":7,"col":7,"color":2}]}'), null);
  assert.equal(deserialize('{"history":[{"row":99,"col":0,"color":1}]}'), null);
});

test("random playouts always terminate with a consistent result", () => {
  let seed = 42;
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let game = 0; game < 20; game++) {
    let s = createGame();
    while (!s.winner && !s.draw) {
      const moves = legalMoves(s);
      const m = moves[Math.floor(rand() * moves.length)];
      s = applyMove(s, m.row, m.col);
    }
    const counts = stoneCounts(s);
    assert.equal(counts.black + counts.white, s.history.length);
    assert.ok(counts.black === counts.white || counts.black === counts.white + 1);
    if (s.winner) assert.ok(s.winLine.length >= 5);
  }
});
