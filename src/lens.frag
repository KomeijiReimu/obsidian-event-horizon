#version 300 es
precision highp float;
out vec4 outputColor;
uniform sampler2D page;
uniform sampler2D stars;
uniform vec2 size;
uniform vec2 center;
uniform float radius;
uniform float time;
uniform float maturity;
uniform float lens;
uniform float tilt;
uniform float brightness;
uniform vec3 edge;
uniform vec3 core;
uniform float gradient;
uniform float cycle;
uniform float sky;

// The page is Electron's little-endian BGRA bitmap, with its origin at the top.
vec3 background(vec2 uv, vec2 shift, float minification) {
  vec3 paper = vec3(0.0);
  if (sky < 1.0) {
    // Adaptive rendering can shrink the framebuffer without resizing the snapshot.
    // Measure each refracted pixel in source texels, not output pixels.
    vec2 texels = vec2(textureSize(page, 0));
    vec2 dx = dFdx(uv), dy = dFdy(uv);
    float stretch = max(length(dx*texels), length(dy*texels));
    float level = clamp(log2(stretch) + (.194 + 0.21569*min(0.51,1.0-maturity))*minification, 0.0, 1.8);
    paper = textureLod(page, uv, level).bgr;
    // Across a small inverted image, one output pixel spans a longer strip
    // of the page radially than tangentially. Average along that strip and
    // leave the two chromatic fringe samples below at their original LOD.
    float reach = maturity*smoothstep(2.78,3.11,150.0/max(radius,1.0))*minification;
    if (reach > 0.0) {
      vec2 axis = shift / max(length(shift), 0.0001);
      vec2 halfStep = 0.32 * (dx*axis.x + dy*axis.y);
      float taper = smoothstep(1.6, 3.3, stretch);
      float mip = clamp(level - mix(0.14, 0.05, taper), 0.0, 1.8);
      vec3 sides = textureLod(page, uv-halfStep, mip).bgr + textureLod(page, uv+halfStep, mip).bgr;
      paper = mix(paper, 0.5*sides, 0.85*reach);
    }
    if (dot(shift,shift) > 0.08) {
      // Keep the inverted image colorful without splitting distant text.
      vec2 fringe = 0.036 * shift / size * smoothstep(0.0, 0.125, length(shift)/min(size.x,size.y));
      paper.r = textureLod(page, uv + fringe, level).b;
      paper.b = textureLod(page, uv - fringe, level).r;
      float luminance = dot(paper,vec3(0.213,0.715,0.072));
      paper = mix(paper, vec3(luminance), 0.19*level);
    }
  }
  if (sky == 0.0) return paper;
  vec2 st = (uv - 0.5) * size / max(size.x, size.y) * vec2(0.73, 0.96) + 0.5;
  st += vec2(0.105,0.013) * sin(time * vec2(0.017,0.029));
  return mix(paper, texture(stars, st).rgb, sky);
}

float bell(float x) { return exp(-x*x); }

// Chromatic offset from a white emitter. Rotate two opponent axes rather than
// scaling RGB together: the green channel of the rim is almost stationary.
vec3 tint(vec3 color) {
  if (cycle == 0.0) return 0.44 * (color - 0.5);
  vec2 chroma = vec2(color.r - color.b, color.g - dot(color.rb, vec2(0.4,0.6)));
  vec3 phase = 1.88 * time * cycle + vec3(1.34, -2.28, -0.18);
  return vec3(0.243,0.087,0.413) * (chroma.x*cos(phase) - chroma.y*sin(phase));
}

