import type { MatchstickSlot, StageConfig } from '../types/puzzle';

/**
 * Helper to build a rectangular grid of matchstick slots.
 * Horizontal slots: `h_${row}_${col}`
 * Vertical slots:   `v_${row}_${col}`
 */
function buildGridSlots(
  rows: number,
  cols: number,
  cellSize: number,
  originX: number,
  originY: number,
  activeIds: Set<string>
): MatchstickSlot[] {
  const slots: MatchstickSlot[] = [];

  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < cols; c++) {
      const id = `h_${r}_${c}`;
      slots.push({
        id,
        x1: originX + c * cellSize,
        y1: originY + r * cellSize,
        x2: originX + (c + 1) * cellSize,
        y2: originY + r * cellSize,
        initialState: activeIds.has(id) ? 'active' : 'empty',
      });
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const id = `v_${r}_${c}`;
      slots.push({
        id,
        x1: originX + c * cellSize,
        y1: originY + r * cellSize,
        x2: originX + c * cellSize,
        y2: originY + (r + 1) * cellSize,
        initialState: activeIds.has(id) ? 'active' : 'empty',
      });
    }
  }

  return slots;
}

/**
 * Helper to build a 2-row equilateral triangle pyramid (9 matchsticks total).
 */
function buildTriforceSlots(
  originX: number,
  originY: number,
  side: number,
  activeIds: Set<string>
): MatchstickSlot[] {
  const h = (side * Math.sqrt(3)) / 2;
  const top = { x: originX, y: originY };
  const midL = { x: originX - side / 2, y: originY + h };
  const midR = { x: originX + side / 2, y: originY + h };
  const botL = { x: originX - side, y: originY + 2 * h };
  const botM = { x: originX, y: originY + 2 * h };
  const botR = { x: originX + side, y: originY + 2 * h };

  const defs: [string, { x: number; y: number }, { x: number; y: number }][] = [
    ['t_top_l', top, midL],
    ['t_top_r', top, midR],
    ['t_mid', midL, midR],
    ['t_bl_l', midL, botL],
    ['t_bl_r', midL, botM],
    ['t_bot_l', botL, botM],
    ['t_br_l', midR, botM],
    ['t_br_r', midR, botR],
    ['t_bot_r', botM, botR],
  ];

  return defs.map(([id, p1, p2]) => ({
    id,
    x1: Math.round(p1.x),
    y1: Math.round(p1.y),
    x2: Math.round(p2.x),
    y2: Math.round(p2.y),
    initialState: activeIds.has(id) ? 'active' : 'empty',
  }));
}

/**
 * Helper to build a horizontal strip of equilateral triangles (up to 5 triangles).
 */
function buildTriangleRowSlots(
  originX: number,
  originY: number,
  side: number,
  activeIds: Set<string>
): MatchstickSlot[] {
  const h = (side * Math.sqrt(3)) / 2;
  const p0 = { x: originX, y: originY + h };
  const p1 = { x: originX + side / 2, y: originY };
  const p2 = { x: originX + side, y: originY + h };
  const p3 = { x: originX + (side * 3) / 2, y: originY };
  const p4 = { x: originX + side * 2, y: originY + h };
  const p5 = { x: originX + (side * 5) / 2, y: originY };
  const p6 = { x: originX + side * 3, y: originY + h };

  const defs: [string, { x: number; y: number }, { x: number; y: number }][] = [
    ['r_0', p0, p1],
    ['r_1', p1, p2],
    ['r_2', p0, p2],
    ['r_3', p1, p3],
    ['r_4', p2, p3],
    ['r_5', p3, p4],
    ['r_6', p2, p4],
    ['r_7', p3, p5],
    ['r_8', p4, p5],
    ['r_9', p5, p6],
    ['r_10', p4, p6],
  ];

  return defs.map(([id, a, b]) => ({
    id,
    x1: Math.round(a.x),
    y1: Math.round(a.y),
    x2: Math.round(b.x),
    y2: Math.round(b.y),
    initialState: activeIds.has(id) ? 'active' : 'empty',
  }));
}

/**
 * Pure geometric shape stages for Level 1 (Stages 1–20), ordered Easy -> Medium -> Challenge.
 * No math equations — only squares, triangles, pyramids, and grids.
 */
