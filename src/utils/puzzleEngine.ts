import { StageConfig } from '../types/puzzle';

/**
 * Returns the initial set of active slot IDs for a stage.
 */
export function getInitialActiveSet(stage: StageConfig): Set<string> {
  return new Set(
    stage.slots.filter((slot) => slot.initialState === 'active').map((slot) => slot.id)
  );
}

/**
 * Checks whether the current active slot set matches any valid solution.
 */
export function isSolved(stage: StageConfig, activeIds: Set<string>): boolean {
  return stage.solutions.some((solution) => {
    if (solution.length !== activeIds.size) return false;
    return solution.every((id) => activeIds.has(id));
  });
}

/**
 * Computes how many actions have been used so far relative to the stage type.
 * - `add`: number of newly activated slots
 * - `remove`: number of deactivated initial slots
 * - `move`: number of sticks moved (count of initial slots currently empty,
 *           provided total active count equals initial active count)
 */
export function getActionsUsed(stage: StageConfig, activeIds: Set<string>): number {
  const initial = getInitialActiveSet(stage);
  if (stage.type === 'add') {
    let added = 0;
    activeIds.forEach((id) => {
      if (!initial.has(id)) added += 1;
    });
    return added;
  }
  if (stage.type === 'remove') {
    let removed = 0;
    initial.forEach((id) => {
      if (!activeIds.has(id)) removed += 1;
    });
    return removed;
  }
  // move: count how many initial sticks were vacated
  let movedOut = 0;
  initial.forEach((id) => {
    if (!activeIds.has(id)) movedOut += 1;
  });
  return movedOut;
}

/**
 * Finds the best next hint target slot(s) for the current board state
 * by picking the closest valid solution.
 */
export function getHintSuggestion(
  stage: StageConfig,
  activeIds: Set<string>
): { highlightSlotId?: string; removeSlotId?: string } | null {
  // Pick the solution with minimal symmetric difference from current activeIds
  let bestSolution = stage.solutions[0];
  let bestDiff = Infinity;

  for (const sol of stage.solutions) {
    const solSet = new Set(sol);
    let diff = 0;
    activeIds.forEach((id) => {
      if (!solSet.has(id)) diff += 1;
    });
    solSet.forEach((id) => {
      if (!activeIds.has(id)) diff += 1;
    });
    if (diff < bestDiff) {
      bestDiff = diff;
      bestSolution = sol;
    }
  }

  if (!bestSolution) return null;
  const solSet = new Set(bestSolution);
  const missingFromBoard = bestSolution.find((id) => !activeIds.has(id));
  const extraOnBoard = Array.from(activeIds).find((id) => !solSet.has(id));

  if (stage.type === 'add' && missingFromBoard) {
    return { highlightSlotId: missingFromBoard };
  }
  if (stage.type === 'remove' && extraOnBoard) {
    return { removeSlotId: extraOnBoard };
  }
  if (stage.type === 'move') {
    return {
      highlightSlotId: missingFromBoard,
      removeSlotId: extraOnBoard,
    };
  }
  return null;
}
