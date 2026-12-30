/**
 * Public zero-IP TypeScript specification for Bet Bodhi's deterministic settlement
 * conservation, duplicate-replay rejection, and monotonic broadcast-clock invariants.
 *
 * Strictly defines public accounting and replay-rejection primitives — contains zero
 * proprietary pricing weights, sportsbook/exchange keys, or strategy parameters.
 */

export interface SignedFillEvent {
  readonly fillId: string;
  readonly marketId: string;
  readonly amountCents: number;
  readonly timestampMs: number;
  readonly signatureHex: string;
}

export interface BroadcastFrame {
  readonly frameId: string;
  readonly period: number;
  readonly clockRemainingSeconds: number;
  readonly isSlowMotionReplay: boolean;
}

export class IdempotentSettlementLedger {
  private readonly seenFillIds = new Set<string>();
  private totalSettledCents = 0;
  private rejectedReplays = 0;

  applyFill(event: SignedFillEvent): { admitted: boolean; totalSettledCents: number } {
    if (!Number.isInteger(event.amountCents) || event.amountCents <= 0) {
      throw new RangeError("amountCents must be a positive integer");
    }
    if (this.seenFillIds.has(event.fillId)) {
      this.rejectedReplays += 1;
      return { admitted: false, totalSettledCents: this.totalSettledCents };
    }
    this.seenFillIds.add(event.fillId);
    this.totalSettledCents += event.amountCents;
    return { admitted: true, totalSettledCents: this.totalSettledCents };
  }

  snapshot(): { uniqueFills: number; rejectedReplays: number; totalSettledCents: number } {
    return {
      uniqueFills: this.seenFillIds.size,
      rejectedReplays: this.rejectedReplays,
      totalSettledCents: this.totalSettledCents,
    };
  }
}

export class BroadcastReplayGate {
  private lastPeriod = 0;
  private lastClockRemaining = Number.POSITIVE_INFINITY;

  admitFrame(frame: BroadcastFrame): boolean {
    if (frame.isSlowMotionReplay) return false;
    const isNewPeriod = frame.period > this.lastPeriod;
    const isMonotonicDecrease =
      frame.period === this.lastPeriod && frame.clockRemainingSeconds < this.lastClockRemaining;
    if (!isNewPeriod && !isMonotonicDecrease) {
      return false;
    }
    this.lastPeriod = frame.period;
    this.lastClockRemaining = frame.clockRemainingSeconds;
    return true;
  }
}
