# 효과 폴더

이 폴더에 `.glsl` 파일을 넣으면 그 안의 효과가 게임과 pygaki 앱에 저절로 생깁니다. 파일을 빼면 없어집니다.
효과 하나에 파일 하나로 둡니다.

- **글자 등장 효과** (`@effect`): 대사 괄호에 `effect="이름"`. 대본 편집기 [대본 편집]의 등장 효과 목록에 나옵니다.
- **그림 등장 효과** (`@transition`): `scene`, `show` 뒤에 `with img_fx.use("이름")`. 대본 편집기 배경/보이기 줄의 "나타나는 방식" 목록에 나옵니다.

파일을 넣거나 뺀 뒤에는 게임을 껐다 켭니다. 앱은 창으로 돌아오거나 내보낼 때 폴더를 다시 읽습니다.

pygaki 앱의 **[효과]** 화면에서는 효과를 샘플로 돌려 보고, **[숨김]**(고르는 목록에서만 빠짐, 아래 `effects_off.txt`)과 **[숨김 해제]**를 합니다. 앱은 이 폴더의 파일을 넣거나 지우지 않습니다.

## 들어 있는 샘플

| 파일 | 종류 | 이름 | 모양 |
|---|---|---|---|
| `maskup.glsl` | 글자 | `maskup` 아래에서 올라오기 | 보이지 않는 선 아래에 숨어 있다가 위로 올라옴 |
| `tracking.glsl` | 글자 | `tracking` 자간이 좁아지며 | 줄 전체가 넓게 벌어진 채 나타나 제 간격으로 모임 |
| `sweep.glsl` | 글자 | `sweep` 빛 지나가기 | 어둡게 나온 글자 위로 빛 띠가 지나가며 제 밝기가 됨 |
| `irisin.glsl` | 그림 | `irisin` 원으로 열리기 | 한 점에서 커지는 원 안으로 새 그림이 나타남 |
| `bands.glsl` | 그림 | `bands` 띠로 덮였다 열리기 | 색 띠가 차례로 화면을 덮고, 걷히면서 새 그림이 나옴 |
| `pixelsort.glsl` | 그림 | `pixelsort` 픽셀소트 (크래시) | 지금 화면의 밝은 부분이 띠로 늘어나며 깨지고(가로, 세로, 회전, 확산), 깨진 채 멈췄다가 새 화면으로 뚝 끊어 넘어감 |
| `datamosh.glsl` | 그림 | `datamosh` 데이터모싱 (크래시) | 키프레임을 잃은 동영상처럼 지금 화면이 블록째 끌려가며(회전·확산) 녹고 새 화면의 윤곽이 비치다가, 깨진 채 멈췄다가 새 화면으로 뚝 끊어 넘어감 |
| `sorting.glsl` | 그림 | `sorting` 픽셀소트 (지속) | 넣은 그림 한 장의 밝은 부분이 띠로 늘어난 채 걸리는 시간 동안 출렁이다가(`jitter`, `fps`) 깨끗한 그림으로 돌아옴. 방향·길이는 `pixelsort`와 같음 |
| `moshing.glsl` | 그림 | `moshing` 데이터모싱 (지속) | 넣은 그림 한 장이 블록째 녹은 채 걸리는 시간 동안 꿈틀거리다가(`fps`) 깨끗한 그림으로 돌아옴. 회전·확산은 `datamosh`와 같음 |
| `stretching.glsl` | 그림 | `stretching` 테이프 늘어짐 (지속) | 넣은 그림 한 장이 걸리는 시간 동안 출렁이며 늘어지고 색이 번지다가(`speed`) 깨끗한 그림으로 돌아옴 |
| `slide.glsl` | 그림 | `slide` 옆으로 밀기 | 새 그림이 옆에서 들어오며 앞 그림을 밀어냄(`dir` 0 왼쪽, 1 오른쪽, 2 위, 3 아래) |
| `mosaic.glsl` | 그림 | `mosaic` 모자이크로 바뀌기 | 앞 그림이 굵은 모자이크로 뭉개졌다가 새 그림으로 풀림(`size`) |
| `blinds.glsl` | 그림 | `blinds` 가로 블라인드 | 가로 줄 여러 개가 한꺼번에 열리며 새 그림이 나옴(`count`, `vertical`, `soft`) |
| `static.glsl` | 그림 | `static` TV 지직 | 앞 화면 위로 TV 노이즈가 덮였다가 걷히면서 새 화면이 나옴. 줄이 흔들리고 밝은 띠가 흐름 |
| `calibrate.glsl` | 그림 | `calibrate` 조정 화면 | 지직 끊기고 방송 조정 화면(컬러 바 `style=0`, 원 격자 `style=1`)이 잠깐 나왔다가 새 화면으로 |
| `tapestretch.glsl` | 그림 | `tapestretch` 테이프 늘어짐 | 비디오테이프가 늘어나듯 화면이 출렁이며 위아래로 늘어지고 색이 번졌다가 새 화면으로 |
| `blink.glsl` | 그림 | `blink` 점멸 | 고른 색(`color`)으로 몇 번(`count`) 깜빡이고 그사이에 새 화면으로. 시간은 두 번째 칸 |
| `pushup.glsl` | 그림 | `pushup` 밀어 올리기 | 새 화면이 아래에서 올라오며 앞 화면을 밀어냄(`dir`로 방향). 경계에 어두운 띠와 빛 |
| `vibrate.glsl` | 그림 | `vibrate` 진동 | 새 그림이 부르르 떨면서 나타나고 점점 잦아들어 제자리에 멈춤(`amount` 폭, `count` 횟수, `dir` 0 모두·1 가로·2 세로, `decay` 잦아듦). 글 상자의 `media_fx`로도 씀 |
| `springin.glsl` | 그림 | `springin` 튕기며 들어오기 | 화면 밖에서 들어와 자리를 조금 지나쳤다가 되돌아오며 멈춤(스프링). 들어오는 쪽은 각도 하나(`angle` 0 오른쪽, 90 위, 180 왼쪽, 270 아래, 그 사이는 대각선), `bounce` 튕김, `wobble` 흔들림 횟수, `dist` 거리(1이면 화면 밖에서). `only=1`(기본)이면 앞 화면과 다른 곳(새로 나온 캐릭터 등)만 움직이고 배경은 그대로, `only=0`이면 새 화면을 통째로 밂 |
| `bendwave.glsl` | 그림 | `bendwave` 물결로 넘기기 | 한 점에서 색 물결이 퍼지며 화면을 렌즈처럼 휘게 하고, 지나간 자리에 새 그림이 나옴. 꼴 셋(`type` 0 고리, 1 아래에서 위로, 2 왼쪽에서 오른쪽으로), 시작 자리(`x`, `y`), 휘는 세기(`amount`), 색 갈라짐(`split`), 테두리 빛(`glow`, `colorful` 무지개/한 색 `color`), 나가기 전 빨려 들기(`wait`) |
| `meltglitch.glsl` | 글자 | `meltglitch` 녹는 글리치 | 신호가 깨진 듯 밝은 곳이 가는 세로 줄로 천천히 흘러내리고(`u__speed`), 줄 끝이 파랑·하양으로 갈라져 빛남 |
| `backbox.glsl` | 글자 | `backbox` 뒤에 상자 | 줄마다 글자 뒤에 색 상자가 깔리고, 글자가 나오는 만큼 끊기지 않고 길어짐(자막처럼) |
| `karaoke.glsl` | 글자 | `karaoke` 노래방 | 줄이 처음부터 다 보이고, 부르는 만큼(대사의 글자/초) 왼쪽부터 노란 글자, 파란 외곽선으로 칠해짐 |
| `droplets.glsl` | 글자 | `droplets` 물방울 | 모양이 일정하지 않은 물방울들이 글자 위를 돌아다니며, 그 아래 글자가 렌즈처럼 휘고 커짐 |
| `spring.glsl` | 글자 | `spring` 튕기며 자리 잡기 | 글자가 아래에서 작게 튀어 올라와 제자리를 조금 지나쳤다가 되돌아오며, 몇 번 작게 흔들린 뒤 멈춤(`u__bounce`, `u__wobble`, `u__lift`, `u__grow`) |
| `marquee.glsl` | 글자 | `marquee` 옆으로 흐르기 | 줄이 처음부터 다 보이고 오른쪽에서 왼쪽으로 끝없이 흘러감. 양 끝은 흐려짐(`u__speed`, `u__gap`, `u__dir`, `u__fade`) |
| `scramble.glsl` | 글자 | `scramble` 글자 해독 | 글자 자리에 흐린 무작위 기호(점 격자)가 빠르게 바뀌며 돌다가 왼쪽부터 차례로 제 글자로 자리 잡음. 빈칸은 비워 둠(`u__lead` 먼저 도는 글자 수, `u__churn`, `u__fps`, `u__dim`, `u__tint`·`u__color`) |
| `chat.glsl` | 글자 | `chat` 메신저 말풍선 | 먼저 점 셋이 통통 튀는 작은 말풍선(말줄임표)이 나오고(`u__typing` 초), 그 말풍선이 그대로 늘어나 대사 말풍선이 된 뒤(`u__pop` 초) 글자가 나옴. 받은 쪽·보낸 쪽(`u__side` 0 왼쪽, 1 오른쪽에서 나와 늘어남), 쪽마다 바탕색·글자 색(`u__recv`, `u__recv_ink`, `u__send`, `u__send_ink`) |
| `boiling.glsl` | 글자 | `boiling` 끓기 | 손으로 다시 그린 그림을 이어 붙인 것처럼 글자 선이 비틀린 모양 몇 벌(`u__frames`)을 1초에 몇 번(`u__fps`, 기본 10)씩 돌려 쓰며 울렁임. 폭(`u__amount` 픽셀), 비틀리는 덩어리 크기(`u__grain`). 외곽선도 같이 울렁임 |
| `popup.glsl` | 그림 | `popup` 툭 튀어나오기 | 아무것도 없던 자리에서 점처럼 작게 나와 크게 부풀었다가 제 크기로 통통 자리 잡음. 커질 때 세로로 늘고 줄 때 납작해짐(`squash`). `only=1`(기본)이면 새로 나온 그림(캐릭터 등)의 자리를 찾아 그 아래 끝(`base=0`이면 가운데)에서 튀어나오고 배경은 그대로, `only=0`이면 새 화면을 통째로(`x`, `y` 중심). `bounce` 지나치는 정도, `wobble` 흔들림 횟수 |
| `boil.glsl` | 그림 | `boil` 울렁거림 | 그림이 노이즈 방향으로 조금씩 밀리며 1초에 몇 번(`fps`)씩 뚝뚝 바뀜(손으로 한 장씩 그린 듯, 카메라 효과 `boil`과 같은 모양). 폭(`amount` 픽셀), 무늬 크기(`size`). **계속 도는 효과**(`@redraw always`): 글 상자의 `media_fx`로 쓰면 그 대사가 있는 동안 계속 울렁임. `scene`·`show`에 쓰면 걸리는 시간 동안만 |
| `rollin.glsl` | 그림 | `rollin` 돌며 나오기 | 새 그림을 세로 띠 몇 개(`count`)로 나눠 띠마다 슬롯머신 릴처럼 위아래로 돌다가(`rolls` 바퀴) 차례로(`stagger`) 제자리에 멈춤. 빠를 때는 세로로 번짐(`blur`). `dir` 0 띠마다 번갈아, 1 아래로, 2 위로. `only`는 `popup`과 같음 |
| `rolling.glsl` | 글자 | `rolling` 돌며 나오기 | 글자마다 제 칸 안에서 슬롯머신 릴처럼 위아래로 돌다가 천천히 멈춰 자리 잡음(`u__rolls` 바퀴, `u__dir` 0 번갈아·1 아래로·2 위로, `u__blur` 번짐). 외곽선도 같이 돎 |
| `inkbleed.glsl` | 글자 | `inkbleed` 잉크 번짐 | 젖은 종이에 떨어진 잉크처럼 둥글게 번진 덩어리로 나와, 꿈틀대며 오므라들어 또렷한 글자가 됨(`u__spread` 번진 폭, `u__goo` 울퉁불퉁, `u__grain` 덩어리 크기, `u__keep` 남는 번짐, 0이면 또렷한 글자로 끝남) |
| `spray.glsl` | 글자 | `spray` 스프레이 | 스프레이로 뿌린 것처럼 글자 둘레에 흩어진 작은 점들이 모여들며 글자가 되고, 끝에는 군데군데 바래고 가장자리가 오돌토돌한 거친 글자로 남음(`u__spread` 흩어진 폭, `u__dot` 점 크기, `u__keep` 남는 거친 정도, 0이면 깨끗한 글자) |
| `crack.glsl` | 글자 | `crack` 금 가기 | 글자가 나온 뒤 쾅 하고 금이 가서 비스듬한 조각들로 갈라져, 조금씩 어긋나고 기운 채 남음. 금은 글자와 글자를 넘어 이어지고, 갈라질 때 틈이 잠깐 하얗게 번쩍임(`u__shard` 조각 크기, `u__shift` 어긋나는 폭, `u__tilt` 기울기, `u__gap` 틈 폭, `u__hit` 금 가는 때, `u__keep` 남는 정도, 0이면 도로 붙음, `u__flash` 번쩍임) |
| `fume.glsl` | 글자 | `fume` 연기 속에서 | 글자 자리에 빛나는 연기가 피어올라 흘러가며 걷히고, 그 속에서 흐린 글자가 또렷해져 은은히 빛나는 채 남음. 한 글자씩 나오면 연기가 글자를 따라 지나감. 어두운 배경에서 잘 보임(`u__color` 연기와 빛 색, `u__spread` 퍼짐, `u__grain` 덩어리 크기, `u__smoke` 진하기, `u__glow` 남는 빛) |
| `refraction.glsl` | 글자 | `refraction` 굴절 | 세로로 잘린 유리 띠 너머로 보는 것처럼 글자가 띠마다 어긋나 여러 겹으로 보이다가, 띠가 풀리며 제자리로 맞춰짐. 띠 가장자리에 색이 살짝 갈라짐(`u__slice` 띠 폭, `u__power` 굴절 세기, `u__chroma` 색 번짐, `u__keep` 남는 굴절) |
| `blackmail.glsl` | 글자 | `blackmail` 협박 편지 | 신문·잡지에서 오려 붙인 것처럼 글자마다 종이 조각(가위로 자른 네모, 손으로 찢은 조각)이 깔리고 글자가 툭 붙음. 조각 색은 팔레트 네 색(`u__c1`~`u__c4`)에서 글자마다 고르고, 글자 색은 같은 팔레트의 반대쪽 색. 몇몇 글자는 다른 색 조각이 한 장 더 밑에(`u__under`), 찢은 비율 `u__torn` |
| `shaking.glsl` | 글자 | `shaking` 흔들 | 글자마다 통째로 조금씩 자리가 옮겨지고 기울며(`u__tilt`) 1초에 몇 번(`u__fps`)씩 뚝뚝 흔들림. 폭(`u__amount` 픽셀), 돌려 쓰는 모양 수(`u__frames`) |
| `floating.glsl` | 글자 | `floating` 둥둥 | 글자가 물 위에 뜬 것처럼 위아래로 천천히 오르내림. 글자마다 조금씩 늦게 움직여 물결처럼 보임(`u__wave`, 0이면 다 같이). 폭(`u__amount` 픽셀), 한 번 오르내리는 초(`u__period`). 다 나온 뒤에도 계속 떠 있음 |
| `flicker.glsl` | 글자 | `flicker` 점멸 (계속) | 글자가 켜졌다 꺼졌다 하며 계속 깜빡임. 다 나온 뒤에도 그 대사가 있는 동안 계속(`u__period` 한 번 깜빡이는 초, `u__low` 꺼졌을 때 밝기, `u__duty` 켜져 있는 비율, `u__soft` 부드러움, `u__wave` 옆 글자와 차례로 어긋남, `u__rand` 글자마다 제멋대로) |
| `flickerin.glsl` | 글자 | `flickerin` 점멸 후 잦아듦 | 글자가 나오자마자 몇 번 깜빡이다가 깜빡임이 점점 잦아들어 켜진 채 남음(`u__time` 깜빡이는 초, `u__count` 횟수, `u__low` 꺼졌을 때 밝기, `u__fade` 잦아드는 정도, 0이면 끝까지 똑같이, `u__rand` 글자마다 어긋남) |
| `bob.glsl` | 그림 | `bob` 둥둥 | 그림이 위아래로 천천히 오르내리며 서서히 나타남. 폭(`amount` 픽셀), 한 번 오르내리는 초(`period`). **계속 도는 효과**: 글 상자의 `media_fx`로 쓰면 그 대사가 있는 동안 계속 떠 있음. `scene`·`show`에 쓰면 걸리는 시간 동안만(시간이 `period`의 배수면 제자리에서 멈춤, 계속 띄우려면 카메라 효과 `float`). 그림 네모 안에서만 움직여서 둘레가 투명한 그림에 알맞음 |

