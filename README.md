# Event Horizon Screensaver · 黑洞屏保

![1798033003069](image/README/1798033003069.png)

B站下架了我的演示视频，哪怕是开源免费...投诉三天无效...

简体中文 · [English](README.en.md)

Event Horizon Screensaver 是一款 Obsidian 桌面端屏保。黑洞掠过笔记时，文字、图片和侧栏会沿着光环弯成弧线。你可以一直保留笔记背景，也可以让它逐渐隐入星空。

![黑洞掠过多栏笔记，附近的文字和分栏边界沿光环弯曲](assets/notes.webp)

## 安装与启动

需要 Obsidian 桌面版 1.8.7 或更高版本，以及支持 WebGL 2 的设备。

1. 下载 [event-horizon-screensaver-0.0.4.zip](https://github.com/KomeijiReimu/obsidian-event-horizon/releases/download/0.0.4/event-horizon-screensaver-0.0.4.zip)，解压到笔记仓库的 `.obsidian/plugins/` 目录。解压后应能看到 `.obsidian/plugins/event-horizon-screensaver/main.js`。
2. 重新加载 Obsidian，在 **设置 → 第三方插件** 中启用 **Event Horizon Screensaver**。
3. 打开一篇笔记，从命令面板运行 **Event Horizon Screensaver: 启动黑洞屏保**。移动鼠标，黑洞会收缩消失；按 `Esc`、点击或滚动可立即退出。

**启动快捷键**默认留空。在 **设置 → 快捷键** 中搜索「启动黑洞屏保」，点击命令旁的 `+`，按下想用的组合键。

## 何时启动

在 **设置 → Event Horizon Screensaver** 中选择「触发方式」，用「触发延迟」设置等待时间。点击「立即预览」可直接查看效果。

| 触发方式              | 启动条件                                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------------------- |
| Obsidian 空闲（默认） | Obsidian 在前台时，停止操作后开始计时。默认等待 120 秒。                                                |
| 鼠标离开窗口          | 鼠标移出窗口后开始计时。将延迟设为 0 秒，移出时立即启动。屏保只覆盖 Obsidian 窗口，可继续使用其他应用。 |
| 系统空闲              | 电脑空闲时在所有显示器上播放星空，最短等待 15 秒。Obsidian 在后台运行时也生效。                         |
| 仅手动                | 通过命令面板、快捷键或「立即预览」启动。                                                                |

## 窗口、全屏与多显示器

默认在每个可见的 Obsidian 窗口内播放。触发方式为「Obsidian 空闲」或「仅手动」时，可以更改「覆盖范围」：

- **当前显示器全屏**：将当前 Obsidian 窗口切换到全屏。临时全屏播放一次，可从命令面板运行「全屏播放黑洞」。
- **所有显示器**：每台显示器独立播放纯星空。在任一屏幕上操作即可退出全部屏保。

黑洞每次从随机位置出发，沿交错的路线扫过四边和四角，接近边缘时平滑转向。以 16:9 画面、默认半径 9% 和 1× 速度为例，黑洞完全展开后，扫完一轮约需 **3 分 8 秒**。在「动画」中调高「漂移速度」可以缩短时间。

## 背景与预设

在窗口或当前显示器全屏播放时，「背景」默认为「当前笔记」。选择「笔记渐隐为星空」，笔记会在播放 30 秒后用 8 秒淡出。选择「纯星空」则从一开始就显示星空。

![暖色光环衬着蓝紫色星云的纯星空背景](assets/space.webp)

从「星环」「琥珀」「深空」「暮色」中选择一个场景，调整黑洞半径、吸积盘倾角和颜色。在「保存当前场景」中输入预设名称，点击「保存」。切换预设会保留触发方式、覆盖范围和快捷键。

**隐私与锁屏**：笔记背景取自启动时的 Obsidian 窗口快照，仅在本机内存中处理。纯星空由本机生成。离开电脑时请使用系统锁屏。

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
