// WebGL2 で会議タイルを合成する。1枚のキャンバスに全員分を描く。
// 1タイル = 部屋 → 小物(植物・人影) → 体 → 頭 → 目や口の差分 → 色の異変 → カメラのノイズ。

const MAX_PATCHES = 6; // 目1 + 口2 + 第三の目2 に余裕を1つ

const VERT = `#version 300 es
void main() { gl_Position = vec4(vec2[](vec2(-1,-1), vec2(1,-1), vec2(-1,1), vec2(1,1))[gl_VertexID], 0, 1); }`;

const FRAG = `#version 300 es
precision highp float;
precision highp int;
out vec4 color;

uniform sampler2D uRoom, uRoom2, uProp, uCast;
uniform vec4 uView;       // 映っている範囲: 左, 上, 幅, 高さ
uniform vec2 uOrigin, uTile;
uniform float uRadius, uLod, uFlip, uFade, uNoise, uSeed, uGlitch, uDim;

uniform float uRoomMix;
uniform vec4 uPropRect;
uniform vec2 uPropA, uPropB;
uniform float uPropMix, uPropWeight;

uniform float uPerson;    // 人物の不透明度
uniform vec4 uBodyRect, uHeadRect;
uniform vec2 uBodySrc, uHeadSrc;
uniform vec4 uFace;       // 顔の中心x, 目のy, あごのy, 襟のy
uniform vec4 uHead;       // 頭の移動x, y, 傾き, 体の移動x
uniform vec3 uTurn;       // 首振り左右, 上下, 呼吸
uniform float uGrow, uLean, uNeck;
uniform int uPatches;
uniform vec4 uPatchRect[${MAX_PATCHES}];
uniform vec3 uPatchSrc[${MAX_PATCHES}];
uniform float uRedden, uSickly;

// 画素ごとの乱数。MurmurHash3 の仕上げの式(作者がパブリックドメインとしている)で座標をかき混ぜる。
uint mixBits(uint h) {
  h = (h ^ (h >> 16u)) * 0x85ebca6bu;
  h = (h ^ (h >> 13u)) * 0xc2b2ae35u;
  return h ^ (h >> 16u);
}
vec3 rnd(vec3 p) {
  uvec3 v = uvec3(ivec3(p) + 4096);
  uint h = mixBits(v.x + mixBits(v.y + mixBits(v.z)));
  return vec3(h >> 22u, (h >> 12u) & 1023u, (h >> 2u) & 1023u) / 1023.;
}

vec4 layer(sampler2D s, vec4 rect, vec2 src, vec2 p) {
  vec2 q = clamp(p, rect.xy + .5, rect.zw - .5) - rect.xy + src;
  return textureLod(s, q / vec2(textureSize(s, 0)), uLod);
}

// 体は足元を支点にゆれる。下端は動かないので、画面の下に隙間が出ない。
vec2 bodyShift(float y) {
  float k = (720. - y) / 360.;
  return vec2(uHead.w * k, -uTurn.z * k);
}

// 画面の点 p に映っているのが、元の頭の絵のどこかを求める。
// 襟から下は体と一緒に動き、あごから上だけが頭として動く。その間の首はなめらかにつなぐ。
vec2 headPoint(vec2 p) {
  vec2 q = p - bodyShift(max(p.y, uFace.w));
  float up = uFace.w - q.y;
  if (up <= 0.) return q;
  float n = uFace.w - uFace.z, s = 1.;
  if (uGrow > 1.001) {
    float g = uGrow - 1., neck = n * (1. + g * .5);
    up = up < neck ? n * (sqrt(1. + 2. * g * up / n) - 1.) / g : n + (up - neck) / uGrow;
    s = 1. + g * clamp(up / n, 0., 1.);
  }
  up = up < n + uNeck ? up * n / (n + uNeck) : up - uNeck;
  q = vec2(uFace.x + (q.x - uFace.x) / s, uFace.w - up);

  float w = smoothstep(0., 1., up / n);
  vec2 pivot = uFace.xw, r = q - pivot;
  float c = cos(uHead.z * w), d = sin(uHead.z * w);
  q = pivot + vec2(r.x * c + r.y * d, r.y * c - r.x * d) - uHead.xy * w;
  // 顔の中央ほど手前にあるとみなしてずらすと、首を振っているように見える
  vec2 e = (q - vec2(uFace.x, uFace.y + 18.)) / vec2(112., 158.);
  return q - uTurn.xy * sqrt(max(0., 1. - dot(e, e))) * w;
}

void main() {
  vec2 at = vec2(gl_FragCoord.x - uOrigin.x, uTile.y - (gl_FragCoord.y - uOrigin.y));
  vec2 f = at / uTile;
  if (uFlip > .5) f = 1. - f;
  vec2 p = uView.xy + f * uView.zw;

  if (uGlitch > 0.) {
    float beat = floor(uSeed * .5);
    vec3 row = rnd(vec3(0., floor(p.y / 22.), beat));
    if (row.x < uGlitch * .55) p.x += (row.y - .5) * 260. * uGlitch;
    vec2 cell = floor(p / 40.);
    if (rnd(vec3(cell, beat)).x < uGlitch * .4) p = cell * 40. + 20.;
  }

  vec2 size = vec2(textureSize(uRoom, 0));
  vec3 room = textureLod(uRoom, p / size, uLod).rgb;
  if (uPropWeight > 0.) {
    vec4 a = layer(uProp, uPropRect, uPropA, p), b = layer(uProp, uPropRect, uPropB, p);
    vec4 m = mix(a, b, uPropMix) * uPropWeight;
    bool inside = all(greaterThanEqual(p, uPropRect.xy)) && all(lessThanEqual(p, uPropRect.zw));
    if (inside) room = m.rgb + room * (1. - m.a);
  }
  if (uRoomMix > 0.) room = mix(room, textureLod(uRoom2, p / size, uLod).rgb, uRoomMix);

  vec3 rgb = room;
  if (uPerson > 0.) {
    p.y -= uLean;
    vec4 who = layer(uCast, uBodyRect, uBodySrc, p - bodyShift(p.y));
    vec2 h = headPoint(p);
    vec4 head = layer(uCast, uHeadRect, uHeadSrc, h);
    for (int i = 0; i < uPatches; i++) {
      vec4 c = layer(uCast, uPatchRect[i], uPatchSrc[i].xy, h) * uPatchSrc[i].z;
      head = c + head * (1. - c.a);
    }
    if (uSickly > 0.) {
      float l = dot(head.rgb, vec3(.3, .59, .11));
      head.rgb = mix(head.rgb, l * vec3(.84, .93, .74), uSickly * .74);
    }
    who = head + who * (1. - head.a);
    who.rgb *= mix(vec3(1.), vec3(.40, .46, .66), uRoomMix);
    rgb = who.rgb * uPerson + room * (1. - who.a * uPerson);
  }
  rgb *= mix(vec3(1.), vec3(.478, 0., .031), uRedden);

  // カメラのノイズ。暗い所ほど目立つ
  float dark = 1. - dot(rgb, vec3(.33));
  vec3 n = rnd(vec3(floor(gl_FragCoord.xy / max(1., uTile.y / 420.)), uSeed)) - .5;
  rgb += (n.x * .75 + n * .5) * uNoise * (.35 + dark * dark);
  rgb *= uFade * uDim;

  vec2 k = abs(at - uTile * .5) - uTile * .5 + uRadius;
  float a = clamp(.5 - (length(max(k, 0.)) + min(max(k.x, k.y), 0.) - uRadius), 0., 1.);
  color = vec4(clamp(rgb, 0., 1.) * a, a);
}`;