```renpy
e "아래에서 올라온다." (cps=30, effect="maskup")
e "빛이 지나간다." (cps=30, effect="sweep:u__color=#ffd54f")
e "둘을 겹친다." (cps=30, effect="maskup|sweep")

scene bg hall with img_fx.use("irisin")
show mina with img_fx.use("irisin", 1.2, x=0.3)
scene bg hall with img_fx.use("bands", 1.4, count=10, color="#c2185b")
scene bg hall with img_fx.use("pixelsort", 1.5, dir=3, length=600)
scene bg hall with img_fx.use("datamosh", 1.5, mode=1.0, strength=1.5)
scene bg hall with img_fx.use("static", 1.2)
scene bg hall with img_fx.use("calibrate", 2.5, style=1)
scene bg hall with img_fx.use("blink", 1.2, count=5, color="#ff0000")
scene bg hall with img_fx.use("pushup", 0.8, dir=2)
show mina with img_fx.use("springin")
show mina with img_fx.use("springin", 0.9, angle=45, bounce=0.7)
scene bg hall with img_fx.use("bendwave")
scene bg hall with img_fx.use("bendwave", 1.4, type=1, x=0.5)
e "신호가 녹는다." (cps=25, effect="meltglitch:u__speed=0.2")
e "자막처럼." (cps=25, effect="backbox:u__color=#1e6fff")
e "미안해 솔직하지 못한 내가" (cps=8, effect="karaoke")
e "상자 위에서 노래방." (cps=8, effect="backbox:u__grow=0:u__hide=0|karaoke")
e "물방울이 지나간다." (cps=30, effect="droplets")
e "튕긴다!" (cps=20, effect="spring")
e "오늘의 소식: 비가 옵니다." (effect="marquee:u__speed=60")
e "접속을 확인합니다." (cps=20, effect="scramble")
e "ACCESS GRANTED" (cps=15, effect="scramble:u__lead=30:u__tint=1")
e "지금 어디야?" (cps=30, effect="chat")
e "가는 중!" (cps=30, effect="chat:u__side=1")
e "음..." (cps=30, effect="chat:u__typing=3:u__send=#0a84ff")
e "돼지 저금통" (effect="boiling")
e "덜덜" (effect="shaking")
e "두둥실" (effect="floating")
show mina with img_fx.use("popup")
show mina with img_fx.use("rollin", 1.0, count=6)
e "PANTHER" (cps=20, effect="rolling")
e "잉크가 번진다." (cps=20, effect="inkbleed")
e "번진 채 남는다." (cps=20, effect="inkbleed:u__keep=0.5")
e "SPRAY" (cps=15, effect="spray:u__keep=0.6")
e "BREAK" (cps=15, effect="crack")
e "FOG" (cps=8, effect="fume")
e "PANTER" (cps=20, effect="refraction")
e "돈을 준비해라" (cps=12, effect="blackmail")
e "다 알고 있다" (effect="blackmail:u__torn=1:u__under=0.8:u__c2=#a0302a")
e "경고" (effect="flicker")
e "네온" (effect="flicker:u__period=0.4:u__rand=1:u__low=0.3")
e "번쩍" (cps=20, effect="flickerin")
```

