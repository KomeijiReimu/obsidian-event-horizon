import shader from './lens.frag';
import { createSweep, expansion, growth, renderSize } from './motion';
import type { Scene } from './settings';

export interface Snapshot { width: number; height: number; pixels: Uint8Array }

// Only messages written for the screensaver UI can be shown in a Notice.
export class ScreensaverError extends Error {}

// Paint one atlas per activation, not thousands of particles on every frame.
function starAtlas() {
  const atlas = new OffscreenCanvas(2048, 1536);
  const ctx = atlas.getContext('2d')!;
  ctx.fillStyle = '#020309';
  ctx.fillRect(0, 0, atlas.width, atlas.height);
  ctx.globalCompositeOperation = 'lighter';
  let seed = 347;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 120; i++) {
    const x = random() * atlas.width;
    const y = 0.72 * atlas.height - 0.35*x + 280*Math.sin(x/440) + 400*(random()-0.5);
    const r = 45 + random()*390;
    const cloud = ctx.createRadialGradient(x, y, 0, x, y, r);
    cloud.addColorStop(0, i % 3 ? '#335ea412' : '#97438c10');
    cloud.addColorStop(1, '#00000000');
    ctx.fillStyle = cloud;
    ctx.fillRect(x-r, y-r, r*2, r*2);
  }
  for (let i = 0; i < 8000; i++) {
    const x = random()*atlas.width, y = random()*atlas.height;
    const power = random() ** 6;
    const w = 0.6 + 1.5*power;
    ctx.fillStyle = ['#ffe3c7', '#a4caff', '#efefff'][i % 3];
    ctx.globalAlpha = 0.17 + 0.8*power;
    ctx.fillRect(x, y, w, w);
    if (power > 0.92) {
      ctx.globalAlpha = 0.14;
      ctx.fillRect(x-4, y+0.5, 10, 1);
      ctx.fillRect(x+0.5, y-4, 1, 10);
    }
  }
  return atlas;
}

