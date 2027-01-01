"use client";

import { put } from "@vercel/blob/client";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  FILE_ENDINGS,
  FILE_PROBLEM,
  fileType,
  LINK_PROBLEM,
  MAX_FILE_BYTES,
  NEW_LINK,
  NOTHING_ADDED,
  parseUrl,
  type Frame,
  type Link,
  type Settings,
} from "@/lib/links";
import { Cover } from "../cover";
import { CloseIcon, PlusIcon } from "../icons";
import { deleteLink, saveLink, saveSettings, startUpload } from "./actions";
import { PanelHeader } from "./panel-header";
import { PhotoEditor, WHOLE_PHOTO } from "./photo-editor";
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
    <main className="panel">
      <PanelHeader current="links" />

      <button className="button primary add" type="button" onClick={() => setEditing("new")}>
        <PlusIcon /> Add link
      </button>

      {!settings.instagram && (
        <p className="notice">
          The first page is off, so visitors go straight to the guides. Add your Instagram account under
          Page settings below to turn it on.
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
        {link.url && (
          <a href={link.url} target="_blank" rel="noopener">
            {link.url}
          </a>
        )}
        {link.file && (
          <a href={link.file.url} target="_blank" rel="noopener">
            {link.file.name}
          </a>
        )}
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
  const values = { ...NEW_LINK, title: "", ...link };
  const [file, setFile] = useState<File | null>(null);
  const [fileRemoved, setFileRemoved] = useState(false);
  const [fileError, setFileError] = useState("");
  const [percent, setPercent] = useState<number | null>(null);
  /** Kept, so that trying again after an error doesn't send the document twice. */
  const uploaded = useRef<{ file: File; url: string } | null>(null);
  const upload = useRef<AbortController>(null);
  const currentFile = file ?? (fileRemoved ? null : values.file);
  const [cover, setCover] = useState<{ file: File; preview: string } | null>(null);
  const [frame, setFrame] = useState<Frame>({ zoom: values.zoom, x: values.x, y: values.y });
  const [removed, setRemoved] = useState(false);
  const [coverError, setCoverError] = useState("");
  const { pending, error, onSubmit } = useSave(async (data) => {
    const url = String(data.get("url")).trim();
    if (url && !parseUrl(url)) return LINK_PROBLEM;
    if (!url && !currentFile) return NOTHING_ADDED;
    if (cover) data.set("cover", cover.file);
    if (file) {
      const problem = await send(file);
      if (problem) return problem;
      data.set("file", uploaded.current!.url);
    }
    return saveLink(data);
  }, onClose);
  const preview = cover?.preview ?? (values.cover && !removed ? `/cover/${values.cover}` : "");

  // Closing the form stops an upload, so nothing is saved after that.
  useEffect(() => () => upload.current?.abort(), []);

  useEffect(() => () => void (cover && URL.revokeObjectURL(cover.preview)), [cover]);

  async function send(document: File): Promise<string | null> {
    if (uploaded.current?.file === document) return null;
    const permission = await startUpload(document.name, document.size);
    if (typeof permission === "string") return permission;
    const stop = (upload.current = new AbortController());
    // Without this, "put" silently tries again for an hour. A slow phone connection sends about 50 bytes each millisecond.
    const timer = setTimeout(() => stop.abort(), 60_000 + document.size / 50);
    try {
      setPercent(0);
      const { url } = await put(permission.path, document, {
        access: "public",
        token: permission.token,
        abortSignal: stop.signal,
        contentType: fileType(document.name)!.type,
        onUploadProgress: ({ percentage }) => setPercent(Math.floor(percentage)),
      });
      uploaded.current = { file: document, url };
      return null;
    } catch {
      return "The document couldn't be uploaded. Check your connection and try again.";
    } finally {
      clearTimeout(timer);
      setPercent(null);
    }
  }

  function pickFile(event: React.ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0];
    event.target.value = "";
    if (!chosen) return;
    const fits = fileType(chosen.name) && chosen.size > 0 && chosen.size <= MAX_FILE_BYTES;
    setFileError(fits ? "" : FILE_PROBLEM);
    if (fits) setFile(chosen);
  }

  async function pick(event: React.ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0];
    event.target.value = "";
    if (!chosen) return;
    try {
      const file = await shrinkImage(chosen);
      setCover({ file, preview: URL.createObjectURL(file) });
      setFrame(WHOLE_PHOTO);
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
      {fileRemoved && !file && <input type="hidden" name="removeFile" value="1" />}
      <label>
        Head title
        <input name="title" defaultValue={values.title} maxLength={120} required autoFocus />
      </label>
      <label>
        <span>
          Sub head title <small>(optional)</small>
        </span>
        <input name="subtitle" defaultValue={values.subtitle} maxLength={120} />
      </label>
      <label>
        <span>
          Description <small>(optional)</small>
        </span>
        <textarea name="description" defaultValue={values.description} maxLength={300} rows={3} />
      </label>
      <fieldset className="opens">
        <legend>What opens</legend>
        <p className="hint">Add a link, a document, or both. At least one is needed.</p>
        <label>
          Link
          <input name="url" defaultValue={values.url} inputMode="url" placeholder="https://" autoCapitalize="none" />
        </label>
        <div className="file-field">
          <strong>Document</strong>
          {currentFile ? (
            <p className="file-name">
              {currentFile.name} <span>{fileSize(currentFile.size)}</span>
            </p>
          ) : (
            <p className="hint">One PDF, Word, PowerPoint or Excel file, up to 25 MB.</p>
          )}
          <label className="file-button">
            {currentFile ? "Change document" : "Add document"}
            <input type="file" accept={FILE_ENDINGS.join()} onChange={pickFile} />
          </label>
          {currentFile && (
            <button
              className="text-button danger"
              type="button"
              aria-label="Remove document"
              onClick={() => {
                setFile(null);
                setFileRemoved(true);
              }}
            >
              Remove
            </button>
          )}
          {fileError && (
            <p className="error" role="alert">
              {fileError}
            </p>
          )}
        </div>
      </fieldset>
      {preview && <PhotoEditor key={preview} src={preview} frame={frame} onChange={setFrame} />}
      <div className={preview ? "cover-field chosen" : "cover-field"}>
        {!preview && <Cover link={NEW_LINK} />}
        <div>
          <label className="file-button">
            {preview ? "Change photo" : "Add photo"}
            <input type="file" accept="image/*" onChange={pick} />
          </label>
          {preview && (
            <button
              className="text-button danger"
              type="button"
              aria-label="Remove photo"
              onClick={() => {
                setCover(null);
                setRemoved(true);
              }}
            >
              Remove
            </button>
          )}
          {!preview && <p className="hint">Optional. Without one, a plain white page is shown.</p>}
        </div>
      </div>
      {preview && (
        <fieldset className="size">
          <legend>Photo size on phones</legend>
          <label>
            <input type="radio" name="size" value="small" defaultChecked={!values.large} />
            Small
          </label>
          <label>
            <input type="radio" name="size" value="large" defaultChecked={values.large} />
            Large
          </label>
        </fieldset>
      )}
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
        {percent !== null ? `Uploading ${percent}%` : pending ? "Saving…" : link ? "Save changes" : "Add link"}
      </button>
    </form>
  );
}

const fileSize = (bytes: number) =>
  bytes < 1_000_000 ? `${Math.ceil(bytes / 1000)} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`;

function SettingsForm({ settings }: { settings: Settings }) {
  const [saved, setSaved] = useState(false);
  const { pending, error, onSubmit } = useSave(saveSettings, () => setSaved(true));
  return (
    <details className="settings">
      <summary>Page settings</summary>
      <form className="form" onSubmit={onSubmit} onChange={() => setSaved(false)}>
        <label>
          Name
          <input name="name" defaultValue={settings.name} maxLength={40} required />
        </label>
        <label>
          Page headline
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
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="button outline" disabled={pending}>
          {pending ? "Saving…" : saved ? "Saved" : "Save"}
        </button>
      </form>
    </details>
  );
}
