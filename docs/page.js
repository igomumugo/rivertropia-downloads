'use strict';
// 첫 화면. 앱이 그린 강의 영상에 보는 분의 지금 시각을 새김. 다섯 곳 모두 이 캔버스에 그리고, 어느 곳을 보일지는 more.js가 river의 data-place에 적음
// 영상의 아래쪽 띠에는 글씨 앞을 지나는 물고기의 자리가 흑백으로 들어 있어, 새긴 글씨가 물고기 뒤에 놓임(tools/hero.mjs)
(() => {
  const FRAME = [1920, 1288], SCENE = [1920, 1080], STRIP = [328, 208], SPAN = [.34, .38]; // tools/hero.mjs와 같은 값
  // 곳마다 file 영상과 사진, matte 물고기의 자리가 덮는 곳의 왼쪽 위(tools/jobs/heroes.json과 같은 값), face 글씨를 새길 면(윗변과 아랫변의 왼쪽, 가운데, 오른쪽. 바위의 등을 따라 휨), glow 물빛 글씨, leaf 글씨 앞에 풀잎이 있음
  const PLACES = {
    riffle: { file: 'hero', still: 'hero.jpg', matte: [.66, .28], face: [[.744, .409], [.848, .344], [.952, .348], [.735, .551], [.845, .537], [.956, .546]], leaf: 1 },
    falls: { file: 'hero/falls', still: 'hero/falls.webp', matte: [.5, .42], face: [[.553, .537], [.645, .487], [.735, .49], [.541, .668], [.637, .643], [.735, .64]] },
    lotus: { file: 'hero/lotus', still: 'hero/lotus.webp', matte: [.52, .24], face: [[.55, .3], [.675, .3], [.8, .3], [.55, .54], [.675, .54], [.8, .54]], glow: 1 },
    maple: { file: 'hero/maple', still: 'hero/maple.webp', matte: [.56, .44], face: [[.65, .576], [.736, .536], [.816, .568], [.638, .714], [.732, .692], [.828, .7]] },
    sunset: { file: 'hero/sunset', still: 'hero/sunset.webp', matte: [.46, .46], face: [[.54, .598], [.62, .57], [.695, .565], [.522, .715], [.61, .698], [.7, .69]] },
  };
  const INK = [1024, 560];

  const en = document.documentElement.lang === 'en', [, base, mark = ''] = document.currentScript.src.match(/^(.*\/)[^/?]*(\?.*)?$/); // 영어판은 한 칸 아래 폴더에 있음

  const river = document.querySelector('.river'), canvas = river.querySelector('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false });
  if (!gl) return; // 그때는 뒤에 깔린 사진이 보임
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  const VERT = `#version 300 es
in vec2 aPos;void main(){gl_Position=vec4(aPos,0.,1.);}`;
  const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uFilm,uInk;uniform vec2 uSize,uFrom,uSpan;uniform float uDpr,uTurn,uFade,uLeaf,uGlow,uTime;uniform vec2 uFace[6];uniform vec4 uMatte;uniform vec2 uCut,uStrip;
out vec4 o;
vec3 film(vec2 p,float l){return textureLod(uFilm,vec2(clamp(p.x,.0005,.9995),clamp(p.y,.001,.999)*uCut.x),l).rgb;}
float fish(vec2 p){vec2 q=(p-uMatte.xy)/(uMatte.zw-uMatte.xy);if(q.x<.01||q.y<.01||q.x>.99||q.y>.99)return 0.;return smoothstep(.10,.80,textureLod(uFilm,vec2(q.x*uStrip.x,uCut.x+q.y*uStrip.y),0.).r);}
float ink(vec2 q,float l){vec2 s=textureLod(uInk,q,l).rg;return mix(s.g,s.r,uTurn);}
const vec3 Y=vec3(.3,.59,.11);
float hash(float n){return fract(sin(n)*43758.5453);}
float grit(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);float a=dot(i,vec2(1.,57.));return mix(mix(hash(a),hash(a+1.),f.x),mix(hash(a+57.),hash(a+58.),f.x),f.y);}
vec2 wrap(vec2 p){ // 바위의 자리가 글씨 칸의 어디인지(0~1)
  vec2 a2=2.*(uFace[0]+uFace[2]-2.*uFace[1]),a1=uFace[2]-uFace[0]-a2,b2=2.*(uFace[3]+uFace[5]-2.*uFace[4]),b1=uFace[5]-uFace[3]-b2,e0=uFace[3]-uFace[0],e1=b1-a1,e2=b2-a2,o=p-uFace[0],w=uFace[2]-uFace[0],T,D;float u=clamp(dot(o-e0*.5,w)/dot(w,w),-.1,1.1);
  for(int i=0;i<4;i++){T=o-u*(a1+u*a2);D=e0+u*(e1+u*e2);vec2 t=-a1-2.*u*a2,d=e1+2.*u*e2;u=clamp(u-(T.x*D.y-T.y*D.x)/(t.x*D.y-t.y*D.x+T.x*d.y-T.y*d.x),-.2,1.2);}
  T=o-u*(a1+u*a2);D=e0+u*(e1+u*e2);if(abs(T.x*D.y-T.y*D.x)>dot(D,D)*.004)return vec2(-1.);return vec2(u,dot(T,D)/dot(D,D));
}
// 물에 띄운 물빛 글씨. 앱의 bg.frag에 있는 carve의 물빛과 같은 셈
vec3 shine(vec3 c,vec2 p){
  vec2 q=wrap(p),px=1./vec2(${INK[0]}.,${INK[1]}.);if(q.x<-.02||q.y<-.02||q.x>1.02||q.y>1.02)return c;
  q+=vec2(sin(q.y*9.+uTime*.7),cos(q.x*11.+uTime*.9))*.0035;float l=max(log2(${INK[0]}.*uSpan.x/((uFace[2].x-uFace[0].x)*uDpr)),.0),s=ink(q,max(l,.8)),a=0.,b=0.,w=max(l,1.8),W=max(l,3.1),deep=.96*(1.-fish(p));vec2 s1=vec2(0.),s2=vec2(0.);
  for(int i=0;i<8;i++){float z=float(i)*.785398;vec2 d=vec2(cos(z),sin(z)),D=vec2(cos(z+.39),sin(z+.39));float u=ink(q+d*px*3.4,w),v=ink(q+D*px*10.*(.65+.49*float(i&1)),W);s1+=d*u*.5;s2+=D*v*.5;a+=u*.125;b+=v*.125;}
  float edge=dot(s1,vec2(.35,1.))*.8+dot(s2,vec2(.35,1.))*.9,m=smoothstep(.22,.66,s),glint=.98+.5*clamp((grit(p*vec2(26.,13.)+vec2(uTime*.30,-uTime*.42))+grit(p*vec2(47.,25.)-vec2(uTime*.36,uTime*.25))-1.)*1.5,-.2,.9);
  return c*(1.-.20*smoothstep(.0,.7,b)*deep)+(vec3(.965,1.,.90)*(m*.60*glint+.17*smoothstep(0.,.8,a)*(1.-m)+.10*b)+.18*m*clamp(-edge,0.,1.))*deep;
}
// 앱의 bg.frag에 있는 carve의 바위와 같은 셈. 늘 음각이라, 글씨를 칠하지 않고 그 자리의 바위색을 파인 만큼 어둡게 함
vec3 carve(vec3 c,vec2 p){
  if(p.x<uMatte.x||p.y<uMatte.y||p.x>uMatte.z||p.y>uMatte.w)return c;if(uGlow>.5)return shine(c,p);
  vec2 e=vec2(.0105,.0187),at=p+clamp(vec2(dot(film(p+vec2(e.x,0.),4.7)-film(p-vec2(e.x,0.),4.7),Y),dot(film(p+vec2(0.,e.y),4.7)-film(p-vec2(0.,e.y),4.7),Y))*vec2(.012,.021),-.0026,.0026),q=wrap(at); // 바위의 울퉁불퉁한 결을 넘을 때마다 획이 조금씩 밀림
  if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)return c;
  vec2 px=1./vec2(${INK[0]}.,${INK[1]}.);float l=max(log2(${INK[0]}.*uSpan.x/((uFace[2].x-uFace[0].x)*uDpr)),.0),n=grit(p*vec2(336.,189.)),n2=grit(p*vec2(920.,512.));
  vec3 rough=film(p,3.2),wide=film(p,4.4),base=mix(wide,rough,.28);float g=clamp(dot(c-rough,Y),-.22,.22),tone=dot(wide,Y),s=ink(q,max(l,.8)),b=0.,w=max(l,1.8),W=max(l,3.1);vec2 s1=vec2(0.),s2=vec2(0.);
  for(int i=0;i<8;i++){float z=float(i)*.785398;vec2 d=vec2(cos(z),sin(z)),D=vec2(cos(z+.39),sin(z+.39));float v=ink(q+D*px*10.*(.65+.49*float(i&1)),W);s1+=d*ink(q+d*px*3.4,w)*.5;s2+=D*v*.5;b+=v*.125;}
  float deep=.88*(1.-uLeaf*smoothstep(.05,.18,c.g-max(c.r,c.b)))*(1.-fish(p)),edge=dot(s1,vec2(.35,1.))*.8+dot(s2,vec2(.35,1.))*.9,m=smoothstep(.34,.58,s+g*.45-.05*n2); // 풀잎과 물고기는 글씨 앞에 있음
  vec2 h=px*vec2(2.4,7.);float dn=m*(1.-ink(q-h,w)),up=m*(1.-ink(q+h,w)),lip=(1.-m)*clamp(-edge*1.4,0.,1.),dim=smoothstep(.42,.14,tone),face=smoothstep(0.,.30,b)*(1.-m)*deep; // 획 안에서 위쪽 벽에 지는 그늘, 아래쪽 벽에 드는 빛, 아래쪽 모서리에 맺히는 빛
  vec3 z=mix(c,mix(c,mix(rough,wide,.25),.68)*(1.+.08*face)+(.028+.085*dim)*base/max(tone,.08)*face,min(face,1.)); // 새길 면은 먼저 갈아 돌결이 잦아들고 조금 환함
  float gloom=m*(1.-ink(q-vec2(5.,17.)*px,W)); // 앱보다 크게 보이는 자리라, 위쪽 턱에서 바닥으로 번지는 그늘을 더함
  vec3 pit=mix(base,c,.42)*(.52-.12*dim)*(.80+.36*n); // 파인 바닥. 돌결과 정으로 쪼은 자국이 남음
  z=mix(z,pit,m*min(deep*1.08,1.));z*=(1.-.66*dn*deep)*(1.-.46*gloom*deep);
  return z+(up*.50*(1.-dn)+lip*.24)*(base*.76+.05)*deep;
}
void main(){
  vec2 s=uFrom+vec2(gl_FragCoord.x,uSize.y*uDpr-gl_FragCoord.y)/uDpr*uSpan;vec3 c=carve(film(s,0.),s);
  o=vec4(c*uFade,uFade);
}`;
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const id = gl.createProgram();
  gl.attachShader(id, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(id, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(id); gl.useProgram(id);
  const at = (n) => gl.getUniformLocation(id, n);
  const loc = Object.fromEntries(['uFilm', 'uInk', 'uSize', 'uFrom', 'uSpan', 'uDpr', 'uTurn', 'uFade', 'uLeaf', 'uGlow', 'uTime', 'uFace', 'uMatte', 'uCut', 'uStrip'].map((n) => [n, at(n)]));
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(gl.getAttribLocation(id, 'aPos'), 2, gl.FLOAT, false, 0, 0);

  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); // 다른 곳으로 바꿀 때 두 물속이 겹치며 바뀜
  gl.uniform2f(loc.uCut, SCENE[1] / FRAME[1], 0); gl.uniform2f(loc.uStrip, STRIP[0] / FRAME[0], STRIP[1] / FRAME[1]);

  const texture = (unit, min) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); return t; };
  texture(1, gl.LINEAR_MIPMAP_LINEAR); gl.uniform1i(loc.uFilm, 0); gl.uniform1i(loc.uInk, 1);

  // 새길 글씨. 빨강에 지금 시각, 초록에 바뀌기 전의 시각을 그려 두고 서서히 바꿈
  const plate = document.createElement('canvas'), g = plate.getContext('2d', { willReadFrequently: true }); [plate.width, plate.height] = INK;
  let told = '', turned = 1;
  const engrave = () => {
    const t = new Date(), two = (v) => String(v).padStart(2, '0'), lines = [two(t.getHours()) + ':' + two(t.getMinutes()), en ? t.toLocaleDateString('en-US', { month: 'short' }) + ' ' + t.getDate() + ' ' + t.toLocaleDateString('en-US', { weekday: 'long' }) : (t.getMonth() + 1) + '월 ' + t.getDate() + '일 ' + '일월화수목금토'[t.getDay()] + '요일'], now = lines.join('|');
    if (now === told) return;
    const stamp = (s, tone) => { const [a, b] = s.split('|'); g.fillStyle = tone; g.font = '900 100px "River Stone"'; const T = 100 * INK[0] * .97 / g.measureText('00:00').width; g.font = '900 ' + T + 'px "River Stone"'; g.fillText(a, INK[0] / 2, T * .80); g.font = '900 134px "River Stone"'; g.fillText(b, INK[0] / 2, INK[1] - 34, INK[0] * .97); };
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, ...INK); g.globalCompositeOperation = 'lighter'; g.textAlign = 'center';
    stamp(told || now, '#0f0'); stamp(now, '#f00'); turned = told ? 0 : 1; told = now;
    gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, plate); gl.generateMipmap(gl.TEXTURE_2D);
  };

  // 곳마다 영상을 하나씩 따로 둠. 처음 고를 때 받기 시작하고, 받는 동안에는 같은 장면의 사진에 글씨를 새겨 보임
  const tall = matchMedia('(max-width: 860px), (max-aspect-ratio: 1/1)'); // page.css에서 글이 물속 아래로 내려가는 화면과 같은 조건
  let size = [0, 0], floor = 1, wall = 0, roof = 0, eave = 0, dpr = 1, now = null, was = null, melt = 1, moving = false, seen = true, last = 0, asked = 0;
  const blank = document.createElement('canvas'); [blank.width, blank.height] = FRAME;
  const upload = (p, from) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.skin); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from); gl.generateMipmap(gl.TEXTURE_2D); p.shown = true; };
  const place = (id) => {
    const p = PLACES[id]; if (p.film) return p;
    p.skin = texture(0, gl.LINEAR_MIPMAP_LINEAR); p.shown = p.fresh = p.live = false; p.stuck = p.tries = 0; p.at = '';
    p.film = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'auto' });
    const pic = new Image(); pic.src = base + 'media/' + p.still + mark;
    p.still = pic.decode().then(() => { if (p.live) return; const k = blank.getContext('2d'); k.fillStyle = '#000'; k.fillRect(0, 0, ...FRAME); k.drawImage(pic, 0, 0, ...SCENE); upload(p, blank); }).catch(() => {});
    p.film.addEventListener('loadeddata', () => { p.live = p.fresh = true; ask(); });
    if (p.film.requestVideoFrameCallback) { const next = () => { p.fresh = true; if (p === now || p === was) ask(); p.film.requestVideoFrameCallback(next); }; p.film.requestVideoFrameCallback(next); }
    return p;
  };
  // 이벤트 알림이 떠 있으면 새긴 시각을 그 아래에 둠. 알림은 접수처의 답을 받은 뒤에 뜨므로 roof가 eave까지 서서히 따라감
  const note = river.querySelector('.note');
  const shade = () => { const n = note.getBoundingClientRect(); eave = n.height && river.contains(canvas) ? (n.bottom - canvas.getBoundingClientRect().top + 8) / size[1] : 0; };
  const fit = () => {
    const b = canvas.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2); size = [b.width, b.height];
    canvas.width = Math.round(size[0] * dpr); canvas.height = Math.round(size[1] * dpr); gl.viewport(0, 0, canvas.width, canvas.height);
    floor = 1; wall = 0; if (river.contains(canvas)) { const under = river.querySelector(tall.matches ? 'h1' : '.places').getBoundingClientRect().top - b.top; floor = Math.min(tall.matches ? 1 : .67, (under - 6) / size[1]);
      if (!tall.matches) { const r = document.createRange(); for (const e of river.querySelectorAll('h1, .hello a, .hello button')) { r.selectNodeContents(e); wall = Math.max(wall, (r.getBoundingClientRect().right - b.left) / size[0]); } } }
    shade(); roof = eave; aim();
  };
  // 화면에 담을 자리. 새긴 시각이 화면의 가운데, 글이 왼쪽에 있으면 그 오른쪽 끝(wall)과 화면 끝 사이의 가운데에 옴. floor는 글씨의 아랫변이 와도 되는 가장 낮은 자리(그 아래는 제목이나 작은 사진, 그늘)라, 넘으면 그림을 올리고 그래도 넘으면 조금 키움. roof는 윗변이 와도 되는 가장 높은 자리
  const view = (p) => {
    const x = p.face.map((q) => q[0]), y = p.face.map((q) => q[1]), mid = (Math.min(...x) + Math.max(...x)) / 2 - .011, low = (Math.min(...y) + Math.max(...y)) / 2 + .24, foot = Math.max(...y), head = Math.min(...y);
    const fill = Math.max(size[0] / SCENE[0], size[1] / SCENE[1]), high = size[1] / (SCENE[1] * fill), zoom = Math.max(1, Math.min(1.6, high * (1 - floor) / (1 - foot)), Math.min(1.3, high * roof / head)), k = fill * zoom;
    const span = [1 / (SCENE[0] * k), 1 / (SCENE[1] * k)], show = size[0] * span[0], deep = size[1] * span[1], half = (Math.max(...x) - Math.min(...x)) / 2 / show, seat = Math.min((1 + wall) / 2, Math.max(.5, .97 - half));
    const rise = foot - floor * deep, drop = head - roof * deep, y0 = rise > drop ? (rise + drop) / 2 : Math.min(drop, Math.max(low - deep, rise)); // 위아래가 다 모자라면 그 가운데
    return { span, show, from: [Math.max(0, Math.min(1 - show, mid - show * seat)), Math.max(0, Math.min(1 - deep, y0))] };
  };
  const aim = () => { if (!now) return; const v = view(now); river.style.setProperty('--at', v.show < 1 ? v.from[0] / (1 - v.show) * 100 + '%' : '50%'); };
  const paint = (p, fade) => {
    if (p.live && p.fresh) { upload(p, p.film); p.fresh = !p.film.requestVideoFrameCallback && moving; }
    if (!p.shown) return;
    const v = view(p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.skin);
    gl.uniform2fv(loc.uFace, p.face.flat()); gl.uniform4f(loc.uMatte, p.matte[0], p.matte[1], p.matte[0] + SPAN[0], p.matte[1] + SPAN[1]); gl.uniform1f(loc.uLeaf, p.leaf || 0); gl.uniform1f(loc.uGlow, p.glow || 0);
    gl.uniform2f(loc.uSpan, ...v.span); gl.uniform2f(loc.uFrom, ...v.from); gl.uniform1f(loc.uFade, fade); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const draw = (ms) => {
    asked = 0; const gone = Math.min(1, Math.max(0, ms - last) / 1000); last = ms; if (!now) return;
    if (roof !== eave) { roof = !moving || Math.abs(eave - roof) < .002 ? eave : roof + (eave - roof) * Math.min(1, gone * 5); aim(); }
    engrave(); turned = still.matches ? 1 : Math.min(1, turned + gone / 1.6); // 느리게 그려지는 컴퓨터에서도 제때 바뀜
    if (now.shown || now.live) melt = still.matches || !was ? 1 : Math.min(1, melt + Math.min(gone, .1) / .9);
    gl.uniform2f(loc.uSize, ...size); gl.uniform1f(loc.uDpr, dpr); gl.uniform1f(loc.uTurn, turned); gl.uniform1f(loc.uTime, ms / 1000 % 3600); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (was && melt < 1) paint(was, 1); paint(now, was ? melt * melt * (3 - 2 * melt) : 1);
    if (was && melt >= 1) { was.film.pause(); was = null; }
    if (turned < 1 || was || moving && !now.film.requestVideoFrameCallback) ask(); // 물결이 없으므로 영상의 장면이 바뀔 때만 다시 그림
  };
  const ask = () => { if (!asked && seen) asked = requestAnimationFrame(draw); };
  const play = (p) => { if (!moving || !seen) { p.film.pause(); return; } if (!p.film.src) p.film.src = base + 'media/' + p.file + '.mp4' + mark; p.film.play().catch(() => {}); }; // 움직임을 줄인 컴퓨터에서는 영상을 받지 않음
  const go = () => {
    moving = river.dataset.flow === 'on'; const p = place(river.dataset.place || 'riffle'); // 흐르게 할지와 어느 곳인지는 more.js가 적음
    if (p !== now) { if (was && was !== p) was.film.pause(); was = now; now = p; melt = was ? 0 : 1; p.stuck = p.tries = 0; if (was) play(was); aim(); p.still.then(ask); }
    play(p); ask();
  };
  // 흘러야 하는데 3초 넘게 멈춰 있으면 다시 틀고, 그래도 멈춰 있으면 영상을 처음부터 다시 받음. 느린 인터넷에서 받는 중인 것은 멈춘 것이 아님
  const mend = () => {
    if (!now) return; const f = now.film, at = f.currentTime + '/' + (f.buffered.length ? f.buffered.end(f.buffered.length - 1) : 0);
    if (!moving || !seen || at !== now.at) { now.at = at; now.stuck = 0; return; }
    if (++now.stuck % 3) return;
    if (now.stuck > 3 && now.tries < 3) { now.film.src = base + 'media/' + now.file + '.mp4' + mark + (mark ? '&' : '?') + 'again=' + ++now.tries; now.film.load(); }
    play(now);
  };

  new ResizeObserver(() => { fit(); ask(); }).observe(canvas);
  new ResizeObserver(() => { shade(); ask(); }).observe(note);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (now) play(now); if (seen) { last = performance.now(); ask(); } }).observe(canvas); // 화면 보호기가 켜지면 캔버스가 그쪽으로 옮겨 감
  setInterval(() => { if (!document.hidden) { mend(); ask(); } }, 1000); // 멈춰 두어도 시각은 바뀜
  document.fonts.load('900 100px "River Stone"', '0123456789:월일요JanSunday').then(() => { fit(); go(); new MutationObserver(go).observe(river, { attributes: true, attributeFilter: ['data-flow', 'data-place'] }); return now.still; }).then(() => {
    if (now.shown || now.live) return; return new Promise((r) => now.film.addEventListener('loadeddata', r, { once: true }));
  }).then(() => { ask(); river.dataset.ready = '1'; river.dispatchEvent(new Event('ready')); });
})();