export const STAGES: StageConfig[] = [
  // === EASY (Stages 1–6) ===

  // Stage 1: Add 1 matchstick to make 1 square
  {
    id: 1,
    level: 1,
    instruction: 'Add 1 matchstick to make 1 square.',
    type: 'add',
    actionLimit: 1,
    viewBox: { width: 240, height: 180 },
    slots: buildGridSlots(1, 1, 84, 78, 48, new Set(['h_0_0', 'h_1_0', 'v_0_0'])),
    solutions: [['h_0_0', 'h_1_0', 'v_0_0', 'v_0_1']],
  },

  // Stage 2: Add 1 matchstick to make 1 triangle
  {
    id: 2,
    level: 1,
    instruction: 'Add 1 matchstick to make 1 triangle.',
    type: 'add',
    actionLimit: 1,
    viewBox: { width: 320, height: 180 },
    slots: buildTriangleRowSlots(37, 52, 82, new Set(['r_0', 'r_1'])),
    solutions: [['r_0', 'r_1', 'r_2']],
  },

  // Stage 3: Add 2 matchsticks to make 2 squares
  {
    id: 3,
    level: 1,
    instruction: 'Add 2 matchsticks to make 2 squares.',
    type: 'add',
    actionLimit: 2,
    viewBox: { width: 280, height: 180 },
    slots: buildGridSlots(1, 2, 76, 64, 52, new Set(['h_0_0', 'h_1_0', 'v_0_0', 'v_0_1', 'h_0_1'])),
    solutions: [['h_0_0', 'h_1_0', 'v_0_0', 'v_0_1', 'h_0_1', 'h_1_1', 'v_0_2']],
  },

  // Stage 4: Add 2 matchsticks to make 2 triangles
  {
    id: 4,
    level: 1,
    instruction: 'Add 2 matchsticks to make 2 triangles.',
    type: 'add',
    actionLimit: 2,
    viewBox: { width: 320, height: 180 },
    slots: buildTriangleRowSlots(37, 52, 82, new Set(['r_0', 'r_1', 'r_2'])),
    solutions: [['r_0', 'r_1', 'r_2', 'r_3', 'r_4']],
  },

  // Stage 5: Remove 1 matchstick to leave 1 square
  {
    id: 5,
    level: 1,
    instruction: 'Remove 1 matchstick to leave 1 square.',
    type: 'remove',
    actionLimit: 1,
    viewBox: { width: 280, height: 180 },
    slots: buildGridSlots(1, 2, 76, 64, 52, new Set(['h_0_0', 'h_1_0', 'v_0_0', 'v_0_1', 'h_0_1'])),
    solutions: [['h_0_0', 'h_1_0', 'v_0_0', 'v_0_1']],
  },

  // Stage 6: Move 1 matchstick to make 1 square (from open 2-cell shape)
  {
    id: 6,
    level: 1,
    instruction: 'Move 1 matchstick to make 1 square.',
    type: 'move',
    actionLimit: 1,
    viewBox: { width: 280, height: 180 },
    slots: buildGridSlots(1, 2, 76, 64, 52, new Set(['h_0_0', 'h_1_0', 'v_0_0', 'h_0_1'])),
    solutions: [['h_0_0', 'h_1_0', 'v_0_0', 'v_0_1']],
  },

  // === MEDIUM (Stages 7–14) ===

  // Stage 7: Add 2 matchsticks to make 3 squares
  {
    id: 7,
    level: 1,
    instruction: 'Add 2 matchsticks to make 3 squares.',
    type: 'add',
    actionLimit: 2,
    viewBox: { width: 320, height: 180 },
    slots: buildGridSlots(1, 3, 68, 58, 56, new Set(['h_0_0', 'h_0_1', 'h_0_2', 'h_1_0', 'h_1_2', 'v_0_0', 'v_0_1', 'v_0_3'])),
    solutions: [['h_0_0', 'h_0_1', 'h_0_2', 'h_1_0', 'h_1_1', 'h_1_2', 'v_0_0', 'v_0_1', 'v_0_2', 'v_0_3']],
  },

  // Stage 8: Add 2 matchsticks to make 3 triangles
  {
    id: 8,
    level: 1,
    instruction: 'Add 2 matchsticks to make 3 triangles.',
    type: 'add',
    actionLimit: 2,
    viewBox: { width: 320, height: 180 },
    slots: buildTriangleRowSlots(40, 56, 78, new Set(['r_0', 'r_1', 'r_2', 'r_3', 'r_5'])),
    solutions: [['r_0', 'r_1', 'r_2', 'r_3', 'r_4', 'r_5', 'r_6']],
  },

  // Stage 9: Add 3 matchsticks to create 5 triangles (Triforce)
  {
    id: 9,
    level: 1,
    instruction: 'Add 3 matchsticks to create 5 triangles.',
    type: 'add',
    actionLimit: 3,
    viewBox: { width: 280, height: 220 },
    slots: buildTriforceSlots(140, 34, 82, new Set(['t_top_l', 't_top_r', 't_bl_l', 't_br_r', 't_bot_l', 't_bot_r'])),
    solutions: [
      ['t_top_l', 't_top_r', 't_mid', 't_bl_l', 't_bl_r', 't_bot_l', 't_br_l', 't_br_r', 't_bot_r'],
    ],
  },

  // Stage 10: Remove 2 matchsticks to leave 2 squares (2x2 grid)
  {
    id: 10,
    level: 1,
    instruction: 'Remove 2 matchsticks to leave 2 squares.',
    type: 'remove',
    actionLimit: 2,
    viewBox: { width: 280, height: 220 },
    slots: buildGridSlots(
      2,
      2,
      68,
      72,
      42,
      new Set([
        'h_0_0', 'h_0_1', 'h_1_0', 'h_1_1', 'h_2_0', 'h_2_1',
        'v_0_0', 'v_0_1', 'v_0_2', 'v_1_0', 'v_1_1', 'v_1_2',
      ])
    ),
    solutions: [
      ['h_0_0', 'h_0_1', 'h_1_1', 'h_2_0', 'h_2_1', 'v_0_0', 'v_0_2', 'v_1_0', 'v_1_1', 'v_1_2'],
      ['h_0_0', 'h_0_1', 'h_1_0', 'h_2_0', 'h_2_1', 'v_0_0', 'v_0_2', 'v_1_0', 'v_1_1', 'v_1_2'],
      ['h_0_0', 'h_0_1', 'h_1_1', 'h_2_0', 'h_2_1', 'v_0_0', 'v_0_1', 'v_0_2', 'v_1_0', 'v_1_2'],
      ['h_0_0', 'h_0_1', 'h_1_0', 'h_2_0', 'h_2_1', 'v_0_0', 'v_0_1', 'v_0_2', 'v_1_0', 'v_1_2'],
    ],
  },

  // Stage 11: Add 3 matchsticks to make 4 triangles
  {
    id: 11,
    level: 1,
    instruction: 'Add 3 matchsticks to make 4 triangles.',
    type: 'add',
    actionLimit: 3,
    viewBox: { width: 320, height: 180 },
    slots: buildTriangleRowSlots(40, 56, 78, new Set(['r_0', 'r_1', 'r_2', 'r_3', 'r_4', 'r_6'])),
    solutions: [['r_0', 'r_1', 'r_2', 'r_3', 'r_4', 'r_5', 'r_6', 'r_7', 'r_8']],
  },

  // Stage 12: Add 4 matchsticks to make 4 squares (2x2 grid)
  {
    id: 12,
    level: 1,
    instruction: 'Add 4 matchsticks to make 5 squares.',
    type: 'add',
    actionLimit: 4,
    viewBox: { width: 280, height: 220 },
    slots: buildGridSlots(
      2,
      2,
      68,
      72,
      42,
      new Set(['h_0_0', 'h_0_1', 'h_2_0', 'h_2_1', 'v_0_0', 'v_0_2', 'v_1_0', 'v_1_2'])
    ),
    solutions: [
      ['h_0_0', 'h_0_1', 'h_1_0', 'h_1_1', 'h_2_0', 'h_2_1', 'v_0_0', 'v_0_1', 'v_0_2', 'v_1_0', 'v_1_1', 'v_1_2'],
    ],
  },

  // Stage 13: Move 1 matchstick to make 2 squares (from 1x3 partial)
  {
    id: 13,
    level: 1,
    instruction: 'Move 1 matchstick to make 2 squares.',
    type: 'move',
    actionLimit: 1,
    viewBox: { width: 320, height: 180 },
    slots: buildGridSlots(
      1,
      3,
      68,
      58,
      56,
      new Set(['h_0_0', 'h_1_0', 'v_0_0', 'v_0_1', 'h_0_1', 'h_1_1', 'h_0_2'])
    ),
    solutions: [['h_0_0', 'h_1_0', 'v_0_0', 'v_0_1', 'h_0_1', 'h_1_1', 'v_0_2']],
  },

  // Stage 14: Remove 2 matchsticks to leave 3 triangles (Triforce)
  {
    id: 14,
    level: 1,
    instruction: 'Remove 2 matchsticks to leave 3 triangles.',
    type: 'remove',
    actionLimit: 2,
    viewBox: { width: 280, height: 220 },
    slots: buildTriforceSlots(
      140,
      34,
      82,
      new Set(['t_top_l', 't_top_r', 't_mid', 't_bl_l', 't_bl_r', 't_bot_l', 't_br_l', 't_br_r', 't_bot_r'])
    ),
    solutions: [
      ['t_mid', 't_bl_l', 't_bl_r', 't_bot_l', 't_br_l', 't_br_r', 't_bot_r'],
      ['t_top_l', 't_top_r', 't_mid', 't_bl_r', 't_br_l', 't_br_r', 't_bot_r'],
      ['t_top_l', 't_top_r', 't_mid', 't_bl_l', 't_bl_r', 't_bot_l', 't_br_l'],
    ],
  },

  // === CHALLENGE (Stages 15–20) ===

  // Stage 15: Remove 3 matchsticks to leave 2 squares
  {
    id: 15,
    level: 1,
    instruction: 'Remove 3 matchsticks to leave 2 squares.',
    type: 'remove',
    actionLimit: 3,
    viewBox: { width: 320, height: 180 },
    slots: buildGridSlots(
      1,
      3,
      68,
      58,
      56,
      new Set(['h_0_0', 'h_0_1', 'h_0_2', 'h_1_0', 'h_1_1', 'h_1_2', 'v_0_0', 'v_0_1', 'v_0_2', 'v_0_3'])
    ),
    solutions: [
      ['h_0_1', 'h_0_2', 'h_1_1', 'h_1_2', 'v_0_1', 'v_0_2', 'v_0_3'],
      ['h_0_0', 'h_0_1', 'h_1_0', 'h_1_1', 'v_0_0', 'v_0_1', 'v_0_2'],
    ],
  },

  // Stage 16: Move 2 matchsticks to make 2 squares (from 1x3 staggered)
  {
    id: 16,
    level: 1,
    instruction: 'Move 2 matchsticks to make 2 squares.',
    type: 'move',
    actionLimit: 2,
    viewBox: { width: 320, height: 180 },
    slots: buildGridSlots(
      1,
      3,
      68,
      58,
      56,
      new Set(['h_0_0', 'h_1_0', 'v_0_0', 'v_0_1', 'h_0_1', 'h_0_2', 'v_0_3'])
    ),
    solutions: [
      ['h_0_0', 'h_1_0', 'v_0_0', 'v_0_1', 'h_0_1', 'h_1_1', 'v_0_2'],
    ],
  },

  // Stage 17: Add 4 matchsticks to create 5 triangles
  {
    id: 17,
    level: 1,
    instruction: 'Add 4 matchsticks to create 5 triangles.',
    type: 'add',
    actionLimit: 4,
    viewBox: { width: 320, height: 180 },
    slots: buildTriangleRowSlots(40, 56, 78, new Set(['r_0', 'r_1', 'r_2', 'r_3', 'r_5', 'r_7', 'r_9'])),
    solutions: [['r_0', 'r_1', 'r_2', 'r_3', 'r_4', 'r_5', 'r_6', 'r_7', 'r_8', 'r_9', 'r_10']],
  },

  // Stage 18: Remove 3 matchsticks to leave 2 triangles (Triforce)
  {
    id: 18,
    level: 1,
    instruction: 'Remove 3 matchsticks to leave 2 triangles.',
    type: 'remove',
    actionLimit: 3,
    viewBox: { width: 280, height: 220 },
    slots: buildTriforceSlots(
      140,
      34,
      82,
      new Set(['t_top_l', 't_top_r', 't_mid', 't_bl_l', 't_bl_r', 't_bot_l', 't_br_l', 't_br_r', 't_bot_r'])
    ),
    solutions: [
      ['t_top_l', 't_top_r', 't_mid', 't_bl_l', 't_bl_r', 't_bot_l'],
      ['t_top_l', 't_top_r', 't_mid', 't_br_l', 't_br_r', 't_bot_r'],
      ['t_bl_l', 't_bl_r', 't_bot_l', 't_br_l', 't_br_r', 't_bot_r'],
    ],
  },

  // Stage 19: Move 3 matchsticks to leave 3 squares
  {
    id: 19,
    level: 1,
    instruction: 'Move 3 matchsticks to leave 3 squares.',
    type: 'move',
    actionLimit: 3,
    viewBox: { width: 320, height: 220 },
    slots: buildGridSlots(
      2,
      3,
      62,
      67,
      48,
      new Set([
        'h_0_0', 'h_0_1', 'h_1_0', 'h_1_1', 'h_2_0', 'h_2_1',
        'v_0_0', 'v_0_1', 'v_0_2', 'v_1_0', 'v_1_1', 'v_1_2',
      ])
    ),
    solutions: [
      ['h_0_0', 'h_1_0', 'v_0_0', 'v_0_1', 'h_1_1', 'h_2_1', 'v_1_1', 'v_1_2', 'h_0_2', 'h_1_2', 'v_0_2', 'v_0_3'],
      ['h_1_0', 'h_2_0', 'v_1_0', 'v_1_1', 'h_0_1', 'h_1_1', 'v_0_1', 'v_0_2', 'h_1_2', 'h_2_2', 'v_1_2', 'v_1_3'],
    ],
  },

  // Stage 20: Milestone Stage! Add 5 matchsticks to make 5 squares (2x2)
  {
    id: 20,
    level: 1,
    instruction: 'Add 5 matchsticks to make 5 squares.',
    type: 'add',
    actionLimit: 5,
    viewBox: { width: 280, height: 220 },
    slots: buildGridSlots(
      2,
      2,
      68,
      72,
      42,
      new Set(['h_0_0', 'h_1_0', 'v_0_0', 'v_0_1', 'h_2_1', 'v_1_2', 'v_1_1'])
    ),
    solutions: [
      ['h_0_0', 'h_0_1', 'h_1_0', 'h_1_1', 'h_2_0', 'h_2_1', 'v_0_0', 'v_0_1', 'v_0_2', 'v_1_0', 'v_1_1', 'v_1_2'],
    ],
  },
];

