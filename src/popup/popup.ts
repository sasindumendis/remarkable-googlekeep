const STORAGE_KEY = 'enabled';

const toggle = document.getElementById('enabled') as HTMLInputElement | null;
const version = document.getElementById('version');

if (version) {
  version.textContent = chrome.runtime.getManifest().version;
}

if (toggle) {
  try {
    chrome.storage.sync.get({ [STORAGE_KEY]: true }, (items) => {
      if (chrome.runtime?.lastError || !items) {
        toggle.checked = true;
        return;
      }
      toggle.checked = items[STORAGE_KEY] !== false;
    });
  } catch {
    toggle.checked = true;
  }

  toggle.addEventListener('change', () => {
    try {
      chrome.storage.sync.set({ [STORAGE_KEY]: toggle.checked }, () => {
        void chrome.runtime?.lastError;
      });
    } catch {
      // Storage unavailable; nothing else to update.
    }
  });
}
