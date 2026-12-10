// fume: 연기 속에서: 글자 자리에 빛나는 연기 덩어리가 피어올라 흘러가며 걷히고, 그 속에서 흐린 글자가 또렷해져 은은히 빛나는 채 남음
// 글자가 하나씩 나오면 연기가 글자를 따라 옆으로 지나가는 것처럼 보임. 어두운 배경에서 잘 보임
// u__duration: 연기가 걷히는 시간 (글자 수). u__spread: 연기 퍼짐 (픽셀). u__grain: 연기 덩어리 크기 (픽셀)
// u__color: 연기와 빛 색. u__smoke: 연기 진하기. u__glow: 끝에 남는 빛 (0이면 빛 없이 글자만)
// 글자 네모를 연기 폭만큼 넓혀 그리고, 제 글자만 읽어서 아직 안 나온 옆 글자가 비치지 않음
// 쓰는 법:  e "FOG" (cps=8, effect="fume")      e "안개 속에서." (effect="fume:u__color=#ffb070:u__glow=0")
@effect fume 연기 속에서
@cps
@slow u__duration
@set u__duration 24.0
@set u__spread 14.0
@set u__grain 22.0
@set u__color #8fe9ff
@set u__smoke 0.9
@set u__glow 0.5
@param u__duration 4 60 걷히는 시간
@param u__spread 4 40 연기 퍼짐
@param u__grain 3 30 덩어리 크기
@param u__color 0 0 연기 색
@param u__smoke 0 1 연기 진하기
@param u__glow 0 1 남는 빛
@variables
    uniform float u__duration;
    uniform float u__spread;
    uniform float u__grain;
    uniform vec4 u__color;
    uniform float u__smoke;
    uniform float u__glow;
    uniform float u_text_slow_duration;
    uniform float u_text_slow_time;
    uniform float u_text_to_drawable;
    uniform sampler2D tex0;
    uniform vec2 res0;
    attribute float a_text_min_time;
    attribute vec4 a_text_pos_rect;
    attribute float a_text_pseudo_glyph;
    varying vec2 v__q;
    varying vec4 v__rect;
    varying float v__t;
@vertex_20
    // 연기 폭만큼 글자 네모를 넓힘
    float l__pad = a_text_pseudo_glyph > 0.5 ? 0.0 : (u__spread * 1.4 + 2.0) * u_text_to_drawable;
    vec2 l__side = sign(gl_Position.xy - (a_text_pos_rect.xy + a_text_pos_rect.zw * 0.5));
    gl_Position.xy += l__side * l__pad;
    v__q = gl_Position.xy - a_text_pos_rect.xy;
    v__rect = a_text_pos_rect;
@vertex_30
@use T
    v__t = a_text_min_time <= u_text_slow_time ? max(l__t, 0.0001) : 0.0;
@vertex_250
    v_tex_coord += l__side * l__pad / max(res0, vec2(1.0));
@fragment_350
    float l__p = v__t;
    float l__k = u_text_to_drawable;
    float l__e = 1.0 - pow(1.0 - l__p, 2.0);
    // 흐린 글자 (점점 또렷하게)와 둘레 빛을 함께 읽음. 제 글자 네모 안만 (19곳)
    float l__r1 = u__spread * 0.6 * l__k * (1.0 - l__e);
    float l__r2 = u__spread * 0.45 * l__k;
    vec4 l__acc = vec4(0.0);
    float l__halo = 0.0;
    for (int l__i = 0; l__i < 19; l__i++) {
        float l__fi = float(l__i);
        float l__rr = l__i == 0 ? 0.0 : sqrt(l__fi / 18.0);
        float l__an = l__fi * 2.3999632;
        vec2 l__dir = vec2(cos(l__an), sin(l__an)) * l__rr;
        vec2 l__o1 = v__q + l__dir * l__r1;
        vec2 l__o2 = v__q + l__dir * l__r2;
        float l__in1 = step(0.0, l__o1.x) * step(l__o1.x, v__rect.z) * step(0.0, l__o1.y) * step(l__o1.y, v__rect.w);
        float l__in2 = step(0.0, l__o2.x) * step(l__o2.x, v__rect.z) * step(0.0, l__o2.y) * step(l__o2.y, v__rect.w);
        l__acc += texture2D(tex0, (v__rect.xy + l__o1) / res0) * l__in1;
        l__halo += texture2D(tex0, (v__rect.xy + l__o2) / res0).a * l__in2;
    }
    l__acc /= 19.0;
    l__halo /= 19.0;
    vec4 l__txt = l__acc * smoothstep(0.15, 0.7, l__p);
    // 연기: 두 겹 값 노이즈 (해시는 Dave Hoskins "Hash without Sine", MIT). 옆으로 흐르며 피어오름
    float l__nz = 0.0;
    float l__amp = 0.65;
    // 줄 전체에서 같은 자리로 읽어서 글자 사이에서 연기가 끊기지 않음
    vec2 l__np = (v__rect.xy + v__q) / (max(u__grain, 1.0) * l__k) + vec2(-l__p * 2.5, l__p * 1.2);
    for (int l__o = 0; l__o < 2; l__o++) {
        vec2 l__ci = floor(l__np);
        vec2 l__cf = l__np - l__ci;
        l__cf = l__cf * l__cf * (3.0 - 2.0 * l__cf);
        float l__v = 0.0;
        for (int l__j = 0; l__j < 4; l__j++) {
            vec2 l__c = vec2(mod(float(l__j), 2.0), floor(float(l__j) * 0.5));
            vec3 l__p3 = fract(vec3(l__ci + l__c, 7.0 + float(l__o)) * vec3(0.1031, 0.1030, 0.0973));
            l__p3 += dot(l__p3, l__p3.yzx + 33.33);
            vec2 l__w = mix(1.0 - l__cf, l__cf, l__c);
            l__v += fract((l__p3.x + l__p3.y) * l__p3.z) * l__w.x * l__w.y;
        }
        l__nz += l__v * l__amp;
        l__amp *= 0.3;
        l__np = l__np * 1.9 + vec2(l__p * 1.5, 0.0);
    }
    // 글자 가운데 둘레의 둥근 덩어리 안에서만, 피어올랐다가 걷힘
    vec2 l__hc = v__rect.zw * 0.5;
    float l__dd = length((v__q - l__hc) / (l__hc + u__spread * l__k));
    float l__mask = exp(-l__dd * l__dd * 4.0);
    float l__env = smoothstep(0.0, 0.15, l__p) * (1.0 - smoothstep(0.3, 1.0, l__p));
    float l__fog = smoothstep(0.2, 0.85, l__nz) * l__mask * l__env * u__smoke;
    // 빛: 연기가 걷힐수록 u__glow로
    float l__gl = l__halo * mix(1.0, u__glow, smoothstep(0.4, 1.0, l__p)) * smoothstep(0.05, 0.4, l__p);
    vec3 l__cc = u__color.rgb / max(u__color.a, 0.001);
    float l__lit = clamp(l__fog * 0.8 + l__gl * 0.8, 0.0, 1.0);
    // 빛은 거의 더하기로 (옆 글자를 덮지 않게 투명도는 조금만)
    vec4 l__out = l__txt;
    l__out.rgb += l__cc * l__lit * (1.0 - l__txt.a * 0.5);
    l__out.a = clamp(l__out.a + (l__fog * 0.4 + l__gl * 0.2) * (1.0 - l__out.a), 0.0, 1.0);
    gl_FragColor = l__out * (v__t > 0.0 ? clamp(v__t * 6.0, 0.0, 1.0) : 0.0);
