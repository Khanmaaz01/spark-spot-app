export interface SparkFinderRoundConfig {
  rows: number;
  cols: number;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  sparkCount: number;
  initialSparkIndices: number[];
  /** Sequence of [indexA, indexB] swaps to animate */
  swapPairs: [number, number][];
  swapDurationMs: number;
}

function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function generateSparkFinderRound(
  level: number,
  stageId: number,
  roundIndex: number
): SparkFinderRoundConfig {
  const globalRound = ((level - 1) * 50 + (stageId - 1)) * 3 + roundIndex + 1;
  const rng = seededRng((globalRound * 2654435761 + 98765) >>> 0);

  const isEasy = (level === 1 && stageId <= 15) || (level <= 15 && stageId <= 10);
  const isHard = level >= 35 || stageId >= 31;
  const difficulty: 'EASY' | 'MEDIUM' | 'HARD' = isEasy ? 'EASY' : isHard ? 'HARD' : 'MEDIUM';

  const GRIDS: { rows: number; cols: number }[] = [
    { rows: 2, cols: 2 }, // 4 boxes
    { rows: 2, cols: 3 }, // 6 boxes
    { rows: 3, cols: 3 }, // 9 boxes
    { rows: 3, cols: 4 }, // 12 boxes
    { rows: 4, cols: 4 }, // 16 boxes
    { rows: 4, cols: 5 }, // 20 boxes
    { rows: 5, cols: 5 }, // 25 boxes
  ];

  const globalStage = (level - 1) * 50 + stageId;
  let baseGridIdx = 0;
  if (globalStage === 1) baseGridIdx = 0;       // 4 -> 6 -> 6
  else if (globalStage === 2) baseGridIdx = 1;  // 6 -> 9 -> 9
  else if (globalStage <= 4) baseGridIdx = 2;   // 9 -> 9 -> 12
  else if (globalStage <= 7) baseGridIdx = 3;   // 12 -> 12 -> 16
  else if (globalStage <= 11) baseGridIdx = 4;  // 16 -> 16 -> 20
  else if (globalStage <= 16) baseGridIdx = 5;  // 20 -> 20 -> 25
  else baseGridIdx = 6;                         // 25 (5x5)

  // Step up grid by +1 tier within a stage without ever dropping backward on the next stage
  const roundStep =
    globalStage <= 2 ? (roundIndex >= 1 ? 1 : 0) : roundIndex === 2 ? 1 : 0;
  const gridIdx = Math.min(GRIDS.length - 1, baseGridIdx + roundStep);
  const { rows, cols } = GRIDS[gridIdx];

  let sparkCount = 1;
  if (gridIdx === GRIDS.length - 1) {
    // Once 5x5 (25 boxes) is reached, increase Spark Persons across stages & rounds
    if (globalStage >= 45) {
      sparkCount = roundIndex === 2 ? 4 : 3;
    } else if (globalStage >= 28) {
      sparkCount = roundIndex === 2 ? 3 : 2;
    } else if (globalStage >= 17) {
      sparkCount = roundIndex >= 1 ? 2 : 1;
    } else {
      sparkCount = 1;
    }
  }

  let swapCount = 6 + gridIdx * 2 + roundIndex * 3 + Math.min(14, Math.floor((globalStage - 1) / 2));
  let swapDurationMs = Math.max(
    145,
    430 - gridIdx * 34 - roundIndex * 30 - Math.min(75, Math.floor((globalStage - 1) * 1.4))
  );

  const totalBoxes = rows * cols;
  const allIndices = Array.from({ length: totalBoxes }, (_, i) => i);
  for (let i = allIndices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [allIndices[i], allIndices[j]] = [allIndices[j], allIndices[i]];
  }
  const initialSparkIndices = allIndices.slice(0, sparkCount);

  // Track where sparks are so swaps frequently involve at least one spark box
  const hasSpark = new Set(initialSparkIndices);
  const swapPairs: [number, number][] = [];

  for (let s = 0; s < swapCount; s++) {
    const sparkList = Array.from(hasSpark);
    const pickSpark = rng() < 0.75 && sparkList.length > 0;
    const a = pickSpark
      ? sparkList[Math.floor(rng() * sparkList.length)]
      : Math.floor(rng() * totalBoxes);
    let b = Math.floor(rng() * totalBoxes);
    while (b === a) {
      b = Math.floor(rng() * totalBoxes);
    }

    // Update spark tracking
    const aHad = hasSpark.has(a);
    const bHad = hasSpark.has(b);
    if (aHad !== bHad) {
      if (aHad) {
        hasSpark.delete(a);
        hasSpark.add(b);
      } else {
        hasSpark.delete(b);
        hasSpark.add(a);
      }
    }
    swapPairs.push([a, b]);
  }

  return {
    rows,
    cols,
    difficulty,
    sparkCount,
    initialSparkIndices,
    swapPairs,
    swapDurationMs,
  };
}