// Two rotating density waves and a slower precession carry the strands
// around the disk. Blend the near and far sides across the major axis.
float filaments(vec2 disk, float d, float height) {
  float footprint = length(vec2(disk.x, disk.y/height)) / max(radius*d, 0.001);
  float angle = atan(disk.y, disk.x);
  vec2 orbit = angle - time * vec2(0.112457, 0.219135);
  float az = disk.y/d;
  float face = az * inversesqrt(az*az + 0.0025);
  vec2 flow = vec2(3., 7.) * orbit + vec2(-0.6111, -26.6504) * (d - 2.6) + vec2(-4.5436, 1.6205);
  vec2 drift = sin(flow), ripple = cos(flow);
  float shear = dot(vec2(-0.2674, -0.0445), drift);
  float precession = cos(2.0*orbit.x - 2.0*d - 0.1248);
  // Advect the local contrast with the gas, retaining only the first
  // three harmonics of the density profile around each annulus.
  float stream = angle - 1.8688*time + 0.0184*(d - 2.6);
  vec2 crest = vec2(cos(stream),sin(stream));
  vec2 second = vec2(crest.x*crest.x - crest.y*crest.y, 2.0*crest.x*crest.y);
  vec2 third = mat2(crest.x,crest.y,-crest.y,crest.x)*second;
  float pulse = 2.0*angle - 0.559487*time - 0.637895*(d - 2.6) + 1.384374;
  vec2 wobble = vec2(cos(pulse), sin(pulse));
  float swirl = sin(1.0515*time + angle + 0.2784*(d - 2.6) - 0.2042);
  float wave = 4.0*angle - 0.6973*time - 0.9039*(d - 2.6) + 1.8875;
  vec2 swell = vec2(cos(wave), sin(wave));

  float arm = 5.0*angle - 1.7608*time + 3.4*(d - 2.6) - 0.6467;
  vec2 eddy = vec2(cos(arm), sin(arm));

  float spiral = 3.0*angle - 3.247*time + 3.1475*(d - 2.6) + 0.3975;
  vec2 fold = vec2(cos(spiral), sin(spiral));

  // A fast strand advances about 150 radians per shadow radius. Blend
  // resolved, near-Nyquist and undersampled fits by phase per screen pixel.
  // Their weights sum to one even while the disk is opening or closing.
  float radialRate = 150.0 / max(radius, 1.0);
  float fine = maturity * smoothstep(2.32, 2.81, radialRate);
  float coarse = maturity * smoothstep(2.78, 3.11, radialRate);
  vec3 weights = vec3((1.0 - fine)*(1.0 - coarse), fine*(1.0 - coarse), coarse);
  float filterWidth = dot(weights, vec3(0.0204387, 0.0035, 0.0659255));

  // Redistribute strand contrast around each annulus using the existing
  // rotating waves. The last two terms account for foreshortening.
  vec3 contrast = vec3(0.84, 0.9877141, 1.1748821)
    + ripple.x*vec3(-0.0723824, -0.0123973, -0.1228468)
    + ripple.y*vec3(0.0107188, -0.0048748, -0.0102051)
    + precession*vec3(0.0467557, 0.0073984, 0.191669)
    + crest.x*vec3(-0.0362829, 0.0104724, -0.0476602)
    + crest.y*vec3(0.0673264, 0.0024007, 0.0015987)
    + second.x*vec3(0.086503, -0.0014688, 0.1329402)
    + second.y*vec3(0.0088029, -0.0429938, 0.0091915)
    + third.x*vec3(-0.0811452, -0.0109525, -0.1442066)
    + third.y*vec3(-0.134439, -0.0083146, -0.1172009)
    + wobble.x*vec3(-0.0384238, -0.0794507, -0.1064142)
    + wobble.y*vec3(0.0384308, 0.0490862, -0.0023892)
    + swell.x*vec3(-0.0023352, -0.0278809, -0.0545376)
    + swell.y*vec3(0.0513, 0.0743572, -0.0438104)
    + eddy.x*vec3(0.0063082, -0.0560833, 0.0648718)
    + eddy.y*vec3(-0.0610007, 0.0282169, 0.0344186)
    + fold.x*vec3(-0.0747669, 0.150542, -0.0237175)
    + fold.y*vec3(0.0498126, 0.0383488, -0.0252926)
    + az*vec3(0.0605638, -0.0932259, 0.0095455)
    + az*az*vec3(-0.581754, 0.38, -0.1549802);

  // Mix existing rotating waves without additional trigonometric samples.
  // Each matrix column contributes to the two coarser fits (y and z).
  vec2 coupling = vec2(0.0);
  coupling += mat4x2(
    vec2(-0.065741, -0.0754464), vec2(0.1831141, 0.0983627),
    vec2(0.1223779, -0.0552314), vec2(-0.1899669, 0.0222382)
  ) * (ripple.x * vec4(wobble, swell));
  coupling += mat4x2(
    vec2(-0.0319414, -0.0125531), vec2(0.0043918, 0.0148708),
    vec2(-0.030631, -0.0138423), vec2(-0.0957955, 0.0117021)
  ) * (ripple.x * vec4(eddy, fold));
  coupling += mat4x2(
    vec2(0.0595059, 0.0174821), vec2(-0.0439505, -0.0303261),
    vec2(0.063783, -0.1504693), vec2(-0.0113253, 0.1174369)
  ) * (crest.xxyy * wobble.xyxy);
  coupling += mat4x2(
    vec2(-0.1844907, -0.0288747), vec2(0.0488658, 5.5e-05),
    vec2(-0.1161791, -0.0257284), vec2(0.0562729, -0.0068104)
  ) * (swell.xxyy * wobble.xyxy);
  coupling += mat4x2(
    vec2(-0.0212243, -0.039768), vec2(0.0841396, -0.0403757),
    vec2(-0.026229, 0.0490891), vec2(-0.068375, -0.0261904)
  ) * (eddy.xxyy * fold.xyxy);
  coupling += mat4x2(
    vec2(0.0370544, 0.0298144), vec2(0.066405, 0.0435735),
    vec2(0.0555711, -0.0528999), vec2(-0.0047074, 0.04007)
  ) * (crest.xxyy * swell.xyxy);
  contrast.yz += coupling;
  float density = clamp(dot(weights, contrast), 0.25, 1.75);

  // Each lane is a radial wave packet. Curvature sets the local spacing;
  // the projected pixel width attenuates strands below screen resolution.
  // slope is the radial derivative of the cubic carrier phase. Use it
  // analytically because derivatives are undefined in the gas-only branch.

  // Near the sampling limit, bend phase and redistribute contrast across
  // each wave packet instead of fading the entire disk. The smaller the
  // image of the shadow, the more of the extra phase correction is needed.
  float unresolved = smoothstep(3.15, 4.05, radialRate);
  vec4 x = d - vec4(2.328, 2.422, 2.722, 2.991);
  vec4 window = x / vec4(0.4212, 0.068, 0.4491, 0.45);
  vec4 phase = x*(vec4(84.3236, 128.3143, 83.216, 52.2908) + x*vec4(25.157, 248.7148, 189.7531, 3.3751))
    + vec4(-0.9748, 2.7497, 2.0843, -2.5204) + az*(vec4(0.2799, -0.2035, 0.7839, -0.5847) + az*vec4(0.125, -6.5722, 1.3425, 0.4111))
    + face*vec4(0.4524, 0.5883, 0.7961, 0.8354) + shear + ripple.y*vec4(-0.0484, -0.1118, 0.1082, 0.0378)
    + x*(az*vec4(-2.4333, 10.6611, 1.7037, -3.1733) + (1.0-face)*vec4(-4.3707, -19.8587, -2.8115, -7.8987))
    + wobble.x*vec4(0.4954, 0.6771, 0.2599, 0.2497) + wobble.y*vec4(-0.2727, 0.0787, -0.4274, -0.0546)
    + swirl*vec4(-0.1529, -0.0326, -0.0237, 0.2038) + (1.0-maturity)*vec4(2.542, 10.119, -2.4801, -5.4294) + swell.x*vec4(0.3242, 0.1019, -0.0568, 0.264)
    + az*az*az*vec4(-1.4495, 1.9415, -5.0554, -3.8197)
    + x*x*x*vec4(20.959, -22.827, 13.9534, -20.0132) + drift.y*(x*vec4(-0.2573, 1.8728, -0.413, 0.0073) + vec4(-0.1169, -0.3833, -0.028, 0.0711))
    + eddy.x*vec4(0.003, 0.3695, -0.0497, 0.0546) + eddy.y*vec4(-0.1291, 0.0309, 0.0764, 0.0347)
    + fold.x*vec4(-0.2122, -0.1684, -0.0191, 0.0132) + fold.y*vec4(0.1616, -0.0447, 0.0031, -0.0368);
  vec4 correction = vec4(0.0);
  if (coarse > 0.0) {
    phase += coarse * (az*vec4(0.0228651, 0.0857011, 0.1004114, 0.0041994) + x*vec4(-0.3327754, -0.9, 0.1981182, -0.1281214));
    phase += coarse * (x*x*vec4(-0.0854978, -0.1426338, 0.9086996, -0.3574013)
      + az*x*vec4(0.3106502, 3.1006807, 0.5267969, 0.1034102) + az*az*vec4(-0.1332953, -0.2344847, -0.3563188, -0.0317016)
      + unresolved * (vec4(-0.0031444, -0.0130583, 0.0085675, 0.0033455) + x*vec4(0.1618226, -2.0, 0.1046644, -0.0247029) + az*vec4(-0.0413558, 0.0038025, -0.2256251, -0.0119668)));
    correction = min(vec4(2.0),coarse * (az*vec4(0.4852864, -0.5363165, 0.2502708, 0.0599342)
      + az*x*vec4(-0.0098498, -0.3728391, -0.6848471, -0.0320636)
      + ripple.x*vec4(-0.0188043, -0.0506902, -0.0010965, -0.0152341)
      + ripple.y*vec4(-0.0284543, -0.1230997, -0.0106451, 0.0297905)
      + precession*vec4(-0.0759252, -0.0486681, -0.0086574, -0.0166927)
      + wobble.x*vec4(0.0283633, -0.0427872, -0.0103715, 0.025139)
      + wobble.y*vec4(-0.0061751, -0.0567981, 0.0237732, 0.0008256)
      + eddy.x*vec4(-0.0622601, -0.0523721, -0.0667899, -0.0564392)
      + eddy.y*vec4(-0.004091, 0.0259395, -0.0437766, -0.0062601)
      + fold.x*vec4(0.0363997, 0.065892, 0.0085763, 0.007608)
      + fold.y*vec4(0.0504159, -0.0288008, -0.0252631, 0.0063236)
      + unresolved * (vec4(0.0115565, 0.1603624, 0.2132868, -0.0191104) + x*vec4(0.2641759, -0.049401, 0.3488176, -0.0637709) + az*vec4(-0.1187374, -0.6509067, -0.0716813, -0.0145788))
      + x*vec4(-0.1361676, 0.7270322, 0.6607384, -0.2537898)
      - x*x*vec4(-1.5, -1.5, 0.1388571, 0.1551677)
      - az*az*vec4(-0.298931, -1.0, -0.4417863, 0.0233205)));
  }
  phase += weights.x*vec4(-0.0231611, -0.109015, -0.1743809, 0.0514552)
    + weights.y*vec4(-0.48, -0.3042661, -0.48, 0.4557497)
    + weights.z*vec4(0.0508965, -0.027271, 0.035715, 0.0022464);
  vec4 slope = vec4(84.3236, 128.3143, 83.216, 52.2908) + x*vec4(50.314, 497.4296, 379.5062, 6.7502) + x*x*vec4(62.877, -68.481, 41.8602, -60.0396);
  vec4 variance = vec4(329.2373, 483.4425, 409.588, 57.421) + filterWidth*slope*slope;
  vec4 waves = cos(phase)*exp(correction - window*window - footprint*footprint*variance);
  waves *= weights.x*vec4(0.7741994, 0.7148521, 0.7033608, 1.3306915)
    + weights.y*vec4(0.9209605, 0.25, 0.7943431, 0.250749)
    + weights.z*vec4(0.8717126, 1.0094797, 1.0385, 0.8884008);
  float rings = dot(waves, vec4(0.22, 0.35, 0.1278, 0.1841) + face*vec4(-0.0277, 0.0181, -0.0121, 0.08)
    + drift.x*vec4(-0.0484, -0.0152, -0.0281, -0.0131) + swell.y*vec4(-0.0163, 0.0159, -0.0135, 0.0011)
    + az*(vec4(0.1266, -0.1415, 0.0575, -0.0728) + az*vec4(-0.4784, -0.7731, -0.2345, 0.0223))
    + eddy.y*vec4(0.0495, 0.0055, 0.0163, 0.0059)
    + fold.x*vec4(-0.007, -0.0364, 0.0187, 0.0173)
    + fold.y*vec4(0.0133, -0.0619, -0.0109, -0.0018));

  x = d - vec4(2.193, 2.482, 2.828, 3.19);
  window = x / vec4(0.45, 0.45, 0.4285, 0.4087);
  phase = x*(vec4(154.5764, 30.0261, 148.0086, 67.3594) + x*vec4(-7.8632, -31.3063, 29.84, -35.1143))
    + vec4(0.5791, -0.826, -2.2812, -2.6289) + az*(vec4(-2.0448, 2.092, -1.6901, -0.9163) + az*vec4(2.5527, -2.9667, -0.2136, -0.2455))
    + face*vec4(-0.6166, -1.6869, 1.3449, 1.9004) + shear + ripple.y*vec4(0.0233, -0.0511, 0.0057, -0.1887)
    + x*(az*vec4(5.9807, 2.9335, -1.0344, -7.1733) + (1.0-face)*vec4(-3.9374, 7.5914, -5.2978, -10.2709))
    + wobble.x*vec4(1.5623, 0.181, 0.4074, 0.6679) + wobble.y*vec4(0.1733, 0.037, -0.5126, -0.1602)
    + swirl*vec4(0.0024, 0.2351, 0.1472, -0.1441) + (1.0-maturity)*vec4(8.7909, -0.3376, 2.4226, -2.3342) + swell.x*vec4(1.2089, 0.1478, 0.1613, 0.3182)
    + az*az*az*vec4(-1.6248, -1.1234, -3.8922, -3.4074)
    + x*x*x*vec4(4.854, 31.018, -15.5819, -16.2843) + drift.y*(x*vec4(3.0184, -0.5384, -0.8667, 0.3082) + vec4(-0.6726, 0.1738, 0.0129, 0.0965))
    + eddy.x*vec4(0.2329, 0.1006, -0.3785, 0.0057) + eddy.y*vec4(0.0414, 0.0722, -0.2741, 0.0862)
    + fold.x*vec4(0.0517, -0.0421, 0.0227, 0.0895) + fold.y*vec4(-0.0408, 0.1357, 0.2609, -0.1004);
  correction = vec4(0.0);
  if (coarse > 0.0) {
    phase += coarse * (az*vec4(-0.2709101, 0.03933, 0.1812786, -0.0708446) + x*vec4(0.7414922, -0.0385416, -0.1197307, 0.0604256));
    phase += coarse * (x*x*vec4(-0.3841668, 0.2431766, -0.1063005, 0.9406527)
      + az*x*vec4(-1.000617, -0.1943034, -0.7030935, -0.3573366) + az*az*vec4(-0.3116711, -0.1083113, -0.5133696, 0.0757585)
      + unresolved * (vec4(-0.0341958, -0.0181496, -0.0369948, -0.0051154) + x*vec4(-0.4792109, -0.0652016, -0.5304519, 0.0642529) + az*vec4(-0.2800903, 0.0623147, 0.1450228, 0.1299065)));
    correction = min(vec4(2.0),coarse * (az*vec4(0.2876761, 0.4081625, -0.3153285, 0.0390008)
      + az*x*vec4(1.6560101, -0.5416742, -0.9634499, -0.2845061)
      + ripple.x*vec4(-0.0762886, -0.0236177, 0.0263637, -0.0187042)
      + ripple.y*vec4(-0.0265392, 0.0457249, 0.0429883, 0.0192983)
      + precession*vec4(-0.0479535, -0.004502, 0.0298623, -0.0109141)
      + wobble.x*vec4(0.0113004, 0.0478103, 0.0292047, 0.0154274)
      + wobble.y*vec4(0.0347976, -0.0030666, -0.0001894, 0.003758)
      + eddy.x*vec4(0.0216096, -0.054071, -0.0304117, -0.0425005)
      + eddy.y*vec4(0.03514, 0.0036526, -0.0549724, -0.0297846)
      + fold.x*vec4(0.0202834, 0.0185365, 0.0069228, 0.0454527)
      + fold.y*vec4(0.0340054, 0.0446746, 0.0406288, -0.0151941)
      + unresolved * (vec4(0.0238045, -0.0742936, 0.2220635, 0.0934875) + x*vec4(0.4727893, -0.0234997, 0.040274, -0.0249667) + az*vec4(-0.0625632, 0.0794133, 0.4917853, -0.0435635))
      + x*vec4(-0.2689386, 0.2913914, -1.0944769, -0.1130968)
      - x*x*vec4(-1.1626317, 0.3738079, 5.1086652, -0.9180568)
      - az*az*vec4(-1.0, 0.5149845, 0.2613046, -0.819646)));
  }
  phase += weights.x*vec4(-0.043169, -0.0395789, 0.0194467, 0.0656821)
    + weights.y*vec4(0.110179, -0.4440137, -0.0756926, 0.48)
    + weights.z*vec4(0.0079504, 0.0067915, -0.0005151, -0.0198243);
  slope = vec4(154.5764, 30.0261, 148.0086, 67.3594) + x*vec4(-15.7264, -62.6126, 59.68, -70.2286) + x*x*vec4(14.562, 93.054, -46.7457, -48.8529);
  variance = vec4(1538.7648, 18.933, 1410.7761, 282.1909) + filterWidth*slope*slope;
  waves = cos(phase)*exp(correction - window*window - footprint*footprint*variance);
  waves *= weights.x*vec4(0.6709343, 1.307814, 1.3053572, 1.1297153)
    + weights.y*vec4(0.3211793, 0.25, 0.3351619, 1.4069434)
    + weights.z*vec4(1.282586, 0.8722635, 2.2904835, 0.8376693);
  rings += dot(waves, vec4(0.0931, 0.1261, 0.2469, 0.1263) + face*vec4(0.0377, 0.0908, -0.1777, 0.0036)
    + drift.x*vec4(-0.0205, 0.0277, -0.0376, -0.0123) + swell.y*vec4(-0.06, 0.0149, -0.0672, -0.0228)
    + az*(vec4(-0.05, 0.0325, 0.3225, -0.0318) + az*vec4(-0.2196, 0.0793, -0.5046, -0.1367))
    + eddy.y*vec4(0.0308, -0.0303, 0.0414, -0.0141)
    + fold.x*vec4(0.0004, -0.0116, 0.0397, 0.008)
    + fold.y*vec4(-0.0011, -0.047, -0.0337, -0.0158));

  return maturity * density * rings;
}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size;
  vec2 delta = (uv - center) * size;
  vec2 p = delta / max(radius, 0.001);
  float r2 = dot(p,p);
  // Fitted finite-screen lens: displacement ~1/r, with a continuous far-field
  // taper. Negative source radii form the inverted secondary image of the text.
  // The far-field cutoff is screen-relative even as the shadow grows.
  float scale = max(0.5*min(size.x, size.y), radius/0.18);
  float deflection = lens * 32.0 * exp(-dot(delta,delta)/(scale*scale)) / max(0.85, r2);
  // The direct image needs a slightly larger correction than the inverted arcs.
  // The inner rays compress more text into each screen pixel.
  float minification = smoothstep(0.35,1.0,deflection);
  deflection *= 1.0034 - 0.000752*minification + 0.004 * (1.0-smoothstep(0.39,0.7,deflection));
  vec2 shift = p * (radius * deflection);
  vec3 bg = background(uv - shift / size, shift, minification);
  if (r2 > 23.0) { outputColor = vec4(bg, 1.0); return; }

  float r = sqrt(r2);
  vec3 hue = tint(edge);
  float outside = smoothstep(0.923, 1.17, r);
  vec3 shadow = core;
  if (cycle > 0.0 && any(notEqual(core,vec3(0.0)))) {
    float angle = (7.8-time)*1.88*cycle;
    vec3 axis = vec3(0.57735);
    shadow = clamp(core*cos(angle) + cross(axis,core)*sin(angle)
                  + axis*dot(axis,core)*(1.0-cos(angle)),0.0,1.0);
  }
  shadow *= 1.0 - gradient*smoothstep(0.0,1.0,r);

  // Project the disk about a rolled line of nodes. The near side is visible
  // across the shadow, while the receding half disappears behind it.
  vec2 q = mat2(0.87758,0.47943,-0.47943,0.87758) * p;
  float side = clamp(-q.x / max(r,0.001), -1.0, 1.0);
  float inclination = sin(tilt);
  float height = 0.075 + 0.925 * pow(1.0-inclination, 2.165);
  vec2 disk = vec2(q.x, q.y / height);
  float d = max(0.001,length(disk));
  float asymmetry = smoothstep(0.0,0.48,inclination);
  float approach = 0.5 + 0.5*side*asymmetry;
  float beam = mix(0.48, 0.052 + 0.505*pow(approach,6.55), asymmetry);
  float band = beam * bell((d-1.50)/1.303);
  float front = smoothstep(0.0,0.10,q.y) * (0.265 + 0.25*side) * bell((d-1.21)/1.115);
  float gas = smoothstep(1.37,1.69,d) * mix(front,band,outside);
  // The smooth column density occludes refracted light. The fine strands
  // modulate only the gas emission, not the contrast of the note behind it.
  float emission = (0.055 - 0.055 * (d-2.5)) * smoothstep(1.90, 2.18, d);
  float strands = 0.0;
  if (gas > 0.001 && d > 1.45) strands = filaments(disk,d,height);
  float bloom = bell((r-1.64)/0.56) * (0.049 + 0.508*pow(approach,1.155));
  bloom *= mix(0.91,1.0,smoothstep(1.37,1.78,d));
  float halo = 1.074*bell((r-1.085)/0.099) * smoothstep(0.925,0.973,r);
  // The bright side of the disk partially eclipses the secondary image.
  float opacity = min(0.85, brightness*(0.32*gas*(1.0 + emission) + 0.12*bloom));
  vec3 color = shadow*(1.0-outside) + bg * smoothstep(1.06,1.30,r) * (1.0-opacity);
  // Let the disk go completely dark independently of the photon ring.
  vec3 glow = brightness * ((1.0 + 0.81*hue) * bloom * outside + (1.0 + mix(0.82,0.365,outside)*hue) * gas * (1.0 + emission + strands));
  color += glow - 0.38*max(glow - 0.82, vec3(0.0));
  color += halo * (1.0 + hue);
  outputColor = vec4(color,1.0);
}
