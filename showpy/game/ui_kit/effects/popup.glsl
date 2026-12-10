// popup: 툭 튀어나오기: 아무것도 없던 자리에서 점처럼 작게 나와 크게 부풀었다가 제 크기로 통통 자리 잡음
// 커질 때는 세로로 늘어나고 지나쳤다 줄어들 때는 납작해짐 (말랑하게)
// u__only: 1이면 새로 생긴 부분(앞 화면과 다른 곳, 보통 새로 나온 캐릭터)의 둘레 네모를 찾아 그 자리에서 튀어나오고 배경은 그대로
//          0이면 새 화면을 통째로 (중심은 u__x, u__y)
// u__base: 커지는 기준 (0 가운데, 1 아래 끝. 서 있는 캐릭터는 1이 자연스러움)
// u__bounce: 지나치는 정도. u__wobble: 통통 흔들리는 횟수. u__squash: 늘어나고 납작해지는 정도
// 둘레 네모는 화면을 16x9 칸으로 훑어 찾으므로 아주 작은 그림(화면의 1/16보다 좁은 것)은 못 찾을 수 있음 → 그때는 u__only=0과 u__x, u__y
// 쓰는 법:  show mina with img_fx.use("popup")      show icon with img_fx.use("popup", 0.5, base=0, bounce=0.8)
@transition popup 툭 튀어나오기
@time 0.7
@set u__only 1.0
@set u__base 1.0
@set u__bounce 0.55
@set u__wobble 1.2
@set u__squash 0.5
@set u__x 0.5
@set u__y 0.5
@param u__only 0 1 새로 생긴 부분만 (1) / 통째로 (0)
@param u__base 0 1 커지는 기준 (0 가운데, 1 아래)
@param u__bounce 0 0.9 지나치는 정도
@param u__wobble 0.5 3 흔들리는 횟수
@param u__squash 0 1 말랑함
@param u__x 0 1 통째로일 때 가로 중심
@param u__y 0 1 통째로일 때 세로 중심
@variables
    uniform float u__only;
    uniform float u__base;
    uniform float u__bounce;
    uniform float u__wobble;
    uniform float u__squash;
    uniform float u__x;
    uniform float u__y;
@fragment
    // 새로 생긴 부분의 둘레 네모 (화면을 16x9 칸의 가운데 점으로 훑음)
    vec2 l__lo = vec2(1.0);
    vec2 l__hi = vec2(0.0);
    if (u__only > 0.5) {
        for (int l__j = 0; l__j < 9; l__j++) {
            for (int l__i = 0; l__i < 16; l__i++) {
                vec2 l__g = (vec2(float(l__i), float(l__j)) + 0.5) / vec2(16.0, 9.0);
                if (length(texture2D(tex1, l__g) - texture2D(tex0, l__g)) > 0.06) {
                    l__lo = min(l__lo, l__g);
                    l__hi = max(l__hi, l__g);
                }
            }
        }
        // 칸 가운데만 봤으니 반 칸씩 넓힘
        l__lo = max(l__lo - vec2(0.5 / 16.0, 0.5 / 9.0), 0.0);
        l__hi = min(l__hi + vec2(0.5 / 16.0, 0.5 / 9.0), 1.0);
    }
    bool l__found = l__hi.x >= l__lo.x;
    vec2 l__c = l__found ? vec2((l__lo.x + l__hi.x) * 0.5, mix((l__lo.y + l__hi.y) * 0.5, l__hi.y, u__base)) : vec2(u__x, u__y);
    // 감쇠 스프링: 0 → 1 (지나쳤다 돌아옴). 끝 무렵 딱 1로 맞춤
    float l__z = clamp(1.0 - u__bounce, 0.05, 0.98);
    float l__wd = 6.2831853 * max(u__wobble, 0.1);
    float l__w = l__wd / sqrt(1.0 - l__z * l__z);
    float l__t0 = max(l__t - 0.02, 0.0);
    float l__s = 1.0 - exp(-l__z * l__w * l__t) * (cos(l__wd * l__t) + l__z * l__w / l__wd * sin(l__wd * l__t));
    float l__s0 = 1.0 - exp(-l__z * l__w * l__t0) * (cos(l__wd * l__t0) + l__z * l__w / l__wd * sin(l__wd * l__t0));
    float l__k = smoothstep(0.8, 1.0, l__t);
    l__s = mix(l__s, 1.0, l__k);
    // 커지는 중에는 세로로 늘고, 줄어드는 중에는 납작 (빠르기만큼)
    float l__v = clamp((l__s - l__s0) / 0.02 * 0.08, -0.6, 0.6) * u__squash * (1.0 - l__k);
    vec2 l__sc = max(l__s * vec2(1.0 - l__v * 0.6, 1.0 + l__v), vec2(0.0001));
    vec2 l__a = l__c + (l__uv - l__c) / l__sc;
    bool l__in = l__a == clamp(l__a, 0.0, 1.0);
    vec4 l__n = l__in ? texture2D(tex1, l__a) : vec4(0.0);
    vec4 l__o = l__in ? texture2D(tex0, l__a) : vec4(0.0);
    // 새로 생긴 부분만: 같은 자리의 앞 화면과 다르고 둘레 네모 안
    float l__m = smoothstep(0.02, 0.08, length(l__n - l__o));
    if (l__found) {
        l__m *= step(l__lo.x, l__a.x) * step(l__a.x, l__hi.x) * step(l__lo.y, l__a.y) * step(l__a.y, l__hi.y);
    }
    l__m = l__in ? (u__only > 0.5 ? l__m : 1.0) : 0.0;
    l__m *= smoothstep(0.0, 0.08, l__t);
    gl_FragColor = l__t >= 0.9999 ? l__new : mix(l__old, l__n, l__m);