// Fix Stage 5 cleanly: Remove 1 matchstick to leave 1 square (5 sticks -> 4 sticks)
STAGES[4] = {
  id: 5,
  level: 1,
  instruction: 'Remove 1 matchstick to leave 1 square.',
  type: 'remove',
  actionLimit: 1,
  viewBox: { width: 280, height: 180 },
  slots: buildGridSlots(1, 2, 76, 64, 52, new Set(['h_0_0', 'h_1_0', 'v_0_0', 'v_0_1', 'h_0_1'])),
  solutions: [['h_0_0', 'h_1_0', 'v_0_0', 'v_0_1']],
};

// ============================================================================
// 7-SEGMENT EQUATION MATCHSTICK PUZZLE ENGINE
// ============================================================================
// Segments per digit: a (top), b (top-right), c (bot-right), d (bottom),
// e (bot-left), f (top-left), g (middle)
const DIGIT_SEGMENTS: Record<number, string[]> = {
  0: ['a', 'b', 'c', 'd', 'e', 'f'],
  1: ['b', 'c'],
  2: ['a', 'b', 'd', 'e', 'g'],
  3: ['a', 'b', 'c', 'd', 'g'],
  4: ['b', 'c', 'f', 'g'],
  5: ['a', 'c', 'd', 'f', 'g'],
  6: ['a', 'c', 'd', 'e', 'f', 'g'],
  7: ['a', 'b', 'c'],
  8: ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
  9: ['a', 'b', 'c', 'd', 'f', 'g'],
};

