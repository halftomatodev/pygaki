// rolling: 돌며 나오기 (롤링): 글자마다 제 칸 안에서 슬롯머신 릴처럼 위아래로 빙글빙글 돌다가 천천히 멈춰 자리 잡음
// 칸 안에서 같은 글자가 위아래로 이어 붙어 돌고, 빠를 때는 세로로 번짐. 외곽선·그림자도 같이 돎
// u__duration: 한 글자가 도는 시간 (글자 수). u__rolls: 도는 바퀴 수
// u__dir: 0 글자마다 번갈아, 1 모두 아래로, 2 모두 위로. u__blur: 번짐
// 쓰는 법:  e "PANTHER" (cps=20, effect="rolling")      e "잭팟!" (effect="rolling:u__rolls=4:u__dir=1")
@effect rolling 돌며 나오기
@cps
@slow u__duration
@set u__duration 8.0
@set u__rolls 2.0
@set u__dir 0.0
@set u__blur 1.0
@param u__duration 2 30 도는 시간
@param u__rolls 0.5 6 도는 바퀴 수
@param u__dir 0 2 방향 (0 번갈아, 1 아래로, 2 위로)
@param u__blur 0 2 번짐
@variables
    uniform float u__duration;
    uniform float u__rolls;
    uniform float u__dir;
    uniform float u__blur;
    uniform float u_text_slow_duration;
    uniform float u_text_slow_time;
    uniform sampler2D tex0;
    uniform vec2 res0;
    attribute float a_text_min_time;
    attribute float a_text_index;
    attribute vec4 a_text_pos_rect;
    varying vec2 v__q;
    varying vec4 v__rect;
    varying float v__t;
    varying float v__sg;
@vertex_20
    v__q = gl_Position.xy - a_text_pos_rect.xy;
    v__rect = a_text_pos_rect;
@vertex_30
@use T
    v__t = a_text_min_time <= u_text_slow_time ? max(l__t, 0.0001) : 0.0;
    v__sg = u__dir > 1.5 ? -1.0 : (u__dir > 0.5 ? 1.0 : (mod(a_text_index, 2.0) < 0.5 ? 1.0 : -1.0));
@fragment_350
    // 빠르게 돌다가 천천히 멈춤 (끝에서 살짝 되돌아옴)
    float l__p = v__t;
    float l__e = 1.0 - pow(1.0 - l__p, 3.0);
    float l__off = (1.0 - l__e) * u__rolls - sin(l__p * 3.14159) * 0.04 * l__p;
    float l__sp = 3.0 * pow(1.0 - l__p, 2.0) * u__rolls;
    float l__h = max(v__rect.w, 1.0);
    vec4 l__acc = vec4(0.0);
    if (l__p >= 1.0) {
        l__acc = gl_FragColor;
    } else {
        // 칸 안에서 위아래로 이어 붙여 읽음 (빠를수록 세로로 번지게 여덟 번 읽어 평균)
        for (int l__k = 0; l__k < 8; l__k++) {
            float l__f = (float(l__k) / 7.0 - 0.5) * min(l__sp * 0.04 * u__blur, 0.4);
            float l__y = fract(v__q.y / l__h - v__sg * (l__off + l__f)) * l__h;
            l__acc += texture2D(tex0, (v__rect.xy + vec2(v__q.x, l__y)) / res0);
        }
        l__acc /= 8.0;
    }
    gl_FragColor = l__acc * (v__t > 0.0 ? clamp(v__t * 8.0, 0.0, 1.0) : 0.0);
