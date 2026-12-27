/* 3D hero: the photo is laid over a relief mesh built from its depth map and a virtual
   camera dollies towards the hands. Light spreads from the lamp; fine dust floats in it.
   No dependencies. Returns null when WebGL is unavailable — then the plain photo is used. */
window.createHero3D = function (canvas, img, depthUrl, onReady, onLost) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'high-performance' });
  if (!gl || !gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)) return null;

  const FAR = 0.42;            // inverse distance of the farthest wall (nearest object = 1)
  const FOCUS_INV = 0.84;      // inverse distance of the hands
  const DOLLY = (1 - 1 / 1.22) / FOCUS_INV; // hands end up exactly 1.22× larger

  const common = `precision highp float;
    uniform vec2 uHalf,uCenter,uFocus,uPointer; uniform float uP,uShift,uTime;
    float dolly(float inv){ return 1./(1.-uP*${DOLLY.toFixed(5)}*inv); }`;

  const photo = program(common + `
    attribute vec2 a; uniform sampler2D uDepth; varying vec2 vUv; varying vec2 vPos;
    void main(){
      float d=texture2D(uDepth,a).r, inv=mix(${FAR},1.,d);
      vec2 base=uCenter+vec2(a.x*2.-1.,1.-a.y*2.)*uHalf;
      vec2 q=uFocus+(base-uFocus)*dolly(inv)*1.03+uPointer*(inv-${FOCUS_INV})*.035;
      q.y+=uShift; vUv=a; vPos=q; gl_Position=vec4(q,.9-1.8*d,1.);
    }`, `precision highp float;
    uniform sampler2D uPhoto; uniform vec2 uFocus; uniform float uP,uL,uShift,uTime,uAspect,uImg,uFade; varying vec2 vUv,vPos;
    void main(){
      vec3 c=texture2D(uPhoto,vUv).rgb;
      float r=length((vUv-vec2(.2,.6))*vec2(uImg,1.));
      float fl=1.+(sin(uTime*2.1)+sin(uTime*3.7+1.)*.6+sin(uTime*7.3)*.25)*.035*exp(-r*2.2);
      float spread=smoothstep(0.,1.,clamp(uL*1.75-r*.75,0.,1.));
      float b=(mix(.06,1.18,spread)+.3*exp(-r*r*26.)*(1.-spread))*fl;
      c=mix(vec3(.051,.035,.024),c*(.6+.4*spread),b);
      float g=1.-smoothstep(0.,1.2,length((vPos-uFocus-vec2(0.,uShift))*vec2(uAspect,1.)/max(uAspect,1.)));
      c=1.-(1.-c)*(1.-vec3(.788,.541,.235)*.13*g*uL);
      c=mix(c,vec3(.051,.035,.024),uFade*smoothstep(.8,.985,vUv.y)); // hide the photo's lower edge
      gl_FragColor=vec4(c,1.);
    }`);

  const dust = program(common + `
    attribute vec4 a; uniform float uL,uDpr; varying float vA;
    void main(){
      float inv=mix(.45,1.35,a.z), t=uTime*(.012+.02*a.w);
      vec2 b=vec2(fract(a.x+t*.6+.02*sin(uTime*.3+a.w*30.)),fract(a.y+t))*2.3-1.15;
      vec2 q=uFocus+(b-uFocus)*dolly(inv)+uPointer*(inv-${FOCUS_INV})*.05;
      float tw=.5+.5*sin(uTime*(.4+a.w)+a.x*40.);
      float edge=smoothstep(1.15,.8,abs(b.y))*smoothstep(1.15,.8,abs(b.x));
      vA=uL*edge*tw*mix(.5,.16,a.z)*smoothstep(1.7,.1,length(b-vec2(-.5,-.1)));
      gl_Position=vec4(q,0.,1.); gl_PointSize=uDpr*mix(1.4,6.5,a.z*a.z);
    }`, `precision mediump float; varying float vA;
    void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(1.,.72,.4)*vA*smoothstep(1.,.1,r),1.); }`);
  if (!photo || !dust) return null;

  // relief mesh
  const NX = 200, NY = 170, v = new Float32Array((NX + 1) * (NY + 1) * 2), ix = new Uint16Array(NX * NY * 6);
  for (let y = 0, k = 0; y <= NY; y++) for (let x = 0; x <= NX; x++) { v[k++] = x / NX; v[k++] = y / NY; }
  for (let y = 0, k = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
    const i = y * (NX + 1) + x, j = i + NX + 1;
    ix[k++] = i; ix[k++] = j; ix[k++] = i + 1; ix[k++] = i + 1; ix[k++] = j; ix[k++] = j + 1;
  }
  const N = 110, seeds = Float32Array.from({ length: N * 4 }, Math.random);
  const vb = buffer(gl.ARRAY_BUFFER, v), ib = buffer(gl.ELEMENT_ARRAY_BUFFER, ix), db = buffer(gl.ARRAY_BUFFER, seeds);

  let ready = false, W = 0, H = 0, dpr = 1;
  const depth = new Image();
  depth.src = depthUrl;
  Promise.all([depth.decode(), img.decode()]).then(() => {
    texture(0, img); texture(1, depth);
    ready = !gl.isContextLost() && gl.getError() === 0;
    if (ready) onReady();
  }).catch(() => {});
  canvas.addEventListener('webglcontextlost', () => { ready = false; onLost(); });

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(p)); return null; }
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); }
    return { p, u, a: gl.getAttribLocation(p, 'a') };
  }
  function buffer(target, data) { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; }
  function texture(unit, source) {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  }

  return {
    get ready() { return ready; },
    resize(w, h) {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.width = Math.round(w * dpr); H = canvas.height = Math.round(h * dpr);
    },
    /* s: { p eased, light, posX, posY (0..1, like object-position), fx, fy (focus 0..1), shift (0..1 of height, up), fade (0..1, darkens the lower edge), px, py, time } */
    render(s) {
      if (!ready || !W) return;
      const A = img.naturalWidth / img.naturalHeight, a = W / H;
      const hx = a > A ? 1 : A / a, hy = a > A ? a / A : 1;
      const cx = (hx - 1) * (1 - 2 * s.posX), cy = -(hy - 1) * (1 - 2 * s.posY);
      const f = [cx + (s.fx * 2 - 1) * hx, cy + (1 - s.fy * 2) * hy];
      const set = ({ p, u }) => {
        gl.useProgram(p);
        gl.uniform2f(u.uHalf, hx, hy); gl.uniform2f(u.uCenter, cx, cy); gl.uniform2f(u.uFocus, f[0], f[1]);
        gl.uniform2f(u.uPointer, s.px, s.py); gl.uniform1f(u.uP, s.p); gl.uniform1f(u.uL, s.light);
        gl.uniform1f(u.uShift, s.shift * 2); gl.uniform1f(u.uTime, s.time);
        gl.uniform1f(u.uAspect, a); gl.uniform1f(u.uImg, A); gl.uniform1f(u.uFade, s.fade); gl.uniform1f(u.uDpr, dpr);
        gl.uniform1i(u.uPhoto, 0); gl.uniform1i(u.uDepth, 1);
      };
      gl.viewport(0, 0, W, H);
      gl.clearColor(.051, .035, .024, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      set(photo);
      gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.enableVertexAttribArray(photo.a); gl.vertexAttribPointer(photo.a, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.drawElements(gl.TRIANGLES, ix.length, gl.UNSIGNED_SHORT, 0);
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      set(dust);
      gl.bindBuffer(gl.ARRAY_BUFFER, db); gl.enableVertexAttribArray(dust.a); gl.vertexAttribPointer(dust.a, 4, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.POINTS, 0, N);
    }
  };
};
