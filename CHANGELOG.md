# Changelog

## Unreleased

### Added
- Bidirectional `[[wiki link]]` backlinks on note cards (`Linked from` chips).
- `p` keyboard shortcut to pin or unpin the currently highlighted note card.
- Visual styles for pinned note cards, badges, and keyboard-focused note outlines.

### Fixed
- Removed a stale duplicate `beforeunload` handler in favour of `hasUnsavedChanges`.

## 1.2.0 - 2026-11-30

### Added
- Extension: Test connection button on the options page.
- Keyboard shortcuts help panel (press `?` or use More tools).
- Folder and collection suggestions in the filters and the editor.
- Extra security headers (Permissions-Policy, Cross-Origin-Opener-Policy) and
  correct MIME types for svg, png, ico, webmanifest and txt files.
- Tests for response headers and for the extension package.

### Fixed
- The editor counters no longer run together ("characters0 words").

## 1.1.0 - 2026-11-29

### Added
- Extension icons, an Alt+Shift+S capture shortcut and success/error badges.
- "More tools" disclosure that keeps the toolbar short.
- Active-filter banner with a one-click Clear filters.

### Fixed
- The extension error badge no longer stays after a later successful capture.

## 1.0.0

- Offline-first notes with accounts, full-text and semantic search, sync with
  conflict handling, sharing, weekly digest and the Chrome capture extension.