const ALL_SEG_NAMES = ['a', 'b', 'c', 'd', 'e', 'f', 'g'] as const;

function buildDigitSlots(
  prefix: string,
  x: number,
  y: number,
  w: number,
  h: number,
  activeSegs: Set<string>
): MatchstickSlot[] {
  const midY = y + h / 2;
  const defs: [string, number, number, number, number][] = [
    ['a', x + 3, y, x + w - 3, y],
    ['b', x + w, y + 3, x + w, midY - 3],
    ['c', x + w, midY + 3, x + w, y + h - 3],
    ['d', x + 3, y + h, x + w - 3, y + h],
    ['e', x, midY + 3, x, y + h - 3],
    ['f', x, y + 3, x, midY - 3],
    ['g', x + 3, midY, x + w - 3, midY],
  ];
  return defs.map(([seg, x1, y1, x2, y2]) => {
    const id = `${prefix}_${seg}`;
    return {
      id,
      x1,
      y1,
      x2,
      y2,
      initialState: activeSegs.has(id) ? 'active' : 'empty',
    };
  });
}

function getEquationActiveSet(d1: number, op: '+' | '-', d2: number, d3: number): Set<string> {
  const s = new Set<string>(['eq_top', 'eq_bot', 'op_h']);
  if (op === '+') s.add('op_v');
  for (const seg of DIGIT_SEGMENTS[d1]) s.add(`d1_${seg}`);
  for (const seg of DIGIT_SEGMENTS[d2]) s.add(`d2_${seg}`);
  for (const seg of DIGIT_SEGMENTS[d3]) s.add(`d3_${seg}`);
  return s;
}

