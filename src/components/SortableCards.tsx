"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { AccountCard as Card, WindowHours } from "@/lib/dashboard";
import { moveItem } from "@/lib/order";
import { AccountCardView } from "./AccountCard";

/** Dashboard card grid. Cards are reordered by dragging their handle onto another card, and the order is saved. */
export function SortableCards({ cards, windowHours }: { cards: Card[]; windowHours: WindowHours }) {
  const router = useRouter();
  const [items, setItems] = useState(cards);
  const [dragId, setDragId] = useState<number | null>(null);
  const [overId, setOverId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Take the server's order after each refresh.
  useEffect(() => setItems(cards), [cards]);

  async function drop(targetId: number) {
    if (dragId === null || dragId === targetId) return;
    const previous = items;
    const next = moveItem(items, dragId, targetId);
    setItems(next);
    setDragId(null);
    setOverId(null);
    setError(null);
    const res = await fetch("/api/accounts/order", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ids: next.map((c) => c.id) }),
    });
    if (!res.ok) {
      setItems(previous);
      setError("Could not save the new order. Try again.");
    }
    router.refresh();
  }

  return (
    <>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <section aria-label="Accounts" className="grid auto-rows-fr gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((card) => (
          <div
            key={card.id}
            onDragOver={(e) => {
              if (dragId === null) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              setOverId(card.id);
            }}
            onDragLeave={() => setOverId((id) => (id === card.id ? null : id))}
            onDrop={(e) => {
              e.preventDefault();
              drop(card.id);
            }}
            className={[
              "flex flex-col rounded-xl transition",
              dragId === card.id ? "opacity-50" : "",
              overId === card.id && dragId !== null && dragId !== card.id ? "ring-2 ring-sky-500" : "",
            ].join(" ")}
          >
            <AccountCardView
              card={card}
              windowHours={windowHours}
              dragHandle={{
                onDragStart: (e) => {
                  setDragId(card.id);
                  e.dataTransfer.effectAllowed = "move";
                  // Some browsers need data set before a drag starts.
                  e.dataTransfer.setData("text/plain", String(card.id));
                  const article = e.currentTarget.closest("article");
                  if (article) e.dataTransfer.setDragImage(article, 24, 24);
                },
                onDragEnd: () => {
                  setDragId(null);
                  setOverId(null);
                },
              }}
            />
          </div>
        ))}
      </section>
    </>
  );
}
