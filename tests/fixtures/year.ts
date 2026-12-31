export interface PastSubmission {
  id: string;
  taskId: string;
  at: number;
  isAccepted: boolean;
}

const DAY_MS = 86_400_000;
const LAST_STREAK = 9;
const HOURS = [20, 21, 21, 22, 22, 22, 23, 23, 19, 18, 9, 10, 16, 0];

// The same row of numbers on every run, so the pictures only change when the page does.
function makeRandom(seed: number): () => number {
  let state = seed;
  return () => (state = (state * 48_271) % 2_147_483_647) / 2_147_483_647;
}

// A made-up history of practice that ends today. `today` is midnight, in the time zone of the test.
export function makeYear(taskIds: string[], today: number, days: number): PastSubmission[] {
  const random = makeRandom(2026);
  const pick = (count: number) => Math.floor(random() * count);
  const waiting = [...taskIds];
  const found: PastSubmission[] = [];
  for (let ago = days; ago >= 0; ago--) {
    const start = today - ago * DAY_MS;
    const isWeekend = [0, 6].includes(new Date(start + DAY_MS / 2).getUTCDay());
    const chance = ago < LAST_STREAK ? 1 : ago === LAST_STREAK ? 0 : 0.1 + 0.2 * (1 + Math.sin(ago / 38)) + (isWeekend ? 0.15 : 0);
    if (random() > chance) continue;
    for (let problem = 0; problem <= pick(2); problem++) {
      const [taskId] = waiting.splice(pick(40), 1);
      if (!taskId) continue;
      const tries = 1 + pick(2) + (random() < 0.2 ? pick(5) : 0);
      const isSolved = random() < 0.9;
      // Today only has submissions in the first minutes, so none of them lies ahead.
      const minute = ago === 0 ? problem * 3 : HOURS[pick(HOURS.length)]! * 60 + pick(40);
      for (let position = 1; position <= tries; position++) {
        found.push({ id: String(300_000 + found.length), taskId, at: start + (minute + position * (ago === 0 ? 0.5 : 4)) * 60_000, isAccepted: isSolved && position === tries });
      }
    }
  }
  return found;
}
