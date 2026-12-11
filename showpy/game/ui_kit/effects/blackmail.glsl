// blackmail: 협박 편지: 신문·잡지에서 오려 붙인 것처럼 글자마다 종이 조각이 깔리고, 글자가 툭 붙으며 나옴
// 조각은 가위로 자른 네모와 손으로 찢은 조각(울퉁불퉁한 가장자리, 찢긴 흰 결)이 섞이고, 몇몇 글자는 다른 색 조각이 한 장 더 밑에 깔림
// 조각 색은 팔레트 u__c1~u__c4에서 글자마다 고르고, 글자 색은 같은 팔레트의 반대쪽 색이라 조각과 늘 대비됨
//   (4색이면 1↔3, 2↔4. 기본은 회갈색 종이에 검은 글자, 팥색 종이에 크림색 글자, 검은 종이에 회갈색 글자, 크림색 종이에 팥색 글자. 밑 조각은 기본 0)
// u__colors: 팔레트에서 쓸 색 수 (2~4). u__pad: 글자 둘레 종이 여백 (픽셀). u__torn: 찢은 조각의 비율 (0이면 모두 자른 네모)
// u__rough: 찢은 가장자리의 울퉁불퉁한 폭 (픽셀, u__pad와 함께 글자 높이 36픽셀 기준이라 글자 크기를 따라 커짐). u__under: 밑에 조각이 한 장 더 깔리는 비율. u__tilt: 기울기 (도)
// u__size: 글자 크기가 들쭉날쭉한 정도. u__bounce: 위아래로 어긋나는 폭 (픽셀). u__shadow: 조각 밑 그림자 진하기
// u__grain: 종이 결. u__slap: 붙을 때 처음 크기 (0이면 그 자리에서 나타남). u__duration: 붙는 시간 (글자 수)
// u__seed: 바꾸면 조각 모양·색이 다르게 섞임. 띄어쓰기에는 조각을 깔지 않고, 글자 외곽선은 그리지 않습니다
// 글자 네모를 조각 크기만큼 넓혀 그리고, 제 글자만 읽어서 옆 글자가 비치지 않음
// 쓰는 법:  e "돈을 준비해라" (cps=12, effect="blackmail")      e "경고" (effect="blackmail:u__torn=1:u__under=0.8")
//          e "다 알고 있다" (effect="blackmail:u__c2=#a0302a:u__colors=3")
@effect blackmail 협박 편지
@cps
@slow u__duration
@set u__duration 4.0
@set u__c1 #6b645c
@set u__c2 #6d3b3b
@set u__c3 #1c1a1d
@set u__c4 #f7f2e4
@set u__colors 4.0
@set u__pad 2.5
@set u__torn 0.5
@set u__rough 3.3
@set u__under 0.0
@set u__tilt 8.3
@set u__size 0.11
@set u__bounce 10.0
@set u__shadow 0.35
@set u__grain 0.08
@set u__slap 0.6
@set u__seed 0.0
@param u__c1 0 0 색 1
@param u__c2 0 0 색 2
@param u__c3 0 0 색 3
@param u__c4 0 0 색 4
@param u__colors 2 4 쓸 색 수
@param u__pad 0 20 종이 여백
@param u__torn 0 1 찢은 조각
@param u__rough 0 8 찢긴 폭
@param u__under 0 1 밑 조각
@param u__tilt 0 20 기울기
@param u__size 0 0.8 크기 들쭉날쭉
@param u__bounce 0 16 위아래 어긋남
@param u__shadow 0 1 그림자
@param u__grain 0 0.3 종이 결
@param u__slap 0 2 붙을 때 크기
@param u__duration 1 20 붙는 시간
@param u__seed 0 20 섞기
@variables
    uniform float u__duration;
    uniform vec4 u__c1;
    uniform vec4 u__c2;
    uniform vec4 u__c3;
    uniform vec4 u__c4;
    uniform float u__colors;
    uniform float u__pad;
    uniform float u__torn;
    uniform float u__rough;
    uniform float u__under;
    uniform float u__tilt;
    uniform float u__size;
    uniform float u__bounce;
    uniform float u__shadow;
    uniform float u__grain;
    uniform float u__slap;
    uniform float u__seed;
    uniform float u_text_slow_duration;
    uniform float u_text_slow_time;
    uniform float u_text_to_drawable;
    uniform float u_text_main;
    uniform sampler2D tex0;
    uniform vec2 res0;
    attribute float a_text_min_time;
    attribute float a_text_index;
    attribute vec4 a_text_pos_rect;
    attribute float a_text_pseudo_glyph;
    varying vec2 v__q;
    varying vec4 v__rect;
    varying float v__t;
    varying vec4 v__r;
    varying vec4 v__r2;
