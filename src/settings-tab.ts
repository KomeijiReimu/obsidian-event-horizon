import { DropdownComponent, Modal, Notice, PluginSettingTab, Setting, TextComponent, type App } from 'obsidian';
import type HorizonPlugin from './main';
import { BUILT_INS, DEFAULTS, readScene, type Scene, type Settings } from './settings';

const scopes = { workspace: '所有 Obsidian 窗口', screen: '当前显示器全屏', all: '所有显示器' };
const backgrounds = { notes: '当前笔记', fade: '笔记渐隐为星空', space: '纯星空' };
const startCommand = '启动黑洞屏保';
type SliderKey = 'growth' | 'collapse' | 'radius' | 'lens' | 'brightness' | 'tilt' | 'driftSpeed' | 'cycleSpeed';

export class HorizonTab extends PluginSettingTab {
  private readonly horizon: HorizonPlugin;

  constructor(plugin: HorizonPlugin) {
    super(plugin.app, plugin);
    this.horizon = plugin;
  }

  display(): void {
    const plugin = this.horizon;
    this.containerEl.empty();
    const root = this.containerEl.createDiv({ cls: 'eh-settings' });
    const row = (name: string, desc = '') => new Setting(root).setName(name).setDesc(desc);
    const heading = (name: string) => row(name).setHeading();

    // Keep focus and scroll position when applying a preset or changing a dependency.
    const bindings: ((s: Settings) => void)[] = [];
    const refresh = () => bindings.forEach(bind => bind(plugin.settings));
    const apply = (patch: Partial<Settings>) => {
      void plugin.update(patch);
      refresh();
    };

    const preview = row('黑洞屏保').setClass('eh-preview')
      .addButton(button => button.setButtonText('立即预览').setCta().onClick(() => plugin.preview()));
    preview.descEl.setAttribute('aria-live', 'polite');

    const builtIns = row('内置场景', '切换预设时保留触发方式和覆盖范围。').setClass('eh-presets');
    for (const { name, scene } of BUILT_INS) {
      builtIns.addButton(button => {
        button.setButtonText(name).onClick(() => apply(scene));
        const keys = Object.keys(scene) as (keyof Scene)[];
        bindings.push(s => button.buttonEl.setAttribute('aria-pressed', String(keys.every(k => scene[k] === s[k]))));
      });
    }
    this.customPresets(root, apply);

    heading('触发与显示');
    const trigger = row('触发方式');
    trigger.addDropdown(menu => {
      menu.addOptions({ idle: 'Obsidian 空闲', leave: '鼠标离开窗口', system: '系统空闲', manual: '仅手动' })
        .onChange(value => apply({ trigger: value as Settings['trigger'] }));
      bindings.push(s => {
        menu.setValue(s.trigger);
        trigger.setDesc({
          idle: '在 Obsidian 中停止操作后开始计时。',
          leave: '鼠标移出窗口后开始计时，可继续使用其他应用。',
          system: '电脑空闲时启动，Obsidian 在后台时也生效。',
          manual: '通过「立即预览」、命令面板或快捷键启动。',
        }[s.trigger]);
      });
    });

    const delay = row('触发延迟').setClass('eh-delay');
    delay.addText(field => {
      const input = field.inputEl;
      input.type = 'number';
      input.min = '0';
      input.max = '3600';
      input.setAttribute('aria-label', '触发延迟（秒）');
      input.addEventListener('change', () => {
        const seconds = input.value === '' ? plugin.settings.delay : Math.max(0, Math.min(3600, input.valueAsNumber));
        field.setValue(String(seconds));
        if (seconds !== plugin.settings.delay) void plugin.update({ delay: seconds });
      });
      input.addEventListener('keydown', event => {
        if (event.key === 'Enter') input.blur();
      });
      delay.controlEl.createSpan({ text: '秒' });
      bindings.push(s => {
        delay.settingEl.hidden = s.trigger === 'manual';
        field.setValue(String(s.delay));
        delay.setDesc({
          idle: '0–3600 秒，最短等待 1 秒。', leave: '0–3600 秒，设为 0 立即启动。',
          system: '0–3600 秒，低于 15 秒按 15 秒计。', manual: '',
        }[s.trigger]);
      });
    });

    row('启动快捷键', `「${startCommand}」的快捷键默认留空。`)
      .addButton(button => button.setButtonText('设置快捷键').onClick(() => this.openHotkeySettings()));

    const coverage = row('覆盖范围');
    const scopeMenu = new DropdownComponent(coverage.controlEl).addOptions(scopes)
      .onChange(value => apply({ scope: value as Settings['scope'] }));
    const background = row('背景');
    const backdropMenu = new DropdownComponent(background.controlEl).addOptions(backgrounds)
      .onChange(value => apply({ background: value as Scene['background'] }));
    const privacy = 'Obsidian 窗口截图仅在本机内存中使用。';
    bindings.push(s => {
      const system = s.trigger === 'system';
      const leave = s.trigger === 'leave';
      const scope = system ? 'all' : leave ? 'workspace' : s.scope;
      const backdrop = scope === 'all' ? 'space' : s.background;
      scopeMenu.setValue(scope).setDisabled(system || leave);
      backdropMenu.setValue(backdrop).setDisabled(scope === 'all');
      coverage.setDesc(system ? '系统空闲时覆盖所有显示器。' : leave ? '鼠标离开时仅覆盖 Obsidian 窗口。' : {
        workspace: '在每个 Obsidian 窗口内播放，保留窗口大小。',
        screen: 'Obsidian 位于前台时，切换到全屏播放。',
        all: '在每台显示器上全屏播放，遮住其他应用。',
      }[scope]);
      background.setDesc(scope === 'all' ? '所有显示器统一使用本机生成的星空背景。' : {
        notes: `始终以当前笔记为背景。${privacy}`,
        fade: `笔记显示 30 秒后，用 8 秒渐隐为星空。${privacy}`,
        space: '星空背景完全由本机生成。',
      }[backdrop]);
      const summary = `${scopes[scope]} · ${backgrounds[backdrop]}。离开电脑时，请使用系统锁屏。`;
      if (preview.descEl.textContent !== summary) preview.setDesc(summary);
    });

    row('帧率上限', '降低帧率可以减少耗电。').addDropdown(menu => {
      menu.addOptions({ 30: '30 帧/秒', 60: '60 帧/秒' }).onChange(value => apply({ fps: value === '30' ? 30 : 60 }));
      bindings.push(s => menu.setValue(String(s.fps)));
    });

    const toggle = (key: 'gradient' | 'cycle', name: string, desc: string) => {
      row(name, desc).addToggle(control => {
        control.onChange(value => apply({ [key]: value }));
        bindings.push(s => control.setValue(s[key]));
      });
    };
    const slider = (key: SliderKey, name: string, desc: string, min: number, max: number, step: number,
      format: (value: number) => string, enabled: (s: Settings) => boolean = () => true) => {
      const setting = row(name, desc).setClass('eh-range');
      setting.addSlider(control => {
        control.setLimits(min, max, step).setInstant(false);
        // Obsidian 1.13+ already renders the value next to the slider.
        let label: HTMLElement | undefined;
        if ('setDisplayFormat' in control && typeof control.setDisplayFormat === 'function') {
          control.setDisplayFormat(format);
        } else {
          label = setting.controlEl.createSpan({ cls: 'eh-value' });
          setting.controlEl.prepend(label);
        }
        const show = (value: number) => {
          const text = format(value);
          if (label) label.setText(text);
          control.sliderEl.setAttribute('aria-valuetext', text);
        };
        control.sliderEl.addEventListener('input', () => show(control.getValue()));
        control.onChange(value => apply({ [key]: value }));
        bindings.push(s => {
          control.setValue(s[key]).setDisabled(!enabled(s));
          show(s[key]);
        });
      });
    };
    const speed = (value: number) => `${value.toFixed(2)}×`;
    heading('动画');
    slider('growth', '成长时长', '黑洞从出现到长至最大半径所需的时间。', 1, 60, 1, v => `${v} 秒`);
    slider('collapse', '收缩时长', '退出屏保时，黑洞缩小至消失的时间。', 0.1, 2, 0.01, v => `${v.toFixed(2)} 秒`);
    slider('driftSpeed', '漂移速度', '黑洞会自然扫过整个画面，包括四边和四角。', 0.1, 2, 0.01, speed);

    heading('黑洞与吸积盘');
    slider('radius', '黑洞半径', '相对于画面短边的最大半径。', 0.03, 0.26, 0.001, v => `${(v * 100).toFixed(1)}%`);
    slider('lens', '引力透镜强度', '数值越大，附近的背景弯曲越明显。', 0, 0.6, 0.01, v => v.toFixed(2));
    slider('brightness', '吸积盘亮度', '设为 0 可隐藏吸积盘。', 0, 3, 0.01, v => `${Math.round(v * 100)}%`);
    slider('tilt', '吸积盘倾角', '从俯视逐渐转为侧视。', 0, 1.57, 0.01, v => `${v.toFixed(2)} 弧度`);

    heading('颜色');
    for (const [key, name] of [['edge', '黑洞边缘色'], ['core', '黑洞中心色']] as const) {
      const setting = row(name);
      const hex = setting.controlEl.createSpan({ cls: 'eh-value' });
      setting.addColorPicker(picker => {
        picker.onChange(value => apply({ [key]: value }));
        bindings.push(s => {
          hex.setText(s[key].toUpperCase());
          picker.setValue(s[key]);
        });
      });
    }
    toggle('gradient', '中心渐变', '关闭后，黑洞中心使用纯色。');
    toggle('cycle', '自动变色', '边缘和中心的色相循环变化，纯黑区域保持原色。');
    slider('cycleSpeed', '变色速度', '', 0.05, 1.5, 0.01, speed, s => s.cycle);

    row('恢复默认设置', '保留已保存的预设和快捷键。').setClass('eh-reset').addButton(button => {
      button.setButtonText('重置').onClick(() => this.confirm('恢复默认设置？', '插件设置将恢复默认值，已保存的预设和快捷键会保留。',
        '重置', () => apply({ ...DEFAULTS, presets: plugin.settings.presets })));
    });

    // Older hosts don't consistently label controls, including the native color input.
    for (const item of root.querySelectorAll<HTMLElement>('.setting-item')) {
      const control = item.querySelector<HTMLElement>('input, select, .checkbox-container');
      const name = item.querySelector('.setting-item-name')?.textContent;
      if (control && name && !control.hasAttribute('aria-label')) control.setAttribute('aria-label', name);
    }
    refresh();
  }