const UNITS = { uRoom: 0, uRoom2: 1, uProp: 2, uCast: 3 };

export function createGlPainter(canvas) {
  const gl = canvas.getContext("webgl2", {
    alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power",
  });
  if (!gl) return null;

  let uniforms, textures;
  const setup = () => {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    uniforms = {};
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const name = gl.getActiveUniform(program, i).name.replace("[0]", "");
      uniforms[name] = gl.getUniformLocation(program, name);
    }
    for (const [name, unit] of Object.entries(UNITS)) gl.uniform1i(uniforms[name], unit);
    gl.bindVertexArray(gl.createVertexArray());
    textures = new Map();
    return true;
  };
  if (!setup()) return null;

  const upload = (image) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  };
  const bind = (unit, image) => {
    if (!textures.has(image)) textures.set(image, upload(image));
    gl.activeTexture(gl.TEXTURE0 + UNITS[unit]);
    gl.bindTexture(gl.TEXTURE_2D, textures.get(image));
  };
  const set = (name, ...v) => gl[`uniform${v.length}f`](uniforms[name], ...v);

  return {
    setup,
    /** 読み込みが終わった画像を先に GPU へ送っておく(会議の途中で描画が止まらないように) */
    warm(image) {
      if (!gl.isContextLost() && !textures.has(image)) textures.set(image, upload(image));
    },
    begin() {
      gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    /** box: 描画先の px(左上原点)。shot: index.js の shotOf() が作る、1タイル分の材料 */
    tile(box, shot) {
      const { view, pose, room, room2, prop, cast } = shot;
      const y = canvas.height - box.y - box.h;
      gl.viewport(box.x, y, box.w, box.h);
      set("uOrigin", box.x, y);
      set("uTile", box.w, box.h);
      set("uRadius", box.radius);
      set("uView", view.x, view.y, view.w, view.h);
      set("uLod", Math.max(0, Math.log2(view.h / box.h) - 0.25));
      set("uFlip", pose.flipped ? 1 : 0);
      set("uFade", shot.fade);
      set("uDim", shot.dim);
      set("uNoise", shot.noise);
      set("uSeed", shot.frame);
      set("uGlitch", shot.glitch);
      set("uRedden", pose.redden);
      set("uSickly", pose.sickly);

      bind("uRoom", room);
      bind("uRoom2", room2 || room);
      set("uRoomMix", room2 ? pose.roomMix : 0);

      set("uPropWeight", prop ? prop.weight : 0);
      bind("uProp", prop ? prop.image : room);
      if (prop) {
        set("uPropRect", ...prop.a.slice(0, 4));
        set("uPropA", prop.a[4], prop.a[5]);
        set("uPropB", prop.b[4], prop.b[5]);
        set("uPropMix", prop.mix);
      }

      set("uPerson", cast ? pose.alpha : 0);
      bind("uCast", cast ? cast.image : room);
      if (cast) {
        set("uBodyRect", ...cast.body.slice(0, 4));
        set("uBodySrc", cast.body[4], cast.body[5]);
        set("uHeadRect", ...cast.head.slice(0, 4));
        set("uHeadSrc", cast.head[4], cast.head[5]);
        set("uFace", cast.face.x, cast.face.eye, cast.face.chin, cast.face.collar);
        set("uHead", pose.x, pose.y, pose.tilt, pose.sway);
        set("uTurn", pose.yaw, pose.pitch, pose.breath);
        set("uGrow", pose.grow);
        set("uLean", shot.lean);
        set("uNeck", pose.neck);
        const patches = cast.patches.slice(0, MAX_PATCHES);
        gl.uniform1i(uniforms.uPatches, patches.length);
        if (patches.length) {
          gl.uniform4fv(uniforms.uPatchRect, patches.flatMap(({ rect }) => rect.slice(0, 4)));
          gl.uniform3fv(uniforms.uPatchSrc, patches.flatMap(({ rect, weight }) => [rect[4], rect[5], weight]));
        }
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
