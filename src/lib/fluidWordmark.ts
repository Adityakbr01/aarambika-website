/**
 * Cursor-driven fluid distortion for a single typographic element.
 *
 * A compact GPU fluid solver — semi-Lagrangian advection, vorticity confinement
 * and Jacobi pressure projection, in the spirit of Pavel Dobryakov's WebGL
 * Fluid Simulation and react-fluid-distortion — drives a composite shader that
 * refracts the wordmark and leaves a warm champagne dye trail behind the cursor.
 *
 * Everything runs on a small self-contained WebGL2 canvas; if float render
 * targets or WebGL2 are unavailable the caller simply keeps its DOM text.
 */

export interface FluidWordmarkOptions {
  /** Wordmark copy; rendered uppercase to match the CSS. */
  text: string
  /** Resting text opacity (matches the CSS color alpha). */
  baseOpacity?: number
  /** Opacity while the pointer is over the wordmark. */
  hoverOpacity?: number
}

export interface FluidWordmarkHandle {
  destroy(): void
}

const MAX_DPR = 2
const SIM_WIDTH = 256
const PRESSURE_ITERATIONS = 22
const PRESSURE_CARRY = 0.82
const VELOCITY_DISSIPATION = 0.85
const DYE_DISSIPATION = 0.72
const VORTICITY = 36
const SPLAT_FORCE = 38
const VELOCITY_RADIUS = 0.0034
const DYE_RADIUS = 0.012
const DISTORTION = 0.055
const GLOW = 0.19
const BOOST = 1.55
const DYE_COLOR: readonly [number, number, number] = [0.96, 0.8, 0.54]
const ACTIVE_MS = 4800
const MAX_QUEUED_SPLATS = 40

const VERTEX_SHADER = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

const CLEAR_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTexture;
uniform float uScale;
void main() {
  fragColor = uScale * texture(uTexture, vUv);
}`

const SPLAT_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTarget;
uniform float uAspect;
uniform vec2 uPoint;
uniform vec3 uColor;
uniform float uRadius;
void main() {
  vec2 p = vUv - uPoint;
  p.x *= uAspect;
  vec3 base = texture(uTarget, vUv).xyz;
  float falloff = exp(-dot(p, p) / uRadius);
  fragColor = vec4(base + falloff * uColor, 1.0);
}`

const ADVECTION_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uVelocity;
uniform sampler2D uSource;
uniform float uDt;
uniform float uDissipation;
void main() {
  vec2 coord = vUv - uDt * texture(uVelocity, vUv).xy;
  fragColor = vec4(uDissipation * texture(uSource, coord).rgb, 1.0);
}`

const CURL_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uVelocity;
uniform vec2 uTexel;
void main() {
  float L = texture(uVelocity, vUv - vec2(uTexel.x, 0.0)).y;
  float R = texture(uVelocity, vUv + vec2(uTexel.x, 0.0)).y;
  float T = texture(uVelocity, vUv + vec2(0.0, uTexel.y)).x;
  float B = texture(uVelocity, vUv - vec2(0.0, uTexel.y)).x;
  fragColor = vec4(0.5 * (R - L - T + B), 0.0, 0.0, 1.0);
}`

const VORTICITY_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uVelocity;
uniform sampler2D uCurl;
uniform vec2 uTexel;
uniform float uCurlStrength;
uniform float uDt;
void main() {
  float L = texture(uCurl, vUv - vec2(uTexel.x, 0.0)).x;
  float R = texture(uCurl, vUv + vec2(uTexel.x, 0.0)).x;
  float T = texture(uCurl, vUv + vec2(0.0, uTexel.y)).x;
  float B = texture(uCurl, vUv - vec2(0.0, uTexel.y)).x;
  float C = texture(uCurl, vUv).x;
  vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
  force /= length(force) + 1e-4;
  force *= uCurlStrength * C;
  force.y *= -1.0;
  vec2 vel = texture(uVelocity, vUv).xy;
  fragColor = vec4(vel + force * uDt, 0.0, 1.0);
}`

const DIVERGENCE_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uVelocity;
uniform vec2 uTexel;
void main() {
  vec2 C = texture(uVelocity, vUv).xy;
  float L = texture(uVelocity, vUv - vec2(uTexel.x, 0.0)).x;
  float R = texture(uVelocity, vUv + vec2(uTexel.x, 0.0)).x;
  float T = texture(uVelocity, vUv + vec2(0.0, uTexel.y)).y;
  float B = texture(uVelocity, vUv - vec2(0.0, uTexel.y)).y;
  if (vUv.x - uTexel.x < 0.0) L = -C.x;
  if (vUv.x + uTexel.x > 1.0) R = -C.x;
  if (vUv.y + uTexel.y > 1.0) T = -C.y;
  if (vUv.y - uTexel.y < 0.0) B = -C.y;
  fragColor = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
}`

