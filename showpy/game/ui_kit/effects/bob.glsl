// bob: 둥둥: 그림이 물 위에 뜬 것처럼 위아래로 천천히 오르내리며 서서히 나타남
// u__amount: 오르내리는 폭(픽셀). u__period: 한 번 오르내리는 데 걸리는 초 (클수록 느림)
// @redraw always: 글 상자 그림 효과(media_fx)로 쓰면 나타난 뒤에도 그 대사가 있는 동안 계속 떠 있음.
//   scene, show의 전환으로 쓰면 걸리는 시간 동안만 오르내리고 멈춤 (걸리는 시간이 u__period의 배수면 제자리에서 멈춤.
//   그림을 계속 떠 있게 하려면 카메라 효과 float)
// 그림 네모 안에서만 움직이므로, 꽉 찬 그림이면 위아래 끝이 폭만큼 잘리고 비어 보임 (둘레가 투명한 그림에 알맞음)
// 쓰는 법:  e "두둥실…" (box="media", media="images/say/cloud.png", media_link=True, media_fx="bob")
@transition bob 둥둥
@redraw always
@time 2.0
@set u__amount 6.0
@set u__period 2.0
@param u__amount 0 40 오르내리는 폭 (픽셀)
@param u__period 0.3 6 한 번 오르내리는 초
@variables
    uniform float u__amount;
    uniform float u__period;
@fragment
    // 시간은 한 바퀴(u__period초)마다 다시 돎 (오래 틀어도 sin에 큰 수가 안 들어가게)
    float l__pr = max(u__period, 0.05);
    float l__dy = sin(mod(l__sec, l__pr) / l__pr * 6.2831853) * u__amount;
    // 그림이 위로 뜨면 이 점에는 아래쪽 색이 옴
    vec2 l__q = l__uv + vec2(0.0, l__dy / max(l__size.y, 1.0));
    vec4 l__n = l__q == clamp(l__q, 0.0, 1.0) ? texture2D(tex1, l__q) : vec4(0.0);
    gl_FragColor = mix(l__old, l__n, clamp(l__t, 0.0, 1.0));