  private openHotkeySettings(): void {
    const app = this.app as App & {
      setting?: { openTabById?(id: string): { setQuery?(query: string): void } | undefined };
    };
    try {
      const tab = app.setting?.openTabById?.('hotkeys');
      if (tab?.setQuery) return tab.setQuery(startCommand);
    } catch {
      // Older hosts may expose a different settings API.
    }
    new Notice(`请在「设置 → 快捷键」中搜索「${startCommand}」。`);
  }

  private customPresets(root: HTMLElement, apply: (patch: Partial<Settings>) => void): void {
    const plugin = this.horizon;
    const save = new Setting(root).setName('保存当前场景').setClass('eh-presets');
    const field = new TextComponent(save.controlEl).setPlaceholder('预设名称');
    field.inputEl.maxLength = 32;
    field.inputEl.setAttribute('aria-label', '预设名称');
    save.descEl.setAttribute('aria-live', 'polite');

    const saved = new Setting(root).setName('我的预设').setClass('eh-presets');
    const choices = new DropdownComponent(saved.controlEl);
    const list = (index: number) => {
      const { presets } = plugin.settings;
      saved.settingEl.hidden = presets.length === 0;
      choices.selectEl.empty();
      presets.forEach(({ name }, i) => choices.addOption(String(i), name));
      choices.selectEl.selectedIndex = Math.min(index, presets.length - 1);
    };
    list(0);

    const store = () => {
      const name = field.getValue().trim();
      const { presets } = plugin.settings;
      if (!name || [...BUILT_INS, ...presets].some(preset => preset.name === name)) {
        save.setDesc(name ? '名称已被使用，请换一个名称。' : '请先输入预设名称。');
        field.inputEl.setAttribute('aria-invalid', 'true');
        field.inputEl.focus();
        return;
      }
      void plugin.update({ presets: [...presets, { name, scene: readScene(plugin.settings) }] });
      list(presets.length);
      field.setValue('');
      save.setDesc(`已添加「${name}」。`);
    };
    field.onChange(() => {
      field.inputEl.removeAttribute('aria-invalid');
      save.setDesc('');
    });
    field.inputEl.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault();
        store();
      }
    });
    save.addButton(button => button.setButtonText('保存').onClick(store));
    saved.addButton(button => button.setButtonText('载入').onClick(() => {
      const preset = plugin.settings.presets[choices.selectEl.selectedIndex];
      apply(preset.scene);
      save.setDesc(`已载入「${preset.name}」。`);
    }));
    saved.addButton(button => button.setButtonText('删除').onClick(() => {
      const index = choices.selectEl.selectedIndex;
      const { presets } = plugin.settings;
      this.confirm('删除预设？', `将永久删除「${presets[index].name}」，保留当前画面设置。`, '删除', () => {
        void plugin.update({ presets: presets.filter((_, i) => i !== index) });
        list(index);
        save.setDesc('已删除预设。');
        if (saved.settingEl.hidden) field.inputEl.focus();
      });
    }));
  }

  private confirm(title: string, description: string, action: string, accept: () => void): void {
    const modal = new Modal(this.app).setTitle(title).setContent(description);
    new Setting(modal.contentEl)
      .addButton(button => button.setButtonText('取消').onClick(() => modal.close()))
      .addButton(button => button.setButtonText(action).setWarning().onClick(() => {
        modal.close();
        accept();
      }));
    modal.open();
  }
}
