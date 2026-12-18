import { PreviewManager } from './preview';

const STORAGE_KEY = 'enabled';
const SCAN_DELAY_MS = 60;

let manager: PreviewManager | null = null;
let observer: MutationObserver | null = null;
let scanTimer: number | undefined;
let scanning = false;
let enabled = false;

function loadEnabled(): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      chrome.storage.sync.get({ [STORAGE_KEY]: true }, (items) => {
        if (chrome.runtime?.lastError || !items) {
          resolve(true);
          return;
        }
        resolve(items[STORAGE_KEY] !== false);
      });
    } catch {
      resolve(true);
    }
  });
}

function scanNow(): void {
  if (scanTimer !== undefined) {
    window.clearTimeout(scanTimer);
    scanTimer = undefined;
  }
  if (!enabled || scanning || !manager) return;

  scanning = true;
  try {
    manager.scan();
  } finally {
    // Discard the mutation records produced by our own preview updates.
    observer?.takeRecords();
    scanning = false;
  }
}

function scheduleScan(): void {
  if (scanTimer !== undefined) return;
  scanTimer = window.setTimeout(() => {
    scanTimer = undefined;
    scanNow();
  }, SCAN_DELAY_MS);
}

function setEnabled(next: boolean): void {
  enabled = next;

  if (!next) {
    manager?.destroy();
    observer?.takeRecords();
    return;
  }

  scanNow();
}

function start(): void {
  manager = new PreviewManager();

  observer = new MutationObserver(() => {
    if (!scanning) scheduleScan();
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    // Only react to Keep's own structural changes, never to our preview
    // attributes (data-remarkable-*, hidden, class).
    attributeFilter: ['contenteditable', 'role', 'aria-label'],
  });

  // Focus changes switch a note between edit mode and preview mode.
  document.addEventListener('focusin', scheduleScan, true);
  document.addEventListener('focusout', scheduleScan, true);
  window.addEventListener('hashchange', scheduleScan);
  window.addEventListener('popstate', scheduleScan);
  document.addEventListener('visibilitychange', scheduleScan);

  void loadEnabled().then((initial) => {
    setEnabled(initial);
  });

  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'sync' || !(STORAGE_KEY in changes)) return;
      setEnabled(changes[STORAGE_KEY]?.newValue !== false);
    });
  } catch {
    // Storage API unavailable (e.g. during tests); defaults are fine.
  }
}

if (typeof chrome !== 'undefined' && chrome.runtime?.id) {
  start();
}
