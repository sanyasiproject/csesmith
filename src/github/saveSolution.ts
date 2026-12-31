import type { ResultPage } from '../cses/types';
import { writeItem } from '../storage/store';
import { askBackground } from './askBackground';
import type { BackgroundReply } from './types';

export async function saveSolution(result: ResultPage): Promise<BackgroundReply> {
  if (!result.taskId || !result.code.trim()) return { ok: false, error: 'CSES did not show the code of this submission.' };
  const reply = await askBackground({
    type: 'push',
    solution: {
      taskId: result.taskId,
      taskName: result.taskName,
      section: result.section,
      language: result.language,
      submissionId: result.submissionId,
      code: result.code,
    },
  });
  if (reply.ok) await writeItem('pushed', result.taskId, { submissionId: result.submissionId, url: reply.url });
  return reply;
}
