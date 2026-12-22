export type MatchShape = 'start' | 'target' | 'water' | 'straight' | 'corner' | 'tee' | 'cross';

/** Direction indices: 0 = UP, 1 = RIGHT, 2 = DOWN, 3 = LEFT */
export type DirTuple = [boolean, boolean, boolean, boolean];

export interface IgniteCell {
  row: number;
  col: number;
  kind: 'start' | 'target' | 'water' | 'stick';
  shape: MatchShape;
  baseDirs: DirTuple;
  rotation: number; // 0, 1, 2, 3 (clockwise 90-deg steps)
  solvedRotation: number;
  rotatable: boolean;
  onSolutionPath: boolean;
}

export interface MatchIgnitePuzzle {
  level: number;
  stageId: number;
  roundIndex: number;
  size: number;
  targetCount: number;
  waterCount: number;
  grid: IgniteCell[][];
}

export interface FireSimulationResult {
  litWave: number[][];
  maxWave: number;
  litTargets: number;
  totalTargets: number;
  allLit: boolean;
}

const DR = [-1, 0, 1, 0];
const DC = [0, 1, 0, -1];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rotateDirs(dirs: DirTuple, steps: number): DirTuple {
  const s = ((steps % 4) + 4) % 4;
  if (s === 0) return dirs;
  const out: DirTuple = [false, false, false, false];
  for (let d = 0; d < 4; d++) {
    out[(d + s) % 4] = dirs[d];
  }
  return out;
}

