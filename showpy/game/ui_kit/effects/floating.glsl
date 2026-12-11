// floating: 둥둥: 글자가 물 위에 뜬 것처럼 위아래로 천천히 오르내림. 글자마다 조금씩 늦게 움직여 물결처럼 보임
// u__amount: 오르내리는 폭 (픽셀). u__period: 한 번 오르내리는 데 걸리는 초 (클수록 느림)
// u__wave: 옆 글자와 어긋나는 정도 (0이면 모든 글자가 함께 오르내림, 클수록 물결이 잘게)
// 글자는 한 번에 나오지 않고 대사 글자/초대로 나옴. 다 나온 뒤에도 그 대사가 있는 동안 계속 떠 있음. 외곽선·그림자도 같이 움직임
// 쓰는 법:  e "두둥실" (effect="floating")      e "모두 함께" (effect="floating:u__wave=0")
@effect floating 둥둥
@redraw always
@set u__amount 4.0
@set u__period 2.0
@set u__wave 0.6
@param u__amount 0 20 오르내리는 폭
@param u__period 0.3 6 한 번 오르내리는 초
@param u__wave 0 3 옆 글자와 어긋남
@variables
    uniform float u__amount;
    uniform float u__period;
    uniform float u__wave;
    uniform float u_text_time;
    uniform float u_text_slow_time;
    uniform float u_text_to_drawable;
    attribute float a_text_min_time;
    attribute float a_text_index;
    varying float v__in;
@vertex_30
    // 시간은 한 바퀴(u__period초)마다 다시 돎 (오래 틀어도 sin에 큰 수가 안 들어가게)
    float l__ph = mod(u_text_time, max(u__period, 0.05)) / max(u__period, 0.05) * 6.2831853;
    float l__wv = mod(a_text_index * u__wave, 6.2831853);
    // 아래가 + 방향이라 빼면 위로 뜸
    gl_Position.y -= sin(l__ph - l__wv) * u__amount * u_text_to_drawable;
    v__in = a_text_min_time <= u_text_slow_time ? 1.0 : 0.0;
@fragment_350
    gl_FragColor = gl_FragColor * v__in;