@vertex_20
    // 종이 조각(여백, 찢긴 폭, 밑 조각, 기울기)이 들어가게 글자 네모를 넓힘
    float l__pad = a_text_pseudo_glyph > 0.5 ? 0.0 : (u__pad * 2.2 + u__rough * 2.0 + 10.0) * max(u_text_to_drawable, a_text_pos_rect.w / 36.0) + max(a_text_pos_rect.z, a_text_pos_rect.w) * 0.25;
    vec2 l__side = sign(gl_Position.xy - (a_text_pos_rect.xy + a_text_pos_rect.zw * 0.5));
    gl_Position.xy += l__side * l__pad;
    v__q = gl_Position.xy - a_text_pos_rect.xy;
    v__rect = a_text_pos_rect;
@vertex_30
@use T
    v__t = a_text_min_time <= u_text_slow_time ? max(l__t, 0.0001) : 0.0;
    v__r = vec4(RAND(11.0 + u__seed * 7.0), RAND(12.0 + u__seed * 7.0), RAND(13.0 + u__seed * 7.0), RAND(14.0 + u__seed * 7.0));
    v__r2 = vec4(RAND(15.0 + u__seed * 7.0), RAND(16.0 + u__seed * 7.0), RAND(17.0 + u__seed * 7.0), RAND(18.0 + u__seed * 7.0));
    // 툭 붙기: 크게 기운 채 와서 제자리로 (살짝 넘침)
    float l__e = clamp(l__t / 0.35, 0.0, 1.0) - 1.0;
    float l__eb = 1.0 + 2.70158 * l__e * l__e * l__e + 1.70158 * l__e * l__e;
    float l__sc = (1.0 + (v__r.x * 2.0 - 1.0) * u__size * 0.5) * mix(1.0 + u__slap, 1.0, l__eb);
    float l__tl = v__r.y * 2.0 - 1.0;
    float l__an = radians(u__tilt) * (l__tl + 2.0 * sign(l__tl) * (1.0 - l__eb));
    vec2 l__cc = a_text_pos_rect.xy + a_text_pos_rect.zw * 0.5;
    vec2 l__pp = (gl_Position.xy - l__cc) * l__sc;
    gl_Position.xy = l__cc + vec2(l__pp.x * cos(l__an) - l__pp.y * sin(l__an), l__pp.x * sin(l__an) + l__pp.y * cos(l__an));
    gl_Position.y += (v__r.z * 2.0 - 1.0) * u__bounce * u_text_to_drawable;
@vertex_250
    v_tex_coord += l__side * l__pad / max(res0, vec2(1.0));