`boiling`은 글자 네모 안에서만 그려서, 폭(`u__amount`)을 3픽셀보다 크게 하면 네모 끝에서 획이 곧게 잘립니다. 덩어리(`u__grain`)가 작을 때 폭을 키우면 글자가 찢어져 보입니다.

`popup`, `rollin`은 새로 나온 그림의 자리를 화면을 가로 16, 세로 9칸으로 나눠 찾습니다. 그보다 작은 그림(아이콘 등)은 못 찾을 수 있어서, 그때는 `only=0`으로 씁니다. 같은 때 두 그림이 함께 나오면 둘을 감싼 네모를 한 덩어리로 봅니다.
`inkbleed`, `spray`, `crack`, `fume`, `refraction`, `blackmail`은 글자 네모를 번진(어긋난) 폭만큼 넓혀 그리므로 `boiling`과 달리 획이 잘리지 않습니다.

대본 편집기의 글자 효과 고르기 창은 효과를 **[등장]**과 **[지속]** 두 칸으로 나눕니다. 따로 적을 것은 없고, 이미 있는 표시로 나눕니다.
`@redraw always`나 `@redraw u__값`이 있으면 [지속]의 "계속"(다 나온 뒤에도 움직임), `u__keep` 값이 있으면 [지속]의 "남음"(중간 모양이 남음)이고, 나머지는 [등장]입니다.
기본값으로는 깨끗하게 끝나는 효과(`u__keep` 0, `u__hold` 0)는 샘플만 그 값을 올려서 보여 줍니다.

