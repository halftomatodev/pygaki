// inkbleed: 잉크 번짐: 글자가 젖은 종이에 떨어진 잉크처럼 둥글게 번진 덩어리로 나와, 울퉁불퉁 꿈틀대며 오므라들어 또렷한 글자가 됨
// u__duration: 오므라드는 시간 (글자 수). u__spread: 처음 번진 폭 (픽셀)
// u__goo: 가장자리가 울퉁불퉁한 정도. u__grain: 울퉁불퉁한 덩어리 크기 (픽셀)
// u__keep: 끝에 남는 번짐 (0이면 또렷한 글자, 1이면 처음처럼 번진 덩어리로 굳음)
// 글자 네모를 번진 폭만큼 넓혀 그리고, 번질 때는 제 글자만 읽어서 아직 안 나온 옆 글자가 비치지 않음
// 쓰는 법:  e "잉크가 번진다." (cps=20, effect="inkbleed")      e "피" (effect="inkbleed:u__spread=16:u__goo=1:u__keep=0.5")
@effect inkbleed 잉크 번짐
@cps
@slow u__duration
@set u__duration 20.0
@set u__spread 14.0
@set u__goo 0.7
@set u__grain 7.0
@set u__keep 0.0
@param u__duration 3 40 오므라드는 시간
@param u__spread 2 24 번진 폭
@param u__goo 0 1 울퉁불퉁
@param u__grain 2 20 덩어리 크기
@param u__keep 0 1 남는 번짐
@variables
    uniform float u__duration;
    uniform float u__spread;
    uniform float u__goo;
    uniform float u__grain;
    uniform float u__keep;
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
    // 번진 폭만큼 글자 네모를 넓힘 (네 꼭짓점을 바깥으로)
    float l__pad = a_text_pseudo_glyph > 0.5 ? 0.0 : (u__spread + 2.0) * u_text_to_drawable;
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
    // 남는 번짐: 오므라드는 진행을 중간에서 멈춤 (멈춘 뒤에는 가장자리도 굳음)
    float l__p = min(v__t, 1.0 - clamp(u__keep, 0.0, 1.0) * 0.9);
    // 넓힌 테두리는 옆 글자 자리라, 다 나온 뒤에는 제 글자 네모 안만 그림 (옆 글자를 두 번 그리지 않게)
    gl_FragColor *= step(0.0, v__q.x) * step(v__q.x, v__rect.z) * step(0.0, v__q.y) * step(v__q.y, v__rect.w);
    if (l__p < 1.0) {
        float l__e = 1.0 - pow(1.0 - l__p, 2.0);
        float l__k = u_text_to_drawable;
        float l__r = u__spread * l__k * (1.0 - l__e);
        // 값 노이즈 (해시는 Dave Hoskins "Hash without Sine", MIT): 천천히 흘러서 가장자리가 꿈틀댐
        vec2 l__np = v__q / (max(u__grain, 1.0) * l__k) + vec2(0.0, l__p * 2.5);
        vec2 l__ci = floor(l__np);
        vec2 l__cf = l__np - l__ci;
        l__cf = l__cf * l__cf * (3.0 - 2.0 * l__cf);
        float l__nz = 0.0;
        for (int l__j = 0; l__j < 4; l__j++) {
            vec2 l__c = vec2(mod(float(l__j), 2.0), floor(float(l__j) * 0.5));
            vec3 l__p3 = fract(vec3(l__ci + l__c, 7.0) * vec3(0.1031, 0.1030, 0.0973));
            l__p3 += dot(l__p3, l__p3.yzx + 33.33);
            vec2 l__w = mix(1.0 - l__cf, l__cf, l__c);
            l__nz += fract((l__p3.x + l__p3.y) * l__p3.z) * l__w.x * l__w.y;
        }
        // 제 글자 네모 안만 둥글게 읽음 (19곳). 가까운 획일수록 진하게 쳐서 가장 진한 값(번져 커진 획)과 흐린 평균 가운데 큰 것을 씀
        // (평균만 쓰면 게임 글자처럼 획이 가늘 때 문턱 아래로 떨어져 조각조각 끊김)
        vec4 l__acc = vec4(0.0);
        float l__mx = 0.0;
        for (int l__i = 0; l__i < 19; l__i++) {
            float l__fi = float(l__i);
            float l__d = l__i == 0 ? 0.0 : sqrt(l__fi / 18.0);
            float l__an = l__fi * 2.3999632 + l__nz * 6.2831853;
            vec2 l__o = v__q + vec2(cos(l__an), sin(l__an)) * l__d * l__r;
            float l__in = step(0.0, l__o.x) * step(l__o.x, v__rect.z) * step(0.0, l__o.y) * step(l__o.y, v__rect.w);
            vec4 l__s = texture2D(tex0, (v__rect.xy + l__o) / res0) * l__in;
            l__acc += l__s;
            l__mx = max(l__mx, l__s.a * (1.0 - l__d * 0.75));
        }
        l__acc /= 19.0;
        float l__cov = max(l__mx, l__acc.a * 2.0);
        // 잉크 덩어리로 자름: 처음엔 낮은 문턱(통통하게)과 무른 가장자리, 갈수록 또렷하게
        float l__th = mix(0.3, 0.5, l__e) + (l__nz - 0.5) * u__goo * 0.5 * (1.0 - l__e);
        float l__soft = mix(0.07, 0.02, l__e);
        float l__a = smoothstep(l__th - l__soft, l__th + l__soft, l__cov);
        vec4 l__ink = vec4(l__acc.rgb / max(l__acc.a, 0.001) * l__a, l__a);
        gl_FragColor = mix(l__ink, gl_FragColor, smoothstep(0.85, 1.0, l__p));
    }
    gl_FragColor = gl_FragColor * (v__t > 0.0 ? clamp(v__t * 6.0, 0.0, 1.0) : 0.0);
