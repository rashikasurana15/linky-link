"use client";

import { login } from "./actions";
import { useSave } from "./use-save";

export function LoginForm() {
  const { pending, error, onSubmit } = useSave(login);
  return (
    <form className="form" onSubmit={onSubmit}>
      <label>
        Password
        <input name="password" type="password" autoComplete="current-password" required autoFocus />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="button primary" disabled={pending}>
        {pending ? "Logging in…" : "Log in"}
      </button>
    </form>
  );
}
