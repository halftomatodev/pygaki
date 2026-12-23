## 화면 효과 — 액체 무늬(liquid) 효과 엔진
##
## 이 파일은 엔진입니다. 고치지 말고 liquid_config.rpy에서 설정하세요.
##
## 물감을 푼 액체처럼 일렁이는 무늬를 화면이나 그림에 입힙니다.
##   - 도메인 워핑: 노이즈로 좌표를 두 번 휘어 소용돌이와 눈알 모양을 만듦
##   - 띠: 무늬의 높낮이를 따라 동심원 띠가 생겨 번져 나감
##   - 색: 다섯 색이 무늬 위를 돌고 돎
##   - 원본의 밝기를 따라 띠가 생기고, 원본이 무늬와 같이 휘어 비침
## 그림 하나에 걸면 투명한 곳은 투명한 채로 남습니다.
##
## 이 플러그인이 만드는 이름:
##   store.liquid              설정과 함수가 들어 있는 이름공간
##   셰이더 "liquid.effect", 유니폼 u_liquid_*
##   persistent.liquid_off     플레이어가 이 효과를 끈 상태 (liquid.Toggle())
##
## 노이즈 함수 lq_mod289, lq_permute, lq_taylorInvSqrt, lq_snoise는
## https://github.com/stegu/webgl-noise 의 함수를 이름만 바꾼 것입니다.
## 아래 라이선스 문구는 지우지 말고 게임과 함께 배포하세요.
##
## Copyright (C) 2011 by Ashima Arts (Simplex noise)
## Copyright (C) 2011-2016 by Stefan Gustavson (Classic noise and others)
##
## Permission is hereby granted, free of charge, to any person obtaining a copy
## of this software and associated documentation files (the "Software"), to deal
## in the Software without restriction, including without limitation the rights
## to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
## copies of the Software, and to permit persons to whom the Software is
## furnished to do so, subject to the following conditions:
##
## The above copyright notice and this permission notice shall be included in
## all copies or substantial portions of the Software.
##
## THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
## IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
## FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
## AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
## LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
## OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
## THE SOFTWARE.

init offset = 1

