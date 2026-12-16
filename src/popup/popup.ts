const STORAGE_KEY = 'enabled';

const toggle = document.getElementById('enabled') as HTMLInputElement | null;
const version = document.getElementById('version');

if (version) {
  version.textContent = chrome.runtime.getManifest().version;
}

if (toggle) {
  chrome.storage.sync.get({ [STORAGE_KEY]: true }, (items) => {
    toggle.checked = items[STORAGE_KEY] !== false;
  });

  toggle.addEventListener('change', () => {
    void chrome.storage.sync.set({ [STORAGE_KEY]: toggle.checked });
  });
}