interface ValidEq {
  d1: number;
  op: '+' | '-';
  d2: number;
  d3: number;
  active: Set<string>;
}

const VALID_EQUATIONS: ValidEq[] = (() => {
  const list: ValidEq[] = [];
  for (let d1 = 0; d1 <= 9; d1++) {
    for (let d2 = 0; d2 <= 9; d2++) {
      if (d1 + d2 <= 9) {
        list.push({ d1, op: '+', d2, d3: d1 + d2, active: getEquationActiveSet(d1, '+', d2, d1 + d2) });
      }
      if (d1 - d2 >= 0) {
        list.push({ d1, op: '-', d2, d3: d1 - d2, active: getEquationActiveSet(d1, '-', d2, d1 - d2) });
      }
    }
  }
  return list;
})();

function buildEquationStage(
  level: number,
  stageId: number,
  d1: number,
  op: '+' | '-',
  d2: number,
  d3: number,
  type: 'add' | 'move' | 'remove',
  actionLimit: number
): StageConfig | null {
  const initSet = getEquationActiveSet(d1, op, d2, d3);
  const solutions: string[][] = [];

  for (const eq of VALID_EQUATIONS) {
    let added = 0;
    let removed = 0;
    eq.active.forEach((id) => {
      if (!initSet.has(id)) added++;
    });
    initSet.forEach((id) => {
      if (!eq.active.has(id)) removed++;
    });

    const matches =
      (type === 'move' && added === actionLimit && removed === actionLimit) ||
      (type === 'add' && added === actionLimit && removed === 0) ||
      (type === 'remove' && added === 0 && removed === actionLimit);

    if (matches) {
      solutions.push(Array.from(eq.active));
    }
  }

  if (solutions.length === 0) return null;

  const w = 50;
  const h = 100;
  const y = 40;
  const slots: MatchstickSlot[] = [
    ...buildDigitSlots('d1', 22, y, w, h, initSet),
    { id: 'op_h', x1: 90, y1: y + h / 2, x2: 126, y2: y + h / 2, initialState: initSet.has('op_h') ? 'active' : 'empty' },
    { id: 'op_v', x1: 108, y1: y + h / 2 - 18, x2: 108, y2: y + h / 2 + 18, initialState: initSet.has('op_v') ? 'active' : 'empty' },
    ...buildDigitSlots('d2', 144, y, w, h, initSet),
    { id: 'eq_top', x1: 212, y1: y + h / 2 - 9, x2: 248, y2: y + h / 2 - 9, initialState: 'active' },
    { id: 'eq_bot', x1: 212, y1: y + h / 2 + 9, x2: 248, y2: y + h / 2 + 9, initialState: 'active' },
    ...buildDigitSlots('d3', 266, y, w, h, initSet),
  ];

  // Keep unused digit segments in place so players can form any digit 0-9,
  // and keep eq_top / eq_bot as valid active slots.
  void ALL_SEG_NAMES;

  const verb = type === 'add' ? 'Add' : type === 'move' ? 'Move' : 'Remove';
  const noun = actionLimit === 1 ? 'matchstick' : 'matchsticks';

  return {
    id: stageId,
    level,
    instruction: `${verb} ${actionLimit} ${noun} to make the equation true.`,
    type,
    actionLimit,
    viewBox: { width: 338, height: 180 },
    slots,
    solutions,
  };
}

