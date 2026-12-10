// crack: 금 가기: 글자가 나온 뒤 쾅 하고 금이 가서, 비스듬한 조각들로 갈라져 조금씩 어긋나고 기운 채 남음
// 조각은 줄 전체에 이어져 있어서 금이 글자와 글자를 넘어 이어짐. 금이 갈 때 갈라진 틈이 잠깐 하얗게 번쩍임
// u__duration: 한 글자에 걸리는 시간 (글자 수). u__hit: 나온 뒤 금이 가는 때 (0~1)
// u__shard: 조각 크기 (픽셀). u__shift: 조각이 어긋나는 폭 (픽셀). u__tilt: 조각이 기우는 정도
// u__gap: 갈라진 틈 폭 (픽셀). u__keep: 끝에 남는 깨진 정도 (0이면 도로 붙음). u__flash: 번쩍임
// 글자 네모를 어긋나는 폭만큼 넓혀 그리고, 제 글자만 읽어서 아직 안 나온 옆 글자가 비치지 않음
// 쓰는 법:  e "BREAK" (cps=15, effect="crack")      e "쨍그랑!" (effect="crack:u__shift=6:u__shard=18")
@effect crack 금 가기
@cps
@slow u__duration
@set u__duration 14.0
@set u__hit 0.3
@set u__shard 48.0
@set u__shift 3.5
@set u__tilt 0.08
@set u__gap 1.5
@set u__keep 1.0
@set u__flash 0.8
@param u__duration 3 40 걸리는 시간
@param u__hit 0 0.9 금 가는 때
@param u__shard 8 80 조각 크기
@param u__shift 0 12 어긋나는 폭
@param u__tilt 0 0.4 기울기
@param u__gap 0 5 틈 폭
@param u__keep 0 1 남는 정도
@param u__flash 0 1 번쩍임
@variables
    uniform float u__duration;
    uniform float u__hit;
    uniform float u__shard;
    uniform float u__shift;
    uniform float u__tilt;
    uniform float u__gap;
    uniform float u__keep;
    uniform float u__flash;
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
    // 조각이 어긋나고 기우는 만큼 글자 네모를 넓힘
    float l__pad = a_text_pseudo_glyph > 0.5 ? 0.0 : (u__shift * 1.5 + u__tilt * u__shard + 2.0) * u_text_to_drawable;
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
    // 깨진 정도: 금이 가는 순간 1을 넘게 튀었다가 흔들리며 u__keep으로
    float l__s = clamp((l__p - u__hit) / max(1.0 - u__hit, 0.001), 0.0, 1.0);
    float l__b = 0.0;
    if (l__p >= u__hit) {
        l__b = mix(1.0, u__keep, smoothstep(0.2, 1.0, l__s)) + 0.5 * exp(-l__s * 10.0) * sin(l__s * 45.0);
    }
    // 줄 전체에서 같은 자리. 비스듬히 돌리고 길쭉하게 늘인 칸에서 보로노이 조각을 찾음
    vec2 l__ap = v__rect.xy + v__q;
    float l__S = max(u__shard * l__k, 1.0);
    vec2 l__sc = vec2(l__S * 1.8, l__S * 0.7);
    mat2 l__rot = mat2(0.866, 0.5, -0.5, 0.866);
    vec2 l__g = (l__rot * l__ap) / l__sc;
    vec2 l__gi = floor(l__g);
    float l__d1 = 9.0;
    float l__d2 = 9.0;
    vec2 l__cell = vec2(0.0);
    vec2 l__pt = vec2(0.0);
    for (int l__j = 0; l__j < 9; l__j++) {
        vec2 l__c = l__gi + vec2(mod(float(l__j), 3.0), floor(float(l__j) / 3.0)) - 1.0;
        // 해시는 Dave Hoskins "Hash without Sine" (MIT)
        vec3 l__h = fract(vec3(l__c.xyx) * vec3(0.1031, 0.1030, 0.0973));
        l__h += dot(l__h, l__h.yzx + 33.33);
        vec2 l__f = l__c + 0.15 + 0.7 * fract((l__h.xx + l__h.yz) * l__h.zy);
        float l__d = length(l__g - l__f);
        if (l__d < l__d1) {
            l__d2 = l__d1;
            l__d1 = l__d;
            l__cell = l__c;
            l__pt = l__f;
        } else if (l__d < l__d2) {
            l__d2 = l__d;
        }
    }
    // 금까지의 거리 (픽셀 쯤)
    float l__edge = (l__d2 - l__d1) * l__S * 0.7;
    // 조각마다 다른 어긋남과 기울기
    vec3 l__h2 = fract(vec3(l__cell.xyx) * vec3(0.1031, 0.1030, 0.0973) + 0.37);
    l__h2 += dot(l__h2, l__h2.yzx + 33.33);
    vec3 l__rr = fract((l__h2.xxy + l__h2.yzz) * l__h2.zyx);
    vec2 l__off = (l__rr.xy - 0.5) * 2.0 * u__shift * l__k * l__b;
    float l__a = (l__rr.z - 0.5) * 2.0 * u__tilt * l__b;
    vec2 l__ctr = (l__pt * l__sc) * l__rot;
    vec2 l__d = l__ap - l__ctr - l__off;
    float l__ca = cos(l__a);
    float l__sa = sin(l__a);
    vec2 l__src = l__ctr + vec2(l__ca * l__d.x + l__sa * l__d.y, -l__sa * l__d.x + l__ca * l__d.y);
    // 제 글자 네모 안만 읽음
    vec2 l__lq = l__src - v__rect.xy;
    float l__in = step(0.0, l__lq.x) * step(l__lq.x, v__rect.z) * step(0.0, l__lq.y) * step(l__lq.y, v__rect.w);
    vec4 l__col = texture2D(tex0, l__src / res0) * l__in;
    // 갈라진 틈
    float l__gw = u__gap * l__k * clamp(l__b, 0.0, 1.0);
    if (l__gw > 0.01) {
        l__col *= smoothstep(l__gw * 0.5, l__gw, l__edge);
    }
    // 금이 갈 때 틈이 잠깐 번쩍임 (글자가 있던 자리에서만)
    if (l__p >= u__hit && u__flash > 0.0) {
        float l__in0 = step(0.0, v__q.x) * step(v__q.x, v__rect.z) * step(0.0, v__q.y) * step(v__q.y, v__rect.w);
        float l__a0 = texture2D(tex0, l__ap / res0).a * l__in0;
        float l__fl = u__flash * exp(-l__s * 6.0) * (1.0 - smoothstep(0.0, l__gw * 2.0 + l__k, l__edge)) * l__a0;
        l__col = mix(l__col, vec4(1.0), clamp(l__fl, 0.0, 1.0));
    }
    gl_FragColor = l__col * (v__t > 0.0 ? clamp(v__t * 8.0, 0.0, 1.0) : 0.0);
