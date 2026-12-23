export type SparkFocusFormation = 'circle' | 'grid' | 'diamond' | 'rows';

export interface SparkFocusRoundConfig {
  personCount: number;
  targetCount: number;
  formation: SparkFocusFormation;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  initialTargetIndices: number[];
  /** Sequence of [slotA, slotB] swaps to animate */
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

export function generateSparkFocusRound(
  level: number,
  stageId: number,
  roundIndex: number
): SparkFocusRoundConfig {
  const globalRound = ((level - 1) * 50 + (stageId - 1)) * 4 + roundIndex + 1;
  const rng = seededRng((globalRound * 2654435761 + 54321) >>> 0);

  const isEasy = (level === 1 && stageId <= 5) || (level <= 5 && stageId <= 3);
  const isHard = level >= 15 || stageId >= 15;
  const difficulty: 'EASY' | 'MEDIUM' | 'HARD' = isEasy ? 'EASY' : isHard ? 'HARD' : 'MEDIUM';

  const globalStage = (level - 1) * 50 + stageId;
  // Scale Spark Persons rapidly from 4 (Stage 1) -> 6 (Stage 3) -> 8 (Stage 6) -> 10 (Stage 10) -> 12
  const basePersonCount = Math.min(10, 4 + Math.floor((globalStage - 1) / 1.5));
  const personCount = Math.min(12, basePersonCount + roundIndex);

  const formations: SparkFocusFormation[] = ['circle', 'grid', 'diamond', 'rows'];
  const formation = formations[(globalStage + roundIndex) % formations.length];

  // Target Red Sparks scale from 1 -> 2 (Stage 3+) -> 3 (Stage 8+) -> 4 (Stage 20+)
  let targetCount = 1;
  if (globalStage >= 20 || (globalStage >= 12 && roundIndex >= 2)) {
    targetCount = 4;
  } else if (globalStage >= 8 || (globalStage >= 5 && roundIndex >= 2)) {
    targetCount = 3;
  } else if (globalStage >= 3 || roundIndex >= 2) {
    targetCount = 2;
  }

  const swapCount =
    8 +
    Math.floor((personCount - 4) * 1.5) +
    roundIndex * 3 +
    Math.min(14, Math.floor((globalStage - 1) / 2));
  const swapDurationMs = Math.max(
    145,
    450 - (personCount - 4) * 26 - roundIndex * 32 - Math.min(75, Math.floor((globalStage - 1) * 1.4))
  );

  const allIndices = Array.from({ length: personCount }, (_, i) => i);
  for (let i = allIndices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [allIndices[i], allIndices[j]] = [allIndices[j], allIndices[i]];
  }
  const initialTargetIndices = allIndices.slice(0, targetCount);

  // Track target slots so most swaps involve at least one target Spark Person
  const targetSlots = new Set(initialTargetIndices);
  const swapPairs: [number, number][] = [];
  let prevPair: [number, number] | null = null;

  for (let s = 0; s < swapCount; s++) {
    const targets = Array.from(targetSlots);
    const pickTarget = rng() < 0.78 && targets.length > 0;
    let a = pickTarget
      ? targets[Math.floor(rng() * targets.length)]
      : Math.floor(rng() * personCount);
    let b = Math.floor(rng() * personCount);

    let guard = 0;
    while (
      (b === a ||
        (prevPair &&
          ((prevPair[0] === a && prevPair[1] === b) ||
            (prevPair[0] === b && prevPair[1] === a)))) &&
      guard < 20
    ) {
      a = pickTarget
        ? targets[Math.floor(rng() * targets.length)]
        : Math.floor(rng() * personCount);
      b = Math.floor(rng() * personCount);
      guard++;
    }

    const aWasTarget = targetSlots.has(a);
    const bWasTarget = targetSlots.has(b);
    if (aWasTarget !== bWasTarget) {
      if (aWasTarget) {
        targetSlots.delete(a);
        targetSlots.add(b);
      } else {
        targetSlots.delete(b);
        targetSlots.add(a);
      }
    }

    swapPairs.push([a, b]);
    prevPair = [a, b];
  }

  return {
    personCount,
    targetCount,
    formation,
    difficulty,
    initialTargetIndices,
    swapPairs,
    swapDurationMs,
  };
}