`marquee`는 그 대사 글의 폭 안에서 돕니다. 글이 짧으면 흐르는 폭도 짧아서, 넓게 흐르게 하려면 글 뒤에 빈칸을 넣습니다. 마우스를 올려도 멈추지 않습니다.

`chat`은 대사 글 자리를 감싸므로 말풍선이 화면 어느 쪽에 나오는지는 대사 창의 글 자리를 따릅니다. `u__side`는 말줄임표가 어느 쪽 위 끝에서 나와 늘어나는지와 색을 정합니다. 말줄임표가 나와 있는 동안 누르면 건너뛰고 바로 다 나옵니다. `u__hide=0`이면 말풍선과 함께 글 전체가 한 번에 나오는데, 그때는 글자/초를 크게(예: `cps=200`) 해야 다 나온 뒤에 한 번 더 눌러야 하는 일이 없습니다.

`scramble`의 기호는 셰이더가 그리는 점 격자라 실제 글자가 아닙니다. 기호 크기는 글자 높이로 정해서, 좁은 글자(`i`, `l`, `-`) 자리에서는 기호가 잘려 보입니다. 도는 동안 외곽선은 그리지 않고, 제 글자로 자리 잡을 때 외곽선도 같이 나옵니다.

`meltglitch`는 글자 네모를 아래로 늘려 그 안에서 흘러내리므로, 길게 하면 아랫줄 글자와 겹칩니다(`u__length`로 길이).
TV 지직 소리는 전환에 들어 있지 않습니다. `play sound "static.ogg"`처럼 같은 자리에 적습니다.