function generateEquationStage(level: number, stageId: number, seedOverride?: number): StageConfig {
  const globalStage = seedOverride ?? ((level - 1) * 50 + stageId);
  const rng = seededRng((globalStage * 2654435761 + 5151) >>> 0);
  const isEasy = (level === 1 && stageId <= 15) || (level <= 15 && stageId <= 10);
  const isHard = level >= 41 || (level >= 15 && stageId >= 31) || (level === 1 && stageId >= 35);
  const actionLimit = isEasy
    ? 1
    : isHard && rng() < 0.45
      ? 3
      : rng() < 0.65
        ? 2
        : 1;
  const modeRoll = (level + stageId) % 3;
  const preferredType: 'move' | 'add' | 'remove' =
    modeRoll === 0 ? 'move' : modeRoll === 1 ? 'remove' : 'add';

  for (let attempt = 0; attempt < 80; attempt++) {
    const d1 = Math.floor(rng() * 10);
    const d2 = Math.floor(rng() * 10);
    const d3 = Math.floor(rng() * 10);
    const op: '+' | '-' = rng() < 0.5 ? '+' : '-';
    const actual = op === '+' ? d1 + d2 : d1 - d2;
    if (actual === d3) continue; // must start false!

    const built = buildEquationStage(level, stageId, d1, op, d2, d3, preferredType, actionLimit);
    if (built) return built;
  }

  // Guaranteed unique geometric fallback (never repeats a hardcoded equation)
  return generateUniqueGeometricStage(level, stageId, globalStage * 97 + 13);
}