function classifyShape(dirs: DirTuple): MatchShape {
  const count = dirs.filter(Boolean).length;
  if (count >= 4) return 'cross';
  if (count === 3) return 'tee';
  if (count === 2) {
    if ((dirs[0] && dirs[2]) || (dirs[1] && dirs[3])) return 'straight';
    return 'corner';
  }
  return 'straight';
}

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function generateMatchIgniteRound(
  level: number,
  stageId: number,
  roundIndex: number
): MatchIgnitePuzzle {
  const globalStage = (level - 1) * 50 + stageId;
  const globalRound = (globalStage - 1) * 4 + roundIndex + 1;
  const seed = (Math.imul(globalRound, 2654435761) ^ 0x5a17f9) >>> 0;
  const rand = mulberry32(seed);

  let baseSize = 3;
  if (globalStage >= 35) baseSize = 6;
  else if (globalStage >= 12) baseSize = 5;
  else if (globalStage >= 3) baseSize = 4;

  // Step up grid size on final round of each stage so every round progresses
  const size = Math.min(7, baseSize + (roundIndex === 3 ? 1 : 0));

  let targetCount = 1;
  if (size === 3) {
    targetCount = roundIndex >= 2 || globalStage >= 2 ? 2 : 1;
  } else if (size === 4) {
    targetCount = roundIndex >= 2 || globalStage >= 8 ? 3 : 2;
  } else if (size === 5) {
    targetCount = roundIndex >= 2 || globalStage >= 20 ? 4 : 3;
  } else {
    targetCount = Math.min(5, 3 + (roundIndex >= 2 ? 1 : 0) + (globalStage >= 45 ? 1 : 0));
  }

  const key = (r: number, c: number) => `${r},${c}`;

  // Pick start cell
  const startR = Math.floor(rand() * size);
  const startC = Math.floor(rand() * size);

  // Pick target cells with good separation from start
  const allCoords: { r: number; c: number; dist: number }[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (r === startR && c === startC) continue;
      const dist = Math.abs(r - startR) + Math.abs(c - startC);
      allCoords.push({ r, c, dist });
    }
  }
  allCoords.sort((a, b) => b.dist - a.dist);
  const farPool = shuffle(
    allCoords.slice(0, Math.max(targetCount + 3, Math.ceil(allCoords.length * 0.55))),
    rand
  );
  const targets = farPool.slice(0, targetCount).map((p) => ({ r: p.r, c: p.c }));
  const targetSet = new Set(targets.map((t) => key(t.r, t.c)));

  // Build connected tree from start to all targets using randomized DFS
  const edges: DirTuple[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => [false, false, false, false] as DirTuple)
  );
  const inTree = new Set<string>([key(startR, startC)]);

  for (const t of targets) {
    if (inTree.has(key(t.r, t.c))) continue;

    const visited = new Set<string>([key(t.r, t.c)]);
    const parent = new Map<string, { pr: number; pc: number; dirFromParent: number }>();
    const stack: { r: number; c: number }[] = [{ r: t.r, c: t.c }];
    let reached: { r: number; c: number } | null = null;

    // Randomized DFS with slight bias toward winding paths
    while (stack.length > 0) {
      const cur = stack.pop()!;
      if (inTree.has(key(cur.r, cur.c))) {
        reached = cur;
        break;
      }

      const dirs = shuffle([0, 1, 2, 3], rand);
      for (const d of dirs) {
        const nr = cur.r + DR[d];
        const nc = cur.c + DC[d];
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
        const nk = key(nr, nc);
        if (visited.has(nk)) continue;
        visited.add(nk);
        parent.set(nk, { pr: cur.r, pc: cur.c, dirFromParent: d });
        stack.push({ r: nr, c: nc });
      }
    }

    if (reached) {
      let currKey = key(reached.r, reached.c);
      let cr = reached.r;
      let cc = reached.c;
      while (parent.has(currKey)) {
        const info = parent.get(currKey)!;
        const d = info.dirFromParent;
        const opp = (d + 2) % 4;
        edges[info.pr][info.pc][d] = true;
        edges[cr][cc][opp] = true;
        inTree.add(key(info.pr, info.pc));
        inTree.add(key(cr, cc));
        cr = info.pr;
        cc = info.pc;
        currKey = key(cr, cc);
      }
    }
  }

  // Ensure any degree-1 interior stick gets a second arm so it looks like a real matchstick
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!inTree.has(key(r, c))) continue;
      if (r === startR && c === startC) continue;
      if (targetSet.has(key(r, c))) continue;
      const d = edges[r][c];
      const deg = d.filter(Boolean).length;
      if (deg === 1) {
        const activeDir = d.findIndex(Boolean);
        d[(activeDir + 2) % 4] = true;
      }
    }
  }

  // Water obstacles on non-tree cells
  const nonTree: { r: number; c: number }[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!inTree.has(key(r, c))) {
        nonTree.push({ r, c });
      }
    }
  }
  const shuffledNonTree = shuffle(nonTree, rand);

  let maxWater = 0;
  if (size === 3) maxWater = stageId >= 2 ? 1 : 0;
  else if (size === 4) maxWater = Math.min(4, 2 + Math.floor((stageId + roundIndex) / 10));
  else if (size === 5) maxWater = Math.min(6, 3 + Math.floor((stageId + roundIndex) / 10));
  else maxWater = Math.min(10, 4 + Math.floor((stageId + roundIndex) / 8));

  const waterCount = Math.min(maxWater, Math.max(0, shuffledNonTree.length - 1));
  const waterSet = new Set(
    shuffledNonTree.slice(0, waterCount).map((p) => key(p.r, p.c))
  );

  // Build final grid
  const grid: IgniteCell[][] = [];
  const decoyTemplates: DirTuple[] = [
    [true, false, true, false], // straight
    [true, true, false, false], // corner
    [true, true, false, true], // tee
  ];

  for (let r = 0; r < size; r++) {
    const row: IgniteCell[] = [];
    for (let c = 0; c < size; c++) {
      const k = key(r, c);
      if (r === startR && c === startC) {
        row.push({
          row: r,
          col: c,
          kind: 'start',
          shape: 'start',
          baseDirs: edges[r][c],
          rotation: 0,
          solvedRotation: 0,
          rotatable: false,
          onSolutionPath: true,
        });
      } else if (targetSet.has(k)) {
        row.push({
          row: r,
          col: c,
          kind: 'target',
          shape: 'target',
          baseDirs: [true, true, true, true],
          rotation: 0,
          solvedRotation: 0,
          rotatable: false,
          onSolutionPath: true,
        });
      } else if (waterSet.has(k)) {
        row.push({
          row: r,
          col: c,
          kind: 'water',
          shape: 'water',
          baseDirs: [false, false, false, false],
          rotation: 0,
          solvedRotation: 0,
          rotatable: false,
          onSolutionPath: false,
        });
      } else if (inTree.has(k)) {
        const baseDirs = edges[r][c];
        const shape = classifyShape(baseDirs);
        const isCross = shape === 'cross';
        let initialRot = 0;
        if (!isCross) {
          if (shape === 'straight') {
            initialRot = rand() < 0.9 ? (rand() < 0.5 ? 1 : 3) : 0;
          } else {
            const choices = [1, 2, 3];
            initialRot = rand() < 0.93 ? choices[Math.floor(rand() * choices.length)] : 0;
          }
        }
        row.push({
          row: r,
          col: c,
          kind: 'stick',
          shape,
          baseDirs,
          rotation: initialRot,
          solvedRotation: 0,
          rotatable: !isCross,
          onSolutionPath: true,
        });
      } else {
        const tmpl = decoyTemplates[Math.floor(rand() * decoyTemplates.length)];
        const shape = classifyShape(tmpl);
        const initialRot = Math.floor(rand() * 4);
        row.push({
          row: r,
          col: c,
          kind: 'stick',
          shape,
          baseDirs: [...tmpl] as DirTuple,
          rotation: initialRot,
          solvedRotation: 0,
          rotatable: true,
          onSolutionPath: false,
        });
      }
    }
    grid.push(row);
  }

  // Guarantee at least one solution stick is misaligned at start
  const rotatableSolution = grid
    .flat()
    .filter((cell) => cell.onSolutionPath && cell.rotatable);
  if (
    rotatableSolution.length > 0 &&
    rotatableSolution.every((cell) => {
      if (cell.shape === 'straight') return cell.rotation % 2 === 0;
      return cell.rotation === 0;
    })
  ) {
    rotatableSolution[0].rotation = 1;
  }

  return {
    level,
    stageId,
    roundIndex,
    size,
    targetCount,
    waterCount,
    grid,
  };
}

