'use strict';
// 첫 화면. 앱이 그린 강의 영상에 보는 분의 지금 시각을 새기고, 물 위와 물속이 만나는 물금을 일렁이게 함.
// 영상의 아래쪽 띠에는 바위 앞을 지나는 물고기의 자리가 흑백으로 들어 있어, 새긴 글씨가 물고기 뒤에 놓임(tools/pack.py)
(() => {
  const WAVE = 48; // 물금 위로 물결이 오를 자리(page.css의 --wave)
  const FRAME = [1920, 1288], SCENE = [1920, 1080], STRIP = [328, 208], MATTE = [.66, .28, 1, .66]; // tools/pack.py와 같은 값
  const FACE = [[.722, .408], [.940, .338], [.961, .532], [.741, .566]]; // 글씨를 새길 바위의 면. 왼쪽 위부터 시계 방향
  const LOOK = [.834, .455]; // 화면이 좁을 때 가운데에 둘 자리
  const INK = [1024, 560], KNOTS = 128;

  const en = document.documentElement.lang === 'en', base = document.currentScript.src.replace(/[^/]*$/, ''); // 영어판은 한 칸 아래 폴더에 있음

  const river = document.querySelector('.river'), canvas = river.querySelector('canvas'), hold = river.querySelector('.hold');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return; // 그때는 뒤에 깔린 사진이 보임
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  const VERT = `#version 300 es
in vec2 aPos;void main(){gl_Position=vec4(aPos,0.,1.);}`;
  const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uFilm,uInk;uniform vec2 uSize,uFrom,uSpan;uniform float uDpr,uTime,uTurn,uLift[${KNOTS + 1}];uniform mat3 uWarp;uniform vec4 uMatte;uniform vec2 uCut,uStrip;
out vec4 o;
float lift(float x){float k=clamp(x/uSize.x,0.,1.)*${KNOTS}.,i=min(floor(k),${KNOTS - 1}.),f=k-i;f=f*f*(3.-2.*f);return mix(uLift[int(i)],uLift[int(i)+1],f);}
float level(float x){return ${WAVE}.+lift(x)+3.4*sin(x*.0061+uTime*.55)+2.2*sin(x*.0137-uTime*.83+1.3)+1.1*sin(x*.031+uTime*1.35);}
vec3 film(vec2 p){return texture(uFilm,vec2(clamp(p.x,.0005,.9995),clamp(p.y,.001,.999)*uCut.x)).rgb;}
float fish(vec2 p){vec2 q=(p-uMatte.xy)/(uMatte.zw-uMatte.xy);if(q.x<.01||q.y<.01||q.x>.99||q.y>.99)return 0.;return smoothstep(.10,.80,texture(uFilm,vec2(q.x*uStrip.x,uCut.x+q.y*uStrip.y)).r);}
float ink(vec2 q,float l){vec2 s=textureLod(uInk,q,l).rg;return mix(s.g,s.r,uTurn);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uSize.y*uDpr-gl_FragCoord.y)/uDpr;float y=level(p.x),d=p.y-y,slope=level(p.x+2.)-level(p.x-2.);
  float a=smoothstep(-.6,.6,d);if(a<=0.){o=vec4(0.);return;}
  vec2 s=uFrom+(p-vec2(0.,${WAVE}.))*uSpan;s.x+=slope*uSpan.x*26.*exp(-d/22.);s.y-=(y-${WAVE}.)*uSpan.y*exp(-d/60.); // 물결의 기울기만큼 뒤가 휘어 보임
  vec3 c=film(s);
  vec3 h=uWarp*vec3(s,1.);vec2 q=h.xy/h.z;float x=q.x*2.-1.;q.y+=.035*(x*x-.33);
  if(q.x>-.03&&q.y>-.03&&q.x<1.03&&q.y<1.03){
    vec2 px=1./vec2(${INK[0]}.,${INK[1]}.);float l=log2(max(length(dFdx(q)/px),1.));
    float lum=dot(c,vec3(.3,.59,.11)),n=dot(film(s+vec2(.0022,.0013)),vec3(.3,.59,.11)),grain=lum-n; // 바위의 알갱이를 따라 획의 가장자리가 조금 깨짐
    float m=smoothstep(.30,.62,ink(q,l)+grain*.45),W=max(l,2.6),up=ink(q-vec2(0.,8.)*px,W),dn=ink(q+vec2(0.,8.)*px,W),near=ink(q,max(l,4.2));
    float leaf=smoothstep(.05,.18,c.g-max(c.r,c.b)),k=(1.-leaf)*(1.-fish(s)); // 풀잎과 물고기는 글씨 앞에 있음
    vec3 z=c*(1.+.10*near*(1.-m)); // 둘레는 갈아 낸 듯 조금 밝음
    z=mix(z,vec3(.150,.200,.212)*(.62+.95*lum),m*.82); // 획에 밴 어두운 바위색
    z*=1.-.55*clamp((dn-up)*1.3,0.,1.)*m; // 위쪽 벽의 그늘
    z+=.42*clamp((up-dn)*1.2,0.,1.)*(1.-m*.75)*(.25+lum); // 빛을 받는 아래쪽 턱
    c=mix(c,z,k);
  }
  c=mix(c,c*vec3(.62,.86,.84),.55*exp(-d/7.)); // 물금 바로 아래의 어두운 테
  c=mix(c,vec3(.93,.985,.975),.80*smoothstep(3.2,.4,d)*(.55+.45*clamp(slope*.9+.5,0.,1.))); // 물금에 맺힌 빛
  o=vec4(c*a,a);
}`;
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const id = gl.createProgram();
  gl.attachShader(id, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(id, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(id); gl.useProgram(id);
  const at = (n) => gl.getUniformLocation(id, n);
  const loc = Object.fromEntries(['uFilm', 'uInk', 'uSize', 'uFrom', 'uSpan', 'uDpr', 'uTime', 'uTurn', 'uLift', 'uWarp', 'uMatte', 'uCut', 'uStrip'].map((n) => [n, at(n)]));
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(gl.getAttribLocation(id, 'aPos'), 2, gl.FLOAT, false, 0, 0);

  // 영상의 자리를 글씨 칸의 자리(0~1)로 옮기는 셈
  const solve = (m, v) => { // 8원 1차 방정식
    const n = v.length, a = m.map((r, i) => [...r, v[i]]);
    for (let i = 0; i < n; i++) { let b = i; for (let r = i + 1; r < n; r++) if (Math.abs(a[r][i]) > Math.abs(a[b][i])) b = r; [a[i], a[b]] = [a[b], a[i]]; for (let r = 0; r < n; r++) if (r !== i) { const k = a[r][i] / a[i][i]; for (let c = i; c <= n; c++) a[r][c] -= k * a[i][c]; } }
    return a.map((r, i) => r[n] / r[i]);
  };
  const rows = [], vals = [];
  FACE.forEach(([x, y], i) => { const u = i === 1 || i === 2 ? 1 : 0, v = i > 1 ? 1 : 0; rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]); vals.push(u, v); });
  const w = solve(rows, vals);
  gl.uniformMatrix3fv(loc.uWarp, false, new Float32Array([w[0], w[3], w[6], w[1], w[4], w[7], w[2], w[5], 1]));
  gl.uniform4f(loc.uMatte, ...MATTE); gl.uniform2f(loc.uCut, SCENE[1] / FRAME[1], 0); gl.uniform2f(loc.uStrip, STRIP[0] / FRAME[0], STRIP[1] / FRAME[1]);

  const texture = (unit, min) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); return t; };
  texture(0, gl.LINEAR); texture(1, gl.LINEAR_MIPMAP_LINEAR); gl.uniform1i(loc.uFilm, 0); gl.uniform1i(loc.uInk, 1);

  // 새길 글씨. 빨강에 지금 시각, 초록에 바뀌기 전의 시각을 그려 두고 서서히 바꿈
  const plate = document.createElement('canvas'), g = plate.getContext('2d', { willReadFrequently: true }); [plate.width, plate.height] = INK;
  let told = '', turned = 1;
  const engrave = () => {
    const t = new Date(), two = (v) => String(v).padStart(2, '0'), lines = [two(t.getHours()) + ':' + two(t.getMinutes()), en ? t.toLocaleDateString('en-US', { month: 'short' }) + ' ' + t.getDate() + ' ' + t.toLocaleDateString('en-US', { weekday: 'long' }) : (t.getMonth() + 1) + '월 ' + t.getDate() + '일 ' + '일월화수목금토'[t.getDay()] + '요일'], now = lines.join('|');
    if (now === told) return;
    const stamp = (s, tone) => { const [a, b] = s.split('|'); g.fillStyle = tone; g.font = '900 100px "River Stone"'; const T = 100 * INK[0] * .97 / g.measureText('00:00').width; g.font = '900 ' + T + 'px "River Stone"'; g.fillText(a, INK[0] / 2, T * .80); g.font = '900 134px "River Stone"'; g.fillText(b, INK[0] / 2, INK[1] - 34); };
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, ...INK); g.globalCompositeOperation = 'lighter'; g.textAlign = 'center';
    stamp(told || now, '#0f0'); stamp(now, '#f00'); turned = told ? 0 : 1; told = now;
    gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, plate); gl.generateMipmap(gl.TEXTURE_2D);
  };

  // 물금의 물결. 손끝이 물금을 지나면 그 자리에서 물결이 번짐
  const lift = new Float32Array(KNOTS + 1), pace = new Float32Array(KNOTS + 1); let hand = null;
  const ripple = () => {
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i <= KNOTS; i++) { const l = lift[Math.max(i - 1, 0)], q = lift[Math.min(i + 1, KNOTS)]; pace[i] += (l + q - 2 * lift[i]) * .16 - lift[i] * .004; pace[i] *= .985; }
      for (let i = 0; i <= KNOTS; i++) lift[i] = Math.max(-26, Math.min(26, lift[i] + pace[i]));
    }
  };
  addEventListener('pointermove', (e) => {
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top - WAVE, was = hand; hand = [x, y];
    if (!was || !moving || Math.min(y, was[1]) > 26 || Math.max(y, was[1]) < -26) return;
    const k = x / b.width * KNOTS, push = Math.max(-9, Math.min(9, (y - was[1]) * .5 + Math.abs(x - was[0]) * .06));
    for (let i = Math.max(0, Math.floor(k) - 4); i <= Math.min(KNOTS, k + 5); i++) pace[i] += push * .30 * Math.exp(-((i - k) ** 2) / 5);
  }, { passive: true });

  const film = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'auto', src: base + 'media/hero.mp4' });
  let size = [0, 0], dpr = 1, ready = false, moving = false, seen = true, last = 0, clock = 0, fresh = true, asked = 0;
  const fit = () => {
    const b = canvas.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2); size = [b.width, b.height];
    canvas.width = Math.round(size[0] * dpr); canvas.height = Math.round(size[1] * dpr); gl.viewport(0, 0, canvas.width, canvas.height);
    const high = size[1] - WAVE, k = Math.max(size[0] / SCENE[0], high / SCENE[1]), span = [1 / (SCENE[0] * k), 1 / (SCENE[1] * k)];
    const show = size[0] * span[0], tall = high * span[1], left = Math.max(0, Math.min(1 - show, LOOK[0] - show / 2)); // 좁은 화면에서는 새긴 시각이 가운데에 옴
    gl.uniform2f(loc.uSize, ...size); gl.uniform1f(loc.uDpr, dpr); gl.uniform2f(loc.uSpan, ...span); gl.uniform2f(loc.uFrom, left, Math.max(0, Math.min(1 - tall, LOOK[1] + .235 - tall)));
    river.style.setProperty('--at', show < 1 ? left / (1 - show) * 100 + '%' : '50%');
  };
  const draw = (ms) => {
    asked = 0; const gone = Math.max(0, ms - last) / 1000, dt = Math.min(gone, .1); last = ms;
    if (moving) { clock += dt; ripple(); }
    engrave(); turned = still.matches ? 1 : Math.min(1, turned + Math.min(gone, 1) / 1.6); // 느리게 그려지는 컴퓨터에서도 제때 바뀜
    if (ready && fresh) { gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, film); if (!film.requestVideoFrameCallback) fresh = moving; else { fresh = false; } }
    if (ready) { gl.uniform1f(loc.uTime, clock); gl.uniform1f(loc.uTurn, turned); gl.uniform1fv(loc.uLift, lift); gl.drawArrays(gl.TRIANGLES, 0, 3); river.classList.add('live'); }
    if (moving || turned < 1) ask();
  };
  const ask = () => { if (!asked && seen) asked = requestAnimationFrame(draw); };
  const next = () => { fresh = true; ask(); film.requestVideoFrameCallback(next); };
  const go = (on) => { moving = on; if (on) film.play().catch(() => { moving = false; name(); }); else film.pause(); name(); ask(); };
  const name = () => { hold.textContent = moving ? (en ? 'Pause the river' : '강 멈추기') : (en ? 'Let it flow' : '강 흐르게 하기'); hold.hidden = false; };

  new ResizeObserver(() => { fit(); fresh = fresh || !film.requestVideoFrameCallback; ask(); }).observe(canvas);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (!seen) film.pause(); else { if (moving) film.play().catch(() => {}); last = performance.now(); ask(); } }).observe(river);
  hold.addEventListener('click', () => go(!moving));
  still.addEventListener('change', () => go(!still.matches));
  setInterval(() => { if (!document.hidden) ask(); }, 1000); // 멈춰 두어도 시각은 바뀜
  Promise.all([document.fonts.load('900 100px "River Stone"', '0123456789:월일요JanSunday'), new Promise((r) => { film.addEventListener('loadeddata', r, { once: true }); film.load(); })]).then(() => {
    ready = true; told = ''; if (film.requestVideoFrameCallback) film.requestVideoFrameCallback(next); go(!still.matches);
  });
})();