`pixelsort`, `datamosh`, `static`, `calibrate`, `tapestretch`, `blink`, `bendwave`는 셰이더가 바뀔 때의 전환으로도 씁니다. 대본 편집기 상자의 ◐ 셰이더 → 전환의 "시작할 때", "끝날 때"에서 고르면,
앞 상자의 마지막 화면이 깨진 채 멈췄다가 다음 상자의 첫 화면으로 끊어 넘어가고, 셰이더도 끊기는 순간에 바뀝니다(화면 효과).
원고로 직접 쓸 때는 이렇게 적습니다.

```renpy
$ screen_fx.shaders("glitch", "none", transition="pixelsort", duration=1.2)
scene bg room
with screen_fx.pending_with()
```

`pixelsort`는 진짜로 줄을 정렬하지 않고 정렬한 것처럼 보이는 띠를 그립니다. 띠가 길수록 그래픽 카드가 할 일이 늘어납니다.
`datamosh`는 동영상 코덱이 새 프레임을 받지 못할 때를 흉내 냅니다. 앞 그림을 블록마다 움직임 벡터(회전·확산 흐름 + 새 그림 밝기의 기울기)로 프레임마다 다시 끌어 오고(오류가 쌓임), 새 그림에서 더 또렷한 윤곽만 거칠게 얹습니다. 몇몇 블록은 옆 블록의 벡터를 잘못 읽고(`mismatch`), 몇몇은 움직이지 않고(`skip`), 몇몇 구역은 중간에 멈춥니다(`lost`). 윤곽의 세기는 `residual`.
둘 다 다음 화면과 섞지 않습니다. 시간의 앞쪽(`crash`, 기본 픽셀소트 0.4, 데이터모싱 0.45)에 깨지고 나머지는 멈춰 있다가, 끝에서 새 화면으로 바뀝니다.

