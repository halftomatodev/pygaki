// moshing: 데이터모싱 (지속): 넣은 그림이 키프레임을 잃은 동영상처럼 블록째 끌려가며 녹은 채로 계속 꿈틀거리고, 그 위에 그림의 윤곽이 비치다가, 걸리는 시간이 끝나면 깨끗한 그림으로 돌아옴
// 데이터모싱(datamosh)과 달리 앞 그림을 쓰지 않고 새 그림 한 장만 깨뜨립니다. 걸리는 시간(두 번째 칸)이 깨져 있는 시간입니다.
//   - 블록마다 벡터 하나(회전·확산 흐름 + 그림 밝기의 기울기 + 흔들림)로 그림을 여러 번 다시 끌어 옵니다(오류가 쌓임).
//   - 블록 벡터가 1초에 u__fps번 바뀌어서 녹은 모양이 계속 꿈틀거립니다 (0이면 멈춘 채).
//   - 몇몇 블록은 옆 블록의 벡터를 잘못 읽고(u__mismatch), 몇몇은 움직이지 않으며(u__skip), 몇몇 구역은 덜 녹습니다(u__lost).
//   - 녹은 그림 위에 원래 그림의 윤곽을 거칠게 얹습니다(u__residual).
// u__in: 처음에 녹기 시작하는 데 쓰는 시간 비율 (0이면 처음부터 녹은 채 나옴). u__out: 끝에 풀리는 데 쓰는 시간 비율 (0이면 끝에 뚝 끊겨 깨끗해짐)
// u__mode: 0이면 회전, 1이면 확산 (사이 값은 둘을 섞음). u__strength: 한 번에 끌려가는 세기. u__block: 블록 크기 (픽셀)
// 쓰는 법:  show mina with img_fx.use("moshing", 3.0)      scene bg hall with img_fx.use("moshing", 5.0, mode=1.0, out=0.3)
//   글 상자 그림 효과:  e "…" (box="media", media="images/say/tv.png", media_fx="moshing", media_fx_time=4.0)
@transition moshing 데이터모싱 (지속)
@time 3.0
@set u__in 0.0
@set u__out 0.0
@set u__mode 0.0
@set u__strength 1.0
@set u__block 16.0
@set u__fps 6.0
@set u__mismatch 0.15
@set u__skip 0.2
@set u__lost 0.3
@set u__residual 1.0
@param u__in 0 1 녹기 시작하는 시간 비율
@param u__out 0 1 풀리는 시간 비율
@param u__mode 0 1 회전 ↔ 확산
@param u__strength 0 3 끌려가는 세기
@param u__block 4 64 블록 크기
@param u__fps 0 30 1초에 꿈틀거리는 수
@param u__mismatch 0 1 벡터를 잘못 읽는 블록
@param u__skip 0 1 멈춰 있는 블록
@param u__lost 0 1 덜 녹는 구역
@param u__residual 0 3 윤곽
@variables
    uniform float u__in;
    uniform float u__out;
    uniform float u__mode;
    uniform float u__strength;
    uniform float u__block;
    uniform float u__fps;
    uniform float u__mismatch;
    uniform float u__skip;
    uniform float u__lost;
    uniform float u__residual;
