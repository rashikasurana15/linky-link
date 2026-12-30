"use client";

import { useState, useTransition } from "react";

/** Submits a form without React's automatic reset, so typed values survive an error. */
export function useSave(action: (data: FormData) => Promise<string | null>, onSaved?: () => void) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      let message: string | null;
      try {
        message = await action(data);
      } catch {
        message = "Couldn't reach the server. Check your connection and try again.";
      }
      setError(message);
      if (!message) onSaved?.();
    });
  }

  return { pending, error, onSubmit };
}