`sorting`, `moshing`, `stretching`은 위 셋의 **지속** 판입니다. 앞 그림을 쓰지 않고 새 그림 한 장만 깨뜨려서, 앞 화면이 검은 화면이어도, 글 상자 그림 효과(`media_fx`)로 써도 보입니다.
걸리는 시간(두 번째 칸, 대본 편집기 [세부 값]의 걸리는 시간)이 깨져 있는 시간이고, 끝나면 깨끗한 그림이 됩니다. `in`은 처음에 깨지기 시작하는 데 쓰는 시간 비율(0이면 처음부터 깨진 채), `out`은 끝에 풀리는 데 쓰는 시간 비율(0이면 끝에 뚝 끊겨 깨끗해짐)입니다.
`show`에 쓰면 렌파이 전환이라 그때의 화면 전체(배경도)가 깨집니다. 그 그림만 깨뜨리려면 글 상자 그림 효과로 씁니다. 셰이더가 바뀔 때의 전환 목록에는 나오지 않습니다.

```renpy
scene bg hall with img_fx.use("moshing", 4.0, mode=1.0, out=0.3)
e "화면이 녹는다…" (box="media", media="images/say/tv.png", media_fx="sorting", media_fx_time=5.0)
```

그림 전환 파일에 `@set u__cut 값`(0~1)을 적으면 셰이더 전환으로 쓸 때 화면 셰이더가 그때 바뀝니다(없으면 0.5, 절반). 효과 코드도 `l__t >= u__cut`부터 새 그림을 그리게 맞춥니다.

