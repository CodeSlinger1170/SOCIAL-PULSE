/** Returns a copy of `items` with the item matching `fromId` moved to the position of `toId`. */
export function moveItem<T extends { id: number }>(items: T[], fromId: number, toId: number): T[] {
  const from = items.findIndex((i) => i.id === fromId);
  const to = items.findIndex((i) => i.id === toId);
  if (from === -1 || to === -1 || from === to) return items;
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}