@fragment_350
    float l__fade = v__t > 0.0 ? clamp(v__t * 6.0, 0.0, 1.0) : 0.0;
    if (u_text_main < 0.5) {
        // 외곽선·그림자 층은 그리지 않음 (오린 글자에는 외곽선이 없음)
        gl_FragColor = vec4(0.0);
    } else {
        float l__k = max(u_text_to_drawable, 0.0001);
        vec2 l__size = v__rect.zw / l__k;
        vec2 l__p = v__q / l__k - l__size * 0.5;
        float l__own = step(0.0, v__q.x) * step(v__q.x, v__rect.z) * step(0.0, v__q.y) * step(v__q.y, v__rect.w);
        float l__ga = gl_FragColor.a * l__own;
        // 글자 잉크가 찍힌 범위: 제 글자 네모를 8x8로 훑음 (줄 높이가 아니라 글자 모양에 맞춘 조각). 찍힌 곳이 없으면 띄어쓰기라 조각 없음
        vec2 l__mn = vec2(1.0);
        vec2 l__mx = vec2(0.0);
        for (int l__i = 0; l__i < 8; l__i++) {
            for (int l__j = 0; l__j < 8; l__j++) {
                vec2 l__u = vec2((float(l__i) + 0.5) / 8.0, (float(l__j) + 0.5) / 8.0);
                if (texture2D(tex0, (v__rect.xy + v__rect.zw * l__u) / res0).a > 0.25) {
                    l__mn = min(l__mn, l__u);
                    l__mx = max(l__mx, l__u);
                }
            }
        }
        float l__has = step(l__mn.x, l__mx.x);
        // 글자 높이 36픽셀 기준으로 여백·찢긴 폭을 글자 크기에 맞춤
        float l__inkh = max((l__mx.y - l__mn.y + 0.125) * l__size.y, 4.0);
        float l__unit = clamp(l__inkh / 36.0, 0.35, 3.0);
        vec2 l__ic = ((l__mn + l__mx) * 0.5 - 0.5) * l__size;
        vec2 l__ih = (l__mx - l__mn + 0.25) * 0.5 * l__size;
        l__ih.x = max(l__ih.x, l__ih.y * 0.45);
        // 팔레트: 조각 색 하나, 글자 색은 반대쪽, 밑 조각은 그다음 색
        float l__n = clamp(floor(u__colors + 0.5), 2.0, 4.0);
        float l__bi = min(floor(v__r.w * l__n), l__n - 1.0);
        float l__ii = mod(l__bi + floor(l__n * 0.5), l__n);
        float l__ui = mod(l__bi + 1.0, l__n);
        if (l__ui == l__ii) {
            l__ui = mod(l__bi + 2.0, l__n);
        }
        vec4 l__paper = l__bi < 0.5 ? u__c1 : (l__bi < 1.5 ? u__c2 : (l__bi < 2.5 ? u__c3 : u__c4));
        vec4 l__ink = l__ii < 0.5 ? u__c1 : (l__ii < 1.5 ? u__c2 : (l__ii < 2.5 ? u__c3 : u__c4));
        vec4 l__under = l__ui < 0.5 ? u__c1 : (l__ui < 1.5 ? u__c2 : (l__ui < 2.5 ? u__c3 : u__c4));
        vec4 l__out = vec4(0.0);
        // 조각 두 장: 0 밑 조각, 1 글자 조각
        for (int l__b = 0; l__b < 2; l__b++) {
            float l__main = float(l__b);
            float l__on = l__has * (l__main > 0.5 ? 1.0 : step(fract(v__r.z * 13.7 + 0.31), u__under));
            if (l__on > 0.5) {
                float l__sa = l__main > 0.5 ? (v__r2.x * 2.0 - 1.0) * 0.6 : fract(v__r.y * 9.1) * 2.0 - 1.0;
                float l__ba = radians(u__tilt) * l__sa;
                float l__pd = u__pad * l__unit;
                vec2 l__bo = l__ic + (l__main > 0.5 ? (v__r2.yz * 2.0 - 1.0) * l__pd * 0.4
                                          : (vec2(fract(v__r2.y * 5.3), fract(v__r2.z * 7.9)) * 2.0 - 1.0) * (l__pd + 3.0 * l__unit));
                vec2 l__bh = l__ih + l__pd * (0.7 + 0.6 * vec2(v__r2.w, fract(v__r.x * 3.7)));
                if (l__main < 0.5) {
                    l__bh += l__pd * 0.6 + 2.0 * l__unit;
                    l__bo.x *= 0.35;
                }
                // 뒤 글자의 조각이 앞 글자를 덮지 않게 가로는 글자 칸 너비 근처까지만
                l__bh.x = min(l__bh.x, l__size.x * 0.5 + (l__main > 0.5 ? 1.0 : 2.5) * l__unit);
                l__bo.x = clamp(l__bo.x, -l__unit * 1.5, l__unit * 1.5);
                float l__rg = u__rough * l__unit;
                float l__torn = step(fract(v__r2.w * 7.13 + l__main * 0.47), u__torn);
                vec2 l__d0 = l__p - l__bo;
                vec2 l__pr = vec2(l__d0.x * cos(l__ba) + l__d0.y * sin(l__ba), -l__d0.x * sin(l__ba) + l__d0.y * cos(l__ba));
                vec2 l__qd = abs(l__pr) - l__bh;
                float l__sd = length(max(l__qd, vec2(0.0))) + min(max(l__qd.x, l__qd.y), 0.0);
                // 찢긴 가장자리: 굵은 굴곡 + 잔 결 (값 노이즈 두 겹, 해시는 Dave Hoskins "Hash without Sine", MIT)
                float l__nz = 0.0;
                if (l__torn > 0.5) {
                    for (int l__o = 0; l__o < 2; l__o++) {
                        float l__fo = float(l__o);
                        vec2 l__x = l__pr / (mix(7.0, 2.2, l__fo) * l__unit) + v__r.xy * 40.0 + l__main * 17.0;
                        vec2 l__ci = floor(l__x);
                        vec2 l__cf = fract(l__x);
                        l__cf = l__cf * l__cf * (3.0 - 2.0 * l__cf);
                        vec4 l__hv = vec4(0.0);
                        for (int l__c = 0; l__c < 4; l__c++) {
                            vec2 l__cn = l__ci + vec2(mod(float(l__c), 2.0), floor(float(l__c) / 2.0));
                            vec3 l__p3 = fract(vec3(l__cn.xyx) * 0.1031);
                            l__p3 += dot(l__p3, l__p3.yzx + 33.33);
                            float l__hh = fract((l__p3.x + l__p3.y) * l__p3.z);
                            if (l__c == 0) { l__hv.x = l__hh; }
                            if (l__c == 1) { l__hv.y = l__hh; }
                            if (l__c == 2) { l__hv.z = l__hh; }
                            if (l__c == 3) { l__hv.w = l__hh; }
                        }
                        float l__v = mix(mix(l__hv.x, l__hv.y, l__cf.x), mix(l__hv.z, l__hv.w, l__cf.x), l__cf.y);
                        l__nz += (l__v - 0.5) * 2.0 * l__rg * mix(1.0, 0.45, l__fo);
                    }
                }
                float l__dd = l__sd + l__nz;
                float l__pa = 1.0 - smoothstep(-0.6, 0.6, l__dd);
                // 그림자: 조각을 오른쪽 아래로 밀어 흐리게
                vec2 l__qs = abs(l__pr - vec2(1.5, 2.5) * l__unit) - l__bh;
                float l__ss = length(max(l__qs, vec2(0.0))) + min(max(l__qs.x, l__qs.y), 0.0) + l__nz;
                float l__sha = (1.0 - smoothstep(-1.5, 3.0, l__ss)) * u__shadow;
                l__out = vec4(0.0, 0.0, 0.0, 1.0) * l__sha * (1.0 - l__out.a) + l__out;
                // 종이 색 + 결 + 찢긴 곳의 흰 결
                vec4 l__col = l__main > 0.5 ? l__paper : l__under;
                vec2 l__gc = floor(l__pr * 0.8 / l__unit);
                vec3 l__g3 = fract(vec3(l__gc.xyx) * vec3(0.1031, 0.1030, 0.0973) + l__main * 0.37);
                l__g3 += dot(l__g3, l__g3.yzx + 33.33);
                float l__gr = fract((l__g3.x + l__g3.y) * l__g3.z);
                vec3 l__rgb = l__col.rgb * (1.0 - u__grain * l__gr);
                float l__fib = l__torn * (1.0 - smoothstep(0.0, 1.8 * l__unit, -l__dd)) * 0.55;
                l__rgb = mix(l__rgb, vec3(0.94, 0.92, 0.88), l__fib);
                vec4 l__src = vec4(l__rgb, 1.0) * l__pa * l__col.a;
                l__out = l__src + l__out * (1.0 - l__src.a);
            }
        }
        // 글자: 반대쪽 색으로 (조각이 없는 빈 글자면 원래 색)
        vec4 l__gl = l__has > 0.5 ? vec4(l__ink.rgb, 1.0) * l__ga : gl_FragColor * l__own;
        l__out = l__gl + l__out * (1.0 - l__gl.a);
        gl_FragColor = l__out;
    }
    gl_FragColor = gl_FragColor * l__fade;
