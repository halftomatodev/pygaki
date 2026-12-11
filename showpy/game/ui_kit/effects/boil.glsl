// boil: 울렁거림: 그림이 노이즈 방향으로 조금씩 밀리며 1초에 몇 번씩 뚝뚝 바뀜 (손으로 한 장씩 그린 듯). 카메라 효과 boil과 같은 모양
// u__amount: 울렁이는 폭(픽셀). u__fps: 1초에 바뀌는 수. u__size: 무늬 크기(픽셀, 작을수록 잘게 울렁임)
// @redraw always: 글 상자 그림 효과(media_fx)로 쓰면 나타난 뒤에도 그 대사가 있는 동안 계속 울렁임.
//   scene, show의 전환으로 쓰면 걸리는 시간 동안만 울렁이고 멈춤 (그림을 계속 울렁이게 하려면 카메라 효과 boil)
// 쓰는 법:  e "으으…" (box="media", media="images/say/cloud.png", media_link=True, media_fx="boil")
@transition boil 울렁거림
@redraw always
@time 0.2
@set u__amount 3.0
@set u__fps 10.0
@set u__size 40.0
@param u__amount 0 20 울렁이는 폭 (픽셀)
@param u__fps 1 30 1초에 바뀌는 수
@param u__size 4 200 무늬 크기 (픽셀)
@variables
    uniform float u__amount;
    uniform float u__fps;
    uniform float u__size;
@fragment
    float l__fr = mod(floor(l__sec * max(u__fps, 0.1)), 1000.0);
    vec2 l__p = l__uv * max(l__size, vec2(1.0));
    vec2 l__g = l__p / max(u__size, 1.0) + vec2(fract(l__fr * 0.7548777) * 173.0, fract(l__fr * 0.5698403) * 151.0);
    vec2 l__i = floor(l__g);
    vec2 l__f = fract(l__g);
    l__f = l__f * l__f * l__f * (l__f * (l__f * 6.0 - 15.0) + 10.0);
    float l__h00 = fract(sin(dot(l__i, vec2(127.1, 311.7))) * 43758.5453);
    float l__h10 = fract(sin(dot(l__i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
    float l__h01 = fract(sin(dot(l__i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
    float l__h11 = fract(sin(dot(l__i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
    float l__a = mix(mix(l__h00, l__h10, l__f.x), mix(l__h01, l__h11, l__f.x), l__f.y) * 12.566371;
    vec2 l__q = (l__p + vec2(cos(l__a), sin(l__a)) * u__amount) / max(l__size, vec2(1.0));
    vec4 l__n = l__q == clamp(l__q, 0.0, 1.0) ? texture2D(tex1, l__q) : vec4(0.0);
    gl_FragColor = mix(l__old, l__n, clamp(l__t, 0.0, 1.0));
