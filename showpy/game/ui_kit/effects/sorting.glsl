// sorting: 픽셀소트 (지속): 넣은 그림의 밝은 부분이 띠로 길게 늘어난 채 깨져 있고, 띠 길이가 계속 출렁이다가, 걸리는 시간이 끝나면 깨끗한 그림으로 돌아옴
// 픽셀소트(pixelsort)와 달리 앞 그림을 쓰지 않고 새 그림 한 장만 깨뜨립니다. 걸리는 시간(두 번째 칸)이 깨져 있는 시간입니다.
// u__in: 처음에 깨지기 시작하는 데 쓰는 시간 비율 (0이면 처음부터 깨진 채 나옴). u__out: 끝에 풀리는 데 쓰는 시간 비율 (0이면 끝에 뚝 끊겨 깨끗해짐)
// u__dir: 띠 방향. 0 가로, 1 세로, 2 회전 (가운데를 도는 원), 3 확산 (가운데에서 바깥으로). u__length: 가장 길 때 띠 길이 (픽셀)
// u__low, u__high: 늘어날 밝기 범위 (0 검정 ~ 1 흰색). u__split: 빨강, 파랑이 갈라지는 정도 (픽셀). u__band: 띠 굵기 (픽셀)
// u__jitter: 띠 길이가 출렁이는 정도 (0이면 멈춘 채). u__fps: 띠가 1초에 바뀌는 수
// 쓰는 법:  show mina with img_fx.use("sorting", 3.0)      scene bg hall with img_fx.use("sorting", 5.0, dir=3, out=0.2)
//   글 상자 그림 효과:  e "…" (box="media", media="images/say/tv.png", media_fx="sorting", media_fx_time=4.0)
@transition sorting 픽셀소트 (지속)
@time 3.0
@set u__in 0.0
@set u__out 0.0
@set u__dir 0.0
@set u__length 420.0
@set u__low 0.25
@set u__high 1.0
@set u__split 6.0
@set u__band 3.0
@set u__jitter 0.5
@set u__fps 8.0
@param u__in 0 1 깨지기 시작하는 시간 비율
@param u__out 0 1 풀리는 시간 비율
@param u__dir 0 3 방향 (가로·세로·회전·확산)
@param u__length 20 1600 띠 길이
@param u__low 0 1 늘어날 밝기 아래
@param u__high 0 1 늘어날 밝기 위
@param u__split 0 30 색 갈라짐
@param u__band 1 20 띠 굵기
@param u__jitter 0 1 띠 출렁임
@param u__fps 0 30 1초에 바뀌는 수
@variables
    uniform float u__in;
    uniform float u__out;
    uniform float u__dir;
    uniform float u__length;
    uniform float u__low;
    uniform float u__high;
    uniform float u__split;
    uniform float u__band;
    uniform float u__jitter;
    uniform float u__fps;
@fragment
    // 깨진 정도: 처음 u__in 동안 커지고, 끝 u__out 동안 줄어듦 (0이면 그 자리에서 뚝)
    float l__k = u__in > 0.0 ? smoothstep(0.0, u__in, l__t) : 1.0;
    l__k *= u__out > 0.0 ? 1.0 - smoothstep(1.0 - u__out, 1.0, l__t) : 1.0;
    float l__mode = floor(clamp(u__dir, 0.0, 3.0) + 0.5);
    vec2 l__px = vec2(1.0) / max(l__size, vec2(1.0));
    vec2 l__pp = l__uv * l__size;
    vec2 l__cp = 0.5 * l__size;
    vec2 l__rel = l__pp - l__cp;
    float l__rad = length(l__rel);
    float l__th = atan(l__rel.y, l__rel.x);
    float l__line = l__mode < 0.5 ? l__pp.y : l__mode < 1.5 ? l__pp.x : l__mode < 2.5 ? l__rad : l__th * 300.0;
    float l__bi = floor(l__line / max(u__band, 1.0));
    float l__rnd = fract(sin(l__bi * 12.9898 + 78.233) * 43758.5453);
    // 띠마다 길이가 1초에 u__fps번 바뀜 (시간은 1000번마다 다시 돌아 sin에 큰 수가 안 들어감)
    float l__fr = mod(floor(l__sec * max(u__fps, 0.0)), 1000.0);
    float l__rj = fract(sin(l__bi * 7.137 + l__fr * 3.731) * 24634.6345);
    l__rnd = mix(l__rnd, l__rj, clamp(u__jitter, 0.0, 1.0));
    float l__len = u__length * l__k * (0.25 + 0.75 * l__rnd);
    float l__step = max(l__len / 48.0, 1.0);
    float l__lo = min(u__low, u__high);
    float l__hi = max(u__low, u__high);
    vec3 l__w = vec3(0.299, 0.587, 0.114);
    float l__y = l__new.a > 0.0 ? dot(l__new.rgb, l__w) / l__new.a : 0.0;
    vec2 l__end = l__uv;
    if (l__len > 0.5 && l__y >= l__lo && l__y <= l__hi) {
        for (int l__i = 1; l__i <= 48; l__i++) {
            float l__s = float(l__i) * l__step;
            if (l__s > l__len) break;
            vec2 l__qp;
            if (l__mode < 0.5) {
                l__qp = l__pp - vec2(l__s, 0.0);
            } else if (l__mode < 1.5) {
                l__qp = l__pp - vec2(0.0, l__s);
            } else if (l__mode < 2.5) {
                float l__a = l__th - l__s / max(l__rad, 8.0);
                l__qp = l__cp + l__rad * vec2(cos(l__a), sin(l__a));
            } else {
                float l__rr = l__rad - l__s;
                if (l__rr < 0.0) break;
                l__qp = l__cp + l__rr * vec2(cos(l__th), sin(l__th));
            }
            vec2 l__q = l__qp * l__px;
            if (l__q.x < 0.0 || l__q.y < 0.0 || l__q.x > 1.0 || l__q.y > 1.0) break;
            vec4 l__c = texture2D(tex1, l__q);
            float l__cy = l__c.a > 0.0 ? dot(l__c.rgb, l__w) / l__c.a : 0.0;
            if (l__cy < l__lo || l__cy > l__hi) break;
            l__end = l__q;
        }
    }
    vec2 l__sd = l__mode < 0.5 ? vec2(1.0, 0.0) : l__mode < 1.5 ? vec2(0.0, 1.0) : l__mode < 2.5 ? vec2(-sin(l__th), cos(l__th)) : vec2(cos(l__th), sin(l__th));
    vec2 l__off = l__sd * l__px * u__split * l__k;
    vec4 l__col = texture2D(tex1, l__end);
    l__col.r = texture2D(tex1, clamp(l__end + l__off, 0.0, 1.0)).r;
    l__col.b = texture2D(tex1, clamp(l__end - l__off, 0.0, 1.0)).b;
    l__col.rgb = min(l__col.rgb, vec3(l__col.a));
    gl_FragColor = l__col;