@fragment
    // 녹은 정도: 처음 u__in 동안 커지고, 끝 u__out 동안 줄어듦 (0이면 그 자리에서 뚝)
    float l__p = u__in > 0.0 ? smoothstep(0.0, u__in, l__t) : 1.0;
    l__p *= u__out > 0.0 ? 1.0 - smoothstep(1.0 - u__out, 1.0, l__t) : 1.0;
    // 블록 벡터를 바꾸는 번호 (1000번마다 다시 돌아 sin에 큰 수가 안 들어감)
    float l__fr = mod(floor(l__sec * max(u__fps, 0.0)), 1000.0);
    vec2 l__seed = vec2(fract(l__fr * 0.7548777), fract(l__fr * 0.5698403)) * 97.0;
    vec2 l__px = vec2(1.0) / max(l__size, vec2(1.0));
    vec3 l__w = vec3(0.299, 0.587, 0.114);
    float l__frames = l__p * 24.0;
    float l__bs = max(u__block, 2.0);
    vec2 l__nb = max(floor(l__size / l__bs), vec2(1.0));
    float l__asp = l__size.x / max(l__size.y, 1.0);
    float l__m = clamp(u__mode, 0.0, 1.0);
    float l__sp = u__strength * 6.0;
    vec2 l__buv = (floor(l__uv * l__nb) + 0.5) / l__nb;
    vec2 l__lg = l__buv * vec2(7.0, 5.0);
    vec2 l__lc = floor(l__lg);
    float l__lr = fract(sin(dot(l__lc, vec2(41.31, 17.77))) * 21345.678);
    vec2 l__lctr = 0.2 + 0.6 * vec2(fract(l__lr * 13.7), fract(l__lr * 71.3));
    vec2 l__lhalf = vec2(0.1) + vec2(0.4, 0.3) * fract(l__lr * 5.3);
    vec2 l__ld = abs(fract(l__lg) - l__lctr) - l__lhalf;
    float l__lost = (l__lr < u__lost && l__ld.x < 0.0 && l__ld.y < 0.0) ? 1.0 : 0.0;
    float l__stop = mix(l__frames, l__frames * 0.6 * fract(l__lr * 3.1), l__lost);
    vec2 l__q = l__uv;
    for (int l__i = 0; l__i < 24; l__i++) {
        if (float(l__i) >= l__stop) break;
        vec2 l__b = floor(l__q * l__nb);
        float l__h1 = fract(sin(dot(l__b + l__seed, vec2(12.9898, 78.233))) * 43758.5453);
        float l__h2 = fract(sin(dot(l__b + l__seed, vec2(39.3468, 11.135))) * 24634.6345);
        float l__h3 = fract(sin(dot(l__b + l__seed, vec2(73.156, 52.235))) * 63289.2117);
        l__b += step(l__h1, u__mismatch) * (floor(vec2(l__h2, l__h3) * 3.0) - 1.0);
        vec2 l__c = (l__b + 0.5) / l__nb;
        vec2 l__d = (l__c - 0.5) * vec2(l__asp, 1.0);
        float l__r = length(l__d);
        vec2 l__dir = l__r > 0.0001 ? l__d / l__r : vec2(1.0, 0.0);
        vec2 l__flow = mix(vec2(-l__dir.y, l__dir.x), l__dir, l__m) * (0.35 + l__r);
        vec2 l__gs = l__bs * l__px;
        float l__g0 = dot(texture2D(tex1, clamp(l__c, 0.0, 1.0)).rgb, l__w);
        float l__gx = dot(texture2D(tex1, clamp(l__c + vec2(l__gs.x, 0.0), 0.0, 1.0)).rgb, l__w) - l__g0;
        float l__gy = dot(texture2D(tex1, clamp(l__c + vec2(0.0, l__gs.y), 0.0, 1.0)).rgb, l__w) - l__g0;
        vec2 l__v = (l__flow + vec2(l__gx, l__gy) * 3.0 + (vec2(l__h2, l__h3) - 0.5) * 0.6) * l__sp;
        l__v *= step(u__skip, fract(l__h1 * 7.31));
        l__v = floor(l__v * 2.0 + 0.5) * 0.5;
        l__q -= l__v * l__px;
    }
    l__q = clamp(l__q, 0.0, 1.0);
    vec4 l__col = texture2D(tex1, l__q);
    // 원래 그림에서 녹은 그림보다 또렷한 윤곽만 거칠게 얹음
    vec2 l__rr = 1.5 * l__px;
    vec3 l__lowc = texture2D(tex1, clamp(l__uv + vec2(l__rr.x, 0.0), 0.0, 1.0)).rgb + texture2D(tex1, clamp(l__uv - vec2(l__rr.x, 0.0), 0.0, 1.0)).rgb
        + texture2D(tex1, clamp(l__uv + vec2(0.0, l__rr.y), 0.0, 1.0)).rgb + texture2D(tex1, clamp(l__uv - vec2(0.0, l__rr.y), 0.0, 1.0)).rgb;
    vec3 l__lowp = texture2D(tex1, clamp(l__q + vec2(l__rr.x, 0.0), 0.0, 1.0)).rgb + texture2D(tex1, clamp(l__q - vec2(l__rr.x, 0.0), 0.0, 1.0)).rgb
        + texture2D(tex1, clamp(l__q + vec2(0.0, l__rr.y), 0.0, 1.0)).rgb + texture2D(tex1, clamp(l__q - vec2(0.0, l__rr.y), 0.0, 1.0)).rgb;
    float l__hc = dot(l__new.rgb - l__lowc * 0.25, l__w);
    float l__hp = dot(l__col.rgb - l__lowp * 0.25, l__w);
    float l__res = abs(l__hc) > abs(l__hp) ? l__hc - l__hp : 0.0;
    l__res = floor(l__res * 6.0 + 0.5) / 6.0;
    l__col.rgb += vec3(l__res * u__residual * l__p) * l__col.a;
    l__col.rgb = clamp(l__col.rgb, 0.0, 1.0);
    l__col.rgb = min(l__col.rgb, vec3(l__col.a));
    gl_FragColor = l__col;
