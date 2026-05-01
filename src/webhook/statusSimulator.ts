import { config } from "../config";
import { isTerminal, pushStatus } from "./webhookClient";

type Step = { offsetSeconds: number; status: number };

const FORWARD_TIMELINE: Step[] = [
  { offsetSeconds: 0, status: 103 },
  { offsetSeconds: 30, status: 104 },
  { offsetSeconds: 120, status: 200 },
  { offsetSeconds: 300, status: 300 },
  { offsetSeconds: 480, status: 400 },
  { offsetSeconds: 660, status: 500 },
  { offsetSeconds: 840, status: 501 },
];

const activeTimers = new Map<string, NodeJS.Timeout[]>();

const cancel = (orderNumber: string) => {
  const timers = activeTimers.get(orderNumber);
  if (!timers) return;
  for (const t of timers) clearTimeout(t);
  activeTimers.delete(orderNumber);
};

export const statusSimulator = {
  start(orderNumber: string) {
    cancel(orderNumber);
    const tick = config.webhookTickSeconds;
    const timers: NodeJS.Timeout[] = [];

    for (const step of FORWARD_TIMELINE) {
      const delayMs = Math.max(0, Math.round(step.offsetSeconds * tick * 1000));
      const handle = setTimeout(() => {
        void pushStatus(orderNumber, step.status).then((result) => {
          if (result.ok && isTerminal(step.status)) {
            cancel(orderNumber);
          }
        });
      }, delayMs);
      timers.push(handle);
    }

    activeTimers.set(orderNumber, timers);
  },

  cancel(orderNumber: string) {
    cancel(orderNumber);
  },

  isRunning(orderNumber: string) {
    return activeTimers.has(orderNumber);
  },
};
