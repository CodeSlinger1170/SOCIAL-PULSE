import { describe, expect, it } from "vitest";
import { delta, HOUR_MS, hoursUntilWindowAvailable, latestValue, type Point } from "@/lib/metrics";

const NOW = Date.UTC(2026, 11, 2, 12, 0, 0);
const at = (hoursAgo: number, value: number | null): Point => ({ capturedAt: NOW - hoursAgo * HOUR_MS, value });

describe("delta", () => {
  it("computes new followers over 24h from the snapshot at or before the cutoff", () => {
    const points = [at(30, 100), at(24, 110), at(12, 118), at(0, 125)];
    expect(delta(points, NOW, 24)).toBe(125 - 110);
  });

  it("uses the latest snapshot at or before the cutoff, not an earlier one", () => {
    const points = [at(50, 80), at(25, 90), at(23, 95), at(0, 100)];
    expect(delta(points, NOW, 24)).toBe(100 - 90);
  });

  it("returns null when no snapshot is old enough (collecting data)", () => {
    const points = [at(10, 100), at(0, 105)];
    expect(delta(points, NOW, 24)).toBeNull();
  });

  it("returns null with no data", () => {
    expect(delta([], NOW, 24)).toBeNull();
  });

  it("returns null when the metric is never reported", () => {
    const points = [at(30, null), at(0, null)];
    expect(delta(points, NOW, 24)).toBeNull();
  });

  it("supports negative deltas (unfollows)", () => {
    const points = [at(30, 200), at(0, 190)];
    expect(delta(points, NOW, 24)).toBe(-10);
  });

  it("skips null base values and uses an earlier valid one", () => {
    const points = [at(30, 50), at(25, null), at(0, 60)];
    expect(delta(points, NOW, 24)).toBe(10);
  });
});

describe("latestValue", () => {
  it("returns the most recent non-null value", () => {
    expect(latestValue([at(5, 1), at(1, 2), at(0, null)])).toBe(2);
  });
});

describe("hoursUntilWindowAvailable", () => {
  it("counts hours until the earliest snapshot is 24h old", () => {
    const points = [at(10, 1), at(0, 2)];
    expect(hoursUntilWindowAvailable(points, NOW, 24)).toBe(14);
  });

  it("returns the full window when there is no history", () => {
    expect(hoursUntilWindowAvailable([], NOW, 48)).toBe(48);
  });

  it("returns 0 once the window is available", () => {
    expect(hoursUntilWindowAvailable([at(50, 1)], NOW, 48)).toBe(0);
  });
});
