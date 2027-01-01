const TEXT_FIELDS =
  'textarea, [contenteditable]:not([contenteditable="false"]), input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="submit"], [type="color"], [type="file"])';

/// The browser's own right-click menu ("Back", "Save as", "Print") has no place
/// in an app. It stays where it copies and pastes: in text fields and over
/// selected text. Menus of the app itself open as before.
export function hideBrowserMenu(target: Document = document) {
  target.addEventListener("contextmenu", (event) => {
    const at = event.target;
    if (at instanceof Element && at.closest(TEXT_FIELDS)) return;
    const selection = target.getSelection();
    if (
      selection &&
      !selection.isCollapsed &&
      at instanceof Node &&
      selection.containsNode(at, true)
    )
      return;
    event.preventDefault();
  });
}
