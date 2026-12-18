# Event Horizon Screensaver · 黑洞屏保

简体中文 · [English](README.en.md)

Event Horizon Screensaver 是一款 Obsidian 桌面端屏保。黑洞掠过笔记时，文字、图片和侧栏会沿着光环弯成弧线。你可以一直保留笔记背景，也可以让它逐渐隐入星空。

![黑洞掠过多栏笔记，附近的文字和分栏边界沿光环弯曲](assets/notes.webp)

## 安装与启动

需要 Obsidian 桌面版 1.8.7 或更高版本，以及支持 WebGL 2 的设备。

1. 下载 [event-horizon-screensaver-0.0.2.zip](https://github.com/KomeijiReimu/obsidian-event-horizon/releases/download/0.0.2/event-horizon-screensaver-0.0.2.zip)，解压到笔记仓库的 `.obsidian/plugins/` 目录。解压后应能看到 `.obsidian/plugins/event-horizon-screensaver/main.js`。
2. 重新加载 Obsidian，在 **设置 → 第三方插件** 中启用 **Event Horizon Screensaver**。
3. 打开一篇笔记，从命令面板运行 **Event Horizon Screensaver: 启动黑洞屏保**。移动鼠标，黑洞会收缩消失；按 `Esc`、点击或滚动可立即退出。

**设置快捷键**：打开 **设置 → Event Horizon Screensaver → 启动快捷键**，点击 **设置快捷键**，在「启动黑洞屏保」旁点击 `+`，按下想用的组合键。默认留空。也可以直接在 **设置 → 快捷键** 中搜索 `Event Horizon Screensaver`。

**从本项目的 0.0.1 升级**：先停用旧版 **Event Horizon**。如需保留预设和设置，请在解压新版后、首次启用前，将 `.obsidian/plugins/event-horizon/data.json` 复制到 `.obsidian/plugins/event-horizon-screensaver/`。启用新版后重新绑定快捷键。

## 让黑洞扫过整块屏幕

默认情况下，Obsidian 在前台空闲 120 秒后，黑洞会在各个可见的 Obsidian 窗口里漫游。要让它扫过整块屏幕，在 **设置 → Event Horizon Screensaver → 覆盖范围** 中选择 **当前显示器全屏**。想临时全屏播放一次，运行命令 **全屏播放黑洞**。

黑洞每次从随机位置出发，沿交错的路线扫过四边和四角，接近边缘时平滑转向。以 16:9 画面、默认半径 9% 和 1× 速度为例，黑洞完全展开后，扫完一轮约需 **3 分 8 秒**。在「动画」中调高「漂移速度」可以缩短时间。

| 想要的效果 | 设置 |
| --- | --- |
| 一直显示笔记 | 背景选「当前笔记」（默认）。 |
| 从笔记过渡到星空 | 背景选「笔记渐隐为星空」。播放 30 秒后，笔记用 8 秒渐隐。 |
| 每台显示器各有一颗黑洞 | 覆盖范围选「所有显示器」。各屏独立播放纯星空，在任一屏幕上操作即可退出。 |
| Obsidian 在后台时也能自动启动 | 触发方式选「系统空闲」，保持 Obsidian 运行。电脑空闲达到设定时间后，所有显示器都会播放星空。 |
| 用快捷键或命令控制启动时间 | 触发方式选「仅手动」。 |

![暖色光环衬着蓝紫色星云的纯星空背景](assets/space.webp)

从「星环」「琥珀」「深空」「暮色」中选一个起点，调整黑洞半径、吸积盘倾角和颜色，然后在「保存当前场景」中为预设命名。切换预设会保留触发方式、覆盖范围和快捷键。

**隐私与离席**：笔记背景取自启动时的 Obsidian 窗口快照，仅在本机内存中处理。纯星空由本机生成。离开电脑时请使用系统锁屏，长时间离开可设置自动息屏。

## 从源码构建

准备 Node.js 22.18+、npm 和 `zip`，在项目根目录运行：

```sh
npm ci
npm test
npm run package
```

安装目录和 ZIP 位于 `dist/`。

## 致谢与许可

Event Horizon Screensaver 采用 [GNU Affero 通用公共许可证第 3 版](LICENSE)（`AGPL-3.0-only`）。安装包内的 `event-horizon-screensaver/source.zip` 包含该版本的源码、测试和构建脚本。

黑洞渲染借鉴了 s13k 的 [Ghostty Blackhole](https://github.com/s0xDk/ghostty-blackhole)。原项目的版权和 MIT 许可声明见 [NOTICE](NOTICE)。
