import { CSES_ORIGIN } from '../../cses/constants';
import { CHANNEL } from '../../runner/constants';
import { RunnerHost } from '../../runner/RunnerHost';
import type { ReplyMessage, RequestMessage } from '../../runner/types';

const reply = (message: ReplyMessage): void => window.parent.postMessage(message, CSES_ORIGIN);
const host = new RunnerHost((text) => reply({ channel: CHANNEL, type: 'status', text }));

window.addEventListener('message', async ({ data, origin, source }: MessageEvent<RequestMessage>) => {
  if (origin !== CSES_ORIGIN || source !== window.parent || data?.channel !== CHANNEL) return;
  try {
    reply({ channel: CHANNEL, type: 'result', id: data.id, result: await host.handle(data.request) });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const failed = data.request.op === 'compile' ? { isOk: false, message } : { status: 'crash' as const, output: '', errorOutput: '', message, timeMs: 0 };
    reply({ channel: CHANNEL, type: 'result', id: data.id, result: failed });
  }
});

reply({ channel: CHANNEL, type: 'ready' });