// Upgrade selected Level 1 stages with iconic 7-segment equations for instant variety & challenge
const eq3 = buildEquationStage(1, 3, 6, '+', 4, 4, 'move', 1);
if (eq3) STAGES[2] = eq3;
const eq7 = buildEquationStage(1, 7, 5, '+', 7, 2, 'move', 1);
if (eq7) STAGES[6] = eq7;
const eq10 = buildEquationStage(1, 10, 8, '-', 3, 9, 'move', 1);
if (eq10) STAGES[9] = eq10;
const eq13 = buildEquationStage(1, 13, 3, '+', 3, 8, 'move', 1);
if (eq13) STAGES[12] = eq13;
const eq16 = buildEquationStage(1, 16, 9, '-', 5, 2, 'move', 2);
if (eq16) STAGES[15] = eq16;
const eq19 = buildEquationStage(1, 19, 8, '+', 8, 6, 'remove', 2);
if (eq19) STAGES[18] = eq19;

/**
 * Deterministic PRNG for unique, non-repeating geometric puzzles per (level, stageId).
 */
function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getSquareEdges(r: number, c: number): string[] {
  return [`h_${r}_${c}`, `h_${r + 1}_${c}`, `v_${r}_${c}`, `v_${r}_${c + 1}`];
}

/**
 * Generates a unique, level-scaled geometric square-grid puzzle for any (level, stageId).
 * Difficulty scales with `level`:
 * - Levels 1–10:  1x3 or 2x2 grid, 1–3 actions
 * - Levels 11–35: 2x3 grid, 2–4 actions
 * - Levels 36–70: 3x3 grid, 3–5 actions
 * - Levels 71–100: 3x3 grid, 4–6 actions
 */
