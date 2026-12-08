// shaking: 흔들: 글자마다 통째로 조금씩 자리가 옮겨지고 기울며 계속 흔들림. 부드럽게 이어지지 않고 손그림처럼 뚝뚝 바뀜
// u__amount: 흔들리는 폭 (픽셀). u__tilt: 기우는 각도 (도)
// u__fps: 1초에 바뀌는 번 (손그림 애니메이션은 8~12). u__frames: 돌려 쓰는 모양 수 (0이면 매번 새 모양)
// 글자는 한 번에 나오지 않고 대사 글자/초대로 나옴. 외곽선·그림자도 같이 흔들림
// 쓰는 법:  e "덜덜" (effect="shaking")      e "으으..." (effect="shaking:u__amount=1:u__tilt=6")
@effect shaking 흔들
@redraw always
@set u__amount 1.2
@set u__tilt 3.0
@set u__fps 10.0
@set u__frames 3.0
@param u__amount 0 6 흔들리는 폭
@param u__tilt 0 15 기우는 각도
@param u__fps 1 30 1초에 바뀌는 번
@param u__frames 0 8 돌려 쓰는 모양 수
@variables
    uniform float u__amount;
    uniform float u__tilt;
    uniform float u__fps;
    uniform float u__frames;
    uniform float u_text_time;
    uniform float u_text_slow_time;
    uniform float u_text_to_drawable;
    attribute float a_text_min_time;
    attribute float a_text_index;
    attribute vec2 a_text_center;
    varying float v__in;
@vertex_30
    // 몇 번째 모양인지: 1초에 u__fps번 바뀌고, u__frames벌을 돌려 씀
    // 0이면 매번 새 모양이지만 번호는 4096에서 다시 돎 (오래 틀어도 해시에 큰 수가 안 들어가게)
    float l__tick = floor(u_text_time * max(u__fps, 0.5));
    float l__nf = floor(u__frames + 0.5);
    l__tick = mod(l__tick, l__nf >= 1.0 ? l__nf : 4096.0);
    // 해시는 Dave Hoskins "Hash without Sine" (MIT). sin을 안 써서 그래픽 카드마다 같은 모양
    vec3 l__p3 = fract(vec3(a_text_index, l__tick, a_text_index * 0.37 + l__tick * 1.71) * vec3(0.1031, 0.1030, 0.0973));
    l__p3 += dot(l__p3, l__p3.yxz + 33.33);
    vec3 l__r = fract((l__p3.xxy + l__p3.yxx) * l__p3.zyx) * 2.0 - 1.0;
    float l__ang = radians(u__tilt) * l__r.z;
    float l__scale = 1.0;
@use ROTATE
    gl_Position.xy += l__r.xy * u__amount * u_text_to_drawable;
    v__in = a_text_min_time <= u_text_slow_time ? 1.0 : 0.0;
@fragment_350
    gl_FragColor = gl_FragColor * v__in;
