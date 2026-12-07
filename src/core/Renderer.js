// ============================================================================
// Rendu : WebGL2, ombres douces, post-traitement maison (bloom contrôlé,
// tone mapping ACES, vignettage, étalonnage froid/vert), trois niveaux de
// qualité et résolution dynamique.
// ============================================================================
'use strict';

const QUALITY = {
  low: { label: 'Faible', pixelRatio: 0.85, shadows: false, shadowMap: 0, bloom: false, lights: 5, dust: 250, msaa: 0, pointShadows: 0, fogDensity: 0.028 },
  high: { label: 'Élevé', pixelRatio: 1.0, shadows: true, shadowMap: 2048, bloom: true, lights: 9, dust: 600, msaa: 4, pointShadows: 0, fogDensity: 0.024 },
  ultra: { label: 'Ultra', pixelRatio: 1.5, shadows: true, shadowMap: 4096, bloom: true, lights: 14, dust: 1000, msaa: 4, pointShadows: 1, fogDensity: 0.022 },
};

class GameRenderer {
  constructor(canvas, quality) {
    this.canvas = canvas; this.qualityName = quality; this.q = QUALITY[quality];
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    const r = this.renderer;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = true;
    TexGen.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy());
    this.dynScale = 1; this.frameTimes = []; this.dynamic = true;
    this.exposure = 1.15; this.brightness = 1.0;
    this._initPost();
    this.setQuality(quality);
  }
  _initPost() {
    const rt = (w, h, samples) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: samples || 0, depthBuffer: true, colorSpace: THREE.LinearSRGBColorSpace });
    this.rtScene = rt(4, 4, 4);
    this.rtBright = rt(4, 4); this.rtBlurA = rt(4, 4); this.rtBlurB = rt(4, 4); this.rtBlurC = rt(4, 4); this.rtBlurD = rt(4, 4);
    this.postScene = new THREE.Scene(); this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.postScene.add(this.quad);
    const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    this.matBright = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, uThresh: { value: 1.0 } }, vertexShader: vs, depthTest: false, depthWrite: false,
      fragmentShader: 'uniform sampler2D tSrc; uniform float uThresh; varying vec2 vUv; void main(){ vec3 c = texture2D(tSrc, vUv).rgb; float l = max(c.r, max(c.g, c.b)); float k = smoothstep(uThresh, uThresh*1.8, l); gl_FragColor = vec4(c*k, 1.0); }' });
    this.matBlur = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } }, vertexShader: vs, depthTest: false, depthWrite: false,
      fragmentShader: 'uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv; void main(){ vec3 c = texture2D(tSrc, vUv).rgb*0.227; c += texture2D(tSrc, vUv+uDir*1.385).rgb*0.316; c += texture2D(tSrc, vUv-uDir*1.385).rgb*0.316; c += texture2D(tSrc, vUv+uDir*3.231).rgb*0.07; c += texture2D(tSrc, vUv-uDir*3.231).rgb*0.07; gl_FragColor = vec4(c,1.0); }' });
    this.matComposite = new THREE.ShaderMaterial({
      uniforms: { tScene: { value: null }, tBloom1: { value: null }, tBloom2: { value: null }, uBloom: { value: 0.55 }, uExposure: { value: 1.15 }, uTime: { value: 0 }, uVignette: { value: 1.0 },
        uHurt: { value: 0 }, uLegi: { value: 0 }, uSmoke: { value: 0 }, uFade: { value: 0 }, uTint: { value: new THREE.Vector3(0, 0, 0) }, uBright: { value: 1.0 } },
      vertexShader: vs, depthTest: false, depthWrite: false,
      fragmentShader: `uniform sampler2D tScene, tBloom1, tBloom2; uniform float uBloom, uExposure, uTime, uVignette, uHurt, uLegi, uSmoke, uFade, uBright; uniform vec3 uTint; varying vec2 vUv;
        vec3 RRTAndODTFit(vec3 v){ vec3 a = v*(v+0.0245786)-0.000090537; vec3 b = v*(0.983729*v+0.4329510)+0.238081; return a/b; }
        vec3 ACES(vec3 c){ const mat3 i = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777); const mat3 o = mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602); c = i*c; c = RRTAndODTFit(c); c = o*c; return clamp(c,0.0,1.0); }
        vec3 toSRGB(vec3 c){ return mix(c*12.92, pow(c, vec3(1.0/2.4))*1.055-0.055, step(0.0031308, c)); }
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
        void main(){ vec2 uv = vUv;
          if (uLegi > 0.0) { uv += vec2(sin(uv.y*30.0+uTime*4.0), cos(uv.x*25.0+uTime*3.0))*0.004*uLegi; }
          vec3 c = texture2D(tScene, uv).rgb;
          if (uLegi > 0.0) { c.r = mix(c.r, texture2D(tScene, uv+vec2(0.004*uLegi,0.0)).r, 0.7); c.b = mix(c.b, texture2D(tScene, uv-vec2(0.004*uLegi,0.0)).b, 0.7); }
          vec3 bl = texture2D(tBloom1, uv).rgb*0.6 + texture2D(tBloom2, uv).rgb*0.9;
          c += bl * uBloom;
          c *= uExposure * uBright;
          c = ACES(c);
          // étalonnage : ombres froides/vertes, hautes lumières chaudes
          float l = dot(c, vec3(0.299,0.587,0.114));
          c = mix(c, c*vec3(0.88,1.0,1.02) + vec3(0.0,0.008,0.01), (1.0-l)*0.5);
          c = mix(c, c*vec3(1.05,1.0,0.92), l*0.35);
          c += uTint;
          vec2 q = vUv - 0.5; float vig = 1.0 - dot(q,q)*1.05*uVignette; c *= clamp(vig, 0.0, 1.0);
          if (uHurt > 0.0) { c = mix(c, c*vec3(1.4,0.5,0.5), uHurt*smoothstep(0.15,0.75,length(q)*1.6)); }
          if (uSmoke > 0.0) { float n = h(floor(vUv*200.0)+floor(uTime*10.0)); c = mix(c, c*0.6 + vec3(0.02)*n, uSmoke*smoothstep(0.2,0.7,length(q)*1.5)); }
          if (uLegi > 0.0) { c = mix(c, c*vec3(0.75,0.8,1.25), uLegi*0.45); }
          c = mix(c, vec3(0.0), uFade);
          c = toSRGB(c);
          c += (h(vUv*1000.0+uTime)-0.5)/255.0;
          gl_FragColor = vec4(c, 1.0); }`,
    });
    this.matCopy = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null } }, vertexShader: vs, depthTest: false, depthWrite: false, fragmentShader: 'uniform sampler2D tSrc; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tSrc, vUv); }' });
  }
  setQuality(name) {
    this.qualityName = name; this.q = QUALITY[name];
    this.renderer.shadowMap.enabled = this.q.shadows;
    this.rtScene.samples = this.q.msaa;
    this.resize();
  }
  get usePost() { return this.q.bloom; }
  resize() {
    const w = innerWidth, h = innerHeight;
    const pr = Math.min(window.devicePixelRatio || 1, 2) * this.q.pixelRatio * this.dynScale;
    this.pixelRatio = clamp(pr, 0.5, 2.5);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    const W = Math.max(2, Math.floor(w * this.pixelRatio)), H = Math.max(2, Math.floor(h * this.pixelRatio));
    this.width = W; this.height = H;
    this.rtScene.setSize(W, H);
    const bw = Math.max(2, W >> 2), bh = Math.max(2, H >> 2);
    this.rtBright.setSize(bw, bh); this.rtBlurA.setSize(bw, bh); this.rtBlurB.setSize(bw, bh);
    this.rtBlurC.setSize(Math.max(2, bw >> 1), Math.max(2, bh >> 1)); this.rtBlurD.setSize(Math.max(2, bw >> 1), Math.max(2, bh >> 1));
  }
  _pass(mat, target) { this.quad.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.postScene, this.postCam); }
  render(scene, camera, t) {
    const r = this.renderer;
    if (!this.usePost) {
      r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = this.exposure * this.brightness;
      r.setRenderTarget(null); r.render(scene, camera); this.stats = { calls: r.info.render.calls, tris: r.info.render.triangles }; return;
    }
    r.toneMapping = THREE.NoToneMapping;
    r.setRenderTarget(this.rtScene); r.render(scene, camera); this.stats = { calls: r.info.render.calls, tris: r.info.render.triangles };
    this.matBright.uniforms.tSrc.value = this.rtScene.texture; this._pass(this.matBright, this.rtBright);
    this.matBlur.uniforms.tSrc.value = this.rtBright.texture; this.matBlur.uniforms.uDir.value.set(1 / this.rtBright.width, 0); this._pass(this.matBlur, this.rtBlurA);
    this.matBlur.uniforms.tSrc.value = this.rtBlurA.texture; this.matBlur.uniforms.uDir.value.set(0, 1 / this.rtBright.height); this._pass(this.matBlur, this.rtBlurB);
    this.matBlur.uniforms.tSrc.value = this.rtBlurB.texture; this.matBlur.uniforms.uDir.value.set(2 / this.rtBlurC.width, 0); this._pass(this.matBlur, this.rtBlurC);
    this.matBlur.uniforms.tSrc.value = this.rtBlurC.texture; this.matBlur.uniforms.uDir.value.set(0, 2 / this.rtBlurC.height); this._pass(this.matBlur, this.rtBlurD);
    const u = this.matComposite.uniforms;
    u.tScene.value = this.rtScene.texture; u.tBloom1.value = this.rtBlurB.texture; u.tBloom2.value = this.rtBlurD.texture; u.uTime.value = t; u.uExposure.value = this.exposure; u.uBright.value = this.brightness;
    this._pass(this.matComposite, null);
  }
  // Résolution dynamique : vise ~55 i/s en Élevé/Ultra, ~30 en Faible
  trackFrame(dt) {
    if (!this.dynamic) return;
    this.frameTimes.push(dt); if (this.frameTimes.length < 45) return;
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length; this.frameTimes.length = 0;
    const target = this.qualityName === 'low' ? 1 / 30 : 1 / 55;
    let s = this.dynScale;
    if (avg > target * 1.15) s = Math.max(0.55, s - 0.08); else if (avg < target * 0.8) s = Math.min(1, s + 0.05);
    if (Math.abs(s - this.dynScale) > 0.01) { this.dynScale = s; this.resize(); }
  }
  setEffects(o) { const u = this.matComposite.uniforms; for (const k in o) if (u[k]) { if (u[k].value && u[k].value.isVector3) u[k].value.copy(o[k]); else u[k].value = o[k]; } }
}
