// WebGL2 が使えない環境(古い端末、iOS のロックダウンモードなど)の代わり。
// 姿勢の揺れやノイズは省くが、33 種類の異変はすべて見分けられるように描く。

export function create2dPainter(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const scratch = document.createElement("canvas");
  const person = scratch.getContext("2d");

  // rect = [画面上の左, 上, 右, 下, 絵の中の x, y]
  const put = (g, image, [l, t, r, b, x, y]) => g.drawImage(image, x, y, r - l, b - t, l, t, r - l, b - t);

  function head(g, { cast, pose, lean }) {
    const draw = () => {
      put(g, cast.image, cast.head);
      for (const { rect, weight } of cast.patches) {
        g.globalAlpha = weight;
        put(g, cast.image, rect);
        g.globalAlpha = 1;
      }
    };
    // 頭の絵のうち y が from〜to の帯だけを、縦に移動・拡大して描く
    const band = (from, to, scaleX, scaleY, shift) => {
      g.save();
      g.translate(cast.face.x, cast.face.collar + lean);
      g.scale(scaleX, scaleY);
      g.translate(-cast.face.x, -cast.face.collar + shift);
      g.beginPath();
      g.rect(0, from, 1280, to - from);
      g.clip();
      draw();
      g.restore();
    };
    const { chin, collar } = cast.face;
    const neck = collar - chin;
    if (pose.neck > 0.5) {
      band(chin - 1, 720, 1, (neck + pose.neck) / neck, 0);
      band(0, chin + 1, 1, 1, -pose.neck);
      band(collar, 720, 1, 1, 0);
    } else if (pose.grow > 1.001) {
      band(collar - 1, 720, 1, 1, 0);
      band(0, collar + 1, pose.grow, pose.grow, neck * 0.5 * (1 - 1 / pose.grow));
    } else draw();
  }

  return {
    setup: () => true,
    warm() {},
    begin() { ctx.clearRect(0, 0, canvas.width, canvas.height); },
    tile(box, shot) {
      const { view, pose, room, room2, prop, cast } = shot;
      ctx.save();
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(box.x, box.y, box.w, box.h, box.radius);
      else ctx.rect(box.x, box.y, box.w, box.h);
      ctx.clip();
      ctx.translate(box.x, box.y);
      if (pose.flipped) { ctx.translate(box.w, box.h); ctx.rotate(Math.PI); }
      ctx.scale(box.w / view.w, box.h / view.h);
      ctx.translate(-view.x, -view.y);
      ctx.drawImage(room, 0, 0, 1280, 720);
      if (prop) {
        ctx.globalAlpha = prop.weight;
        put(ctx, prop.image, prop.a);
        ctx.globalAlpha = prop.weight * prop.mix;
        put(ctx, prop.image, prop.b);
        ctx.globalAlpha = 1;
      }
      if (room2 && pose.roomMix > 0) {
        ctx.globalAlpha = pose.roomMix;
        ctx.drawImage(room2, 0, 0, 1280, 720);
        ctx.globalAlpha = 1;
      }
      if (cast) {
        // 人物は別のキャンバスに描いてから重ねる(薄くなる・色が変わる異変のため)
        scratch.width = 1280;
        scratch.height = 720;
        if (pose.sickly) {
          head(person, { ...shot, lean: 0 });
          // 彩度を落としてから薄い緑を掛け、頭の形に切り抜く(painter-gl.js の uSickly と同じ色になる)
          for (const [mode, color] of [["saturation", "rgba(128, 128, 128, .74)"], ["multiply", "rgb(225, 242, 206)"]]) {
            person.globalCompositeOperation = mode;
            person.fillStyle = color;
            person.fillRect(0, 0, 1280, 720);
          }
          person.globalCompositeOperation = "destination-in";
          put(person, cast.image, cast.head);
          person.globalCompositeOperation = "destination-over";
          put(person, cast.image, cast.body);
        } else {
          person.save();
          person.translate(0, shot.lean);
          put(person, cast.image, cast.body);
          person.restore();
          head(person, shot);
        }
        if (pose.roomMix > 0) {
          person.globalCompositeOperation = "source-atop";
          person.fillStyle = `rgba(10, 14, 34, ${pose.roomMix * 0.55})`;
          person.fillRect(0, 0, 1280, 720);
        }
        ctx.globalAlpha = pose.alpha;
        ctx.drawImage(scratch, 0, 0);
        ctx.globalAlpha = 1;
      }
      if (pose.redden > 0) {
        ctx.globalCompositeOperation = "multiply";
        ctx.fillStyle = `rgba(122, 0, 8, ${pose.redden})`;
        ctx.fillRect(0, 0, 1280, 720);
        ctx.globalCompositeOperation = "source-over";
      }
      const shade = 1 - shot.fade * shot.dim;
      if (shade > 0.003) {
        ctx.fillStyle = `rgba(0, 0, 0, ${shade})`;
        ctx.fillRect(0, 0, 1280, 720);
      }
      ctx.restore();
    },
  };
}
