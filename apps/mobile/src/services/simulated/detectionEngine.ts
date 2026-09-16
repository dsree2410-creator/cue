import type { DetectionEngine } from "@/services/contracts/simulated.ts";
import { DEMO_ALERTS, type DetectedAlert } from "@/speech/formatAlert.ts";
import { GUIDING_ALERT_INTERVAL_MS } from "@/copy/script.ts";

/** M1/M12: reproduces the prototype's startGuiding() exactly — the six
 * DEMO_ALERTS fed one at a time on a 2600ms interval, then stopped. */
export class SimulatedDetectionEngine implements DetectionEngine {
  private timer: ReturnType<typeof setInterval> | null = null;
  private index = 0;

  isGuiding(): boolean {
    return this.timer !== null;
  }

  startGuiding(onAlert: (alert: DetectedAlert) => void, onArrived: () => void): void {
    this.stopGuiding();
    this.index = 0;
    this.timer = setInterval(() => {
      if (this.index >= DEMO_ALERTS.length) {
        this.stopGuiding();
        onArrived();
        return;
      }
      onAlert(DEMO_ALERTS[this.index]!);
      this.index += 1;
    }, GUIDING_ALERT_INTERVAL_MS);
  }

  stopGuiding(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  describeAhead(): DetectedAlert {
    return DEMO_ALERTS[0]!;
  }
}
