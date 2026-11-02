"use client";

import { company } from "@/data/company";
import type { Messages } from "@/i18n/messages";
import type { FormEvent } from "react";

export function ContactForm({ messages }: { messages: Messages }) {
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "");
    const email = String(data.get("email") ?? "");
    const subject = String(data.get("subject") ?? "");
    const message = String(data.get("message") ?? "");
    const body = `${name} <${email}>\n\n${message}`;
    window.location.href = `mailto:${company.contact.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <form className="grid gap-4" onSubmit={onSubmit}>
      <label className="grid gap-1.5 text-sm">
        <span className="text-muted">{messages.contact.name}</span>
        <input
          required
          name="name"
          className="h-11 rounded-xl border border-line bg-surface px-3 text-foreground outline-none focus:border-cyan"
        />
      </label>
      <label className="grid gap-1.5 text-sm">
        <span className="text-muted">{messages.contact.emailField}</span>
        <input
          required
          type="email"
          name="email"
          className="h-11 rounded-xl border border-line bg-surface px-3 text-foreground outline-none focus:border-cyan"
        />
      </label>
      <label className="grid gap-1.5 text-sm">
        <span className="text-muted">{messages.contact.subject}</span>
        <input
          required
          name="subject"
          className="h-11 rounded-xl border border-line bg-surface px-3 text-foreground outline-none focus:border-cyan"
        />
      </label>
      <label className="grid gap-1.5 text-sm">
        <span className="text-muted">{messages.contact.message}</span>
        <textarea
          required
          name="message"
          rows={5}
          className="rounded-xl border border-line bg-surface px-3 py-2 text-foreground outline-none focus:border-cyan"
        />
      </label>
      <button
        type="submit"
        className="inline-flex h-11 items-center justify-center rounded-full bg-cyan px-5 text-sm font-medium text-white transition hover:brightness-110"
      >
        {messages.contact.send}
      </button>
    </form>
  );
}
