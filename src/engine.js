// Gomoku engine — pure, immutable, DOM-free. AI-ready: legalMoves + applyMove
// are all a search (minimax / threat-space) needs; evaluate() can slot in later.

export const SIZE = 15;
export const EMPTY = 0;
export const BLACK = 1;
export const WHITE = 2;
export const WIN_LENGTH = 5;

const DIRECTIONS = [
  [0, 1], // horizontal
  [1, 0], // vertical
  [1, 1], // diagonal down-right
  [1, -1], // diagonal down-left
];

export function opponent(color) {
  return color === BLACK ? WHITE : BLACK;
}

export function inBounds(row, col) {
  return row >= 0 && row < SIZE && col >= 0 && col < SIZE;
}

export function createGame() {
  return {
    board: Array.from({ length: SIZE }, () => Array(SIZE).fill(EMPTY)),
    turn: BLACK,
    winner: EMPTY,
    winLine: [],
    draw: false,
    history: [], // [{row, col, color}]
  };
}

export function isLegal(state, row, col) {
  return (
    !state.winner &&
    !state.draw &&
    inBounds(row, col) &&
    state.board[row][col] === EMPTY
  );
}

export function legalMoves(state) {
  if (state.winner || state.draw) return [];
  const moves = [];
  for (let row = 0; row < SIZE; row++)
    for (let col = 0; col < SIZE; col++)
      if (state.board[row][col] === EMPTY) moves.push({ row, col });
  return moves;
}

// Longest run of `color` through (row,col) in each direction. Returns the
// winning cells (>= WIN_LENGTH, overlines count — freestyle rules) or null.
export function winningLine(board, row, col, color) {
  for (const [dr, dc] of DIRECTIONS) {
    const line = [{ row, col }];
    for (const sign of [1, -1]) {
      let r = row + dr * sign;
      let c = col + dc * sign;
      while (inBounds(r, c) && board[r][c] === color) {
        line.push({ row: r, col: c });
        r += dr * sign;
        c += dc * sign;
      }
    }
    if (line.length >= WIN_LENGTH) {
      line.sort((a, b) => a.row - b.row || a.col - b.col);
      return line;
    }
  }
  return null;
}

export function applyMove(state, row, col) {
  if (!isLegal(state, row, col)) return null;
  const color = state.turn;
  const board = state.board.map((r) => r.slice());
  board[row][col] = color;
  const winLine = winningLine(board, row, col, color);
  const history = [...state.history, { row, col, color }];
  const draw = !winLine && history.length === SIZE * SIZE;
  return {
    board,
    turn: winLine || draw ? color : opponent(color),
    winner: winLine ? color : EMPTY,
    winLine: winLine ?? [],
    draw,
    history,
  };
}

// Replay-based undo: exact for any position, including finished games.
export function undo(state) {
  if (state.history.length === 0) return state;
  let next = createGame();
  for (const move of state.history.slice(0, -1)) {
    next = applyMove(next, move.row, move.col);
  }
  return next;
}

export function stoneCounts(state) {
  let black = 0;
  let white = 0;
  for (const row of state.board)
    for (const cell of row) {
      if (cell === BLACK) black++;
      else if (cell === WHITE) white++;
    }
  return { black, white };
}

// Board notation: columns A–O left to right, rows 15–1 top to bottom (H8 center).
export function notation(row, col) {
  return String.fromCharCode(65 + col) + (SIZE - row);
}

export function serialize(state) {
  return JSON.stringify({ history: state.history });
}

export function deserialize(json) {
  try {
    const data = JSON.parse(json);
    if (!data || !Array.isArray(data.history)) return null;
    let state = createGame();
    for (const move of data.history) {
      if (!move || !Number.isInteger(move.row) || !Number.isInteger(move.col)) return null;
      if (move.color !== state.turn) return null;
      const next = applyMove(state, move.row, move.col);
      if (!next) return null;
      state = next;
    }
    return state;
  } catch {
    return null;
  }
}