const vertex = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(p, 0., 1.);
}`;

export function animate(canvas: HTMLCanvasElement, scene: Scene, fps: 30 | 60,
  snapshot: Snapshot | undefined, phase: number, onFailure: (error: Error) => void) {
  const doc = canvas.ownerDocument;
  const win = doc.defaultView!;
  const gl = canvas.getContext('webgl2', {
    antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'low-power',
  });
  if (!gl) throw new ScreensaverError('WebGL 2 不可用。请检查 Obsidian 的硬件加速设置。');
  const context = gl.getExtension('WEBGL_lose_context');
  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, shader]] as const) {
    const part = gl.createShader(type)!;
    gl.shaderSource(part, code);
    gl.compileShader(part);
    gl.attachShader(program, part);
    gl.deleteShader(part);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getAttachedShaders(program)?.map(s => gl.getShaderInfoLog(s)).join(' ');
    const reason = gl.getProgramInfoLog(program);
    context?.loseContext();
    console.error('Event Horizon Screensaver: WebGL', reason, log);
    throw new ScreensaverError('无法绘制黑洞，请重新启动屏保。');
  }
  gl.useProgram(program);
  const uniform = (key: string) => gl.getUniformLocation(program, key);
  const size = uniform('size'), center = uniform('center'), radius = uniform('radius');
  const time = uniform('time'), sky = uniform('sky');
  const maturity = uniform('maturity');
  gl.uniform1f(uniform('tilt'), scene.tilt);
  gl.uniform1f(uniform('brightness'), scene.brightness);
  gl.uniform1f(uniform('lens'), scene.lens);
  gl.uniform1f(uniform('cycle'), scene.cycle ? scene.cycleSpeed : 0);
  gl.uniform1f(uniform('gradient'), Number(scene.gradient));
  for (const key of ['edge', 'core'] as const) {
    gl.uniform3fv(uniform(key), scene[key].slice(1).match(/../g)!.map(hex => parseInt(hex, 16)/255));
  }
  const hasPage = !!snapshot;
  const textures = ['page', 'stars'].map((key, unit) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    if (unit === 0 && snapshot) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, snapshot.width, snapshot.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, snapshot.pixels);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 2);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
    } else if (unit === 1 && (!hasPage || scene.background === 'fade')) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, starAtlas());
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    gl.uniform1i(uniform(key), unit);
    return texture;
  });
  snapshot = undefined;
  if (gl.getError() !== gl.NO_ERROR) {
    context?.loseContext();
    throw new ScreensaverError('屏保背景加载失败，请重试。');
  }

  const start = win.performance.now();
  const interval = 1000 / fps;
  let quality = 1, raf = 0, deadline = start, sampleStart = start, samples = 0;
  let target: number = fps, lastRate = 0, lastQuality = 1;
  let closing = 0, closingSize = 0, stopped = false;
  const lost = () => onFailure(new ScreensaverError('画面中断，请重新启动屏保。'));
  let sweep: ReturnType<typeof createSweep> | undefined;
  let sweepTime = 0, lastDraw = start;
  function stop() {
    if (stopped) return;
    stopped = true;
    win.cancelAnimationFrame(raf);
    canvas.removeEventListener('webglcontextlost', lost);
    for (const texture of textures) gl!.deleteTexture(texture);
    gl!.deleteProgram(program);
    context?.loseContext();
  }
  function frame(now: number) {
    if (stopped) return;
    raf = win.requestAnimationFrame(frame);
    if (now < deadline - 1 || doc.hidden) return;
    deadline = Math.max(deadline + interval, now + 0.5*interval);
    // Measure actual presentation cadence, never synchronously stall for the GPU.
    samples++;
    if (now - sampleStart > 1200) {
      const rate = samples * 1000 / (now - sampleStart);
      // A 30 Hz display won't get faster if we keep sacrificing resolution.
      if (lastRate && Math.abs(rate / lastRate - 1) < 0.06) {
        target = Math.min(fps, rate);
        quality = lastQuality;
        lastRate = 0;
      } else if (rate < target * 0.8 && quality > 0.38) {
        lastRate = rate;
        lastQuality = quality;
        quality = Math.max(0.38, quality * Math.max(0.55, Math.sqrt(rate/target)));
      } else {
        lastRate = 0;
        if (rate > target * 1.15) target = fps;
        if (rate > fps * 0.97) quality = Math.min(1, quality + 0.04);
      }
      samples = 0;
      sampleStart = now;
    }
    const w = win.innerWidth, h = win.innerHeight;
    if (!w || !h) return;
    const [width, height] = renderSize(w, h, win.devicePixelRatio, quality);
    if (width !== canvas.width || height !== canvas.height) {
      canvas.width = width;
      canvas.height = height;
      gl!.viewport(0, 0, width, height);
      gl!.uniform2f(size, width, height);
    }
    const sec = (now-start) / 1000;
    const aspect = w / h;
    if (sweep?.aspect !== aspect) {
      // Vary the starting lane even when sessions are usually short.
      const progress = sweep ? sweepTime / sweep.duration : Math.random();
      sweep = createSweep(scene.radius, aspect);
      sweepTime = progress * sweep.duration;
    }
    // After a stall, resume the path instead of skipping a strip of pixels.
    sweepTime += Math.min((now - lastDraw) * scene.driftSpeed / 1000, sweep.maxStep);
    lastDraw = now;
    const [x,y] = sweep.point(sweepTime);
    const scale = closing ? closingSize * (1 - growth((now-closing)/1000, scene.collapse)) : expansion(sec, scene.growth);
    gl!.uniform2f(center,x,y);
    gl!.uniform1f(radius, Math.min(width,height)*scene.radius*scale);
    gl!.uniform1f(time, sec + phase);
    // Filaments resolve as expansion slows, independently of display phase.
    gl!.uniform1f(maturity, 0.01 + 0.48*growth(sec, 0.89*scene.growth)
      + 0.51*growth(sec/scene.growth - 0.89, 0.23));
    gl!.uniform1f(sky, !hasPage ? 1 : scene.background === 'fade' ? growth(sec-30, 8) : 0);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  }
  canvas.addEventListener('webglcontextlost', lost);
  frame(start);
  return { stop, collapse() {
    closing = win.performance.now();
    closingSize = expansion((closing - start)/1000, scene.growth);
  } };
}
