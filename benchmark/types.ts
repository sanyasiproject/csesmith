import type { BugType } from '../src/engine/types';

export type Random = (low: number, high: number) => number;

// A planted bug replaces one piece of the correct code.
export type PlantedBug = [bug: BugType, find: string, replace: string];

export interface BenchmarkTask {
  name: string;
  code: string;
  makeInput: (random: Random, size: number) => string;
  bugs: PlantedBug[];
}
