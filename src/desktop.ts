import { Platform } from 'obsidian';
import { readScene, type Scene, type Settings } from './settings';
import { ScreensaverError, type Snapshot } from './render';

export interface DisplayConfig { scene: Scene; fps: Settings['fps']; phase: number }

// Only the Electron surface supplied by the desktop host. Nothing is imported
// by display.ts, which runs in a sandbox without Node or vault access.
interface Rect { x: number; y: number; width: number; height: number }
interface Image {
  getScaleFactors(): number[];
  getSize(factor: number): { width: number; height: number };
  toBitmap(options: { scaleFactor: number }): Uint8Array;
}
interface NativeWindow {
  webContents: { capturePage(): Promise<Image> };
  isFullScreen(): boolean;
  setFullScreen(value: boolean): void;
  isDestroyed(): boolean;
  isFocused(): boolean;
  setBounds(rect: Rect): void;
  getTitle(): string;
  showInactive(): void;
  show(): void;
  destroy(): void;
  loadURL(url: string): Promise<void>;
  once(event: string, callback: () => void): void;
  removeListener(event: string, callback: () => void): void;
}
interface Remote {
  getCurrentWindow(): NativeWindow;
  BrowserWindow: new (options: object) => NativeWindow;
  screen: { getAllDisplays(): { bounds: Rect }[] };
  powerMonitor: { getSystemIdleState(seconds: number): 'active' | 'idle' | 'locked' | 'unknown' };
}

export function desktop(win: Window): Remote | undefined {
  const host = win as Window & { require?(name: 'electron'): { remote?: Remote } };
  return host.require?.('electron')?.remote;
}

export async function capture(win: Window): Promise<Snapshot> {
  const host = desktop(win)?.getCurrentWindow();
  if (!host) throw new Error('请使用 Obsidian 桌面版截取窗口。');
  const page = await host.webContents.capturePage();
  const scaleFactor = Math.max(...page.getScaleFactors());
  const { width, height } = page.getSize(scaleFactor);
  const pixels = page.toBitmap({ scaleFactor });
  if (!width || !height || pixels.length !== 4 * width * height) throw new Error('窗口截图异常，请恢复窗口后重试。');
  return { width, height, pixels };
}

export async function fullscreen(win: Window, signal: AbortSignal, wake: () => void) {
  const host = desktop(win)?.getCurrentWindow();
  if (!host?.isFocused()) throw new ScreensaverError('请切换到要全屏播放的 Obsidian 窗口后重试。');
  if (host.isFullScreen()) return;
  // On macOS entering a Space is asynchronous. Capture only after the resize,
  // and relinquish just the fullscreen state this activation acquired.
  await new Promise<void>((resolve, reject) => {
    const done = () => {
      window.clearTimeout(timeout);
      if (!host.isDestroyed()) host.removeListener('enter-full-screen', done);
      resolve();
    };
    const timeout = window.setTimeout(() => {
      if (!host.isDestroyed() && host.isFullScreen()) done();
      else reject(new ScreensaverError('切换全屏超时，请重试。'));
    }, 1800);
    signal.addEventListener('abort', () => {
      done();
      if (!host.isDestroyed()) {
        host.removeListener('leave-full-screen', wake);
        host.setFullScreen(false);
      }
    }, { once: true });
    host.once('enter-full-screen', done);
    host.once('leave-full-screen', wake);
    host.setFullScreen(true);
  });
}

export async function coverDisplays(settings: Settings, signal: AbortSignal, wake: () => void,
  trigger: Settings['trigger'], foreground?: Window) {
  const remote = desktop(window);
  if (!remote?.BrowserWindow || !remote.screen) throw new ScreensaverError('多屏播放不可用，请改用窗口模式。');
  const displays = remote.screen.getAllDisplays();
  if (!displays.length) throw new ScreensaverError('未检测到显示器。请检查连接后重试。');
  const children: NativeWindow[] = [];
  signal.addEventListener('abort', () => {
    for (const child of children) {
      if (!child.isDestroyed()) child.destroy();
    }
  }, { once: true });
  const html = `<!doctype html><meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
    <style>body{margin:0;background:black;cursor:none;overflow:hidden}canvas{display:block;width:100vw;height:100vh;animation:appear .8s ease-out}@keyframes appear{from{opacity:0}}</style>
    <canvas aria-label="黑洞屏保，按 Esc 或移动鼠标退出"></canvas><script>${__DISPLAY_SCRIPT__}</script>`;
  const url = 'data:text/html;charset=utf-8,' + encodeURIComponent(html);
  const scene = readScene({ ...settings, background: 'space' });
  await Promise.all(displays.map(async ({ bounds }, index) => {
    const child = new remote.BrowserWindow({
      ...bounds,
      // Older Linux Electron shrinks both axes for an exact display-sized window.
      // Leave one axis short until setBounds applies the final rectangle below.
      width: Platform.isLinux ? bounds.width - 1 : bounds.width,
      frame: false, show: false, skipTaskbar: true, alwaysOnTop: true,
      backgroundColor: '#000000', hasShadow: false, resizable: false, fullscreenable: false,
      webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true },
    });
    children.push(child);
    const config: DisplayConfig = { scene, fps: settings.fps, phase: index * 7.3 };
    await child.loadURL(url + '#' + encodeURIComponent(JSON.stringify(config)));
    if (signal.aborted) return;
    if (child.getTitle() !== 'Event Horizon Screensaver') throw new ScreensaverError('无法在所有显示器上启动屏保，请重试。');
    child.once('closed', wake);
  }));
  if (signal.aborted) return;
  // Loading a window can take long enough for the user to resume working in
  // another app. Only an automatic activation depends on continued inactivity.
  if (trigger === 'idle' && !foreground?.document.hasFocus()) return wake();
  if (trigger === 'system' && remote.powerMonitor.getSystemIdleState(Math.max(15, Math.ceil(settings.delay))) !== 'idle') {
    return wake();
  }
  // Some window managers shrink unshown windows to the work area by a pixel.
  // Apply the display's DIP rectangle after mapping, including negative origins.
  for (let i = children.length - 1; i >= 0; i--) {
    if (i) children[i].showInactive();
    else children[i].show();
    children[i].setBounds(displays[i].bounds);
  }
  children[0].once('blur', wake);
}
