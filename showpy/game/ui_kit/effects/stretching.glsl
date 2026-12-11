// stretching: 테이프 늘어짐 (지속): 넣은 그림이 늘어난 비디오테이프처럼 계속 출렁이며 위아래로 늘어지고 색이 번지고 잡음 띠가 흐르다가, 걸리는 시간이 끝나면 깨끗한 그림으로 돌아옴
// 테이프 늘어짐(tapestretch)과 달리 앞 그림을 쓰지 않고 새 그림 한 장만 흔듭니다. 걸리는 시간(두 번째 칸)이 늘어져 있는 시간입니다.
// u__in: 처음에 늘어지기 시작하는 데 쓰는 시간 비율 (0이면 처음부터 늘어진 채 나옴). u__out: 끝에 풀리는 데 쓰는 시간 비율 (0이면 끝에 뚝 끊겨 깨끗해짐)
// u__wave: 가로 출렁임 (픽셀). u__waves: 위아래에 생기는 물결 수. u__stretch: 위아래로 늘어짐 (0 없음 ~ 1 두 배)
// u__sag: 아래로 처짐. u__bleed: 색 번짐 (픽셀). u__fade: 색이 바래는 정도. u__track: 아래로 흐르는 잡음 띠. u__speed: 출렁이는 빠르기
// 쓰는 법:  show mina with img_fx.use("stretching", 3.0)      scene bg hall with img_fx.use("stretching", 5.0, wave=60, out=0.3)
//   글 상자 그림 효과:  e "…" (box="media", media="images/say/tv.png", media_fx="stretching", media_fx_time=4.0)
@transition stretching 테이프 늘어짐 (지속)
@time 3.0
@set u__in 0.15
@set u__out 0.15
@set u__wave 30.0
@set u__waves 3.0
@set u__stretch 0.35
@set u__sag 0.25
@set u__bleed 10.0
@set u__fade 0.4
@set u__track 0.6
@set u__speed 1.0
@param u__in 0 1 늘어지기 시작하는 시간 비율
@param u__out 0 1 풀리는 시간 비율
@param u__wave 0 120 가로 출렁임
@param u__waves 0.5 12 물결 수
@param u__stretch 0 1 위아래 늘어짐
@param u__sag 0 1 아래로 처짐
@param u__bleed 0 40 색 번짐
@param u__fade 0 1 색 바램
@param u__track 0 1 잡음 띠
@param u__speed 0.1 4 출렁이는 빠르기
@variables
    uniform float u__in;
    uniform float u__out;
    uniform float u__wave;
    uniform float u__waves;
    uniform float u__stretch;
    uniform float u__sag;
    uniform float u__bleed;
    uniform float u__fade;
    uniform float u__track;
    uniform float u__speed;
@fragment
    // 늘어진 정도: 처음 u__in 동안 커지고, 끝 u__out 동안 줄어듦 (0이면 그 자리에서 뚝)
    float l__e = u__in > 0.0 ? smoothstep(0.0, u__in, l__t) : 1.0;
    l__e *= u__out > 0.0 ? 1.0 - smoothstep(1.0 - u__out, 1.0, l__t) : 1.0;
    // 움직임 시간 (100초마다 다시 돌아 sin에 큰 수가 안 들어감)
    float l__tt = mod(l__sec * max(u__speed, 0.0), 100.0);
    float l__ph = l__tt * 7.5;
    vec2 l__px = vec2(1.0) / max(l__size, vec2(1.0));

    // 위아래로 늘어지고 아래로 처짐 (위쪽은 붙들려 있고 아래로 갈수록 끌려감). 늘어짐도 천천히 숨 쉬듯 바뀜
    float l__y = l__uv.y;
    float l__st = 1.0 + u__stretch * l__e * (0.8 + 0.2 * sin(l__ph * 0.37));
    float l__yy = l__y / l__st;
    l__yy -= u__sag * l__e * 0.25 * l__y * l__y;
    l__yy += sin(l__y * 3.0 + l__ph) * 0.02 * u__sag * l__e;

    // 가로 출렁임: 큰 물결 + 줄마다 떨림
    float l__fr = floor(l__tt * 33.0);
    float l__row = floor(l__uv.y * l__size.y / 2.0);
    float l__rn = fract(sin(dot(vec2(l__row, l__fr), vec2(12.9898, 78.233))) * 43758.5453);
    float l__dx = sin(l__y * 6.2832 * u__waves + l__ph) * u__wave * l__e;
    l__dx += sin(l__y * 31.0 - l__ph * 2.3) * u__wave * 0.18 * l__e;
    l__dx += (l__rn - 0.5) * u__wave * 0.12 * l__e;

    // 아래로 흐르는 잡음 띠
    float l__bp = fract(l__tt * 0.6 + 0.2);
    float l__band = 1.0 - smoothstep(0.0, 0.05, abs(l__uv.y - l__bp));
    l__dx += l__band * (l__rn - 0.3) * 60.0 * u__track * l__e;

    vec2 l__s = vec2(l__uv.x - l__dx * l__px.x, l__yy);
    vec2 l__b = vec2(u__bleed * l__e * l__px.x, 0.0);
    vec4 l__c = texture2D(tex1, clamp(l__s, 0.0, 1.0));
    vec4 l__cr = texture2D(tex1, clamp(l__s + l__b, 0.0, 1.0));
    vec4 l__cb = texture2D(tex1, clamp(l__s - l__b, 0.0, 1.0));
    vec3 l__rgb = vec3(l__cr.r, l__c.g, l__cb.b);
    float l__a = max(l__c.a, max(l__cr.a, l__cb.a));

    // 색 바램과 잡음
    float l__lum = dot(l__rgb, vec3(0.299, 0.587, 0.114));
    l__rgb = mix(l__rgb, vec3(l__lum) * vec3(1.02, 0.98, 1.08), u__fade * l__e);
    float l__n = fract(sin(dot(floor(l__uv * l__size / 2.0) + l__fr * 7.3, vec2(12.9898, 78.233))) * 43758.5453);
    l__rgb += (l__n - 0.5) * 0.25 * l__band * u__track * l__e * l__a;
    l__rgb += vec3(l__band * 0.25 * u__track * l__e) * l__a;
    gl_FragColor = vec4(clamp(l__rgb, vec3(0.0), vec3(l__a)), l__a);