export function simulateFireSpread(grid: IgniteCell[][]): FireSimulationResult {
  const size = grid.length;
  const litWave: number[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => -1)
  );

  let startCell: IgniteCell | null = null;
  let totalTargets = 0;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c].kind === 'start') startCell = grid[r][c];
      if (grid[r][c].kind === 'target') totalTargets++;
    }
  }

  if (!startCell) {
    return { litWave, maxWave: 0, litTargets: 0, totalTargets, allLit: false };
  }

  const queue: { r: number; c: number; wave: number }[] = [
    { r: startCell.row, c: startCell.col, wave: 0 },
  ];
  litWave[startCell.row][startCell.col] = 0;
  let maxWave = 0;
  let litTargets = 0;

  while (queue.length > 0) {
    const { r, c, wave } = queue.shift()!;
    const cell = grid[r][c];
    const dirs = rotateDirs(cell.baseDirs, cell.rotation);

    for (let d = 0; d < 4; d++) {
      if (!dirs[d]) continue;
      const nr = r + DR[d];
      const nc = c + DC[d];
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
      if (litWave[nr][nc] !== -1) continue;

      const neighbor = grid[nr][nc];
      if (neighbor.kind === 'water') continue;
      const nDirs = rotateDirs(neighbor.baseDirs, neighbor.rotation);
      const opp = (d + 2) % 4;
      if (!nDirs[opp]) continue;

      const nextWave = wave + 1;
      litWave[nr][nc] = nextWave;
      if (nextWave > maxWave) maxWave = nextWave;
      if (neighbor.kind === 'target') litTargets++;
      queue.push({ r: nr, c: nc, wave: nextWave });
    }
  }

  return {
    litWave,
    maxWave,
    litTargets,
    totalTargets,
    allLit: totalTargets > 0 && litTargets === totalTargets,
  };
}