const PRESSURE_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uPressure;
uniform sampler2D uDivergence;
uniform vec2 uTexel;
void main() {
  float L = texture(uPressure, vUv - vec2(uTexel.x, 0.0)).x;
  float R = texture(uPressure, vUv + vec2(uTexel.x, 0.0)).x;
  float T = texture(uPressure, vUv + vec2(0.0, uTexel.y)).x;
  float B = texture(uPressure, vUv - vec2(0.0, uTexel.y)).x;
  float divergence = texture(uDivergence, vUv).x;
  fragColor = vec4(0.25 * (L + R + B + T - divergence), 0.0, 0.0, 1.0);
}`

const GRADIENT_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uPressure;
uniform sampler2D uVelocity;
uniform vec2 uTexel;
void main() {
  float L = texture(uPressure, vUv - vec2(uTexel.x, 0.0)).x;
  float R = texture(uPressure, vUv + vec2(uTexel.x, 0.0)).x;
  float T = texture(uPressure, vUv + vec2(0.0, uTexel.y)).x;
  float B = texture(uPressure, vUv - vec2(0.0, uTexel.y)).x;
  vec2 vel = texture(uVelocity, vUv).xy - vec2(R - L, T - B);
  fragColor = vec4(vel, 0.0, 1.0);
}`

const COMPOSITE_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uText;
uniform sampler2D uVelocity;
uniform sampler2D uDye;
uniform vec2 uTexel;
uniform float uPixel;
uniform float uAspect;
uniform float uHover;
uniform float uDistortion;
uniform float uBaseOpacity;
uniform float uHoverOpacity;
uniform float uEnergy;
uniform float uGlow;

float glyph(vec2 uv) {
  return texture(uText, clamp(uv, vec2(0.0), vec2(1.0))).a;
}

