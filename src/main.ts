import { Notice, Plugin, type App } from 'obsidian';
import { capture, coverDisplays, desktop, fullscreen } from './desktop';
import { animate, type Snapshot } from './render';
import { DEFAULTS, readSettings, type Settings } from './settings';
import { HorizonTab } from './settings-tab';

interface Session {
  controller: AbortController;
  scope: Settings['scope'];
  trigger: Settings['trigger'];
  views: { canvas: HTMLCanvasElement; animation: ReturnType<typeof animate> }[];
  closing?: number;
}

export default class HorizonPlugin extends Plugin {
  settings = DEFAULTS;
  private windows = new Map<Window, AbortController>();
  private session?: Session;
  private timer?: number;
  private deadline = 0;
  private disposed = false;
  private systemArmed = true;

  async onload() {
    this.settings = readSettings(await this.loadData());
    this.addCommand({ id: 'start', name: '启动黑洞屏保', callback: () => this.preview() });
    this.addCommand({ id: 'fullscreen', name: '全屏播放黑洞', callback: () => this.preview('screen') });
    this.addCommand({ id: 'all-displays', name: '在所有显示器上播放星空', callback: () => this.preview('all') });
    this.addSettingTab(new HorizonTab(this));
    this.app.workspace.onLayoutReady(() => {
      if (this.disposed) return;
      this.watch(window);
      this.app.workspace.iterateAllLeaves(leaf => this.watch(leaf.getContainer().win));
      this.registerEvent(this.app.workspace.on('window-open', (_, win) => {
        this.finish();
        this.watch(win);
        this.schedule();
      }));
      this.registerEvent(this.app.workspace.on('window-close', (_, win) => {
        this.windows.get(win)?.abort();
        this.windows.delete(win);
        this.finish();
        this.schedule();
      }));
      this.schedule();
    });
  }

  onunload() {
    this.disposed = true;
    window.clearTimeout(this.timer);
    this.finish();
    for (const controller of this.windows.values()) controller.abort();
    this.windows.clear();
  }

  async update(patch: Partial<Settings>) {
    this.settings = { ...this.settings, ...patch };
    this.systemArmed = true;
    this.schedule();
    await this.saveData(this.settings).catch(error => {
      console.error('Event Horizon Screensaver: save', error);
      new Notice('保存设置失败。请检查仓库写入权限后重试。');
    });
  }

  preview(scope = this.scope()) {
    if (this.session) return;
    (this.app as App & { setting?: { close(): void } }).setting?.close();
    // Obsidian can dispatch a command before our wake listener sees the same keydown.
    window.setTimeout(() => void this.start(scope), 0);
  }

  private scope() {
    const { trigger, scope } = this.settings;
    return trigger === 'system' ? 'all' : trigger === 'leave' ? 'workspace' : scope;
  }