## 적는 법

`@`로 시작하는 줄이 표시, 들여 쓴 줄이 GLSL 코드, 맨 앞에서 시작하는 `//` 줄은 설명입니다.
이름은 영어 소문자, 숫자, `_`만 쓰고, 이미 있는 이름(기본 효과, 렌파이 효과, 다른 파일의 효과)은 못 씁니다.

### 글자 등장 효과

기본 효과와 같은 형식입니다. 자세한 설명과 예시는 `ui_kit/engine/text_effects.glsl` 맨 위와 그 안의 효과들에 있습니다.

| 표시 | 뜻 |
|---|---|
| `@effect 이름 한글이름` | 효과의 시작 |
| `@cps` | 글자가 하나씩 나와야 보이는 효과 (대본 편집기가 글자/초를 비우면 30으로 내보냄) |
| `@slow 식` | 다 나온 뒤 더 기다릴 시간(글자 수). 예: `u__duration` |
| `@slowtime 식` | 다 나온 뒤 더 기다릴 시간(초). `@slow`와 더해짐. 예: `u__typing + u__pop` |
| `@redraw always` | 멈춰 있어도 계속 다시 그림 |
| `@set u__이름 값` | 값의 기본값. 대사에서 `effect="이름:u__이름=값"`으로 바꿈. 색은 `#rrggbb` |
| `@param u__이름 최소 최대 한글이름` | 그 값을 막대로 고칠 때의 범위와 이름 |
| `@variables` | uniform, attribute, varying 줄 |
| `@vertex_30`, `@fragment_350`... | 렌파이 셰이더 조각. 숫자가 작은 것부터 이어 붙음 |
| `@use T`, `@use ROTATE` | 기본 효과 파일의 공용 조각 넣기 |

- `@use T`는 `l__t`(이 글자가 나온 정도 0→1)를 만듭니다.
- `@use ROTATE`는 `l__scale`, `l__ang`으로 글자를 키우고 돌립니다. 이 조각이 `l__p`, `l__c`, `l__s`를 쓰므로 효과 안에서 같은 이름을 쓰지 않습니다.
- `RAND(1.0)`은 글자마다 다른 0~1 값입니다.
- `u__`, `l__`, `v__`로 시작하는 이름은 렌파이가 효과마다 다른 이름으로 바꿔 줍니다.
- 계속 움직이는 효과의 시간은 `uniform float u_text_time;`(글이 보인 뒤 초, 렌파이 8.6)을 씁니다. 대사마다 처음부터 움직이고 대본 편집기 미리보기와 같습니다. 렌파이 8.5 이하에서는 pygaki 플러그인이 `u_time`(게임 시계)으로 바꿔 등록합니다.

### 그림 등장 효과

| 표시 | 뜻 |
|---|---|
| `@transition 이름 한글이름` | 전환의 시작 |
| `@time 초` | 걸리는 시간의 기본값. `img_fx.use("이름", 1.5)`로 바꿈 |
| `@redraw always` | 계속 도는 효과. 글 상자 그림 효과(`media_fx`)로 쓰면 다 나온 뒤에도(`l__t` = 1) `l__sec`을 늘리며 그 대사가 있는 동안 계속 그림. 대본 편집기는 이 효과를 글 상자의 [나타날 때]에만 내놓음 |
| `@set u__이름 값` | 값의 기본값. `img_fx.use("이름", count=10)`처럼 `u__`를 뺀 이름으로 바꿈 |
| `@param u__이름 최소 최대 한글이름` | 막대의 범위와 이름 |
| `@variables` | `@set`으로 적은 값의 uniform 줄 |
| `@fragment` | 점마다 색을 정하는 코드. 끝에 `gl_FragColor`에 넣음 |

