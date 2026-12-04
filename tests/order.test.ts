import { describe, expect, it } from "vitest";
import { moveItem } from "@/lib/order";

const ids = (xs: { id: number }[]) => xs.map((x) => x.id);
const cards = [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }];

describe("moveItem", () => {
  it("moves an item earlier", () => {
    expect(ids(moveItem(cards, 3, 1))).toEqual([3, 1, 2, 4]);
  });

  it("moves an item later", () => {
    expect(ids(moveItem(cards, 1, 3))).toEqual([2, 3, 1, 4]);
  });

  it("returns the same order when dropped on itself or on an unknown card", () => {
    expect(moveItem(cards, 2, 2)).toBe(cards);
    expect(moveItem(cards, 2, 99)).toBe(cards);
    expect(moveItem(cards, 99, 2)).toBe(cards);
  });

  it("does not mutate the input", () => {
    const copy = cards.map((c) => ({ ...c }));
    moveItem(cards, 4, 1);
    expect(cards).toEqual(copy);
  });
});
