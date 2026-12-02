/**
 * Window controls for the custom titlebar.
 *
 * The Tauri window module read `window.__TAURI_INTERNALS__` while it loads, so
 * it is resolved on first use. A call that cannot reach the runtime resolves to
 * null and does nothing rather than throwing.
 */

type AppWindow = {
  minimize: () => Promise<void>;
  toggleMaximize: () => Promise<void>;
  close: () => Promise<void>;
  isMaximized: () => Promise<boolean>;
};

let pending: Promise<AppWindow | null> | null = null;

function resolve(): Promise<AppWindow | null> {
  if (!pending) {
    pending = import("@tauri-apps/api/window")
      .then((api) => api.getCurrentWindow() as unknown as AppWindow)
      .catch(() => null);
  }
  return pending;
}

export async function minimizeWindow() {
  (await resolve())?.minimize().catch(() => undefined);
}

export async function toggleMaximizeWindow() {
  (await resolve())?.toggleMaximize().catch(() => undefined);
}

export async function closeWindow() {
  (await resolve())?.close().catch(() => undefined);
}