`@fragment` 안에서 쓸 수 있는 값:

| 이름 | 뜻 |
|---|---|
| `l__t` | 진행 0 → 1 |
| `l__sec` | 시작한 뒤 흐른 초 (계속 도는 효과가 움직일 때 씀) |
| `l__uv` | 이 점의 자리 (0~1, 왼쪽 위가 0, 0) |
| `l__size` | 화면의 가로, 세로 픽셀 (글 상자 그림 효과면 그 상자 그림의 크기) |
| `l__old` | 앞 그림의 색 |
| `l__new` | 새 그림의 색 |

색은 투명도를 곱한 값입니다. 섞을 때는 `mix(l__old, l__new, 정도)`처럼 그대로 섞습니다.

그림을 옮기거나 뭉개려면 다른 자리의 색을 직접 읽습니다. `texture2D(tex0, 자리)`가 앞 그림, `texture2D(tex1, 자리)`가 새 그림입니다(자리는 `l__uv`처럼 0~1. 그 밖으로 나가지 않게 `clamp(자리, 0.0, 1.0)`). 샘플 `slide`(옆으로 밀기), `mosaic`(모자이크로 바뀌기)이 이렇게 씁니다.

## 클로드에게 새 효과를 부탁할 때

아래 글을 복사해서, 만들고 싶은 모양(글이나 참고 영상)과 같이 줍니다.

```text
렌파이 게임의 pygaki 플러그인 효과 폴더(game/ui_kit/effects)에 넣을 효과 파일을 하나 만들어 줘.
- 형식은 game/ui_kit/effects/README.md의 "적는 법"을 따르고, 같은 폴더의 샘플 파일을 본보기로 해.
- 글자 효과는 @effect, 그림 효과는 @transition. 파일 하나에 효과 하나, 파일 이름은 효과 이름.glsl.
- 고칠 만한 값은 @set과 @param으로 꺼내 줘 (최소, 최대, 한글 이름).
- 다른 파일은 고치지 말고, 이 폴더에 파일 하나만 더해.
- 다 쓰면 렌파이 Lint를 돌리고 게임을 켜서 셰이더 오류가 없는지 확인해 줘.
만들 모양: (여기에 적기. 예: 글자가 왼쪽에서 접혀 있다가 펴지며 나옴, 0.5초)
```

## 알아 둘 것

- 파일에 틀린 표시가 있으면 그 파일만 건너뜁니다. 이유는 개발 모드에서 게임을 시작할 때 화면에 뜨고, 앱 아래쪽 알림에도 나옵니다.
- GLSL 코드 자체가 틀리면 그 효과를 처음 그릴 때 렌파이가 오류 화면을 띄웁니다. 새 효과는 앱 [효과] 화면의 샘플(코드가 틀리면 이유가 나옴)이나 시험 프로젝트에서 먼저 봅니다.
- 효과 파일을 지워도 그 효과를 쓰던 줄은 멈추지 않고 기본 모양으로 돕니다: 글자 효과는 한 글자씩 나오기(대사 괄호, `{shader=…}` 태그, `Text(textshader=…)` 모두), 그림 전환은 서서히 바뀌기(`Dissolve`, 적은 시간 그대로). 개발 모드에서는 이름마다 한 번 화면 구석에 알립니다. 화면 셰이더(`screen_fx`)의 엔진 파일을 지운 경우도 같아서, 그 셰이더 줄은 "없음"이 되고 `waves.set()` 같은 줄은 아무 일도 안 합니다.
- 효과를 지우지 않고 목록에서만 감추려면(앱의 [숨김]과 같음) 이 폴더의 `effects_off.txt`에 이름을 한 줄에 하나씩 적습니다(`#` 뒤는 설명, 파일이 없으면 모두 켠 것). 끈 효과는 고르는 목록에서만 빠지고, 이미 쓴 대사와 원고는 그대로 돕니다. 게임을 껐다 켜면 반영됩니다.
- 인터넷에서 받은 셰이더는 라이선스를 보고, 코드를 그대로 가져오지 말고 모양만 참고해서 새로 씁니다.
- `LICENSE-hash-without-sine.txt`는 효과 여덟 개에 든 무작위 값 함수의 라이선스(MIT)입니다. 지우지 말고 게임과 함께 배포하세요.