  private watch(win: Window) {
    if (this.windows.has(win)) return;
    const controller = new AbortController();
    this.windows.set(win, controller);
    const options = { signal: controller.signal, capture: true, passive: false };
    const activity = (event: Event) => {
      const session = this.session;
      if (session) {
        if (event.type === 'pointermove') {
          const move = event as PointerEvent;
          if (move.movementX || move.movementY) this.collapse(session);
        } else {
          // The wake gesture must not type into the note or operate a control.
          event.stopImmediatePropagation();
          event.preventDefault();
          this.finish();
        }
        return;
      }
      if (this.settings.trigger === 'idle') {
        // One outstanding timeout even during a long stream of pointer events.
        this.deadline = Date.now() + Math.max(1, this.settings.delay)*1000;
        if (this.timer === undefined) this.schedule();
      } else if (this.settings.trigger === 'leave') {
        window.clearTimeout(this.timer);
        this.timer = undefined;
      }
    };
    for (const event of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'beforeinput']) {
      win.addEventListener(event, activity, options);
    }
    win.document.documentElement.addEventListener('mouseleave', () => {
      if (this.settings.trigger === 'leave' && !this.session) this.schedule(true);
    }, { signal: controller.signal });
    win.document.documentElement.addEventListener('mouseenter', () => {
      if (this.settings.trigger !== 'leave') return;
      if (this.session?.trigger === 'leave') this.collapse(this.session);
      if (!this.session) window.clearTimeout(this.timer);
    }, { signal: controller.signal });
    win.addEventListener('focus', () => {
      if (!this.session && this.settings.trigger === 'idle') this.schedule();
    }, { signal: controller.signal });
    win.addEventListener('blur', () => {
      const session = this.session;
      if (!session || session.scope === 'all' || session.trigger === 'leave') return;
      // Closing a detached Settings dialog emits focus → blur → focus in one turn.
      window.setTimeout(() => {
        if (this.session === session && !win.document.hasFocus()) this.finish();
      }, 0);
    }, { signal: controller.signal });
    win.document.addEventListener('visibilitychange', () => {
      if (win.document.hidden && this.session?.views.some(v => v.canvas.ownerDocument === win.document)) this.finish();
      if (!this.session && this.settings.trigger === 'idle') this.schedule();
    }, { signal: controller.signal });
  }

  private schedule(left = false) {
    window.clearTimeout(this.timer);
    this.timer = undefined;
    const { trigger, delay } = this.settings;
    if (this.disposed || this.session || trigger === 'manual') return;
    if (trigger === 'system') {
      const monitor = desktop(window)?.powerMonitor;
      if (!monitor) {
        new Notice('请将触发方式改为「Obsidian 空闲」，使用窗口内的活动计时。');
        return;
      }
      const check = () => {
        const state = monitor.getSystemIdleState(Math.max(15, Math.ceil(delay)));
        if (state === 'active') this.systemArmed = true;
        if (this.systemArmed && state === 'idle') {
          this.systemArmed = false;
          void this.start('all', 'system');
        } else this.timer = window.setTimeout(check, 2000);
      };
      this.timer = window.setTimeout(check, 2000);
    } else if (trigger === 'leave') {
      if (left) this.timer = window.setTimeout(() => void this.start('workspace', 'leave'), delay*1000);
    } else {
      const wait = Math.max(1, delay)*1000;
      this.deadline = Date.now() + wait;
      const check = () => {
        const remaining = this.deadline - Date.now();
        if (remaining > 0) this.timer = window.setTimeout(check, remaining);
        else {
          this.timer = undefined;
          if ([...this.windows.keys()].some(win => win.document.hasFocus() && !win.document.hidden)) {
            void this.start(this.scope(), 'idle');
          }
        }
      };
      this.timer = window.setTimeout(check, wait);
    }
  }

  private async start(scope: Session['scope'], trigger: Session['trigger'] = 'manual') {
    if (this.disposed || this.session) return;
    window.clearTimeout(this.timer);
    const session: Session = { controller: new AbortController(), views: [], scope, trigger };
    this.session = session;
    const { signal } = session.controller;
    const wake = () => { if (!signal.aborted) this.finish(); };
    const fail = (error: unknown) => {
      if (signal.aborted) return;
      this.finish();
      console.error('Event Horizon Screensaver', error);
      new Notice(`屏保已退出：${error instanceof Error ? error.message : String(error)}`);
    };
    try {
      // Install a transparent hit target *before* waiting for the palette or
      // capturePage. Cancelling pointerdown alone cannot stop a subsequent click.
      const canvases = new Map<Window, HTMLCanvasElement>();
      for (const win of this.windows.keys()) {
        if (win.closed || win.document.hidden) continue;
        const canvas = win.document.createElement('canvas');
        canvas.className = 'eh-saver';
        canvas.setAttribute('aria-label', '黑洞屏保，按 Esc 或移动鼠标退出');
        canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;z-index:2147483647;display:block;cursor:none;touch-action:none;-webkit-app-region:no-drag;background:transparent';
        win.document.body.append(canvas);
        canvases.set(win, canvas);
        signal.addEventListener('abort', () => canvas.remove(), { once: true });
      }
      if (scope === 'all') {
        const foreground = trigger === 'idle' ? [...canvases.keys()].find(win => win.document.hasFocus()) : undefined;
        await coverDisplays(this.settings, signal, wake, trigger, foreground);
        for (const canvas of canvases.values()) canvas.remove();
        return;
      }
      // A separate Settings window in recent Obsidian versions returns focus
      // asynchronously. Let it close before choosing the native fullscreen host.
      await new Promise(resolve => window.setTimeout(resolve, 150));
      if (signal.aborted) return;
      const windows = [...canvases.keys()];
      if (scope === 'screen') {
        const active = windows.find(win => win.document.hasFocus());
        if (!active) throw new Error('请先聚焦 Obsidian 窗口。');
        for (const [win, canvas] of canvases) if (win !== active) canvas.remove();
        await fullscreen(active, signal, wake);
        if (signal.aborted) return;
        windows.splice(0, windows.length, active);
      }
      if (!windows.length) return wake();
      const scene = this.settings;
      await Promise.all(windows.map(async (win, index) => {
        let snapshot: Snapshot | undefined;
        if (scene.background !== 'space') {
          snapshot = await capture(win).catch(error => {
            if (!signal.aborted) {
              console.warn('Event Horizon Screensaver: window capture', error);
              new Notice('窗口截图失败，本次使用纯星空。');
            }
            return undefined;
          });
        }
        if (signal.aborted) return;
        const canvas = canvases.get(win)!;
        const animation = animate(canvas, scene, scene.fps, snapshot, index * 7.3, fail);
        session.views.push({ canvas, animation });
        canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 650, easing: 'ease-out' });
      }));
    } catch (error) {
      fail(error);
    }
  }

  private collapse(session: Session) {
    if (session.closing !== undefined) return;
    if (!session.views.length) return this.finish();
    const duration = this.settings.collapse * 1000;
    for (const { animation, canvas } of session.views) {
      animation.collapse();
      canvas.animate([{ opacity: 1 }, { opacity: 0 }], { duration, easing: 'ease-in', fill: 'forwards' });
    }
    session.closing = window.setTimeout(() => this.finish(), duration);
  }

  private finish() {
    const session = this.session;
    if (!session) return;
    this.session = undefined;
    window.clearTimeout(session.closing);
    session.controller.abort();
    for (const { animation } of session.views) animation.stop();
    this.schedule();
  }
}
