// flicker: 점멸 (계속): 글자가 켜졌다 꺼졌다 하며 계속 깜빡임. 다 나온 뒤에도 그 대사가 있는 동안 계속
// u__period: 한 번 깜빡이는 데 걸리는 초. u__low: 꺼졌을 때 밝기 (0 안 보임 ~ 1 그대로)
// u__duty: 한 번 가운데 켜져 있는 비율. u__soft: 켜지고 꺼지는 부드러움 (0 딱 끊김 ~ 1 천천히)
// u__wave: 옆 글자와 차례로 어긋나는 정도 (0이면 모두 함께). u__rand: 글자마다 제멋대로 어긋나는 정도 (네온 간판처럼)
// 글자는 대사 글자/초대로 나옴. 외곽선·그림자도 같이 깜빡임
// 쓰는 법:  e "경고" (effect="flicker")      e "네온" (effect="flicker:u__period=0.4:u__rand=1:u__low=0.3")
@effect flicker 점멸 (계속)
@redraw always
@set u__period 0.8
@set u__low 0.0
@set u__duty 0.5
@set u__soft 0.15
@set u__wave 0.0
@set u__rand 0.0
@param u__period 0.1 3 한 번 깜빡이는 초
@param u__low 0 1 꺼졌을 때 밝기
@param u__duty 0.1 0.9 켜져 있는 비율
@param u__soft 0 1 부드러움
@param u__wave 0 1 옆 글자와 어긋남
@param u__rand 0 1 글자마다 제멋대로
@variables
    uniform float u__period;
    uniform float u__low;
    uniform float u__duty;
    uniform float u__soft;
    uniform float u__wave;
    uniform float u__rand;
    uniform float u_text_time;
    uniform float u_text_slow_time;
    attribute float a_text_min_time;
    attribute float a_text_index;
    varying float v__a;
@vertex_30
    // 한 바퀴 안 자리 0~1 (오래 틀어도 큰 수가 안 들어가게 바퀴마다 다시 돎)
    float l__p = max(u__period, 0.05);
    float l__ph = fract(mod(u_text_time, l__p * 64.0) / l__p - a_text_index * u__wave * 0.15 - RAND(1.0) * u__rand);
    float l__d = clamp(u__duty, 0.05, 0.95);
    float l__w = max(u__soft * 0.5 * min(l__d, 1.0 - l__d), 0.001);
    float l__on = smoothstep(0.0, l__w, l__ph) * (1.0 - smoothstep(l__d - l__w, l__d, l__ph));
    v__a = a_text_min_time <= u_text_slow_time ? mix(clamp(u__low, 0.0, 1.0), 1.0, l__on) : 0.0;
@fragment_350
    gl_FragColor = gl_FragColor * v__a;