void main() {
  vec2 vel = texture(uVelocity, vUv).xy;
  vec3 dye = texture(uDye, vUv).rgb;
  float density = clamp(length(dye), 0.0, 2.4);

  // Refract the wordmark through the velocity field.
  vec2 warped = vUv - vel * uDistortion;

  // Aspect-corrected flow direction drives a subtle chromatic split.
  vec2 flow = vec2(vel.x * uAspect, vel.y);
  float flowLen = length(flow);
  vec2 flowDir = flow / (flowLen + 1e-5);
  float spread = (0.9 + density * 1.9) * 2.4 * uPixel;
  vec2 dispUv = vec2(flowDir.x / uAspect, flowDir.y) * spread;

  float mR = glyph(warped + dispUv);
  float mG = glyph(warped);
  float mB = glyph(warped - dispUv);

  float baseA = mix(uBaseOpacity, uHoverOpacity, uHover);
  float boost = 1.0 + clamp(density * 1.25 + flowLen * 0.35, 0.0, 2.6) * uEnergy;

  vec3 ivory = vec3(0.9725, 0.9608, 0.9333);
  vec3 champagne = vec3(0.901, 0.784, 0.525);
  vec3 tint = mix(ivory, champagne, clamp(density * 0.65, 0.0, 0.9));

  float aR = clamp(mR * baseA * boost, 0.0, 1.0);
  float aG = clamp(mG * baseA * boost, 0.0, 1.0);
  float aB = clamp(mB * baseA * boost, 0.0, 1.0);
  vec3 glyphPremul = vec3(aR, aG, aB) * tint;
  float glyphAlpha = max(aR, max(aG, aB));

  // Warm liquid light suspended in the field.
  float glow = smoothstep(0.03, 0.85, density) * uGlow;
  vec3 glowTint = mix(
    vec3(0.78, 0.56, 0.28),
    vec3(1.0, 0.88, 0.66),
    clamp(density * 0.55, 0.0, 1.0)
  );
  vec3 premul = glyphPremul + glowTint * glow * (1.0 - 0.4 * glyphAlpha);
  float alpha = clamp(glyphAlpha + glow * (1.0 - glyphAlpha), 0.0, 1.0);

  fragColor = vec4(premul, alpha);
}`

interface Fbo {
  tex: WebGLTexture
  fbo: WebGLFramebuffer
  width: number
  height: number
}

interface DoubleFbo {
  read: Fbo
  write: Fbo
  swap(): void
}

interface CompiledProgram {
  program: WebGLProgram
  u: Record<string, WebGLUniformLocation>
}

interface Splat {
  x: number
  y: number
  du: number
  dv: number
  dye: number
  size: number
}

const clamp01 = (value: number) => (value < 0 ? 0 : value > 1 ? 1 : value)

export function createFluidWordmark(
  host: HTMLElement,
  canvas: HTMLCanvasElement,
  options: FluidWordmarkOptions,
): FluidWordmarkHandle | null {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'low-power',
  })
  if (!gl) return null
  const floatTargets =
    gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float')
  if (!floatTargets) return null

  const baseOpacity = options.baseOpacity ?? 0.09
  const hoverOpacity = options.hoverOpacity ?? 0.14

  let disposed = false
  const controller = new AbortController()

  // ------------------------------------------------------------------ shaders
  const compile = (type: number, source: string): WebGLShader | null => {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn('[fluid-wordmark] shader compile failed:', gl.getShaderInfoLog(shader))
      gl.deleteShader(shader)
      return null
    }
    return shader
  }

  const vertexShader = compile(gl.VERTEX_SHADER, VERTEX_SHADER)
  if (!vertexShader) return null

  const buildProgram = (fragmentSource: string): CompiledProgram | null => {
    const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource)
    if (!fragment) return null
    const program = gl.createProgram()
    if (!program) {
      gl.deleteShader(fragment)
      return null
    }
    gl.attachShader(program, vertexShader)
    gl.attachShader(program, fragment)
    gl.linkProgram(program)
    gl.deleteShader(fragment)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn('[fluid-wordmark] program link failed:', gl.getProgramInfoLog(program))
      gl.deleteProgram(program)
      return null
    }
    const u: Record<string, WebGLUniformLocation> = {}
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(program, i)
      if (!info) continue
      const loc = gl.getUniformLocation(program, info.name)
      if (loc) u[info.name] = loc
    }
    return { program, u }
  }

  const programs = {
    clear: buildProgram(CLEAR_FRAGMENT),
    splat: buildProgram(SPLAT_FRAGMENT),
    advection: buildProgram(ADVECTION_FRAGMENT),
    curl: buildProgram(CURL_FRAGMENT),
    vorticity: buildProgram(VORTICITY_FRAGMENT),
    divergence: buildProgram(DIVERGENCE_FRAGMENT),
    pressure: buildProgram(PRESSURE_FRAGMENT),
    gradient: buildProgram(GRADIENT_FRAGMENT),
    composite: buildProgram(COMPOSITE_FRAGMENT),
  }

  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)

  const destroyPrograms = () => {
    gl.deleteShader(vertexShader)
    gl.deleteVertexArray(vao)
    for (const p of Object.values(programs)) {
      if (p) gl.deleteProgram(p.program)
    }
  }

  const missingPrograms = Object.entries(programs)
    .filter(([, p]) => !p)
    .map(([name]) => name)
  if (missingPrograms.length > 0) {
    destroyPrograms()
    return null
  }

  // Every program is present past this point; narrow the types.
  const P = programs as {
    clear: CompiledProgram
    splat: CompiledProgram
    advection: CompiledProgram
    curl: CompiledProgram
    vorticity: CompiledProgram
    divergence: CompiledProgram
    pressure: CompiledProgram
    gradient: CompiledProgram
    composite: CompiledProgram
  }

  // ------------------------------------------------------------------ targets
  const createFbo = (width: number, height: number): Fbo | null => {
    const tex = gl.createTexture()
    const fbo = gl.createFramebuffer()
    if (!tex || !fbo) {
      if (tex) gl.deleteTexture(tex)
      if (fbo) gl.deleteFramebuffer(fbo)
      return null
    }
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER)
    if (status !== gl.FRAMEBUFFER_COMPLETE) {
      gl.deleteTexture(tex)
      gl.deleteFramebuffer(fbo)
      return null
    }
    gl.viewport(0, 0, width, height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    return { tex, fbo, width, height }
  }

  const disposeFbo = (fbo: Fbo | null) => {
    if (!fbo) return
    gl.deleteTexture(fbo.tex)
    gl.deleteFramebuffer(fbo.fbo)
  }

  const createDoubleFbo = (width: number, height: number): DoubleFbo | null => {
    const a = createFbo(width, height)
    const b = createFbo(width, height)
    if (!a || !b) {
      disposeFbo(a)
      disposeFbo(b)
      return null
    }
    const pair: DoubleFbo = {
      read: a,
      write: b,
      swap() {
        const current = pair.read
        pair.read = pair.write
        pair.write = current
      },
    }
    return pair
  }

  const disposeDoubleFbo = (pair: DoubleFbo | null) => {
    if (!pair) return
    disposeFbo(pair.read)
    disposeFbo(pair.write)
  }

  let velocity: DoubleFbo | null = null
  let dye: DoubleFbo | null = null
  let pressure: DoubleFbo | null = null
  let divergence: Fbo | null = null
  let curlFbo: Fbo | null = null

  const disposeTargets = () => {
    disposeDoubleFbo(velocity)
    disposeDoubleFbo(dye)
    disposeDoubleFbo(pressure)
    disposeFbo(divergence)
    disposeFbo(curlFbo)
    velocity = null
    dye = null
    pressure = null
    divergence = null
    curlFbo = null
  }

  const clearFbo = (fbo: Fbo) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.fbo)
    gl.viewport(0, 0, fbo.width, fbo.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }

  // ------------------------------------------------------------------- text
  const textCanvas = document.createElement('canvas')
  const textCtx = textCanvas.getContext('2d')
  const textTexture = gl.createTexture()
  if (!textCtx || !textTexture) {
    destroyPrograms()
    if (textTexture) gl.deleteTexture(textTexture)
    return null
  }
  gl.bindTexture(gl.TEXTURE_2D, textTexture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)

  const trackedCtx = textCtx as CanvasRenderingContext2D & { letterSpacing?: string }
  // Typed as always-present in modern DOM libs, but older engines lack it.
  const supportsTracking = typeof trackedCtx.letterSpacing === 'string'
  let fittedFontSize = 0

  const buildTextTexture = (cssW: number, cssH: number, dpr: number) => {
    const cs = getComputedStyle(host)
    const family = cs.fontFamily || 'sans-serif'
    const weight = cs.fontWeight || '400'
    const cssFontSize = parseFloat(cs.fontSize) || 100
    const computedTracking = parseFloat(cs.letterSpacing)
    const trackingEm = Number.isFinite(computedTracking) ? computedTracking / cssFontSize : 0
    const padL = parseFloat(cs.paddingLeft) || 0
    const padR = parseFloat(cs.paddingRight) || 0
    const padT = parseFloat(cs.paddingTop) || 0
    const lineHeight = parseFloat(cs.lineHeight)
    const contentW = Math.max(12, cssW - padL - padR)
    const display = options.text.toUpperCase()

    const setFont = (sizeCss: number) => {
      trackedCtx.font = `${weight} ${sizeCss}px ${family}`
      if (supportsTracking) trackedCtx.letterSpacing = `${trackingEm * sizeCss}px`
    }
    const widthAt = (sizeCss: number) => {
      setFont(sizeCss)
      if (supportsTracking) return trackedCtx.measureText(display).width
      const chars = Array.from(display)
      const advance = chars.reduce((sum, ch) => sum + trackedCtx.measureText(ch).width, 0)
      return advance + trackingEm * sizeCss * Math.max(0, chars.length - 1)
    }

    const refSize = 100
    const refWidth = widthAt(refSize)
    fittedFontSize = refWidth > 0 ? (contentW / refWidth) * refSize : cssFontSize

    textCanvas.width = canvas.width
    textCanvas.height = canvas.height
    textCtx.setTransform(1, 0, 0, 1, 0, 0)
    textCtx.clearRect(0, 0, textCanvas.width, textCanvas.height)
    textCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
    setFont(fittedFontSize)
    textCtx.textBaseline = 'alphabetic'
    textCtx.fillStyle = '#ffffff'

    const metrics = textCtx.measureText(display)
    const ascent =
      metrics.actualBoundingBoxAscent || metrics.fontBoundingBoxAscent || fittedFontSize * 0.72
    const descent = metrics.actualBoundingBoxDescent || metrics.fontBoundingBoxDescent || 0
    const contentCenterX = padL + contentW / 2
    const lineBox = Number.isFinite(lineHeight) && lineHeight > 0 ? lineHeight : cssH
    const centerY = padT + lineBox / 2
    const baseline = centerY + (ascent - descent) / 2

    if (supportsTracking) {
      textCtx.textAlign = 'center'
      textCtx.fillText(display, contentCenterX, baseline)
    } else {
      textCtx.textAlign = 'left'
      const chars = Array.from(display)
      const spacing = trackingEm * fittedFontSize
      const widths = chars.map((ch) => textCtx.measureText(ch).width)
      const total =
        widths.reduce((sum, w) => sum + w, 0) + spacing * Math.max(0, chars.length - 1)
      let x = contentCenterX - total / 2
      for (let i = 0; i < chars.length; i++) {
        textCtx.fillText(chars[i], x, baseline)
        x += widths[i] + spacing
      }
    }

    gl.bindTexture(gl.TEXTURE_2D, textTexture)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textCanvas)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  }

  // -------------------------------------------------------------- sim state
  let cssW = 0
  let cssH = 0
  let aspect = 1
  let hover = 0
  let hoverTarget = 0
  let lastSplat = -Infinity
  let running = false
  let rafId = 0
  let lastFrame = 0
  let visible = true
  let lastPointerX = 0
  let lastPointerY = 0
  let hasPointer = false
  const splats: Splat[] = []

  const bind = (program: CompiledProgram, target: Fbo | null) => {
    gl.useProgram(program.program)
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null)
    if (target) gl.viewport(0, 0, target.width, target.height)
    else gl.viewport(0, 0, canvas.width, canvas.height)
  }

  const bindTexture = (
    program: CompiledProgram,
    name: string,
    texture: WebGLTexture,
    unit: number,
  ) => {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.uniform1i(program.u[name], unit)
  }

  const draw = () => {
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  const applySplats = () => {
    if (!velocity || !dye) {
      splats.length = 0
      return
    }
    for (const s of splats) {
      // Velocity impulse
      bind(P.splat, velocity.write)
      bindTexture(P.splat, 'uTarget', velocity.read.tex, 0)
      gl.uniform2f(P.splat.u.uPoint, s.x, s.y)
      gl.uniform1f(P.splat.u.uAspect, aspect)
      gl.uniform1f(P.splat.u.uRadius, VELOCITY_RADIUS * s.size)
      gl.uniform3f(P.splat.u.uColor, s.du * SPLAT_FORCE, s.dv * SPLAT_FORCE, 0)
      draw()
      velocity.swap()

      // Dye deposit
      bind(P.splat, dye.write)
      bindTexture(P.splat, 'uTarget', dye.read.tex, 0)
      gl.uniform2f(P.splat.u.uPoint, s.x, s.y)
      gl.uniform1f(P.splat.u.uAspect, aspect)
      gl.uniform1f(P.splat.u.uRadius, DYE_RADIUS * s.size)
      gl.uniform3f(
        P.splat.u.uColor,
        DYE_COLOR[0] * s.dye,
        DYE_COLOR[1] * s.dye,
        DYE_COLOR[2] * s.dye,
      )
      draw()
      dye.swap()
    }
    splats.length = 0
  }

  const step = (dt: number) => {
    if (!velocity || !dye || !pressure || !divergence || !curlFbo) return
    const texelX = 1 / velocity.read.width
    const texelY = 1 / velocity.read.height

    // Vorticity: curl field then confinement force.
    bind(P.curl, curlFbo)
    bindTexture(P.curl, 'uVelocity', velocity.read.tex, 0)
    gl.uniform2f(P.curl.u.uTexel, texelX, texelY)
    draw()

    bind(P.vorticity, velocity.write)
    bindTexture(P.vorticity, 'uVelocity', velocity.read.tex, 0)
    bindTexture(P.vorticity, 'uCurl', curlFbo.tex, 1)
    gl.uniform2f(P.vorticity.u.uTexel, texelX, texelY)
    gl.uniform1f(P.vorticity.u.uCurlStrength, VORTICITY)
    gl.uniform1f(P.vorticity.u.uDt, dt)
    draw()
    velocity.swap()

    // Divergence
    bind(P.divergence, divergence)
    bindTexture(P.divergence, 'uVelocity', velocity.read.tex, 0)
    gl.uniform2f(P.divergence.u.uTexel, texelX, texelY)
    draw()

    // Pressure: carry a little of the previous solution, then Jacobi relax.
    bind(P.clear, pressure.write)
    bindTexture(P.clear, 'uTexture', pressure.read.tex, 0)
    gl.uniform1f(P.clear.u.uScale, PRESSURE_CARRY)
    draw()
    pressure.swap()

    for (let i = 0; i < PRESSURE_ITERATIONS; i++) {
      bind(P.pressure, pressure.write)
      bindTexture(P.pressure, 'uPressure', pressure.read.tex, 0)
      bindTexture(P.pressure, 'uDivergence', divergence.tex, 1)
      gl.uniform2f(P.pressure.u.uTexel, texelX, texelY)
      draw()
      pressure.swap()
    }

    // Project velocity to be divergence-free.
    bind(P.gradient, velocity.write)
    bindTexture(P.gradient, 'uPressure', pressure.read.tex, 0)
    bindTexture(P.gradient, 'uVelocity', velocity.read.tex, 1)
    gl.uniform2f(P.gradient.u.uTexel, texelX, texelY)
    draw()
    velocity.swap()

    // Advect velocity.
    bind(P.advection, velocity.write)
    bindTexture(P.advection, 'uVelocity', velocity.read.tex, 0)
    bindTexture(P.advection, 'uSource', velocity.read.tex, 1)
    gl.uniform1f(P.advection.u.uDt, dt)
    gl.uniform1f(P.advection.u.uDissipation, 1 / (1 + VELOCITY_DISSIPATION * dt))
    draw()
    velocity.swap()

    // Advect dye.
    bind(P.advection, dye.write)
    bindTexture(P.advection, 'uVelocity', velocity.read.tex, 0)
    bindTexture(P.advection, 'uSource', dye.read.tex, 1)
    gl.uniform1f(P.advection.u.uDt, dt)
    gl.uniform1f(P.advection.u.uDissipation, 1 / (1 + DYE_DISSIPATION * dt))
    draw()
    dye.swap()
  }

  const render = () => {
    if (!velocity || !dye) return
    bind(P.composite, null)
    bindTexture(P.composite, 'uText', textTexture, 0)
    bindTexture(P.composite, 'uVelocity', velocity.read.tex, 1)
    bindTexture(P.composite, 'uDye', dye.read.tex, 2)
    gl.uniform2f(P.composite.u.uTexel, 1 / canvas.width, 1 / canvas.height)
    gl.uniform1f(P.composite.u.uPixel, 1 / canvas.height)
    gl.uniform1f(P.composite.u.uAspect, aspect)
    gl.uniform1f(P.composite.u.uHover, hover)
    gl.uniform1f(P.composite.u.uDistortion, DISTORTION)
    gl.uniform1f(P.composite.u.uBaseOpacity, baseOpacity)
    gl.uniform1f(P.composite.u.uHoverOpacity, hoverOpacity)
    gl.uniform1f(P.composite.u.uEnergy, BOOST)
    gl.uniform1f(P.composite.u.uGlow, GLOW)
    draw()
  }

  const clearFluid = () => {
    if (velocity) {
      clearFbo(velocity.read)
      clearFbo(velocity.write)
    }
    if (dye) {
      clearFbo(dye.read)
      clearFbo(dye.write)
    }
  }

  // ------------------------------------------------------------------ layout
  const allocateTargets = (width: number, height: number) => {
    disposeTargets()
    const ratio = width / height
    const simW = SIM_WIDTH
    const simH = Math.min(SIM_WIDTH, Math.max(32, Math.round(simW / ratio)))
    const dyeW = Math.min(1024, Math.max(256, Math.round(canvas.width * 0.6)))
    const dyeH = Math.max(32, Math.round(dyeW / ratio))
    velocity = createDoubleFbo(simW, simH)
    pressure = createDoubleFbo(simW, simH)
    divergence = createFbo(simW, simH)
    curlFbo = createFbo(simW, simH)
    dye = createDoubleFbo(dyeW, dyeH)
    if (!velocity || !pressure || !divergence || !curlFbo || !dye) {
      disposeTargets()
      return false
    }
    return true
  }

  const syncSize = () => {
    if (disposed) return false
    // Use layout dimensions (clientWidth/clientHeight), not getBoundingClientRect:
    // the footer is scaled by a scroll-driven GSAP tween, and the backing store
    // must stay matched to the unscaled layout box so it stays crisp and aligned.
    const width = host.clientWidth
    const height = host.clientHeight
    if (width < 2 || height < 2) return false
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
    const backingW = Math.max(1, Math.round(width * dpr))
    const backingH = Math.max(1, Math.round(height * dpr))
    const sameLayout = Math.abs(width - cssW) < 0.5 && Math.abs(height - cssH) < 0.5
    if (sameLayout && canvas.width === backingW && canvas.height === backingH && velocity) {
      return true
    }
    cssW = width
    cssH = height
    aspect = cssW / cssH
    canvas.width = backingW
    canvas.height = backingH
    if (!allocateTargets(backingW, backingH)) return false
    buildTextTexture(cssW, cssH, dpr)
    hover = hoverTarget
    clearFluid()
    render()
    return true
  }

  // ------------------------------------------------------------------ events
  const ensureRunning = () => {
    if (running || disposed || !visible) return
    running = true
    lastFrame = 0
    rafId = requestAnimationFrame(frame)
  }

  const queueSplat = (
    clientX: number,
    clientY: number,
    deltaXPx: number,
    deltaYPx: number,
    dye: number,
    size: number,
  ) => {
    const rect = host.getBoundingClientRect()
    if (rect.width < 2 || rect.height < 2) return
    const x = clamp01((clientX - rect.left) / rect.width)
    const y = 1 - clamp01((clientY - rect.top) / rect.height)
    splats.push({
      x,
      y,
      du: deltaXPx / rect.width,
      dv: -deltaYPx / rect.height,
      dye,
      size,
    })
    if (splats.length > MAX_QUEUED_SPLATS) splats.splice(0, splats.length - MAX_QUEUED_SPLATS)
    lastSplat = performance.now()
    ensureRunning()
  }

  const frame = (now: number) => {
    rafId = 0
    running = false
    if (disposed) return
    if (!visible) return

    const dt = lastFrame
      ? Math.min(Math.max((now - lastFrame) / 1000, 1 / 240), 1 / 30)
      : 1 / 60
    lastFrame = now

    const ease = 1 - Math.exp(-dt * 10)
    hover += (hoverTarget - hover) * ease
    let hoverMoving = Math.abs(hoverTarget - hover) > 0.002
    if (!hoverMoving) hover = hoverTarget

    if (splats.length > 0) applySplats()

    const fluidAlive = splats.length > 0 || now - lastSplat < ACTIVE_MS
    if (fluidAlive) {
      step(dt)
      render()
    } else if (hoverMoving) {
      render()
    } else {
      clearFluid()
      render()
    }

    if (fluidAlive || hoverMoving) {
      running = true
      lastFrame = now
      rafId = requestAnimationFrame(frame)
    } else {
      lastFrame = 0
    }
  }

  const onPointerEnter = (event: PointerEvent) => {
    lastPointerX = event.clientX
    lastPointerY = event.clientY
    hasPointer = true
    hoverTarget = 1
    ensureRunning()
  }

  const onPointerMove = (event: PointerEvent) => {
    hoverTarget = 1
    if (!hasPointer) {
      lastPointerX = event.clientX
      lastPointerY = event.clientY
      hasPointer = true
      ensureRunning()
      return
    }
    const rawX = event.clientX - lastPointerX
    const rawY = event.clientY - lastPointerY
    lastPointerX = event.clientX
    lastPointerY = event.clientY
    const distance = Math.hypot(rawX, rawY)
    if (distance < 0.4) return

    // Clamp violent pointer jumps so the fluid stays composed.
    const limit = 78
    const scale = distance > limit ? limit / distance : 1
    const dx = rawX * scale
    const dy = rawY * scale
    const pieces = distance > 26 ? Math.min(4, Math.ceil(distance / 22)) : 1
    const dye = Math.min(1.35, 0.3 + distance * 0.035) / pieces
    const startX = event.clientX - dx
    const startY = event.clientY - dy
    for (let i = 0; i < pieces; i++) {
      const t = (i + 1) / pieces
      queueSplat(startX + dx * t, startY + dy * t, dx / pieces, dy / pieces, dye, 1)
    }
  }

  const onPointerDown = (event: PointerEvent) => {
    lastPointerX = event.clientX
    lastPointerY = event.clientY
    hasPointer = true
    hoverTarget = 1
    const count = 8
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.45
      const speed = 16 + Math.random() * 22
      const dx = Math.cos(angle) * speed
      const dy = Math.sin(angle) * speed
      const radius = 2 + Math.random() * 4
      queueSplat(
        event.clientX + Math.cos(angle) * radius,
        event.clientY + Math.sin(angle) * radius,
        dx,
        dy,
        0.55,
        1.9,
      )
    }
    queueSplat(event.clientX, event.clientY, 0, 0, 1.1, 2.4)
  }

  const onPointerLeave = () => {
    hasPointer = false
    hoverTarget = 0
    ensureRunning()
  }

  host.addEventListener('pointerenter', onPointerEnter, { signal: controller.signal, passive: true })
  host.addEventListener('pointermove', onPointerMove, { signal: controller.signal, passive: true })
  host.addEventListener('pointerdown', onPointerDown, { signal: controller.signal, passive: true })
  host.addEventListener('pointerleave', onPointerLeave, { signal: controller.signal, passive: true })
  host.addEventListener('pointercancel', onPointerLeave, { signal: controller.signal, passive: true })

  const resizeObserver = new ResizeObserver(() => {
    if (disposed) return
    const ok = syncSize()
    if (!ok || running) return
    // Keep the canvas crisp after a resize even while idle.
    if (visible) ensureRunning()
  })
  resizeObserver.observe(host)
  const onWindowResize = () => {
    if (disposed) return
    syncSize()
  }
  window.addEventListener('resize', onWindowResize, { signal: controller.signal, passive: true })

  const intersectionObserver = new IntersectionObserver(
    (entries) => {
      visible = entries[entries.length - 1]?.isIntersecting ?? true
      if (visible && (hover !== hoverTarget || performance.now() - lastSplat < ACTIVE_MS)) {
        ensureRunning()
      }
    },
    { rootMargin: '64px' },
  )
  intersectionObserver.observe(host)

  // ------------------------------------------------------------------- start
  if (!syncSize()) {
    resizeObserver.disconnect()
    intersectionObserver.disconnect()
    controller.abort()
    disposeTargets()
    gl.deleteTexture(textTexture)
    destroyPrograms()
    return null
  }

  return {
    destroy() {
      if (disposed) return
      disposed = true
      if (rafId) cancelAnimationFrame(rafId)
      running = false
      controller.abort()
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
      disposeTargets()
      gl.deleteTexture(textTexture)
      destroyPrograms()
    },
  }
}
