"""マテリアル。Principled BSDF を数値とノードで組む。"""
import bpy
from human import asset


def srgb(h):
    """'#rrggbb' → 線形 RGB"""
    h = h.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


def image(name, colorspace="sRGB"):
    path = asset("textures", name) if "/" not in name else name
    img = bpy.data.images.load(path, check_existing=True)
    if img.colorspace_settings.name != colorspace:
        img.colorspace_settings.name = colorspace
    return img


class Nodes:
    """ノードを短く書くための薄い包み。"""

    def __init__(self, name):
        self.mat = bpy.data.materials.new(name)
        self.mat.use_nodes = True
        self.t = self.mat.node_tree
        self.t.nodes.clear()
        self.out = self.t.nodes.new("ShaderNodeOutputMaterial")

    def add(self, kind, **kw):
        n = self.t.nodes.new(kind)
        ins = kw.pop("ins", {})
        for k, v in kw.items():
            setattr(n, k, v)
        for k, v in ins.items():
            self.set(n, k, v)
        return n

    def set(self, n, k, v):
        sock = n.inputs[k]
        if hasattr(v, "is_output") or v.__class__.__name__.startswith("NodeSocket"):
            self.t.links.new(v, sock)
        else:
            sock.default_value = v

    def link(self, a, b):
        self.t.links.new(a, b)

    def tex(self, img, **kw):
        n = self.add("ShaderNodeTexImage", **kw)
        n.image = img
        return n

    def noise(self, scale, detail=4, rough=0.5, coord="Object", distortion=0.0, vec=None):
        tc = None
        if vec is None:
            tc = self.add("ShaderNodeTexCoord")
            vec = tc.outputs[coord]
        return self.add("ShaderNodeTexNoise", ins={"Vector": vec, "Scale": scale, "Detail": detail, "Roughness": rough, "Distortion": distortion})

    def ramp(self, fac, stops, interp="LINEAR"):
        n = self.add("ShaderNodeValToRGB")
        n.color_ramp.interpolation = interp
        el = n.color_ramp.elements
        while len(el) < len(stops):
            el.new(0.5)
        for e, (p, c) in zip(el, stops):
            e.position = p
            e.color = c if len(c) == 4 else (*c, 1)
        self.link(fac, n.inputs[0])
        return n.outputs[0]

    def mix(self, a, b, fac, mode="MIX"):
        n = self.add("ShaderNodeMix", data_type="RGBA", blend_type=mode)
        n.clamp_result = False
        self.set(n, 0, fac)
        self.set(n, 6, a)
        self.set(n, 7, b)
        return n.outputs[2]

    def math(self, op, a, b=0.0, c=None):
        n = self.add("ShaderNodeMath", operation=op)
        self.set(n, 0, a)
        self.set(n, 1, b)
        if c is not None:
            self.set(n, 2, c)
        return n.outputs[0]

    def bump(self, height, strength, dist, normal=None):
        n = self.add("ShaderNodeBump", ins={"Height": height, "Strength": strength, "Distance": dist})
        if normal is not None:
            self.link(normal, n.inputs["Normal"])
        return n.outputs[0]

    def done(self, shader):
        self.link(shader, self.out.inputs[0])
        return self.mat


def skin(name, tex, tint="#ffffff", tint_fac=0.0, rough=0.48, sss=1.0, hue=None, scalp=None, scalp_color="#17110f"):
    n = Nodes(name)
    col = n.tex(image(tex)).outputs[0]
    if scalp:  # 髪の根元が透けて見えないよう、頭皮を髪の色に寄せる
        col = n.mix(col, srgb(scalp_color), n.math("MULTIPLY", n.tex(image(scalp, "Non-Color")).outputs[0], 0.94))
    if hue:  # (色相, 彩度, 明度)
        h = n.add("ShaderNodeHueSaturation", ins={"Hue": hue[0], "Saturation": hue[1], "Value": hue[2], "Color": col})
        col = h.outputs[0]
    if tint_fac:
        col = n.mix(col, srgb(tint), tint_fac, "MULTIPLY")
    # 広い色むら(血色)
    blot = n.noise(38, 3)
    col = n.mix(col, n.mix(col, srgb("#c9705c"), 0.5), n.math("MULTIPLY", n.math("SUBTRACT", blot.outputs[0], 0.45), 0.35))
    fine = n.noise(1500, 2, 0.6)
    pore = n.add("ShaderNodeTexVoronoi", ins={"Scale": 1100})
    n.link(n.add("ShaderNodeTexCoord").outputs["Object"], pore.inputs["Vector"])
    h = n.math("ADD", n.math("MULTIPLY", fine.outputs[0], 0.5), n.math("MULTIPLY", pore.outputs[0], 0.7))
    nor = n.bump(h, 0.22, 0.0006)
    r = n.math("ADD", rough - 0.1, n.math("MULTIPLY", n.noise(90, 4).outputs[0], 0.22))
    b = n.add("ShaderNodeBsdfPrincipled", ins={
        "Base Color": col, "Roughness": r, "Normal": nor,
        "Subsurface Weight": sss, "Subsurface Radius": (1.0, 0.32, 0.16), "Subsurface Scale": 0.0045,
        "Specular IOR Level": 0.42,
    })
    b.subsurface_method = "RANDOM_WALK_SKIN"
    return n.done(b.outputs[0])


