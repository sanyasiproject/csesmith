import type { Measure } from './types';

export const MEASURE_LABELS: Record<Measure, string> = { submissions: 'Submissions', solved: 'Problems solved' };

// The smallest count of each colour in the year graph.
export const LEVELS: Record<Measure, number[]> = { submissions: [1, 3, 6, 10], solved: [1, 2, 3, 5] };

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const PACE_WEEKS = 4;
// An end date further away than this helps nobody.
export const PACE_MAX_DAYS = 3 * 365;