init -100 python in liquid:

    VERSION = renpy.store.screen_fx.VERSION

    PARAMS = {
        "strength":     ("float", 1.0),
        "image_mix":    ("float", 0.35),
        "image_warp":   ("float", 0.08),
        "image_lum":    ("float", 0.6),
        "scale":        ("float", 1.4),
        "warp":         ("float", 0.5),
        "curl":         ("float", 0.6),
        "detail":       ("float", 1.0),
        "seed":         ("float", 7.0),
        "speed":        ("float", 0.08),
        "rings":        ("float", 8.0),
        "ring_flow":    ("float", 0.25),
        "ring_shape":   ("float", 0.0),
        "ring_sharp":   ("float", 0.25),
        "ring_dark":    ("float", 0.55),
        "ring_tint":    ("float", 0.25),
        "color_mix":    ("float", 1.0),
        "color_repeat": ("float", 1.6),
        "color_cycle":  ("float", 0.06),
        "color_soft":   ("float", 0.7),
        "color1":       ("color", "#2a0a4a"),
        "color2":       ("color", "#8a2be0"),
        "color3":       ("color", "#111018"),
        "color4":       ("color", "#3fb8b4"),
        "color5":       ("color", "#c0309a"),
    }

    GROUPS = (
        ("원본", (
            ("strength", "전체 세기", 0.0, 1.0, 0.01, 2),
            ("image_mix", "원본 보이기", 0.0, 1.0, 0.01, 2),
            ("image_warp", "원본 휘기", 0.0, 0.4, 0.005, 3),
            ("image_lum", "원본 밝기로 띠", 0.0, 2.0, 0.01, 2),
            )),
        ("일그러짐", (
            ("scale", "무늬 크기", 0.4, 6.0, 0.05, 2),
            ("warp", "휘는 세기", 0.0, 3.0, 0.02, 2),
            ("curl", "소용돌이", 0.0, 3.0, 0.02, 2),
            ("detail", "잔결", 1.0, 5.0, 1.0, 0),
            ("seed", "무늬 번호", 0.0, 100.0, 1.0, 0),
            ("speed", "일렁이는 속도", 0.0, 1.0, 0.01, 2),
            )),
        ("띠", (
            ("rings", "띠 개수", 0.0, 30.0, 0.1, 1),
            ("ring_flow", "번지는 속도", -2.0, 2.0, 0.05, 2),
            ("ring_shape", "띠 모양", 0.0, 1.0, 0.01, 2),
            ("ring_sharp", "경계 선명도", 0.0, 1.0, 0.01, 2),
            ("ring_dark", "어두운 선", 0.0, 1.0, 0.01, 2),
            ("ring_tint", "띠마다 색 바꾸기", 0.0, 1.0, 0.01, 2),
            )),
        ("색", (
            ("color_mix", "색 입히기", 0.0, 1.0, 0.01, 2),
            ("color_repeat", "색 반복", 0.0, 8.0, 0.05, 2),
            ("color_cycle", "색 도는 속도", -1.0, 1.0, 0.01, 2),
            ("color_soft", "색 섞임", 0.0, 1.0, 0.01, 2),
            ("color1", "색 1", "color"),
            ("color2", "색 2", "color"),
            ("color3", "색 3", "color"),
            ("color4", "색 4", "color"),
            ("color5", "색 5", "color"),
            )),
        )

    SHADER = "liquid.effect"

    _VARIABLES = """
        uniform sampler2D tex0;
        uniform float u_lod_bias;
        uniform float u_time;
        uniform vec2 u_model_size;
        attribute vec2 a_tex_coord;
        varying vec2 v_tex_coord;

        uniform float u_liquid_strength;
        uniform float u_liquid_image_mix;
        uniform float u_liquid_image_warp;
        uniform float u_liquid_image_lum;
        uniform float u_liquid_scale;
        uniform float u_liquid_warp;
        uniform float u_liquid_curl;
        uniform float u_liquid_detail;
        uniform float u_liquid_seed;
        uniform float u_liquid_speed;
        uniform float u_liquid_rings;
        uniform float u_liquid_ring_flow;
        uniform float u_liquid_ring_shape;
        uniform float u_liquid_ring_sharp;
        uniform float u_liquid_ring_dark;
        uniform float u_liquid_ring_tint;
        uniform float u_liquid_color_mix;
        uniform float u_liquid_color_repeat;
        uniform float u_liquid_color_cycle;
        uniform float u_liquid_color_soft;
        uniform vec3 u_liquid_color1;
        uniform vec3 u_liquid_color2;
        uniform vec3 u_liquid_color3;
        uniform vec3 u_liquid_color4;
        uniform vec3 u_liquid_color5;
    """

    _FUNCTIONS = """
        vec3 lq_mod289(vec3 x) {
          return x - floor(x * (1.0 / 289.0)) * 289.0;
        }
        vec4 lq_mod289(vec4 x) {
          return x - floor(x * (1.0 / 289.0)) * 289.0;
        }
        vec4 lq_permute(vec4 x) {
             return lq_mod289(((x*34.0)+10.0)*x);
        }
        vec4 lq_taylorInvSqrt(vec4 r)
        {
          return 1.79284291400159 - 0.85373472095314 * r;
        }
        float lq_snoise(vec3 v)
          {
          const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;
          const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);
          vec3 i  = floor(v + dot(v, C.yyy) );
          vec3 x0 =   v - i + dot(i, C.xxx) ;
          vec3 g = step(x0.yzx, x0.xyz);
          vec3 l = 1.0 - g;
          vec3 i1 = min( g.xyz, l.zxy );
          vec3 i2 = max( g.xyz, l.zxy );
          vec3 x1 = x0 - i1 + C.xxx;
          vec3 x2 = x0 - i2 + C.yyy;
          vec3 x3 = x0 - D.yyy;
          i = lq_mod289(i);
          vec4 p = lq_permute( lq_permute( lq_permute(
                     i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
                   + i.y + vec4(0.0, i1.y, i2.y, 1.0 ))
                   + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));
          float n_ = 0.142857142857;
          vec3  ns = n_ * D.wyz - D.xzx;
          vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
          vec4 x_ = floor(j * ns.z);
          vec4 y_ = floor(j - 7.0 * x_ );
          vec4 x = x_ *ns.x + ns.yyyy;
          vec4 y = y_ *ns.x + ns.yyyy;
          vec4 h = 1.0 - abs(x) - abs(y);
          vec4 b0 = vec4( x.xy, y.xy );
          vec4 b1 = vec4( x.zw, y.zw );
          vec4 s0 = floor(b0)*2.0 + 1.0;
          vec4 s1 = floor(b1)*2.0 + 1.0;
          vec4 sh = -step(h, vec4(0.0));
          vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
          vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;
          vec3 p0 = vec3(a0.xy,h.x);
          vec3 p1 = vec3(a0.zw,h.y);
          vec3 p2 = vec3(a1.xy,h.z);
          vec3 p3 = vec3(a1.zw,h.w);
          vec4 norm = lq_taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
          p0 *= norm.x;
          p1 *= norm.y;
          p2 *= norm.z;
          p3 *= norm.w;
          vec4 m = max(0.5 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
          m = m * m;
          return 105.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1),
                                        dot(p2,x2), dot(p3,x3) ) );
          }
        float lq_fbm(vec3 p, float octaves) {
          float sum = 0.0;
          float amp = 0.5;
          float total = 0.0;
          for (int i = 0; i < 5; i++) {
            if (float(i) >= octaves) break;
            sum += amp * lq_snoise(p);
            total += amp;
            amp *= 0.5;
            p = vec3(p.xy * 2.03 + 17.3, p.z * 1.4 + 5.1);
          }
          return sum / total;
        }
        vec3 lq_palette(float t, float soft, vec3 c1, vec3 c2, vec3 c3, vec3 c4, vec3 c5) {
          t = fract(t) * 5.0;
          float k = smoothstep(0.5 - 0.5 * soft, 0.5 + 0.5 * soft, fract(t));
          if (t < 1.0) return mix(c1, c2, k);
          if (t < 2.0) return mix(c2, c3, k);
          if (t < 3.0) return mix(c3, c4, k);
          if (t < 4.0) return mix(c4, c5, k);
          return mix(c5, c1, k);
        }
    """

    _FRAGMENT = """
        vec4 lq_orig = texture2D(tex0, v_tex_coord, u_lod_bias);
        float lq_asp = u_model_size.x / max(u_model_size.y, 1.0);
        vec2 lq_p = (v_tex_coord - 0.5) * vec2(lq_asp, 1.0) * u_liquid_scale + u_liquid_seed * vec2(3.17, -2.41);

        // 노이즈의 셋째 축을 시간으로 써서 무늬가 제자리에서 변함
        vec4 lq_z = vec4(0.0, 3.7, 7.9, 12.3) + u_time * u_liquid_speed;
        float lq_ring_t = fract(u_time * u_liquid_ring_flow);
        float lq_color_t = fract(u_time * u_liquid_color_cycle);

        // ── 좌표를 두 번 휨 ──
        vec2 lq_q = vec2(lq_fbm(vec3(lq_p, lq_z.x), 2.0),
                         lq_fbm(vec3(lq_p + vec2(31.7, -12.4), lq_z.y), 2.0));
        vec2 lq_s = lq_p + lq_q * u_liquid_warp;
        vec2 lq_r = vec2(lq_fbm(vec3(lq_s + vec2(-8.6, 21.9), lq_z.z), 2.0),
                         lq_fbm(vec3(lq_s + vec2(14.2, 6.8), lq_z.w), 2.0));
        vec2 lq_d = lq_q * u_liquid_warp + lq_r * u_liquid_curl;
        float lq_n = lq_fbm(vec3(lq_p + lq_d, lq_z.x + 20.0), u_liquid_detail) * 0.5 + 0.5;

        // ── 휘어 비치는 원본 ──
        vec2 lq_lo = 0.5 / max(u_model_size, vec2(1.0));
        vec2 lq_uv = v_tex_coord + (lq_q + lq_r) * u_liquid_image_warp / vec2(max(lq_asp, 0.001), 1.0);
        vec4 lq_tex = texture2D(tex0, clamp(lq_uv, lq_lo, 1.0 - lq_lo), u_lod_bias);
        vec3 lq_img = lq_tex.rgb / max(lq_tex.a, 0.0001);
        lq_n += dot(lq_img, vec3(0.299, 0.587, 0.114)) * u_liquid_image_lum;

        // ── 띠 ──
        float lq_f = fract(lq_n * u_liquid_rings - lq_ring_t);
        float lq_wave = 0.5 + 0.5 * cos(6.28319 * lq_f);
        float lq_saw = lq_f * (1.0 - smoothstep(0.9, 1.0, lq_f));
        float lq_edge = 0.5 * mix(1.0, 0.08, u_liquid_ring_sharp);
        float lq_w = smoothstep(0.5 - lq_edge, 0.5 + lq_edge, mix(lq_wave, lq_saw, u_liquid_ring_shape));

        // ── 색 ──
        vec3 lq_pal = lq_palette(lq_n * u_liquid_color_repeat + lq_w * u_liquid_ring_tint - lq_color_t,
                                 max(u_liquid_color_soft, 0.02),
                                 u_liquid_color1, u_liquid_color2, u_liquid_color3, u_liquid_color4, u_liquid_color5);
        vec3 lq_col = mix(vec3(clamp(lq_n, 0.0, 1.0)), lq_pal, u_liquid_color_mix);
        lq_col *= mix(1.0, lq_w, u_liquid_ring_dark);
        lq_col = clamp(mix(lq_col, lq_img, u_liquid_image_mix), 0.0, 1.0);

        gl_FragColor = mix(lq_orig, vec4(lq_col * lq_tex.a, lq_tex.a), clamp(u_liquid_strength, 0.0, 1.0));
    """

    renpy.store.screen_fx.register_shader(SHADER,
        variables=_VARIABLES,
        fragment_functions=_FUNCTIONS,
        vertex_200="""
            v_tex_coord = a_tex_coord;
        """,
        fragment_300=_FRAGMENT)

    class LiquidEffect(renpy.store.screen_fx.ShaderEffect):
        order = 71
        with_overlay = False

    _fx = LiquidEffect("liquid", "액체 무늬", SHADER, PARAMS, GROUPS, uniform_prefix="u_liquid_")
    _fx.export(globals())
    renpy.store.screen_fx.register(_fx)
