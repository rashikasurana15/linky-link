"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { NEW_LINK, type Link, type Settings } from "@/lib/links";
import { Cover } from "../cover";
import { CloseIcon, PlusIcon } from "../icons";
import { deleteLink, logout, saveLink, saveSettings } from "./actions";
import { shrinkImage } from "./shrink-image";
import { useSave } from "./use-save";

export function AdminPanel({ links, settings }: { links: Link[]; settings: Settings }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState<Link | "new" | null>(null);

  useEffect(() => {
    if (editing && !dialog.current?.open) dialog.current?.showModal();
    if (!editing && dialog.current?.open) dialog.current.close();
  }, [editing]);

  return (
    <main className="admin">
      <header className="admin-header">
        <h1>Your links</h1>
        <nav>
          <a href="/" target="_blank">
            View user page
          </a>
          <button className="text-button" type="button" onClick={() => logout()}>
            Log out
          </button>
        </nav>
      </header>

      <button className="button primary add" type="button" onClick={() => setEditing("new")}>
        <PlusIcon /> Add link
      </button>

      {!settings.instagram && (
        <p className="notice">
          The first page is off, so visitors go straight to the guides. Add your Instagram account under{" "}
          <a href="#settings-title">User page</a> to turn it on.
        </p>
      )}

      {links.length === 0 ? (
        <p className="empty">No links yet. Each one you add appears on the user page, newest first.</p>
      ) : (
        <ul className="rows">
          {links.map((link) => (
            <Row key={link.id} link={link} onEdit={() => setEditing(link)} />
          ))}
        </ul>
      )}

      <SettingsForm settings={settings} />

      <dialog
        ref={dialog}
        className="sheet"
        aria-labelledby="link-form-title"
        onClose={() => setEditing(null)}
      >
        {editing && (
          <LinkForm link={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
        )}
      </dialog>
    </main>
  );
}

function Row({ link, onEdit }: { link: Link; onEdit: () => void }) {
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/go/${link.id}`);
      setNote("Copied");
    } catch {
      setNote("Couldn't copy");
    }
    setTimeout(() => setNote(""), 2000);
  }

  function remove() {
    if (!window.confirm(`Delete “${link.title}”? It will disappear from the user page.`)) return;
    startTransition(async () => {
      try {
        setNote((await deleteLink(link.id)) ?? "");
      } catch {
        setNote("Couldn't delete. Try again.");
      }
    });
  }

  return (
    <li>
      <Cover link={link} />
      <div className="link-text">
        <strong>{link.title}</strong>
        <a href={link.url} target="_blank" rel="noopener">
          {link.url}
        </a>
      </div>
      <div className="row-actions">
        <button className="text-button" type="button" onClick={copy} aria-label={`Copy share link for ${link.title}`}>
          Copy share link
        </button>
        <button className="text-button" type="button" onClick={onEdit} aria-label={`Edit ${link.title}`}>
          Edit
        </button>
        <button
          className="text-button danger"
          type="button"
          onClick={remove}
          disabled={pending}
          aria-label={`Delete ${link.title}`}
        >
          {pending ? "Deleting…" : "Delete"}
        </button>
        <span role="status">{note}</span>
      </div>
    </li>
  );
}

function LinkForm({ link, onClose }: { link: Link | null; onClose: () => void }) {
  const [cover, setCover] = useState<{ file: File; wide: boolean; preview: string } | null>(null);
  const [removed, setRemoved] = useState(false);
  const [coverError, setCoverError] = useState("");
  const { pending, error, onSubmit } = useSave((data) => {
    if (cover) data.set("cover", cover.file);
    if (cover?.wide) data.set("wide", "1");
    return saveLink(data);
  }, onClose);
  const values = { ...NEW_LINK, title: "", url: "", ...link };
  const preview = cover?.preview ?? (values.cover && !removed ? `/cover/${values.cover}` : "");

  useEffect(() => () => void (cover && URL.revokeObjectURL(cover.preview)), [cover]);

  async function pick(event: React.ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0];
    event.target.value = "";
    if (!chosen) return;
    try {
      const { file, wide } = await shrinkImage(chosen);
      setCover({ file, wide, preview: URL.createObjectURL(file) });
      setCoverError("");
    } catch {
      setCoverError("That image couldn't be opened. Use a JPG, PNG or WebP picture.");
    }
  }

  return (
    <form className="form sheet-body" onSubmit={onSubmit}>
      <button className="icon-button" type="button" aria-label="Close" onClick={onClose}>
        <CloseIcon />
      </button>
      <h2 id="link-form-title">{link ? "Edit link" : "Add link"}</h2>
      <input type="hidden" name="id" value={link?.id ?? ""} />
      {removed && !cover && <input type="hidden" name="removeCover" value="1" />}
      <label>
        Title
        <input name="title" defaultValue={values.title} maxLength={120} required autoFocus />
      </label>
      <label>
        Link
        <input name="url" defaultValue={values.url} inputMode="url" placeholder="https://" autoCapitalize="none" required />
      </label>
      <label>
        Short description
        <textarea name="description" defaultValue={values.description} maxLength={200} rows={2} />
      </label>
      <div className="cover-field">
        <span className="cover-preview">{preview ? <img src={preview} alt="Cover preview" /> : "No cover"}</span>
        <div>
          <label className="file-button">
            {preview ? "Change cover image" : "Add cover image"}
            <input type="file" accept="image/*" onChange={pick} />
          </label>
          {preview && (
            <button
              className="text-button danger"
              type="button"
              onClick={() => {
                setCover(null);
                setRemoved(true);
              }}
            >
              Remove
            </button>
          )}
          <p className="hint">Without one, a plain page is shown.</p>
        </div>
      </div>
      {coverError && (
        <p className="error" role="alert">
          {coverError}
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="button primary" disabled={pending}>
        {pending ? "Saving…" : link ? "Save changes" : "Add link"}
      </button>
    </form>
  );
}

function SettingsForm({ settings }: { settings: Settings }) {
  const [saved, setSaved] = useState(false);
  const { pending, error, onSubmit } = useSave(saveSettings, () => setSaved(true));
  return (
    <section className="settings" aria-labelledby="settings-title">
      <h2 id="settings-title">User page</h2>
      <form className="form" onSubmit={onSubmit} onChange={() => setSaved(false)}>
        <label>
          Name
          <input name="name" defaultValue={settings.name} maxLength={40} required />
        </label>
        <label>
          Headline
          <textarea
            name="headline"
            defaultValue={settings.headline}
            maxLength={100}
            rows={2}
            required
            aria-describedby="stars-hint"
          />
        </label>
        <p className="hint" id="stars-hint">
          Put *stars* around a word to make it stand out.
        </p>
        <label>
          Intro
          <textarea name="intro" defaultValue={settings.intro} maxLength={200} rows={4} aria-describedby="stars-hint" />
        </label>
        <label>
          Your Instagram account
          <input
            name="instagram"
            defaultValue={settings.instagram}
            placeholder="@yourname"
            autoCapitalize="none"
            autoCorrect="off"
            aria-describedby="instagram-hint"
          />
        </label>
        <p className="hint" id="instagram-hint">
          The first page asks people to follow this account. Leave it empty to skip that page.
        </p>
        <label>
          Book a call link
          <input
            name="call"
            defaultValue={settings.call}
            inputMode="url"
            placeholder="https://"
            autoCapitalize="none"
            autoCorrect="off"
            aria-describedby="call-hint"
          />
        </label>
        <p className="hint" id="call-hint">
          Leave it empty to hide “Book a call”.
        </p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="button outline" disabled={pending}>
          {pending ? "Saving…" : saved ? "Saved" : "Save"}
        </button>
      </form>
    </section>
  );
}
