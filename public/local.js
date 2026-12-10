// One IndexedDB database per account. Local data stays on this browser.
let database;
export async function openLocal(owner) {
  database = await new Promise((resolve, reject) => {
    const r = indexedDB.open("second-brain-" + owner, 1);
    r.onupgradeneeded = () =>
      r.result.createObjectStore("notes", { keyPath: "id" });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
function run(mode, operation) {
  return new Promise((resolve, reject) => {
    const tx = database.transaction("notes", mode);
    const request = operation(tx.objectStore("notes"));
    tx.oncomplete = () => resolve(request?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || Error("Local write aborted"));
  });
}
export const allLocal = () => run("readonly", (s) => s.getAll());
export const putLocal = (n) => run("readwrite", (s) => s.put(n));
export const getLocal = (id) => run("readonly", (s) => s.get(id));
// The read and replacement happen in one IndexedDB transaction, including across tabs.
export function changeLocal(id, fn) {
  return new Promise((resolve, reject) => {
    const tx = database.transaction("notes", "readwrite"),
      store = tx.objectStore("notes");
    let result;
    const r = store.get(id);
    r.onsuccess = () => {
      try {
        result = fn(r.result);
        if (result) store.put(result);
      } catch (e) {
        tx.abort();
        reject(e);
      }
    };
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
  });
}
export async function localSave(input, id, base = null) {
  const title = String(input.title || "").trim(),
    body = String(input.body || ""),
    url = String(input.url || ""),
    collection = String(input.collection || "").trim();
  const tags = [
    ...new Set(
      (Array.isArray(input.tags)
        ? input.tags
        : String(input.tags || "").split(",")
      )
        .map((t) => String(t).trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
  const folder = String(input.folder || "")
    .split("/")
    .map((s) => s.trim())
    .filter(Boolean)
    .join("/");
  if (
    !title ||
    title.length > 200 ||
    body.length > 50000 ||
    url.length > 2000 ||
    (url && !/^https?:\/\//i.test(url)) ||
    tags.length > 20 ||
    tags.some((t) => t.length > 40) ||
    folder.length > 200 ||
    collection.length > 100
  )
    throw Error(
      "Check note fields: title 1–200, body up to 50000, HTTP(S) URL, up to 20 short tags.",
    );
  return changeLocal(id || crypto.randomUUID(), (old) => {
    const conflict =
      base &&
      old &&
      (old.version !== base.version || old.mutation !== base.mutation);
    const previous = conflict ? null : old;
    return {
      ...previous,
      summary: "",
      ai_error: "",
      title: conflict ? title.slice(0, 175) + " [local conflict copy]" : title,
      body,
      url,
      tags,
      folder,
      collection,
      id: previous?.id || crypto.randomUUID(),
      version: previous?.version || 0,
      created: previous?.created || Date.now(),
      updated: Date.now(),
      deleted: 0,
      dirty: true,
      mutation: crypto.randomUUID(),
    };
  });
}
export async function localDelete(note) {
  return changeLocal(note.id, (current) => {
    if (!current) return;
    if (current.version !== note.version || current.mutation !== note.mutation)
      throw Error("Note changed in another tab. Refresh before deleting.");
    return {
      ...current,
      deleted: 1,
      dirty: true,
      mutation: crypto.randomUUID(),
      updated: Date.now(),
    };
  });
}
export function readingStats(text) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(words / 200));
  return {
    words,
    minutes,
    label: `${words} ${words === 1 ? "word" : "words"} · ${minutes} min read`,
  };
}
// Split text into plain and http(s) link segments so notes can show clickable
// URLs without ever putting note text into innerHTML.
export function splitLinks(text) {
  const source = String(text ?? "");
  const parts = [];
  const count = (value, char) => value.split(char).length - 1;
  const pattern = /https?:\/\/[^\s<>"']+/gi;
  let last = 0;
  let match;
  while ((match = pattern.exec(source))) {
    let url = match[0];
    // Trailing punctuation belongs to the sentence, not the link.
    for (;;) {
      const end = url.at(-1);
      if (/[.,;:!?*`\]}]/.test(end)) url = url.slice(0, -1);
      else if (end === ")" && count(url, ")") > count(url, "(")) url = url.slice(0, -1);
      else break;
    }
    if (/^https?:\/\/$/i.test(url)) continue; // nothing after the scheme
    if (match.index > last) parts.push({ text: source.slice(last, match.index) });
    parts.push({ text: url, href: url });
    last = match.index + url.length;
    pattern.lastIndex = last;
  }
  if (last < source.length) parts.push({ text: source.slice(last) });
  return parts.length ? parts : [{ text: source }];
}
// "just now", "5 min ago", "3 h ago", "2 d ago" for the sync indicator.
export function timeAgo(then, now = Date.now()) {
  const seconds = Math.max(0, Math.round((now - then) / 1000));
  if (seconds < 45) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
}
// Basic inline Markdown: **bold**, *italic* and `code`. Returns segments that
// the UI turns into strong/em/code elements (never innerHTML). Stars that
// touch spaces, like "2 * 3 * 4", are left alone.
export function splitFormat(text) {
  const source = String(text ?? "");
  const parts = [];
  const pattern = /\*\*(?=\S)([^*\n]*?\S)\*\*|`([^`\n]+)`|\*(?=\S)([^*\n]*?\S)\*/g;
  let last = 0;
  let match;
  while ((match = pattern.exec(source))) {
    if (match.index > last) parts.push({ text: source.slice(last, match.index) });
    if (match[1] !== undefined) parts.push({ text: match[1], style: "bold" });
    else if (match[2] !== undefined) parts.push({ text: match[2], style: "code" });
    else parts.push({ text: match[3], style: "italic" });
    last = match.index + match[0].length;
  }
  if (last < source.length) parts.push({ text: source.slice(last) });
  return parts.length ? parts : [{ text: source }];
}
// How close a note is to its length limit: "ok", "warn" from 90%, "full" at 100%.
export function charLimit(length, max) {
  const left = Math.max(0, max - length);
  const level = length >= max ? "full" : length >= max * 0.9 ? "warn" : "ok";
  return { left, level };
}
// Folder and tags for a captured page, from the extension's options.
// Falls back to the Inbox folder and no tags, and trims to the note limits.
export function captureMeta(note) {
  const folder =
    String(note?.folder ?? "")
      .split("/")
      .map((part) => part.trim())
      .filter(Boolean)
      .join("/")
      .slice(0, 200) || "Inbox";
  const tags = [
    ...new Set(
      (Array.isArray(note?.tags) ? note.tags : String(note?.tags ?? "").split(","))
        .map((t) => String(t).trim().toLowerCase().slice(0, 40))
        .filter(Boolean),
    ),
  ].slice(0, 20);
  return { folder, tags };
}
// [[Note title]] (or [[Note title|shown text]]) links to another note.
// Returns plain {text} and {wiki, text} segments, like splitLinks.
export function splitWikiLinks(text) {
  const source = String(text ?? "");
  const parts = [];
  const pattern = /\[\[([^[\]\n]{1,200})\]\]/g;
  let last = 0;
  let match;
  while ((match = pattern.exec(source))) {
    const [target, label] = match[1].split("|");
    const wiki = target.trim();
    if (!wiki) continue;
    if (match.index > last) parts.push({ text: source.slice(last, match.index) });
    parts.push({ wiki, text: (label ?? target).trim() || wiki });
    last = match.index + match[0].length;
  }
  if (last < source.length) parts.push({ text: source.slice(last) });
  return parts.length ? parts : [{ text: source }];
}
// Notes that link to `targetTitle` via [[wiki links]], excluding deleted notes
// and `excludeId` (typically the target note itself), sorted by title.
export function findBacklinks(notes, targetTitle, excludeId = null) {
  const wanted = String(targetTitle ?? "").trim().toLowerCase();
  if (!wanted) return [];
  const matches = [];
  for (const n of notes || []) {
    if (!n || n.deleted || (excludeId !== null && n.id === excludeId)) continue;
    const linksHere = splitLinks(n.body).some(
      (part) =>
        !part.href &&
        splitWikiLinks(part.text).some(
          (chunk) => chunk.wiki && chunk.wiki.trim().toLowerCase() === wanted,
        ),
    );
    if (linksHere) matches.push(n);
  }
  return matches.sort((a, b) =>
    String(a.title ?? "").localeCompare(String(b.title ?? "")),
  );
}
// Classify one line of a note for block-level Markdown: "# heading",
// "- bullet", "- [ ] task" / "- [x] done task", "> quote", or plain text.
export function lineKind(line) {
  const text = String(line ?? "");
  let m;
  if ((m = text.match(/^(#{1,3})\s+(\S.*)$/)))
    return { kind: "heading", level: m[1].length, text: m[2] };
  if ((m = text.match(/^\s*[-*]\s+\[([ xX])\]\s+(.*)$/)))
    return { kind: "task", done: m[1] !== " ", text: m[2] };
  if ((m = text.match(/^\s*[-*]\s+(\S.*)$/)))
    return { kind: "bullet", text: m[1] };
  if ((m = text.match(/^>\s?(.*)$/))) return { kind: "quote", text: m[1] };
  return { kind: "text", text };
}
// Replace one tag with another in a tag list. Tags are trimmed, lowercased and
// deduplicated, so renaming onto an existing tag merges the two.
export function renameTag(tags, from, to) {
  const norm = (t) => String(t).trim().toLowerCase().replace(/^#/, "");
  const a = norm(from);
  const b = norm(to);
  const out = [];
  for (const tag of tags || []) {
    const next = norm(tag) === a ? b : norm(tag);
    if (next && !out.includes(next)) out.push(next);
  }
  return out;
}
// Backup reminder: when did the person last export, and should we nudge them?
const BACKUP_KEY = "second-brain-last-backup";
const SNOOZE_KEY = "second-brain-backup-snooze";
function readStamp(key) {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
}
function writeStamp(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch {}
}
export const lastBackupAt = () => readStamp(BACKUP_KEY);
export const backupSnoozedUntil = () => readStamp(SNOOZE_KEY);
export const markBackedUp = (now = Date.now()) => writeStamp(BACKUP_KEY, now);
export const snoozeBackup = (days = 7, now = Date.now()) =>
  writeStamp(SNOOZE_KEY, now + days * 86_400_000);

// Due when there are enough notes to matter and no backup in `days` days
// (or ever), unless the reminder is snoozed. days is null if never backed up.
export function backupDue({
  lastBackup = 0,
  snoozedUntil = 0,
  noteCount = 0,
  now = Date.now(),
  days = 14,
  minNotes = 5,
} = {}) {
  if (noteCount < minNotes || now < snoozedUntil) return { due: false, days: null };
  if (!lastBackup) return { due: true, days: null };
  const ago = Math.floor((now - lastBackup) / 86_400_000);
  return { due: ago >= days, days: ago };
}
// True when the editor holds text that was not saved: anything at all for a
// new note, or any change from the original when editing an existing one.
// Whitespace-only differences, tag order and tag/folder formatting do not count.
export function hasUnsavedChanges(fields, original = null) {
  const text = (v) => String(v ?? "").trim();
  const tags = (v) =>
    (Array.isArray(v) ? v : String(v ?? "").split(","))
      .map((t) => String(t).trim().toLowerCase())
      .filter(Boolean)
      .sort()
      .join(",");
  const folder = (v) =>
    String(v ?? "")
      .split("/")
      .map((part) => part.trim())
      .filter(Boolean)
      .join("/");
  const shape = (f) => ({
    title: text(f?.title),
    body: text(f?.body),
    url: text(f?.url),
    tags: tags(f?.tags),
    folder: folder(f?.folder),
    collection: text(f?.collection),
  });
  const now = shape(fields);
  const before = shape(original);
  return Object.keys(now).some((key) => now[key] !== before[key]);
}
export function filterLocal(notes, q, folder, tag, collection) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return notes
    .filter(
      (n) =>
        !n.deleted &&
        words.every((w) =>
          (n.title + " " + n.body + " " + n.tags.join(" "))
            .toLowerCase()
            .includes(w),
        ) &&
        (!folder || n.folder === folder || n.folder.startsWith(folder + "/")) &&
        (!tag || n.tags.includes(tag)) &&
        (!collection || n.collection === collection),
    )
    .sort((a, b) => b.updated - a.updated);
}
