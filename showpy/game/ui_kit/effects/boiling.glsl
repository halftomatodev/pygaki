// boiling: 끓기: 손으로 다시 그린 그림을 이어 붙인 것처럼 글자 선이 비틀린 모양 몇 벌을 돌려 쓰며 계속 울렁임 (애니메이션의 라인 보일)
// u__amount: 울렁이는 폭 (픽셀). u__grain: 비틀리는 덩어리 크기 (픽셀, 작을수록 선이 잘게 떨림)
// u__fps: 1초에 바뀌는 번 (손그림 애니메이션은 8~12). u__frames: 돌려 쓰는 모양 수 (0이면 매번 새 모양)
// 글자는 한 번에 나오지 않고 대사 글자/초대로 나옴. 외곽선·그림자도 같이 울렁임
// 쓰는 법:  e "돼지 저금통" (effect="boiling")      e "부글부글" (effect="boiling:u__amount=2:u__grain=8")
@effect boiling 끓기
@redraw always
@set u__amount 1.2
@set u__grain 5.0
@set u__fps 10.0
@set u__frames 3.0
@param u__amount 0 3 울렁이는 폭
@param u__grain 2 30 덩어리 크기
@param u__fps 1 30 1초에 바뀌는 번
@param u__frames 0 8 돌려 쓰는 모양 수
@variables
    uniform float u__amount;
    uniform float u__grain;
    uniform float u__fps;
    uniform float u__frames;
    uniform float u_text_time;
    uniform float u_text_slow_time;
    uniform float u_text_to_drawable;
    uniform sampler2D tex0;
    uniform vec2 res0;
    attribute float a_text_min_time;
    varying vec2 v_tex_coord;
    varying vec2 v__pos;
    varying float v__in;
@vertex_30
    v__pos = gl_Position.xy;
    v__in = a_text_min_time <= u_text_slow_time ? 1.0 : 0.0;
@fragment_340
    // 몇 번째 모양인지: 1초에 u__fps번 바뀌고, u__frames벌을 돌려 씀
    // 0이면 매번 새 모양이지만 번호는 4096에서 다시 돎 (오래 틀어도 해시에 큰 수가 안 들어가게)
    float l__seed = floor(u_text_time * max(u__fps, 0.5));
    float l__nf = floor(u__frames + 0.5);
    l__seed = mod(l__seed, l__nf >= 1.0 ? l__nf : 4096.0);
    // 값 노이즈 두 겹 (덩어리 크기 u__grain과 그 절반): 점마다 비틀 방향 두 개
    // 해시는 Dave Hoskins "Hash without Sine" (MIT). sin을 안 써서 그래픽 카드마다 같은 모양
    vec2 l__p = v__pos / (max(u__grain, 1.0) * u_text_to_drawable);
    vec2 l__d = vec2(0.0);
    float l__amp = 1.0;
    float l__sum = 0.0;
    for (int l__o = 0; l__o < 2; l__o++) {
        vec2 l__ci = floor(l__p);
        vec2 l__cf = l__p - l__ci;
        l__cf = l__cf * l__cf * (3.0 - 2.0 * l__cf);
        vec2 l__acc = vec2(0.0);
        for (int l__k = 0; l__k < 4; l__k++) {
            vec2 l__c = vec2(mod(float(l__k), 2.0), floor(float(l__k) * 0.5));
            vec3 l__p3 = fract(vec3(l__ci + l__c, l__seed * 2.0 + float(l__o)) * vec3(0.1031, 0.1030, 0.0973));
            l__p3 += dot(l__p3, l__p3.yzx + 33.33);
            vec2 l__h = fract((l__p3.xx + l__p3.yz) * l__p3.zy);
            vec2 l__w = mix(1.0 - l__cf, l__cf, l__c);
            l__acc += l__h * (l__w.x * l__w.y);
        }
        l__d += l__acc * l__amp;
        l__sum += l__amp;
        l__amp *= 0.35;
        l__p = l__p * 2.0 + vec2(17.0, 31.0);
    }
    // 두 겹을 평균하면 폭이 조금 줄어서 1.15배로 되돌림 (한 겹일 때와 비슷한 폭)
    l__d = clamp((l__d / l__sum * 2.0 - 1.0) * 1.15, -1.0, 1.0);
    gl_FragColor = texture2D(tex0, v_tex_coord + l__d * u__amount * u_text_to_drawable / res0);
@fragment_350
    gl_FragColor = gl_FragColor * v__in;
