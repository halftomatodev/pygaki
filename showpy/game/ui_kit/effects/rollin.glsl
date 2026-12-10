// rollin: 돌며 나오기 (롤링): 그림을 세로 띠 몇 개로 나눠, 띠마다 슬롯머신 릴처럼 위아래로 빙글빙글 돌다가 차례로 제자리에 멈춤
// 띠 안에서 그림이 위아래로 이어 붙어 돌고, 빠를 때는 세로로 번짐
// u__count: 띠 수. u__rolls: 도는 바퀴 수. u__dir: 0 띠마다 번갈아, 1 모두 아래로, 2 모두 위로
// u__stagger: 띠가 멈추는 때의 차이 (0이면 한꺼번에). u__blur: 번짐
// u__only: 1이면 새로 생긴 부분(앞 화면과 다른 곳)의 둘레 네모 안에서만 돌고 배경은 그대로, 0이면 새 화면을 통째로
// 둘레 네모는 화면을 16x9 칸으로 훑어 찾으므로 아주 작은 그림은 못 찾을 수 있음 → 그때는 u__only=0
// 쓰는 법:  show mina with img_fx.use("rollin")      scene bg hall with img_fx.use("rollin", 1.2, only=0, count=8)
@transition rollin 돌며 나오기
@time 1.0
@set u__count 5.0
@set u__rolls 2.0
@set u__dir 0.0
@set u__stagger 0.5
@set u__blur 1.0
@set u__only 1.0
@param u__count 1 16 띠 수
@param u__rolls 0.5 6 도는 바퀴 수
@param u__dir 0 2 방향 (0 번갈아, 1 아래로, 2 위로)
@param u__stagger 0 0.9 멈추는 때의 차이
@param u__blur 0 2 번짐
@param u__only 0 1 새로 생긴 부분만 (1) / 통째로 (0)
@variables
    uniform float u__count;
    uniform float u__rolls;
    uniform float u__dir;
    uniform float u__stagger;
    uniform float u__blur;
    uniform float u__only;
@fragment
    // 새로 생긴 부분의 둘레 네모 (화면을 16x9 칸의 가운데 점으로 훑음)
    vec2 l__lo = vec2(0.0);
    vec2 l__hi = vec2(1.0);
    bool l__found = true;
    if (u__only > 0.5) {
        l__lo = vec2(1.0);
        l__hi = vec2(0.0);
        for (int l__j = 0; l__j < 9; l__j++) {
            for (int l__i = 0; l__i < 16; l__i++) {
                vec2 l__g = (vec2(float(l__i), float(l__j)) + 0.5) / vec2(16.0, 9.0);
                if (length(texture2D(tex1, l__g) - texture2D(tex0, l__g)) > 0.06) {
                    l__lo = min(l__lo, l__g);
                    l__hi = max(l__hi, l__g);
                }
            }
        }
        l__found = l__hi.x >= l__lo.x;
        l__lo = max(l__lo - vec2(0.5 / 16.0, 0.5 / 9.0), 0.0);
        l__hi = min(l__hi + vec2(0.5 / 16.0, 0.5 / 9.0), 1.0);
    }
    vec2 l__box = max(l__hi - l__lo, vec2(0.0001));
    vec2 l__q = (l__uv - l__lo) / l__box;
    bool l__inbox = l__found && l__q == clamp(l__q, 0.0, 1.0);
    // 이 점이 든 띠와 그 띠의 진행 (띠마다 조금씩 늦게 멈춤)
    float l__n = max(floor(u__count + 0.5), 1.0);
    float l__col = min(floor(l__q.x * l__n), l__n - 1.0);
    float l__st = clamp(u__stagger, 0.0, 0.9);
    float l__d0 = l__n > 1.0 ? l__col / (l__n - 1.0) * l__st : 0.0;
    float l__p = clamp((l__t - l__d0) / (1.0 - l__st), 0.0, 1.0);
    // 빠르게 돌다가 천천히 멈춤 (끝에서 살짝 되돌아옴)
    float l__e = 1.0 - pow(1.0 - l__p, 3.0);
    float l__back = sin(l__p * 3.14159) * 0.04 * l__p;
    float l__off = (1.0 - l__e) * u__rolls - l__back;
    float l__sp = 3.0 * pow(1.0 - l__p, 2.0) * u__rolls / (1.0 - l__st);
    float l__sg = u__dir > 1.5 ? -1.0 : (u__dir > 0.5 ? 1.0 : (mod(l__col, 2.0) < 0.5 ? 1.0 : -1.0));
    // 띠 안에서 위아래로 이어 붙여 읽음 (빠를수록 세로로 번지게 여덟 번 읽어 평균)
    vec4 l__acc = vec4(0.0);
    float l__msum = 0.0;
    for (int l__k = 0; l__k < 8; l__k++) {
        float l__f = (float(l__k) / 7.0 - 0.5) * min(l__sp * 0.025 * u__blur, 0.3);
        float l__y = fract(l__q.y - l__sg * (l__off + l__f));
        vec2 l__a = l__lo + vec2(l__q.x, l__y) * l__box;
        vec4 l__nc = texture2D(tex1, l__a);
        float l__m = u__only > 0.5 ? smoothstep(0.02, 0.08, length(l__nc - texture2D(tex0, l__a))) : 1.0;
        l__acc += l__nc * l__m;
        l__msum += l__m;
    }
    l__acc /= 8.0;
    float l__mm = l__msum / 8.0;
    vec4 l__roll = l__acc + l__old * (1.0 - l__mm);
    float l__fade = smoothstep(0.0, 0.1, l__t);
    gl_FragColor = l__t >= 0.9999 ? l__new : (l__inbox ? mix(l__old, l__roll, l__fade) : l__old);
