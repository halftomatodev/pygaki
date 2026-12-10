// refraction: 유리 너머로: 세로로 잘린 유리 띠 너머로 보는 것처럼 글자가 띠마다 어긋나 여러 겹으로 보이다가, 띠가 풀리며 제자리로 맞춰짐
// 띠는 줄 전체에 이어져 있어서 글자와 글자를 넘어 같은 자리에서 끊김. 띠 가장자리에 빛 갈라짐(색 번짐)이 살짝 생김
// u__duration: 맞춰지는 시간 (글자 수). u__slice: 띠 폭 (픽셀). u__power: 굴절 세기
// u__chroma: 색 번짐. u__keep: 끝에 남는 굴절 (0이면 깨끗한 글자)
// 글자 네모를 어긋나는 폭만큼 넓혀 그리고, 제 글자만 읽어서 아직 안 나온 옆 글자가 비치지 않음
// 쓰는 법:  e "PANTER" (cps=20, effect="refraction")      e "유리 너머" (effect="refraction:u__slice=24:u__keep=0.3")
@effect refraction 유리 너머로
@cps
@slow u__duration
@set u__duration 24.0
@set u__slice 18.0
@set u__power 1.2
@set u__chroma 0.08
@set u__keep 0.0
@param u__duration 3 40 맞춰지는 시간
@param u__slice 4 60 띠 폭
@param u__power 0 3 굴절 세기
@param u__chroma 0 0.5 색 번짐
@param u__keep 0 1 남는 굴절
@variables
    uniform float u__duration;
    uniform float u__slice;
    uniform float u__power;
    uniform float u__chroma;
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
    // 어긋나는 폭만큼 글자 네모를 옆으로 넓힘
    float l__pad = a_text_pseudo_glyph > 0.5 ? 0.0 : (u__slice * u__power * 1.2 + 2.0) * u_text_to_drawable;
    vec2 l__side = sign(gl_Position.xy - (a_text_pos_rect.xy + a_text_pos_rect.zw * 0.5));
    gl_Position.x += l__side.x * l__pad;
    v__q = gl_Position.xy - a_text_pos_rect.xy;
    v__rect = a_text_pos_rect;
@vertex_30
@use T
    v__t = a_text_min_time <= u_text_slow_time ? max(l__t, 0.0001) : 0.0;
@vertex_250
    v_tex_coord.x += l__side.x * l__pad / max(res0.x, 1.0);
@fragment_350
    float l__p = v__t;
    float l__k = u_text_to_drawable;
    // 한동안 굴절된 채 있다가 풀림
    float l__amt = mix(1.0, u__keep, smoothstep(0.15, 1.0, l__p));
    // 줄 전체에서 같은 자리로 띠를 나눔. 띠 안에서는 가운데를 중심으로 늘여 읽고(볼록 유리), 띠마다 조금씩 밀림
    float l__w = max(u__slice * l__k, 1.0);
    float l__ax = v__rect.x + v__q.x;
    float l__id = floor(l__ax / l__w);
    float l__f = l__ax / l__w - l__id - 0.5;
    vec3 l__h = fract(vec3(l__id, l__id * 1.37, 3.0) * vec3(0.1031, 0.1030, 0.0973));
    l__h += dot(l__h, l__h.yzx + 33.33);
    float l__rnd = fract((l__h.x + l__h.y) * l__h.z) - 0.5;
    // 띠 안 늘임은 1보다 작게 (뒤집히지 않게), 띠마다 밀림은 크게
    float l__dx = (l__rnd * 1.6 - l__f * 0.6) * l__w * u__power * l__amt;
    // 빛 갈라짐: 빨강·파랑을 조금 다르게 밀어 읽음 (제 글자 네모 안만)
    vec4 l__c = vec4(0.0);
    for (int l__i = 0; l__i < 3; l__i++) {
        float l__m = 1.0 + (float(l__i) - 1.0) * u__chroma;
        vec2 l__o = vec2(v__q.x + l__dx * l__m, v__q.y);
        float l__in = step(0.0, l__o.x) * step(l__o.x, v__rect.z) * step(0.0, l__o.y) * step(l__o.y, v__rect.w);
        vec4 l__s = texture2D(tex0, (v__rect.xy + l__o) / res0) * l__in;
        if (l__i == 0) { l__c.r = l__s.r; l__c.a += l__s.a; }
        if (l__i == 1) { l__c.g = l__s.g; l__c.a += l__s.a; }
        if (l__i == 2) { l__c.b = l__s.b; l__c.a += l__s.a; }
    }
    l__c.a /= 3.0;
    l__c.rgb = min(l__c.rgb, vec3(1.0));
    gl_FragColor = l__c * (v__t > 0.0 ? clamp(v__t * 6.0, 0.0, 1.0) : 0.0);