function generateUniqueGeometricStage(level: number, stageId: number, seedOverride?: number): StageConfig {
  const globalStage = seedOverride ?? ((level - 1) * 50 + stageId);
  const rng = seededRng((globalStage * 2654435761 + 31337) >>> 0);

  let rows = 2;
  let cols = 2;
  let cellSize = 68;
  let originX = 72;
  let originY = 42;
  let viewBox = { width: 280, height: 220 };
  let minActions = 1;
  let maxActions = 3;

  if ((level === 1 && stageId <= 15) || (level <= 15 && stageId <= 10)) {
    // EASY: small 1x3 or 2x2 grids, 1 move for early stages (1-2 up to stage 15)
    if (rng() < 0.5) {
      rows = 1;
      cols = 3;
      cellSize = 68;
      originX = 58;
      originY = 56;
      viewBox = { width: 320, height: 180 };
    }
    minActions = 1;
    maxActions = level === 1 && stageId <= 10 ? 1 : 2;
  } else if ((level === 1 && stageId <= 30) || level <= 15) {
    // EASY -> MEDIUM: 2x2 or 2x3 grids, 2-3 moves
    rows = 2;
    cols = stageId > 20 ? 3 : 2;
    cellSize = cols === 3 ? 62 : 68;
    originX = cols === 3 ? 67 : 72;
    originY = 46;
    viewBox = { width: 320, height: 220 };
    minActions = 2;
    maxActions = 3;
  } else if (level <= 40 && stageId <= 35) {
    // MEDIUM: 3x3 grids, 2-4 moves
    rows = 3;
    cols = 3;
    cellSize = 52;
    originX = 82;
    originY = 32;
    viewBox = { width: 320, height: 220 };
    minActions = 2;
    maxActions = 4;
  } else {
    // HARD: 3x3 or 3x4 grids, 3-6 moves
    rows = 3;
    cols = level >= 41 ? 4 : 3;
    cellSize = cols === 4 ? 46 : 52;
    originX = cols === 4 ? 68 : 82;
    originY = cols === 4 ? 38 : 32;
    viewBox = { width: 320, height: 220 };
    minActions = 3;
    maxActions = 6;
  }

  // Pick a unique subset of target squares on the grid
  const allCells: [number, number][] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      allCells.push([r, c]);
    }
  }
  // Deterministic shuffle
  for (let i = allCells.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [allCells[i], allCells[j]] = [allCells[j], allCells[i]];
  }

  const targetCount = Math.max(
    2,
    Math.min(allCells.length, 2 + Math.floor(rng() * (allCells.length - 1)))
  );
  const chosenCells = allCells.slice(0, targetCount);
  const solSet = new Set<string>();
  for (const [r, c] of chosenCells) {
    for (const edge of getSquareEdges(r, c)) {
      solSet.add(edge);
    }
  }

  const allSlots = buildGridSlots(rows, cols, cellSize, originX, originY, new Set());
  const allSlotIds = allSlots.map((s) => s.id);
  const solIds = Array.from(solSet);
  const nonSolIds = allSlotIds.filter((id) => !solSet.has(id));

  // Choose mode: add, remove, or move
  const modeRoll = (level + stageId) % 3;
  let type: 'add' | 'move' | 'remove' = modeRoll === 0 ? 'add' : modeRoll === 1 ? 'remove' : 'move';

  if (type === 'remove' && nonSolIds.length < minActions) type = 'add';
  if (type === 'move' && (nonSolIds.length < minActions || solIds.length < minActions)) {
    type = 'add';
  }

  const initSet = new Set<string>(solIds);
  let actionLimit = minActions + Math.floor(rng() * (maxActions - minActions + 1));

  if (type === 'add') {
    actionLimit = Math.min(actionLimit, Math.max(1, solIds.length - 2));
    // Remove `actionLimit` sticks from solution to form initial state
    const shuffledSol = [...solIds].sort(() => rng() - 0.5);
    for (let i = 0; i < actionLimit; i++) {
      initSet.delete(shuffledSol[i]);
    }
  } else if (type === 'remove') {
    actionLimit = Math.min(actionLimit, nonSolIds.length);
    // Add `actionLimit` extra sticks to solution to form initial state
    const shuffledExtra = [...nonSolIds].sort(() => rng() - 0.5);
    for (let i = 0; i < actionLimit; i++) {
      initSet.add(shuffledExtra[i]);
    }
  } else {
    // move: remove `actionLimit` from solution and place on `actionLimit` non-solution slots
    actionLimit = Math.min(actionLimit, nonSolIds.length, Math.max(1, solIds.length - 2));
    const shuffledSol = [...solIds].sort(() => rng() - 0.5);
    const shuffledExtra = [...nonSolIds].sort(() => rng() - 0.5);
    for (let i = 0; i < actionLimit; i++) {
      initSet.delete(shuffledSol[i]);
      initSet.add(shuffledExtra[i]);
    }
  }

  const slots = buildGridSlots(rows, cols, cellSize, originX, originY, initSet);

  // Collect ALL valid subsets of `targetCount` squares reachable from `initSet` in `actionLimit` actions
  const solutions: string[][] = [solIds];
  const seenKeys = new Set<string>([[...solIds].sort().join(',')]);
  const totalCells = allCells.length;
  const checkCombos = (startIdx: number, chosen: [number, number][]) => {
    if (chosen.length === targetCount) {
      const candSet = new Set<string>();
      for (const [r, c] of chosen) {
        for (const edge of getSquareEdges(r, c)) candSet.add(edge);
      }
      let added = 0;
      let removed = 0;
      candSet.forEach((id) => {
        if (!initSet.has(id)) added++;
      });
      initSet.forEach((id) => {
        if (!candSet.has(id)) removed++;
      });
      const valid =
        (type === 'add' && added === actionLimit && removed === 0) ||
        (type === 'remove' && added === 0 && removed === actionLimit) ||
        (type === 'move' && added === actionLimit && removed === actionLimit);
      if (valid) {
        const arr = Array.from(candSet);
        const key = [...arr].sort().join(',');
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          solutions.push(arr);
        }
      }
      return;
    }
    for (let i = startIdx; i <= totalCells - (targetCount - chosen.length); i++) {
      chosen.push(allCells[i]);
      checkCombos(i + 1, chosen);
      chosen.pop();
    }
  };
  checkCombos(0, []);

  const verb = type === 'add' ? 'Add' : type === 'move' ? 'Move' : 'Remove';
  const noun = actionLimit === 1 ? 'matchstick' : 'matchsticks';
  const actionPhrase = type === 'add' ? 'make' : 'leave';
  const sqWord = targetCount === 1 ? 'square' : 'squares';

  return {
    id: stageId,
    level,
    instruction: `${verb} ${actionLimit} ${noun} to ${actionPhrase} ${targetCount} ${sqWord}.`,
    type,
    actionLimit,
    viewBox,
    slots,
    solutions,
  };
}

export function getStageById(id: number): StageConfig | undefined {
  return getStage(1, id);
}

export function getStage(level: number, stageId: number): StageConfig | undefined {
  if (level < 1 || level > 100 || stageId < 1 || stageId > 50) return undefined;
  if (level === 1 && stageId <= STAGES.length) {
    return STAGES[stageId - 1];
  }
  // Alternate between 7-segment equations and hard geometric puzzles
  if ((level + stageId) % 2 === 0) {
    return generateEquationStage(level, stageId);
  }
  return generateUniqueGeometricStage(level, stageId);
}

export function getStageForRound(
  level: number,
  stageId: number,
  roundIndex = 0
): StageConfig | undefined {
  if (roundIndex <= 0) {
    return getStage(level, stageId);
  }
  const globalRound = ((level - 1) * 50 + (stageId - 1)) * 5 + roundIndex + 1;
  const base =
    (level + stageId + roundIndex) % 2 === 0
      ? generateEquationStage(level, stageId, globalRound)
      : generateUniqueGeometricStage(level, stageId, globalRound);
  return {
    ...base,
    id: stageId,
    level,
  };
}
