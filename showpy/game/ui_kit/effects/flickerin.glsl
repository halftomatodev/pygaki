// flickerin: 점멸 후 잦아듦: 글자가 나오자마자 몇 번 깜빡이다가 깜빡임이 점점 잦아들어 그대로 켜진 채 남음
// u__time: 한 글자가 깜빡이는 초. u__count: 그동안 깜빡이는 횟수. u__low: 꺼졌을 때 밝기 (0 안 보임 ~ 1 그대로)
// u__fade: 잦아드는 정도 (1이면 갈수록 덜 꺼짐, 0이면 끝까지 똑같이 깜빡이다 켜짐)
// u__rand: 글자마다 깜빡임이 어긋나는 정도 (0이면 나온 차례대로 똑같이)
// 한 번에 나오게 하면(글자/초 0) 모든 글자가 같이 깜빡임. 외곽선·그림자도 같이 깜빡임
// 쓰는 법:  e "번쩍" (cps=20, effect="flickerin")      e "고장 난 간판" (effect="flickerin:u__count=6:u__rand=0.5:u__fade=0.3")
@effect flickerin 점멸 후 잦아듦
@slowtime u__time
@set u__time 1.0
@set u__count 4.0
@set u__low 0.0
@set u__fade 1.0
@set u__rand 0.0
@param u__time 0.2 4 깜빡이는 초
@param u__count 1 12 깜빡이는 횟수
@param u__low 0 1 꺼졌을 때 밝기
@param u__fade 0 1 잦아드는 정도
@param u__rand 0 1 글자마다 어긋남
@variables
    uniform float u__time;
    uniform float u__count;
    uniform float u__low;
    uniform float u__fade;
    uniform float u__rand;
    uniform float u_text_slow_time;
    attribute float a_text_min_time;
    attribute float a_text_index;
    varying float v__a;
@vertex_30
    // 나온 뒤 지난 시간을 0~1로. 글자마다 조금 늦게 시작해도 끝(1)은 넘지 않게 줄여 씀
    float l__T = max(u__time, 0.01);
    float l__r = RAND(2.0) * clamp(u__rand, 0.0, 1.0) * 0.5;
    float l__x = clamp(((u_text_slow_time - a_text_min_time) / l__T - l__r) / (1.0 - l__r), 0.0, 1.0);
    // 한 번마다 앞 절반은 켜짐, 뒤 절반은 꺼짐 (나오자마자 보였다가 꺼짐)
    float l__ph = fract(l__x * max(u__count, 1.0));
    float l__off = l__x >= 1.0 ? 0.0 : step(0.5, l__ph);
    float l__deep = (1.0 - clamp(u__low, 0.0, 1.0)) * mix(1.0, 1.0 - l__x, clamp(u__fade, 0.0, 1.0));
    v__a = a_text_min_time <= u_text_slow_time ? 1.0 - l__off * l__deep : 0.0;
@fragment_350
    gl_FragColor = gl_FragColor * v__a;
