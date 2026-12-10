// grungy: 스프레이: 스프레이로 뿌린 것처럼 글자 둘레에 넓게 흩어진 작은 점들이 모여들며 글자가 되고, 끝에는 가장자리가 오돌토돌한 거친 글자로 남음
// u__duration: 모이는 시간 (글자 수). u__spread: 처음 흩어진 폭 (픽셀)
// u__dot: 점 크기 (픽셀). u__keep: 다 나온 뒤 남는 거친 정도 (0이면 깨끗한 글자로)
// u__fps: 뿌리는 동안 점이 1초에 바뀌는 번
// 글자 네모를 흩어진 폭만큼 넓혀 그리고, 제 글자만 읽어서 아직 안 나온 옆 글자가 비치지 않음
// 쓰는 법:  e "SPRAY" (cps=15, effect="grungy")      e "낙서" (effect="grungy:u__keep=0.8:u__dot=2")
@effect grungy 스프레이
@cps
@slow u__duration
@set u__duration 14.0
@set u__spread 16.0
@set u__dot 1.0
@set u__keep 0.35
@set u__fps 12.0
@param u__duration 3 40 모이는 시간
@param u__spread 4 40 흩어진 폭
@param u__dot 1 4 점 크기
@param u__keep 0 1 남는 거친 정도
@param u__fps 1 30 점이 바뀌는 번
@variables
    uniform float u__duration;
    uniform float u__spread;
    uniform float u__dot;
    uniform float u__keep;
    uniform float u__fps;
    uniform float u_text_slow_duration;
    uniform float u_text_slow_time;
    uniform float u_text_to_drawable;
    uniform sampler2D tex0;
    uniform vec2 res0;
    attribute float a_text_min_time;
    attribute float a_text_index;
    attribute vec4 a_text_pos_rect;
    attribute float a_text_pseudo_glyph;
    varying vec2 v__q;
    varying vec4 v__rect;
    varying float v__t;
    varying float v__id;
@vertex_20
    // 흩어진 폭만큼 글자 네모를 넓힘 (네 꼭짓점을 바깥으로)
    float l__pad = a_text_pseudo_glyph > 0.5 ? 0.0 : (u__spread + 2.0) * u_text_to_drawable;
    vec2 l__side = sign(gl_Position.xy - (a_text_pos_rect.xy + a_text_pos_rect.zw * 0.5));
    gl_Position.xy += l__side * l__pad;
    v__q = gl_Position.xy - a_text_pos_rect.xy;
    v__rect = a_text_pos_rect;
    v__id = mod(a_text_index, 97.0);
@vertex_30
@use T
    v__t = a_text_min_time <= u_text_slow_time ? max(l__t, 0.0001) : 0.0;
@vertex_250
    v_tex_coord += l__side * l__pad / max(res0, vec2(1.0));
@fragment_350
    float l__p = v__t;
    float l__own = step(0.0, v__q.x) * step(v__q.x, v__rect.z) * step(0.0, v__q.y) * step(v__q.y, v__rect.w);
    // 넓힌 테두리는 옆 글자 자리라 제 글자 네모 안만 (옆 글자를 두 번 그리지 않게)
    vec4 l__crisp = gl_FragColor * l__own;
    float l__rest = clamp(u__keep, 0.0, 1.0);
    if (l__p >= 1.0 && l__rest <= 0.0) {
        gl_FragColor = l__crisp;
    } else {
        float l__e = 1.0 - pow(1.0 - l__p, 2.0);
        float l__k = u_text_to_drawable;
        // 흩어지는 폭: 처음 u__spread에서, 끝에는 남는 거친 정도만큼
        float l__r = u__spread * l__k * mix(1.0, l__rest * 0.3, l__e);
        // 점마다 무작위 값 (해시는 Dave Hoskins "Hash without Sine", MIT). 뿌리는 동안만 바뀌고, 다 나오면 멈춤
        float l__tick = l__p >= 1.0 ? 0.0 : mod(floor(u_text_slow_time * max(u__fps, 0.5)), 4096.0) + 1.0;
        vec2 l__cell = floor(v__q / (max(u__dot, 1.0) * l__k));
        vec3 l__p3 = fract(vec3(l__cell, v__id * 13.0 + l__tick) * vec3(0.1031, 0.1030, 0.0973));
        l__p3 += dot(l__p3, l__p3.yzx + 33.33);
        vec3 l__h = fract((l__p3.xxy + l__p3.yzz) * l__p3.zyx);
        // 제 글자 네모 안만 둥글게 흐려 읽음 (12곳, 점마다 돌려서 줄무늬 대신 알갱이로)
        vec4 l__acc = vec4(0.0);
        for (int l__i = 0; l__i < 12; l__i++) {
            float l__fi = float(l__i);
            float l__rr = sqrt((l__fi + 0.5) / 12.0) * l__r;
            float l__an = l__fi * 2.3999632 + l__h.y * 6.2831853;
            vec2 l__o = v__q + vec2(cos(l__an), sin(l__an)) * l__rr;
            float l__in = step(0.0, l__o.x) * step(l__o.x, v__rect.z) * step(0.0, l__o.y) * step(l__o.y, v__rect.w);
            l__acc += texture2D(tex0, (v__rect.xy + l__o) / res0) * l__in;
        }
        l__acc /= 12.0;
        // 점 뿌리기: 덮인 정도가 클수록 점이 촘촘. 가운데는 꽉 참
        float l__cov = l__acc.a;
        float l__dens = mix(0.55, 1.0, l__e);
        float l__spray = step(l__h.x, pow(l__cov, mix(1.6, 1.0, l__e)) * l__dens * 1.15);
        float l__core = smoothstep(0.6, 0.8, l__cov) * smoothstep(0.3, 0.9, l__e);
        float l__a = max(l__spray, l__core);
        vec3 l__rgb = l__acc.a > 0.001 ? l__acc.rgb / l__acc.a : l__crisp.rgb / max(l__crisp.a, 0.001);
        vec4 l__sp = vec4(l__rgb * l__a, l__a);
        // 다 나온 뒤: 군데군데 바랜 글자 + 둘레에 남는 점 (둘 다 u__keep만큼)
        float l__worn = 1.0 - l__rest * 0.5 * step(0.9, l__h.z);
        vec4 l__end = l__crisp * l__worn + l__sp * (1.0 - l__crisp.a) * l__rest;
        gl_FragColor = l__p >= 1.0 ? l__end : mix(l__sp, l__end, smoothstep(0.75, 1.0, l__p));
    }
    gl_FragColor = gl_FragColor * (v__t > 0.0 ? clamp(v__t * 6.0, 0.0, 1.0) : 0.0);