def card(name, tex, color=None, rough=0.7, density=1.0):
    """眉・まつ毛。"""
    n = Nodes(name)
    t = n.tex(image(tex))
    col = srgb(color) if color else t.outputs[0]
    b = n.add("ShaderNodeBsdfPrincipled", ins={"Base Color": col, "Roughness": rough, "Alpha": n.math("MULTIPLY", t.outputs[1], density), "Specular IOR Level": 0.2})
    return n.done(b.outputs[0])


def eye(name, tex="eyes_darkbrown.png", tint=None, white="#ffffff", glow=0.0):
    """眼球と角膜は同じメッシュ。角膜の部分はテクスチャが透明なので、そこだけ透明+映り込みにする。"""
    n = Nodes(name)
    t = n.tex(image(tex))
    col = t.outputs[0]
    col = n.mix(col, srgb(white), 1.0, "MULTIPLY")
    if tint:
        col = n.mix(col, srgb(tint), 1.0, "MULTIPLY")
    b = n.add("ShaderNodeBsdfPrincipled", ins={
        "Base Color": col, "Roughness": 0.22, "Specular IOR Level": 0.5,
        "Subsurface Weight": 0.15, "Subsurface Radius": (1, 0.5, 0.4), "Subsurface Scale": 0.002,
        "Coat Weight": 1.0, "Coat Roughness": 0.03,
    })
    if glow:   # 赤い目の異変用。暗い画面でも色が読めるように、虹彩だけわずかに光らせる
        sep = n.add("ShaderNodeSeparateColor", ins={0: t.outputs[0]})
        red = n.math("MAXIMUM", n.math("SUBTRACT", n.math("SUBTRACT", sep.outputs[0], sep.outputs[1]), 0.25), 0.0)
        n.set(b, "Emission Color", (1.0, 0.03, 0.02, 1))
        n.set(b, "Emission Strength", n.math("MULTIPLY", red, glow))
    clear = n.add("ShaderNodeBsdfTransparent")
    gloss = n.add("ShaderNodeBsdfGlossy", ins={"Roughness": 0.03})
    fres = n.add("ShaderNodeFresnel", ins={"IOR": 1.38})
    cornea = n.add("ShaderNodeMixShader", ins={0: fres.outputs[0], 1: clear.outputs[0], 2: gloss.outputs[0]})
    m = n.add("ShaderNodeMixShader", ins={0: t.outputs[1], 1: cornea.outputs[0], 2: b.outputs[0]})
    return n.done(m.outputs[0])


def cloth(name, color, normal=None, normal_strength=1.0, rough=0.85, weave=900, weave_strength=0.25, sheen=0.25, color2=None, alpha_tex=None, tex=None, tex_fac=0.0):
    n = Nodes(name)
    col = srgb(color)
    if color2:
        col = n.mix(srgb(color), srgb(color2), n.noise(320, 3).outputs[0])
    if tex:
        bw = n.add("ShaderNodeRGBToBW", ins={"Color": n.tex(image(tex)).outputs[0]}).outputs[0]
        col = n.mix(col, n.add("ShaderNodeCombineColor", ins={0: bw, 1: bw, 2: bw}).outputs[0], tex_fac, "MULTIPLY")
    nor = None
    if normal:
        nm = n.add("ShaderNodeNormalMap", ins={"Strength": normal_strength, "Color": n.tex(image(normal, "Non-Color")).outputs[0]})
        nor = nm.outputs[0]
    nor = n.bump(n.noise(weave, 2, 0.7).outputs[0], weave_strength, 0.0008, nor)
    ins = {"Base Color": col, "Roughness": rough, "Normal": nor, "Sheen Weight": sheen, "Sheen Roughness": 0.5, "Specular IOR Level": 0.25}
    if alpha_tex:
        ins["Alpha"] = n.tex(image(alpha_tex)).outputs[1]
    b = n.add("ShaderNodeBsdfPrincipled", ins=ins)
    return n.done(b.outputs[0])


def plain(name, color, rough=0.6, metal=0.0, spec=0.5, bump=None, coat=0.0, emission=None, strength=0.0, color2=None, scale=20):
    n = Nodes(name)
    col = srgb(color)
    if color2:
        col = n.mix(srgb(color), srgb(color2), n.noise(scale, 5, 0.6).outputs[0])
    ins = {"Base Color": col, "Roughness": rough, "Metallic": metal, "Specular IOR Level": spec, "Coat Weight": coat}
    if bump:
        ins["Normal"] = n.bump(n.noise(bump[0], 6, 0.6).outputs[0], bump[1], bump[2])
    if emission:
        ins["Emission Color"] = srgb(emission)
        ins["Emission Strength"] = strength
    b = n.add("ShaderNodeBsdfPrincipled", ins=ins)
    return n.done(b.outputs[0])
