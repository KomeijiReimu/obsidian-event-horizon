# Event Horizon Screensaver

[简体中文](README.md) · English

Event Horizon Screensaver brings a drifting black hole to Obsidian desktop. As it crosses your workspace, text, images, and pane dividers bend around its glowing ring. Keep your notes in view or let them fade into a field of stars.

![A glowing ring bends text and pane dividers across a three-pane Obsidian workspace](assets/notes.webp)

## Install and start

Requires Obsidian desktop 1.8.7 or later and WebGL 2.

1. Download [event-horizon-screensaver-0.0.4.zip](https://github.com/KomeijiReimu/obsidian-event-horizon/releases/download/0.0.4/event-horizon-screensaver-0.0.4.zip) and extract it into your vault’s `.obsidian/plugins/` folder. After extraction, look for `.obsidian/plugins/event-horizon-screensaver/main.js`.
2. Reload Obsidian and enable **Event Horizon Screensaver** in **Settings → Community plugins**.
3. Open a note and run **Event Horizon Screensaver: 启动黑洞屏保** (Start screensaver) from the command palette. Move the mouse to watch the black hole shrink away, or press `Esc`, click, or scroll to exit immediately.

**Assign a hotkey:** The start command has no default shortcut. In **Settings → Hotkeys**, search for `Event Horizon Screensaver`, click `+` next to **启动黑洞屏保**, and press your preferred key combination.

## When to start

In **Settings → Event Horizon Screensaver**, choose **触发方式** (Trigger) and set **触发延迟** (Delay) for automatic starts. Click **立即预览** (Preview now) to see the effect right away.

| Trigger | When the screensaver starts |
| --- | --- |
| Obsidian 空闲 (Obsidian idle, default) | The timer starts when you stop interacting with Obsidian while it’s in the foreground. The default delay is 120 seconds. |
| 鼠标离开窗口 (Mouse leaves window) | The timer starts when the pointer leaves the window. Set the delay to 0 for an immediate start. Only Obsidian windows are covered, so you can keep using other apps. |
| 系统空闲 (System idle) | When the computer has been idle for the configured delay (minimum 15 seconds). All displays show stars, even with Obsidian running in the background. |
| 仅手动 (Manual only) | Use the command palette, a hotkey, or **立即预览** (Preview now). |

## Windows, fullscreen, and multiple displays

By default, the screensaver runs inside each visible Obsidian window. With **Obsidian 空闲** or **仅手动** selected, you can change **覆盖范围** (Coverage):

- **当前显示器全屏** (Current display): The active Obsidian window goes fullscreen. For a one-time fullscreen session, run **全屏播放黑洞** from the command palette.
- **所有显示器** (All displays): Each monitor gets its own star field. Interact with any display to dismiss them all.

The black hole starts at a random point and follows a crisscross path with smooth turns along the edges. Each pass reaches all four corners. On a 16:9 display with the default 9% radius and 1× speed, a full pass takes about **3 minutes 8 seconds** once the black hole reaches full size. Increase **漂移速度** (Drift speed) under **动画** (Animation) for a shorter pass.

## Backgrounds and presets

In a window or on the current display, **背景** (Background) defaults to **当前笔记** (Current note). Choose **笔记渐隐为星空** to fade from notes to stars over eight seconds, starting 30 seconds into playback. Choose **纯星空** to show stars from the start.

![A warm ring against a field of stars and blue-violet clouds](assets/space.webp)

Choose **星环** (Halo), **琥珀** (Amber), **深空** (Deep Space), or **暮色** (Dusk). Adjust the radius, disk tilt, and colors. Enter a preset name under **保存当前场景** (Save current scene) and click **保存** (Save). Switching presets keeps your trigger, coverage, and hotkey settings.

**Privacy and screen locking:** When the screensaver starts with a note background, it takes a snapshot of the Obsidian window and processes it locally in memory. Star fields are generated on your device. Lock your computer when you step away.

## Build from source

With Node.js 22.18+, npm, and `zip` installed, run these commands from the project root:

```sh
npm ci
npm test
npm run package
```

The plugin folder and ZIP are in `dist/`.

## Credits and license

Event Horizon Screensaver is licensed under the [GNU Affero General Public License, version 3 only](LICENSE) (`AGPL-3.0-only`). The installer includes the matching source code, tests, and build scripts in `event-horizon-screensaver/source.zip`.

The rendering draws on [Ghostty Blackhole](https://github.com/s0xDk/ghostty-blackhole) by s13k. See [NOTICE](NOTICE) for the upstream copyright and MIT license.
