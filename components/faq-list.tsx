"use client";

import { useState } from "react";

const items = [
  {
    "question": "When will eggs be available?",
    "answer": "First eggs are expected in March 2027. Joining the list does not reserve eggs or guarantee that a dozen will be available."
  },
  {
    "question": "How much are the eggs? Is delivery free?",
    "answer": "Eggs are $12 per dozen. Delivery is free in Ponte Vedra Beach. The minimum order is 2 dozen ($24)."
  },
  {
    "question": "Where do you deliver?",
    "answer": "First deliveries are only in Ponte Vedra Beach, Mondays and Wednesdays. We may expand later."
  },
  {
    "question": "Does it cost anything to join?",
    "answer": "No. The early access list is free. No payment is required, and nothing is charged."
  },
  {
    "question": "What happens after I join?",
    "answer": "We'll be in touch when deliveries are ready to begin. Joining does not place an order and does not hold eggs."
  },
  {
    "question": "Can I share a phone number, address, or delivery day?",
    "answer": "Yes. Phone, address, a preferred day, and weekly or one-time are optional. Dozens are required, and the minimum is 2. None of these book a route."
  },
  {
    "question": "What if my ZIP is outside Ponte Vedra Beach?",
    "answer": "You can still sign up. We'll alert you when we serve your area."
  }
];

export function FaqList() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className="divide-y divide-beige border-y border-beige">
      {items.map((item, index) => {
        const expanded = open === index;
        const panelId = `faq-panel-${index}`;
        const buttonId = `faq-button-${index}`;
        return (
          <div key={item.question}>
            <h3>
              <button
                id={buttonId}
                type="button"
                className="flex min-h-14 w-full items-center justify-between gap-4 py-5 text-left"
                aria-expanded={expanded}
                aria-controls={panelId}
                onClick={() => setOpen(expanded ? null : index)}
              >
                <span className="font-serif text-2xl text-forest md:text-3xl">{item.question}</span>
                <span aria-hidden className="text-2xl text-gold">
                  {expanded ? "–" : "+"}
                </span>
              </button>
            </h3>
            <div id={panelId} role="region" aria-labelledby={buttonId} hidden={!expanded}>
              <p className="max-w-2xl pb-6 text-base leading-relaxed text-ink/80">{item.answer}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
