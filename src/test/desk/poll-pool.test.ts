import { describe, expect, it } from "vitest";
import { before, runUntil } from "@/lib/desk/telemetry/poll-pool";

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

describe("station polling round", () => {
  it("never reads more than six stations at once", async () => {
    let active = 0,
      peak = 0;
    const reached = await runUntil(
      Array.from({ length: 20 }, (_, i) => i),
      async () => {
        peak = Math.max(peak, ++active);
        await wait(5);
        active--;
      },
      Date.now() + 5_000,
    );
    expect(reached).toBe(20);
    expect(peak).toBe(6);
  });

  it("starts no station after the time budget and leaves the rest for the next round", async () => {
    const done: number[] = [];
    const reached = await runUntil(
      Array.from({ length: 30 }, (_, i) => i),
      async (i) => {
        await wait(40);
        done.push(i);
      },
      Date.now() + 60,
    );
    expect(reached).toBeLessThan(30);
    expect(done).toHaveLength(reached);
    expect(done.toSorted((a, b) => a - b)).toEqual(Array.from({ length: reached }, (_, i) => i));
  });

  it("starts nothing when the budget is already spent", async () => {
    const reached = await runUntil([1, 2, 3], async () => {}, Date.now() - 1);
    expect(reached).toBe(0);
  });

  it("gives up on a provider that answers after the deadline", async () => {
    await expect(before(wait(200), Date.now() + 20)).rejects.toThrow("مهلة");
    await expect(before(Promise.resolve(7), Date.now() + 20)).resolves.toBe(7);
  });
});
