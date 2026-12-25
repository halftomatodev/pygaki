# pygaki 플러그인과 대본 편집기 연결 약속

두 프로그램이 서로 맞춰야 하는 형식을 적은 문서입니다. 두 프로그램은 pygaki 저장소의 `showpy/`, `pykaki/` 폴더에 같이 들어 있고, 이 문서는 저장소 맨 위 `docs/`에 하나만 있습니다.

## 1. 역할

| 다루는 것 | 어디서 | 어디에 저장 |
|---|---|---|
| 대사, 선택지, 흐름 | 대본 편집기 | `.flow.json` |
| 그림, webm 영상, 음악, 효과음 넣기 | 주로 pygaki editor (대본 편집기에서도 칸으로 넣을 수 있음) | `.flow.json` (게임에서 넣으면 대본 편집기가 받아 적음) |
| 그림 위치, 크기, 회전 | pygaki editor만 | `game/ui_kit/stage_layout.rpy` |
| 그림 앞뒤 (`zorder`) | pygaki editor만 ([이미지/영상] 탭 레이어 목록, 대본 편집기는 받아 적어 보여 주고 지우기만) | `.flow.json` (보이기 줄 `zorder`) |
| 대사 글자 크기, 글꼴, 색, 속도, 등장 효과 | 대본 편집기 | `.flow.json` |
| 대사와 이름의 위치, 줄마다 바꾸는 화면 효과 | pygaki editor 대사 탭 (대본 편집기는 받아 적어 보여 줌) | `.flow.json` |

```
대본 편집기 (.flow.json이 원본)
   │  내보내기: game/script_flow.rpy에 씀
   ▼
렌파이 + pygaki editor
   │  그림, 영상, 소리 줄을 넣으면 script_flow.rpy와 showpy_inbox.json에 같이 씀
   ▼
대본 편집기가 showpy_inbox.json을 받아 적음 → 대본에 보임 → 다음 내보내기에도 남음
```

**역가져오기는 없습니다.** 대본 편집기는 `.rpy`를 읽지 않습니다. 받는 것은 `showpy_inbox.json`에 적힌 기록뿐이고, 대사 글자와 선택지는 이 길로 오지 않습니다. 대사는 위치와 화면 효과만 옵니다.

## 2. 내보낸 `.rpy`의 표시

`renpyLink` 설정을 켜면 대본 편집기는 아래처럼 내보냅니다.

```renpy
# 샘플: 빈 병동
# pygaki가 만든 파일이에요. 직접 고치면 다음 내보내기 때 덮어써져요.

# @node:n1 도입
label ward:
label ward.n1:
    # @l:l1
    scene bg hall with fade
    # @l:l5
    mina "여기 아무도 없는 거 맞지?" (fx_warp=3)
    # @end:n1
    menu:
        "문을 연다":
            jump ward.n4
```

**선택지 앞뒤** (대본 편집기 `FEATURE` 44, 플러그인 `layer_order.rpy` `choice_menu.rpy`): `"문구" (x=500, y=300, z=1, layer_z=3):`. `z`는 자리를 정한 선택지(`x` `y`)끼리 그리는 차례(큰 것이 앞, 같으면 원고 차례), `layer_z`는 선택지 묶음을 그림과 같은 `master` 층의 그 zorder로 옮김(한 메뉴의 모든 선택지에 같은 값, 플러그인은 처음 찾은 값을 씀). 대본 편집기 값은 선택지의 `z` `layer_z`. 세로 목록 선택지는 앞뒤를 바꾸지 않음. pygaki editor 레이어 창에서 정해서 3장 `choice_order`로 보냄.

**선택지 뒤 그림/영상** (대본 편집기 `FEATURE` 24, pygaki 플러그인 `choice_menu.rpy`, 연결을 켰을 때만): `"문구" (idle_media="…", hover_media="…", select_media="…", select_time=1.0, media_fit="image", media_offset=(-40, 15), media_zoom=1.1, media_angle=-8) if 조건:  # @c:c1`(배율은 `media_zoom=(1.2, 0.9)`처럼 가로·세로 두 값도, `FEATURE` 43). 대본 편집기 값은 선택지의 `media`(`idle` `hover` `select` `time` `fit`, pygaki editor 선택지 탭 [뒤 그림]에서 정해서 받아 적는 `x` `y` `zoom` `angle`,  `FEATURE` 25. 세 그림에 같이 씀). 묶기, 네 점 변형, 그림 효과(`link` `quad` `text_quad` `fx`, 괄호는 `media_link` `media_quad` `media_text_quad` `media_fx`,  `FEATURE` 28, 뜻은 아래 대사 표와 같음)가 하나라도 있으면 플러그인은 뒤 그림을 버튼 배경이 아니라 선택지 글의 그림/영상 상자(글 + `media_padding`)로 그려서 글도 같이 휘고 돕니다. 영상 이름이 `mask_`로 시작하면 투명 영상(왼쪽 색, 오른쪽 투명도. 렌파이 `side_mask`)으로 틀고(파일마다), 대본 편집기는 예전 플러그인(4.14~4.15)도 알게 선택지의 영상이 모두 `mask_` 이름이면 `media_mask=True`를 적습니다(`FEATURE` 26). 선택지 [🖼]의 [투명 영상] 체크로 이름과 다르게 정하면 선택지의 `media.mask`(`true`/`false`)에 남기고 `media_mask=True`/`False`로 적어 세 영상에 같이 씁니다(`FEATURE` 38. 값이 없으면 위처럼 이름으로). 하나라도 있으면 플러그인이 기본 버튼 배경을 없애고 버튼을 글 크기 + `media_padding`으로 줄입니다. `select_media`가 있으면 누른 뒤 `select_time`초(기본 0.5) 그 그림을 보여 주고 다른 곳을 못 누르게 막은 뒤 넘어갑니다. 대본 편집기는 게임의 `ui_kit/engine/text_box.rpy`에 `BOX_KINDS`의 `"media"`가 없으면(예전 판) 검사 탭에 오류로 알립니다.

캐릭터 `define` 줄 아래에는 플래그의 처음 값 `default 이름 = 값  # 메모`가 한 줄씩 옵니다(대본 편집기 플래그 카드, `FEATURE` 14). 선택지의 조건은 `"문구" if 조건:`, 고르면 바꾸는 값은 그 아래 `$ 식` 줄입니다. 모두 평범한 렌파이 문법이라 플러그인이 따로 읽지 않습니다.

| 표시 | 뜻 | 누가 쓰는가 |
|---|---|---|
| `# pygaki가 만든 파일이에요.` (파일 앞 5줄 안. 예전 판이 쓴 `# PyKaki가 만든 파일이에요.`도 같은 뜻) | pygaki 원고. 문구를 바꾸면 양쪽을 같이 고치고, 플러그인은 예전 문구도 계속 알아봅니다. 대본 편집기는 게임의 `script_edit.rpy`에 `PK_NEW_MARK = True`가 있을 때만 새 문구로, 아니면 예전 문구로 씁니다 | pygaki 플러그인 `script_edit.is_pykaki` |
| `# @node:ID 제목` | 상자의 시작 | 그 줄이 어느 상자인지 찾을 때 |
| `label 그룹.ID:` | 모든 상자에 붙는 로컬 label | 실행 중 지금 상자를 알 때 (`config.label_callbacks`) |
| `# @l:ID` | 바로 다음 줄이 그 id의 대본 줄 | 줄 넣기, 줄 바꾸기의 기준 |
| `# @end:ID` | 여기부터 상자의 나가는 부분(선택지, 조건 분기 `if`, jump, return) | 선택지 앞에 줄을 넣을 때 |
| `# @c:ID` | 그 선택지 줄(늘 줄 끝, 대본 편집기 `FEATURE` 25. `FEATURE` 44부터 플러그인 연결을 켜면 모든 선택지에, 그 앞은 뒤 그림/영상이 있는 선택지에만) | pygaki editor 선택지 탭이 뒤 그림 자리·크기·회전을 돌려보낼 때 (3장 `choice_media`), 레이어 창이 선택지 앞뒤를 돌려보낼 때 (`choice_order`) |

**줄 끝 표시** (pygaki 플러그인, 대본 편집기 `generateRpy`의 `endMarks`): 연결한 게임의 `game/ui_kit/engine/script_edit.rpy`에 `PK_END_MARKS = True`가 있으면, 대본 편집기는 표시를 윗줄에 따로 두지 않고 그 줄 끝에 빈칸 두 개를 두고 붙입니다. 뜻은 위 표와 같습니다.

```renpy
label ward:
label ward.n1:  # @node:n1 도입
    scene bg hall with fade  # @l:l1
    mina "여기 아무도 없는 거 맞지?" (fx_warp=3)  # @l:l5
    menu:  # @end:n1
        "문을 연다":
            jump ward.n4
```

- `# @l:ID`는 그 대본 줄이 쓴 줄들 가운데 첫 문장 끝에(메모 줄처럼 문장이 없으면 첫 줄 끝에), `# @node:`는 상자의 마지막 label 줄 끝에, `# @end:`는 나가는 부분의 첫 줄 끝에 붙습니다.
- 끝에 붙일 수 없으면 예전처럼 윗줄에 따로 씁니다: 내용이 없는 줄(빈 직접 명령), 다음 줄로 이어지는 줄(끝이 `\`이거나 따옴표가 안 닫힌 직접 명령), 나가는 줄이 없는 상자(다음 상자로 그냥 이어짐)의 `# @end:`.
- 그래서 읽는 쪽은 **두 자리를 모두** 봅니다: 그 줄 끝의 표시, 없으면 바로 윗줄의 표시. 음성이 붙은 대사는 첫 문장이 `voice` 줄이라 표시가 그 줄에 있으므로, 대사 줄 바로 위가 `voice` 줄이면 그 `voice` 줄의 표시(줄 끝, 없으면 그 윗줄)를 봅니다. 그 대사 앞에 줄을 넣을 때도 `voice` 줄 위에 넣습니다. 한 파일에 두 형식이 섞여 있어도 됩니다. 플러그인이 새 줄을 넣을 때는 그 원고에 줄 끝 `# @l:`이 하나라도 있으면 줄 끝에, 아니면 윗줄에 표시를 씁니다.
- 플러그인이 4.5보다 예전이거나 폴더를 연결하지 않았으면(웹에서 파일로 받기 포함) 대본 편집기는 예전 형식으로 내보냅니다. 예전 플러그인은 줄 끝 표시를 못 읽기 때문입니다.
- 받아 적기 기록(3장)의 `code`에는 표시를 붙이지 않습니다.

대사 줄 괄호에는 대본 편집기의 `say` 값(`SayStyle`)이 짧은 이름으로 붙습니다. pygaki 플러그인 `say_style`이 받습니다.

| 괄호 | 대본 편집기 값 | 뜻 |
|---|---|---|
| `size=30`, `font="…"`, `color="#…"`, `cps=30` | `size`, `font`, `color`, `cps` | 글자 모양과 속도 |
| `effect="slidein"`, `effect="slidein|shake"` | `effect` | 등장 효과. 두 효과 겹치기는 `|` (pygaki 2.0, `FEATURE` 3) |
| 글 안의 `{shader=shake}글{/shader}` | 대사 글 그대로 | 글의 일부에만 등장 효과(렌파이 텍스트 태그). 값은 `effect`와 같은 문법. 줄에 `effect`가 없으면 대본 편집기가 `effect="typewriter"`를 붙여 내보내고(없으면 렌파이가 멈춤), 손으로 쓴 원고는 `say_style`이 같은 일을 함 |
| 글 안의 `{hscale=0.8}글{/hscale}` (대본 편집기 글 고르기 [장평]) | 대사 글 그대로 (`FEATURE` 47) | 장평: 고른 글의 글자 너비 배율(0.3~3, 높이는 그대로). pygaki 플러그인의 태그(`say_style.rpy` `config.custom_text_tags`)라 대사 글에만 쓴다. 플러그인이 `{size=*0.8}`(가로 간격은 렌파이가 그 크기로 다시 짬)과 `{shader=pygaki_hscale:u__h=1.25|줄의 효과}`(기준선 `a_text_center.y`에서 세로만 1/0.8배)로 펼치고, 안에 든 `{shader=이름}`도 `pygaki_hscale|이름`으로 합친다. 줄에도 캐릭터에도 효과가 없으면 한 글자씩 나오기를 넣는다. `{size=*}`는 정수로 내려서 아주 작은 글자는 높이가 1~2픽셀 다를 수 있다 |
| 글 안의 `{clear}` (대본 편집기 태그 상자 [지우고 이어서]) | 대사 글 그대로 | 원고에는 없다. 대본 편집기가 그 자리에서 같은 화자·괄호 값의 대사 여러 줄로 나눠 쓰고(걸친 짝 태그는 조각마다 닫고 다시 염. 둘째 조각부터 앞 조각들을 `{alpha=0}{outlinecolor=#0000}…{/outlinecolor}{/alpha}{fast}`로 앞에 다시 넣어 자리만 남김), `# @l:` 표시는 첫 조각에만 붙인다. 그래서 둘째 조각부터는 게임 안 편집(대사 위치 등)이 대본 편집기로 돌아가지 않는다 |
| `extend "글"` (대본 편집기 대사 버블 [↳ 앞 대사에 이어서]) | 내레이션 줄의 `extend: true` (`FEATURE` 36) | 앞 대사에 이어서 씀(렌파이 `extend`). 화자·표정·괄호 값은 렌파이가 앞 대사 것을 이어받고, 이 줄 괄호 값을 덧붙인다(글 색처럼 글 전체에 걸리는 값은 앞 글까지 바뀜). pygaki 플러그인 `say_style`은 이 줄의 화자를 앞 대사 캐릭터로 본다. 사이에 그림·표정 줄을 둘 수 있다. `# @l:` 표시는 다른 대사 줄처럼 붙인다. 글 안의 `{clear}`는 나누지 않고 뺀다 |
| `retain=True` (대본 편집기 글꼴 버블 [진행] 탭 [📌 상자 끝까지]) | 대사·내레이션 줄의 `keep: true` (`FEATURE` 48, 앞 대사에 이어서 줄은 없음) | 상자가 끝날 때까지 남기기(렌파이 `retain`): 그 줄의 대사 화면이 `"_retain_번호"` 태그로 남아 다음 대사가 나와도 글·글 상자가 그 자리에 등장 효과의 끝 모습으로 있다. 대본 편집기는 상자 끝에 `$ renpy.clear_retain(layer=config.say_layer)`를 적는다(선택지는 고른 뒤 선택지마다 jump 앞, 다음 상자로는 넘어가기 바로 전, 그 밖은 끝 줄 앞). `{clear}`로 나눈 줄은 마지막 조각에만 붙인다. 플러그인 없이도 되고, pygaki 플러그인(`say_style.rpy`)은 남길 층을 `config.say_layer`로 맞추고(`bubble.retain_layer`, 화면 효과가 대사 층을 바꿔도 앞 줄을 덮지 않게), 그 줄을 보여 주는 동안 `renpy.get_displayable("say", …)`이 그 화면을 찾게 하고, 다음 대사에서 남긴 줄의 이름 칸을 지운다(`say_style.keep_name = True`면 남김). 대본 편집기는 `say_style.rpy`에 `retain_layer`가 없으면 예전 판 경고 |
| `what_vertical=True` (대본 편집기 글꼴 버블 [특수] [세로 쓰기]) | 대사·내레이션 줄의 `say.vertical: true` (`FEATURE` 51) | 세로 쓰기: 렌파이 원래 이름이라 플러그인 연결을 끄거나 예전 플러그인이어도 그대로 적고 멈추지 않는다(다만 줄이 대사창 높이에서 바뀜). pygaki 플러그인(`say_style.rpy` `say_arguments`)은 이 줄의 대사창을 화면 높이로(`window_ysize`), 배경을 끄고(`window_background=None`), 줄 길이를 화면 높이 × `say_style.VERTICAL_LENGTH`(기본 0.8)까지로(`what_ymaximum`) 맞춘다. 괄호에 직접 적은 값이 먼저. 렌파이 세로 글은 띄어쓰기 한 칸이 글자 한 칸만큼 벌어져서, 플러그인(`say_style.vertical_filter`, `config.say_menu_text_filters`)이 이 줄 대사의 태그 밖 띄어쓰기를 가로 글 폭의 `{space=N}`으로 바꿔 보여 준다(원고는 그대로). 클릭 대기 표시 위치 조정 `custom_ui.ctc_offset`은 세로 글에서도 화면 기준(x 오른쪽, y 아래). 글 자리(`x`, `y`)는 대사창 왼쪽 위 기준이라 화면 위부터 |
| `what_outlines=[(굵기, "#색", x, y), ...]` (대본 편집기 글꼴 버블 [투명도] 묶음의 [외곽선] 굵기·색, [그림자] 색·불투명도·거리) | 대사·내레이션 줄의 `say.outline`(굵기 픽셀, 0이면 없음)·`outline_color`·`shadow`([가로, 세로] 픽셀)·`shadow_color`·`shadow_alpha`(0~1, 처음 0.5) (`FEATURE` 54) | 대사 외곽선·그림자: 렌파이 원래 이름이라 플러그인 없이도 된다. 하나라도 정하면 게임 글자 스타일의 외곽선 대신 이 목록만 그린다. 렌파이는 목록 앞부터 뒤에 깔아서 그림자 `(외곽선 굵기, "#rrggbbaa", x, y)`를 먼저, 외곽선 `(굵기, "#색", 0, 0)`을 뒤에 적는다(불투명도는 색의 뒤 두 자리). 외곽선 0에 그림자 없음이면 `what_outlines=[]`(외곽선 없앰). 외곽선 겹을 쓰는 글자 효과(`@outline`, 색 잔상 등)가 줄에 있으면 그 겹을 지키려고 적지 않는다(플러그인 `say_style.rpy`도 `what_outlines`가 있으면 효과의 겹을 넣지 않음) |
| `box="media"` | `box` | 글 상자: 그림/영상 (pygaki 플러그인 `text_box.rpy`, 아래 `media` 줄들). 예전 말풍선 `bubble`·둥근 테두리 `pill`(`FEATURE` 3)과 꼬리 `tail`은 2.0에서 없앰: 대본 편집기는 열 때 상자 없음으로 바꾸고, 플러그인은 원고에 남은 `box="bubble"`·`"pill"`과 `tail=`, `bubble_…`, `pill_…` 값을 받아서 상자 없이 그림(개발 모드면 한 번 알림) |
| `box_rotate=-4` | `box_rotate` | 그림/영상 상자와 글 기울기 (도) |
| `box="media", media="images/say/cloud.png"` | `box` `media` | 그림/영상 상자: 글 뒤에 그림이나 영상(game 기준 경로, `.webm` `.ogv` `.mp4` `.mkv`는 영상)을 깔고 기본 대사창·이름 칸 배경을 투명하게 (`text_box.rpy`, `FEATURE` 24). 파일이 비면 상자를 안 내보냄 |
| `media_fit="image"` | `media_fit` | 그림 크기 그대로. 없으면 글 크기 + 여백에 맞춰 늘림 |
| `media_offset=(60, -25)`, `media_zoom=1.3`, `media_angle=12` | `media_x` `media_y` `media_zoom` `media_angle` | 그림 옮김(글 가운데 기준), 배율(글에 맞춤이면 맞춘 크기에 곱함), 그림만 돌리기(도). pygaki editor 대사 탭 [그림]에서 정해서 대본 편집기가 받아 적음 (3장, `FEATURE` 25). 배율은 `media_zoom=(1.3, 0.8)`처럼 (가로, 세로) 두 값도 됨(노란 변 점으로 한 방향만 늘였을 때, `FEATURE` 43. 대본 편집기 값은 `[가로, 세로]`, 같으면 숫자 하나로 적음) |
| `media_mask=True`, `media_mask=False` | `media_mask` | 투명 영상(왼쪽 색, 오른쪽 투명도. 렌파이 `side_mask`)인지. 플러그인은 안 적으면 파일 이름이 `mask_`로 시작할 때 투명 영상으로 봄(그 앞은 `False`). 대본 편집기는 영상일 때만, 투명 영상이면 늘 `True`를 적고(예전 플러그인도 알게) `mask_` 이름인데 끈 것만 `False`. 대본 값이 없으면 이름으로 (`FEATURE` 26). 대본 편집기 [이미지 편집] 탭의 [투명 영상]이 투명 webm·움직이는 그림·PNG 연속·초록 화면 영상을 `game/movies/mask_이름.webm`으로 바꿈 |
| `media_alpha=0.7` | `media_alpha` | 그림 투명도 0~1. 1이면 안 적음 (`FEATURE` 26) |
| `media_link=(1.0, 0, 0, 0)` | `media_link` `[크기, 회전, 가로, 세로]` | 글을 그림에 묶음 (`FEATURE` 28). 묶을 때 그림 배율이 가로·세로 따로였으면 `(가로 크기, 세로 크기, 회전, 가로, 세로)` 숫자 5개(`FEATURE` 43, 글은 먼저 돌고 그다음 그림 방향으로 가로·세로 배율을 받음). 값은 묶을 때의 `media_zoom` `media_angle` `media_offset`이고, 그 값에서 달라진 만큼 글이 그림과 같이 커지고 돌고 옮겨짐. 플러그인은 `True`도 받음(`(1, 0, 0, 0)`과 같음). 묶으면 아래 `media_quad`와 `media_fx`도 글이 같이 받음. pygaki editor [글과 묶기]나 대본 편집기 [글 묶기]가 적음 |
| `media_quad=(0.1, 0, -0.1, 0, 0, 0, 0, 0)` | `media_quad` (숫자 8개) | 그림 네 모서리 자유변형. 왼위, 오른위, 오른아래, 왼아래 모서리를 (가로, 세로)로 옮긴 양이고 그림 크기(배율을 곱한 크기)에 대한 비율. 원근으로 휨(플러그인 `text_box.rpy` `quad_homography`, 대본 편집기 미리보기 `SayPreview.tsx` `quadMatrix`). 돌리고 놓는 기준은 휘기 전 그림 가운데. 모두 0이면 안 적음. pygaki editor에서 분홍 모서리 점을 끌어 정해서 받아 적음 |
| `media_text_quad=(…8개)` | `media_text_quad` | 글 네 모서리 자유변형. 값은 `media_quad`와 같고 글 크기에 대한 비율. 묶었으면 그림 쪽 변형 안에서 한 번 더 휨. 하늘색 모서리 점 |
| `media_fx="vibrate", media_fx_time=0.8, media_fx_values={"amount": 20}` | `media_fx` (`img_fx.use("vibrate", 0.8, amount=20)` 꼴 글) | 글 상자가 나타날 때 효과 폴더의 그림 효과(8장 `@transition`)를 빈 그림에서 글 상자로 돌림. 묶었으면 글도 같이. 시간을 안 적으면 효과 파일의 `@time`. 효과 폴더에 없는 이름이면 효과 없이 나옴(개발 모드에서 한 번 알림). 렌파이 기본 전환(`dissolve` 등)은 못 씀 |
| `text_zoom=1.4`, `text_angle=-12`, `text_quad=(…8개)` | `text_zoom` `text_angle` `text_quad` | 글 상자가 없는 대사 글의 배율, 회전(도), 네 모서리 자유변형 (`FEATURE` 39, 플러그인 `text_box.rpy` `free_box`). 네 점 변형(값은 `media_text_quad`와 같음) → 배율 → 회전 차례로, 글 가운데가 기준이고 자리와 줄바꿈은 그대로. 1·0·모두 0이면 안 적음. 글 상자(`box`)를 쓰는 줄에서는 대본 편집기가 적지 않고 플러그인도 쓰지 않음. pygaki editor 대사 탭 [고칠 것: 대사]에서 휠·A/D(배율, 원고가 pygaki 원고가 아니면 휠은 글자 크기), Q/E(회전), 하늘색 모서리 점 끌기(네 점)로 정해서 받아 적음. 플러그인이 모르는 판(`def free_box`가 없음)이면 대본 편집기는 적지 않고 알림. `text_zoom=(1.4, 0.9)`처럼 (가로, 세로)도 됨(`FEATURE` 43, 노란 변 점: 반대쪽 변이 제자리에 있게 `x` `y`도 같이 바뀜) |
| `name_zoom=(1.3, 1.0)`, `name_angle=-8`, `name_quad=(…8개)` | `name_zoom` `name_angle` `name_quad` | 이름 칸(배경 그림째)의 배율(숫자나 (가로, 세로)), 회전(도), 네 모서리 자유변형 (`FEATURE` 43, 플러그인 `say_style.name_shape`·`text_box.rpy` `name_wrap`). 네 점 → 배율 → 회전 차례로 이름 칸 가운데가 기준이고 자리와 대사창 배치는 그대로. 1·0·모두 0이면 안 적음. 글을 그림에 묶은 그림 상자 줄에서도 이름 칸은 묶지 않고 제자리에 따로 그림(예전 플러그인은 그림 판 안에 같이 그렸음). pygaki editor 대사 탭 [고칠 것: 이름]에서 노란 변 점·A/D(배율), 분홍 손잡이·Q/E(회전), 하늘색 모서리 점(네 점)으로 정해서 받아 적음. 플러그인이 모르는 판(`text_box.rpy`에 `def name_wrap`이 없음)이면 대본 편집기는 이름 값을 적지 않고, 가로·세로 따로인 배율은 둘의 가운데 하나로 적고 알림 |
| `layer_z=2`, `order=("name", "media", "what")` | `layer_z` `order`(목록) | 앞뒤 (`FEATURE` 44, 플러그인 `layer_order.rpy`). `layer_z`는 대사 화면을 그림과 같은 `master` 층의 그 zorder로 옮겨 그림 사이에 끼움(안 적으면 렌파이 기본: 그림 앞 층). `order`는 대사창 안 부분 이름 칸(`name`), 그림 상자(`media`), 대사 글(`what`, 글을 그림에 묶었으면 그림째)의 그리는 차례(뒤 → 앞). 기본 차례(`name` `media` `what`)면 안 적음. pygaki editor 레이어 창(끌기, ▲▼)에서 정해서 받아 적음. 플러그인 연결이 꺼졌거나 게임에 `ui_kit/engine/layer_order.rpy`가 없으면 대본 편집기는 적지 않고 알림 |
| `x=…`, `y=…`, `name_x=…`, `name_y=…` | 위치 | pygaki 플러그인이 정해서 대본 편집기가 받아 적음 (3장) |

연결을 끈 파일에는 상자와 pygaki 플러그인 효과를 내보내지 않습니다(검사 탭에 경고).

**상자와 label의 셰이더** (대본 편집기 `FEATURE` 5, `src/shader.ts`): 대본에서 상자나 label에 셰이더를 한 곳이라도 정하면, 대본 편집기는 **모든 상자의 첫 줄**(상자 label 바로 아래, 첫 `# @l:` 앞)에 표시 없이 `$ screen_fx.shaders("ascii", "vhs_crt", transition="fade")`를, 셰이더가 없는 상자에는 `$ screen_fx.clear()`를 적습니다. `call` 줄 바로 뒤에도 한 번 더 적습니다. 대본 편집기가 고르게 하는 전환은 `transition="tv"`와 `transition=None` 둘입니다(예전 판으로 쓴 대본에는 `transition="fade"`나 전환을 적지 않은 줄이 남아 있을 수 있고, 그대로 내보냅니다. 플러그인은 셋 다 그대로 받습니다). 적는 전환은 들어오는 상자의 "시작할 때" → (그게 없음이면) 앞 상자의 "끝날 때" 차례로 고르고, 둘 다 없음이면 `transition=None`(그대로 이어짐)입니다. 플러그인은 `shaders()`·`clear()`에 `transition=`을 적으면 셰이더가 지금과 같아도 그 전환을 돌립니다(. 전환을 안 적은 줄은 예전처럼 같은 값이면 전환 없이 넘어감. 이 동작을 바꾸면 대본 편집기 `shader.ts` `enterTransTv`도 같이). 이 줄은 `# @l:` 표시가 없어서 받아 적기(3장)의 대상이 아니고, 내보낼 때마다 대본 값으로 다시 만들어집니다. 게임 안 편집기에서 이 줄을 고치거나 지워도 다음 내보내기 때 되돌아옵니다.

**label의 HUD** (대본 편집기 `FEATURE` 27): label에서 HUD를 보이기/숨기기로 정하면(대본 `labels[].hud`, `{ "screen": 화면 id, "stop": 숨기기면 true }`), 대본 편집기는 그 label의 **모든 상자의 첫머리**(셰이더·커서 줄 뒤, 첫 `# @l:` 앞)에 표시 없이 `show screen 이름` / `hide screen 이름`을 적습니다. 상자에서 같은 HUD를 정했으면(상자의 `hud` 줄, `# @l:` 표시 있음) label 것은 그 상자에 적지 않습니다. 셰이더 줄처럼 받아 적기(3장)의 대상이 아니고 내보낼 때마다 다시 만들어집니다. 플러그인은 바뀌는 것이 없습니다(렌파이 `show screen`/`hide screen` 그대로).

**셰이더와 TV 전환의 세부 값** (대본 편집기 `FEATURE` 6): 상자·label의 셰이더 칸에서 고른 셰이더 아래 막대로 값을 바꾸면 대본에 `shader.va`(1번), `shader.vb`(2번), `shader.tv`(TV 전환)로 저장되고, 원고 줄에 이렇게 붙습니다.

```renpy
$ screen_fx.shaders("vhs_crt", "none", transition="tv", tv={"off_time": 0.6}, values={"vhs_crt": {"warp_amount": 2.0}})
$ screen_fx.clear(transition="tv", tv={"noise": 0.2})
```

- `values`: `{셰이더 이름: {값 이름: 값}}`. 플러그인은 고른 두 자리 셰이더의 바꾼 값(`<이름>.set()`과 같은 곳, 세이브·되감기에 저장)을 **이 값으로 바꿉니다**. `{}`이면 설정대로. 대본 어딘가에 값을 하나라도 정했으면 대본 편집기는 **모든 셰이더 줄에** `values`를 적어서 앞 상자의 값이 다음 상자에 남지 않게 합니다. 아무 데도 안 정했으면 `values`를 적지 않습니다(전과 같은 줄).
- `tv`: 이번 TV 전환에만 쓰는 값(`screen_fx.tv`와 같은 이름: `off_time` `black_time` `on_time` `line` `flash` `noise` `volume`). 전환이 `"tv"`일 때만 적습니다. 전환의 값은 그 전환을 고른 상자·label의 것(시작할 때는 들어오는 상자, 끝날 때는 나가는 상자)을 씁니다.
- 값 이름과 막대 범위는 11장 `shader_list.json`의 `params`, `groups`에서 옵니다. 목록 값(`choice`)이 여러 칸이면 튜플로 적습니다.
- 대본 편집기는 게임의 `shader_list.json`의 `screen_fx`가 5.5 이상일 때만 `values`와 `tv`를 적습니다. 예전 판이면 값 없이 내보내고 검사 칸에 알립니다.

**그림 전환으로 셰이더 바꾸기** (대본 편집기 `FEATURE` 8): 셰이더 칸의 "시작할 때", "끝날 때"에서 `pixelsort`(픽셀소트), `datamosh`(데이터모싱)를 고를 수 있습니다. `FEATURE` 11부터 `static`(TV 지직, 끊는 때 0.5), `calibrate`(조정 화면, 0.85), `tapestretch`(테이프 늘어짐, 0.5), `blink`(점멸, 0.5)도 고르고, 대본 편집기 세션 94부터 `bendwave`(물결로 넘기기, 0.5)도 고릅니다(대본 형식은 그대로라 `FEATURE`는 안 올림. 효과 폴더의 같은 이름 파일. 플러그인 쪽은 이름만 보고 어느 그림 전환이든 받음). 앞 상자의 마지막 화면 → 이 상자의 첫 화면을 그 그림 전환(효과 폴더 `ui_kit/effects/`의 `@transition`, 8장)으로 잇고, 셰이더는 그 시간의 절반에 바뀝니다. 효과 파일에 `@set u__cut 값`(0~1)이 있으면 그때 바뀝니다(샘플 `pixelsort`, `datamosh`는 1.0: 깨진 채 멈췄다가 끝에서 새 화면과 새 셰이더로 끊김). 걸리는 시간은 대본의 `shader.time`(초, 없으면 효과 파일의 `@time`)입니다. 그림 전환의 값(방향)은 대본의 `shader.iv`(`{효과 이름: {값 이름: 값}}`, 대본 편집기 `FEATURE` 9. 예: `{"datamosh": {"mode": 1}}` 확산, `{"pixelsort": {"dir": 2}}` 회전)이고, 원고에는 `tv=`로 적습니다(그림 전환이면 플러그인이 `tv=`를 그 효과의 값으로 받음. 효과 파일에 없는 값 이름은 대본 편집기가 빼고 적음). `FEATURE` 12부터 방향 말고도 그 효과 파일의 세부 값을 다 고를 수 있고(`u__cut`은 빼고), 색은 `"#rrggbb"` 글자로 들어갑니다(예: `{"blink": {"count": 5, "color": "#ff0000"}}` → `tv={"count": 5, "color": "#ff0000"}`). 그림 전환 시간은 0.1초부터. 원고는 이렇게 됩니다.

```renpy
$ screen_fx.shaders("glitch", "none", transition="pixelsort", duration=1.2, tv={"dir": 3})
scene bg room  # @l:l1
show mina  # @l:l2
with screen_fx.pending_with(dissolve)
```

- 대본 편집기는 상자 첫머리에 이어진 그림 줄(`scene`, `show`, `hide`, 사이의 메모)을 **전환 없이** 적고, 그 뒤에 `with screen_fx.pending_with(원래 전환)`을 적습니다. 원래 전환은 그 줄들의 "나타나는 방식" 가운데 처음 것입니다(없으면 빈 괄호). 첫머리에 그림 줄이 없으면 셰이더 줄 바로 뒤에 적습니다. 이 `with` 줄도 `# @l:` 표시가 없어서 내보낼 때마다 다시 만들어집니다.
- 플러그인: `transition`이 `TRANSITIONS`에 없는 이름이고 `img_fx.EFFECTS`에 있으면, 셰이더는 `"swap"`(자기 모양 없이 시간의 절반에 바꿈, `wait=False`)으로 바꾸고, 그 그림 전환을 `pending_with()`가 돌려주게 둡니다. 셰이더가 그대로라 바꾸지 않았으면(같은 셰이더, 건너뛰기, 되감기, 효과를 끈 플레이어) `pending_with()`는 원래 전환을 돌려줍니다. 효과 폴더에서 그 파일을 뺐으면 `screen_fx.transition` 설정의 전환으로 바뀝니다.
- 화면 셰이더는 `config.layer_transforms`로 렌파이 전환 바깥에 씌워지므로, 그림 전환이 받는 앞뒤 화면에는 셰이더가 없고, 그 위에 앞 셰이더(앞 절반)와 새 셰이더(뒤 절반)가 씌워집니다. 글자를 빼는 층별 모드에서도 같습니다.
- 대본 편집기는 `screen_fx`가 5.6보다 낮거나 게임의 효과 폴더에 그 효과 파일이 없으면 `transition="tv"`로 내보내고 검사 칸에 알립니다. `call` 뒤에 다시 적는 셰이더 줄에서는 그림 전환 대신 `"tv"`를 씁니다.

**상자의 커서, 클릭 대기** (대본 편집기 `FEATURE` 7, 10부터 상자에만, `src/boxUi.ts`, pygaki 플러그인 `custom_ui.scene`): 대본 어딘가에 커서, 클릭 대기를 한 상자라도 정하면 대본 편집기는 **모든 상자의 첫 줄**(셰이더 줄 바로 다음)과 `call` 줄 바로 뒤에 표시 없이 이 줄을 적습니다. 값은 상자 → 게임 처음 값 순서로 값마다 따로 찾습니다(앞 상자 것을 이어받지 않음). 대본 편집기는 `FEATURE` 10부터 이 줄에 `typing_sound`를 적지 않습니다(그래서 상자마다 대사 소리가 게임 처음 값으로 돌아감). 플러그인은 예전 원고를 위해 그대로 받습니다.

```renpy
$ custom_ui.scene(typing_sound="audio/soft.ogg", ctc="gui/ctc/heart", cursor="gui/cursor/hand")
$ custom_ui.scene(typing_sound=None)   # 이 장면은 대사 소리 끔
$ custom_ui.scene(ctc="")               # 이 장면은 클릭 대기 표시 없음 (FEATURE 49)
$ custom_ui.scene()                    # 모두 대본 전체 값 → 게임 처음 값으로
```

**대본 전체의 커서, 클릭 대기** (`FEATURE` 49, 상자 칸 [모든 상자], 대본 `settings.ui` `{ ctc?, cursor? }`): 대본 편집기는 원고 맨 위(캐릭터 정의 다음)에 `define custom_ui.script_ui = {"ctc": "gui/ctc", "cursor": "gui/cursor"}`를 적습니다. init에서 읽히니 게임을 켠 로고 화면부터 걸립니다. 플러그인이 찾는 차례는 장면 값(`custom_ui.scene`) → 대본 전체 값 → 게임 처음 값(`custom_ui.ctc`, `custom_ui.cursor`를 켰을 때)이고, 게임 처음 값을 꺼 두어도 앞의 둘이 있으면 나옵니다(커서는 소프트웨어 커서로. 기본 커서 방식은 게임 처음 값만). 상자 값 `""`(대본 `BoxNode.ui.ctc = ""`)는 그 상자는 없음입니다. 대본 편집기는 연결한 게임의 `custom_ui.rpy`에 `def _script_ui(`가 있을 때만 이 둘을 적고, 없으면 검사 칸에 알립니다.

- `typing_sound`: game 기준 소리 파일, `None`이면 끔, 안 적으면 게임 처음 값. 캐릭터에 정한 `cb_typing_sound`가 먼저입니다.
- `ctc`, `cursor`: 그림이 든 폴더(game 기준). 플러그인은 그 폴더 바로 아래의 그림(`png` `webp` `jpg`)을 이름 차례(1, 2, 10)로 돌립니다. 그림이 없으면 게임 처음 값. `""`이면 그 장면은 없음. 게임 처음 값을 꺼 두어도 나오고(FEATURE 49 플러그인부터. 그 전 판은 게임 처음 값에서 켜 둔 것만 바뀜), 커서는 소프트웨어 커서일 때만 바뀝니다.
- 값은 `store.custom_ui_scene`에 두어 세이브와 되감기에 남습니다. 같은 값이면 아무것도 하지 않습니다.
- **대사 소리와 텍스트 속도는 대사 줄마다** (`FEATURE` 10): 대사·내레이션 줄의 `say.sound`, `say.cps`. 괄호에 `cps=30`(플러그인 연결을 끄면 `what_slow_cps=`), `cb_typing_sound="audio/soft.ogg"`(끔은 `cb_typing_sound=None`)로 적습니다. `cb_typing_sound`는 렌파이 원래 이름이라 렌파이가 그 줄의 캐릭터 콜백에 `typing_sound=`로 넘기고, 플러그인 `custom_ui.typing_callback`이 받습니다(이 줄 → 캐릭터의 `cb_typing_sound` → `custom_ui.scene` → 게임 처음 값). 대사 소리는 연결을 켰을 때만 적습니다. 예전 대본의 상자·label `ui.cps`, `ui.sound`는 대본 편집기가 열 때 그 상자의 대사 줄로 옮깁니다.
- 대본 편집기는 연결한 게임의 `ui_kit/engine/custom_ui.rpy`에 `def scene(`가 있을 때만 이 줄을 적고, 없으면 검사 칸에 알립니다(폴더를 연결하지 않았으면 적음). 이 줄도 받아 적기(3장) 대상이 아니고 내보낼 때마다 다시 만들어집니다.

`renpyLink`를 끈 파일에는 `# @l:`이 없습니다. pygaki 플러그인은 이런 원고에 그림 줄을 저장하지 않고, 연결을 켜고 다시 내보내라고 안내합니다.

## 3. `game/showpy_inbox.json`

pygaki 플러그인이 쓰고, 대본 편집기가 읽은 뒤 비웁니다. 대본 편집기가 읽은 기록만 지우므로 그사이 pygaki 플러그인이 더 적은 기록은 남습니다.

```json
{
  "format": "showpy-inbox",
  "version": 1,
  "ops": [
    { "id": "sp9a8f101", "op": "insert", "code": "show ghost", "box": "n1", "before": "l3" },
    { "id": "sp9a8f102", "op": "insert", "code": "play sound \"audio/knock.wav\"", "box": "n1", "after": "sp9a8f101" },
    { "id": "sp9a8f103", "op": "insert", "code": "scene bg room", "box": "n3", "end": "n3" },
    { "id": "sp9a8f104", "op": "replace", "code": "show mina scared with dissolve", "line": "l4" },
    { "id": "sp9a8f105", "op": "say_pos", "line": "l5", "pos": { "x": 520, "y": 60 } },
    { "id": "sp9a8f106", "op": "say_fx", "line": "l5", "sayFx": { "fx": "ascii", "overlay": "off", "warp": "3", "exclude": ["say"] } },
    { "id": "sp9a8f107", "op": "insert", "code": "$ screen_fx.shaders(\"ascii\", \"vhs_crt\", transition=\"fade\")", "box": "n1", "before": "l6" },
    { "id": "sp9a8f108", "op": "remove", "line": "l7" }
  ]
}
```

| 값 | 뜻 |
|---|---|
| `id` | `insert`면 새 줄의 id (`.rpy`의 `# @l:`과 같음). 이미 있는 id면 다시 넣지 않습니다 |
| `op` | `insert` 줄 넣기, `replace` 줄 바꾸기, `remove` 줄 지우기(pygaki 플러그인 4.22), `say_pos` 대사 위치, `say_fx` 대사 화면 효과, `choice_media` 선택지 뒤 그림 자리·크기·회전(4.15), `choice_order` 선택지 앞뒤(`FEATURE` 44), `screen` HUD 자리·크기, `screen_item` 화면 항목 자리·글·크기, `screen_item_add` 화면 항목 더하기, `screen_item_del` 화면 항목 지우기(12장, 2.0) |
| `code` | 렌파이 명령 한 줄 |
| `box` | 줄이 들어갈 상자. 기준 줄이 사라졌을 때 그 상자의 끝에 넣습니다 |
| `before` `after` `end` | `insert`의 자리. 줄 앞, 줄 뒤, 상자 끝 중 하나 |
| `line` | `replace`, `remove`, `say_pos`, `say_fx`로 바꾸거나 지울 줄의 id |
| `pos` | `say_pos`의 값. `x` `y` `name_x` `name_y`, 대사창 왼쪽 위 기준. 글자 크기 `size` `name_size`(pygaki editor의 휠·S/W). 그림/영상 상자의 `media_x` `media_y`(옮김, 글 가운데 기준) `media_zoom` `media_angle`(pygaki 플러그인), `media_link`(숫자 4개) `media_quad` `media_text_quad`(숫자 8개). 글 상자 없는 글의 `text_zoom` `text_angle`, `text_quad`(숫자 8개, `FEATURE` 39). 이름 칸의 `name_zoom` `name_angle` `name_quad`(`FEATURE` 43). 앞뒤 `layer_z`(정수), `order`(`["name", "media", "what"]` 꼴 목록, `FEATURE` 44). 배율 `media_zoom` `text_zoom` `name_zoom`은 숫자나 `[가로, 세로]`, `media_link`는 숫자 4개나 5개(`FEATURE` 43). `null`이면 지움 |
| `choice` `media` | `choice_media`: 선택지 id(`# @c:`)와 뒤 그림 값 `x` `y`(옮김, 선택지 가운데 기준) `zoom`(숫자나 `[가로, 세로]`, `FEATURE` 43) `angle`, `link`(숫자 4개, 배율이 가로·세로 따로면 5개) `quad` `text_quad`(숫자 8개). `null`이면 지움. 대본 편집기는 선택지 `media`의 같은 이름에 적고, 뒤 그림이 없는 선택지면 버림 |
| `choice` `order` | `choice_order`: 선택지 id(`# @c:`)와 `{ "z": 정수, "layer_z": 정수 }`(`FEATURE` 44). `null`이면 지움. 대본 편집기는 선택지의 같은 이름에 적음 |
| `sayFx` | `say_fx`의 값. 대본 편집기 `LineFx`와 같은 이름: `fx` `transition`(`none`은 바로) `overlay`(`on` `off`) `warp` `cursor` `exclude`(목록). `null`이면 지움 |
| `screen` `item` | `screen`, `screen_item`, `screen_item_add`, `screen_item_del`의 화면 id, 항목 id (대본 편집기 `project.screens`의 id. 더한 항목은 게임이 만든 id) |
| `set` | `screen`: 고친 것만 `anchor`(`tl` `t` `tr` `l` `c` `r` `bl` `b` `br`) `dx` `dy` `w` `h`. `screen_item`: `x` `y` `text`(글, 글 버튼, 놓는 곳만) `w` `h`(막대, 놓는 곳, 음성 빛, 플래그 꼴. 둘을 같이). `screen_item_add`: `kind`(`text` `textbutton` `image` `look`) `x` `y`, 글 종류는 `text`, 그림은 `image`, 꼴은 `flag` `w` `h`. `screen_item_del`은 `set` 없음 |

`say_pos`, `say_fx`를 받으면 그 대사 줄의 괄호에 같은 값을 내보냅니다. 괄호 순서는 대본 편집기 순서로 정리됩니다. 예전 대본 편집기는 이 기록을 모른 채 지우므로 두 프로그램을 같이 올립니다.

`code`는 `show` `scene` `hide` `play` `stop`으로 시작하는 줄과, 셰이더·커서 칸이 넣는 `$ screen_fx.`로 시작하는 줄(pygaki 플러그인 4.22: `shaders`, `set_cursor`. 고른 줄 바로 위의 같은 줄들은 `replace`/`remove`로 바꿈)만 들어옵니다. 대본 편집기(`src/inbox.ts`)는 칸으로 나타낼 수 있으면 칸이 있는 연출 줄로, 아니면 "직접 명령" 줄로 바꿉니다.

| `code` | 대본 편집기 줄 |
|---|---|
| `scene bg hall with fade` | 배경, `image: hall`, `trans: fade` |
| `show mina scared` | 보이기, 캐릭터 `mina`, 표정 `scared` |
| `show ghost with stage.move("inleft", 0.8)` | 보이기, 기타 `ghost`, 전환은 적힌 그대로 |
| `hide ghost` | 숨기기, 기타 `ghost` |
| `play music "audio/hum.wav"` | 음악, `hum.wav` |
| `play music "audio/hum.wav" fadein 2.0 noloop`, `queue music "audio/b.ogg" loop` | 음악, 페이드인 2초·반복 끔 / 이어 틀기·반복 켬 (대본 편집기 `FEATURE` 15) |
| `play music "<from 12.0>audio/hum.wav"` | 음악, 시작 자리 12초 (대본 `from`, `FEATURE` 37. 렌파이 오디오 이름 문법이라 8.5에서도 됨. 반복하면 다시 그 초부터) |
| `$ renpy.music.seek(30.0) if hasattr(renpy.music, "seek") else None` | 음악 자리 옮기기 30초 (대본 `seek`, `FEATURE` 37). 지금 나오는 곡을 다시 틀지 않고 옮김(렌파이 8.6 `renpy.music.seek`). 8.5에는 없어서 아무 일도 안 하게 `hasattr`로 감쌈. `<from>`으로 튼 곡이면 그 시작 자리부터 센 초. 대본 편집기는 `$ renpy.music.seek(초)`만 적힌 줄도 이 줄로 읽음 |
| `stop music fadeout 1.0` | 음악 멈추기 (`stop music`은 페이드아웃 0초, 다른 초는 그 값) |
| `play sound "audio/k.wav"`, `play audio "audio/k.wav"`, `stop sound fadeout 0.5` | 효과음 (audio는 겹쳐 나옴), 효과음 멈추기 (`FEATURE` 15) |
| `show mina smile zorder 10`, `show ghost behind mina` | 보이기, 앞뒤 (`FEATURE` 15, behind는 태그 하나만). pygaki editor 레이어 창 ▲▼·끌어 놓기로 바꾸면 그 그림을 지금 띄운 show 줄을 `zorder 숫자`로 `replace`하고 behind는 지움(렌파이는 zorder 없는 같은 태그 show에서 앞 값을 이어 씀). 대본 편집기는 `replace`를 받아도 줄의 `wait`는 남김 |
| `show mina smile` 다음 줄 `pause` / `pause 2.0` / `$ stage.wait_end(movie="ghost idle")`, `play sound "audio/k.wav"` 다음 줄 `$ stage.wait_end("audio/k.wav", channel="sound")` | 그림·영상·효과음·음악 줄의 [다음으로] (줄 `wait`: `true` 클릭할 때까지 `FEATURE` 41, 숫자 그 초 뒤·`"end"` 다 틀고 나서 `FEATURE` 42. `scene`·`music`도 같음). 다 틀고 나서는 pygaki 플러그인의 `stage.wait_end(file=None, channel=None, movie=None)`: 그 파일이 나오는 채널(`audio`면 `audio 0`, `audio 1` …, 영상은 Movie 채널)이 멈추거나 반복으로 처음에 돌아가면, 또는 클릭하면 넘어감. 3초 안에 안 나오면 바로 넘어감. 대본 편집기는 플러그인 연결이 꺼졌거나 `stage.rpy`에 `def wait_end(`가 없으면 `pause`로 내보냄. 표시 `# @l:`는 그림·소리 줄에, 다음 줄에는 없음. 대본 편집기는 `replace`를 받아도 줄의 `wait`는 남김 |
| `pause`, `pause 1.5`, `with vpunch`, `with hpunch`, `with Fade(0.1, 0.0, 0.5, color="#fff")` | 멈춤, 흔들기 (`FEATURE` 15. 이 줄들은 pygaki 플러그인이 지금 보내지 않지만 대본 편집기는 칸으로 읽음) |
| `show ghost at stage.pos(1, 2)`, `show a as b` | 직접 명령 |

## 4. `ui_kit/stage_layout.rpy`

pygaki editor가 만듭니다. 대본 편집기는 쓰지 않습니다(예전에는 대본 편집기 안 플레이 화면이 그림 자리를 잡을 때 읽었는데, 플레이 화면은 2026-11-12에 없앴습니다).

```renpy
define stage.placed = {
    "ghost": "stage.pos(900, 720)",          # 어디서나 ghost는 여기
    ("n4", "ghost"): "stage.pos(420, 720, zoom=1.2, angle=-8)",  # 상자 n4에서만 여기, 1.2배, 왼쪽으로 8도
}
```

`stage.pos(x, y, zoom=…, angle=…, xzoom=…, yzoom=…)`의 `zoom`(배율, 없으면 1)과 `angle`(시계 방향 도, 없으면 0)은 pygaki editor [이미지/영상] 탭의 A/D·휠, Q/E, 그림 위 분홍 회전 손잡이로, `xzoom`·`yzoom`(가로·세로만 늘이는 배율, `zoom`에 곱함, 없으면 1)은 그림 변 가운데 노란 점으로 정합니다. 그림의 기준점(기본 아래 가운데)이 축입니다. 대본 편집기가 아닌 원고에서는 같은 식이 그 줄의 `at` 절에 적힙니다. 대본 편집기는 이 파일에서 `x`, `y`, `zoom`, `angle`, `xzoom`, `yzoom`을 읽어 카메라 줄 미리보기(그림 하나)에 그 자리·크기·기울임으로 그립니다(쓰지는 않음). pygaki editor는 키와 값을 파이썬 `repr`로 적어서 보통 작은따옴표(`('n4', 'ghost'): 'stage.pos(…)'`)이고, 대본 편집기는 작은따옴표·큰따옴표를 둘 다 읽습니다. 앱 창으로 돌아올 때마다 이 파일을 다시 읽습니다.

정하는 순서: **원고의 `at` → (지금 상자, 태그) → (태그) → 렌파이 기본.** 배경 태그는 옮기지 않습니다.

## 5. 이름 규칙

- 캐릭터 id는 `define 이름 = Character(...)`가 되므로, 연결을 켜면 아래 이름을 막습니다. (`src/util.ts`의 `PLUGIN_NAMES`)
  ```
  ui_kit tmenu cmenu custom_ui say_style stage script_edit ui_editor
  screen_fx vhs_crt ascii retro_term gameboy watermorph hotkeys splash t n1 n2 n3
  ```
  플러그인에 새 store 이름이 생기면 여기와 `PLUGIN_NAMES`를 같이 고칩니다.
- 렌파이 그림 이름은 파일 이름에서 확장자를 빼고 소문자로 바꾼 것입니다. 안쪽 폴더는 이름에 안 들어갑니다.
- `movies/mask_ghost.webm`은 `show ghost`로 씁니다. (앞의 `mask_`는 투명 영상 표시)
- 영상 이름에 렌파이 그림 이름으로 못 쓰는 글자(영문·숫자·`_`·`-`·공백·한글 같은 `\u00a0`~`\ufffd` 글자 밖, 예: `[ ]` `,` `'` 그림 문자와 거기 붙는 안 보이는 글자 `\u200b`~`\u200f`·`\ufe00`~`\ufe0f`)가 있으면 그 글자 덩어리를 `_`로 바꾸고, 단어마다 `_`가 겹치면 하나로, 단어 앞뒤 `_`는 뺍니다: `movies/[bg]_2.webm` → `show bg_2`. 못 쓰는 글자가 없는 이름은 그대로입니다(플러그인 `stage.rpy` `image_safe`, 대본 편집기 `gameFolder.ts` `movieNameOf`. 2026-12-13부터, 그 전에는 원고가 렌파이에서 읽히지 않았음).
- **처음 한 번 + 반복 영상**: 같은 폴더에 `이름_loop.확장자` 영상이 있으면 플러그인(`ui_kit.movie_loop`)이 `Movie(play=이름, loop=이름_loop)`로 만들어 처음엔 원래 영상을 한 번, 그 뒤로 `_loop` 영상을 반복합니다(렌파이 8.6부터. 8.5는 원래 영상만 반복). 무대 영상(`stage`), 대사·선택지 뒤 그림/영상 상자, 타이틀·퀵메뉴 배경 영상에 같이 걸리고, 원고 형식은 바뀌지 않습니다. 한 번만 트는 영상(`stage.movie_once`)은 짝을 보지 않습니다. `_loop` 영상도 그 이름으로 따로 등록됩니다. 대본 편집기는 그림 고르기에 "한 번 → 반복"을 보입니다.
- 대본 편집기는 `label start:`를 내보내지 않고 `config.label_overrides["start"]`를 첫 상자로 정합니다. `script.rpy`는 그대로 둬도 되고, 그 안의 `label start:`는 실행되지 않습니다. 대본에 이름이 `start`인 label을 만들 때만 겹치므로, 그때 대본 편집기가 알려 줍니다.

## 6. 대본 편집기가 읽는 게임 값

대본 편집기는 연결한 game 폴더에서 아래 값을 글자로 찾아 읽습니다(대사 미리보기의 글꼴·색·속도, 그림·소리 목록 등). 게임 코드를 실행하지 않습니다. 대본 편집기 안 플레이 화면은 2026-11-12에 없앴고, 대본은 렌파이로 켜서 봅니다.

| 파일 | 읽는 값 |
|---|---|
| `gui.rpy` | `gui.init` 크기, 글자 크기, 색, 글꼴, 대사창과 이름 자리 |
| `options.rpy`, `ui_kit/custom_ui_config.rpy` | 기본 텍스트 속도 (`custom_ui.text_cps`가 먼저) |
| `gui/textbox.png`, `gui/namebox.png` | 대사창과 이름 배경 |
| `ui_kit/stage_layout.rpy` | 그림 위치 |
| `ui_kit/engine/script_edit.rpy` | `PK_END_MARKS = True`가 있는지 (있으면 줄 끝 표시로 내보냄, 2장) |
| `images/`, `movies/`, `audio/` | 그림, 영상, 소리 |
| game 폴더 바로 아래와 `fonts/`의 `.ttf` `.otf` `.ttc` | 글꼴 (대사 줄 글꼴 칸, `{font=}`, [글꼴] 화면) |

대본 편집기가 게임 파일을 고치는 곳은 원고(`script_flow.rpy`, `pykaki_screens.rpy`)와 개발용 파일 말고는 하나입니다: **[글꼴] 화면의 [기본 글꼴로]**가 `gui.rpy`의 `define gui.text_font`, `gui.name_text_font`, `gui.interface_text_font`, `gui.choice_button_text_font` 줄에서 값만 바꿉니다(줄이 없으면 파일 끝에 더함, 선택지는 `gui.text_font`로 "대사와 같게"도 됨). 처음 바꾸기 전에 프로젝트 폴더의 `ui_kit_backup/gui/gui.날짜-시각.rpy`에 남깁니다. 같은 화면이 `gui.rpy` 끝의 머리말 주석(`## pygaki [글꼴] 탭에서 정한 …`) 아래에 두 가지 줄을 더하고 지웁니다(다른 줄은 그대로):
- **영문·숫자 글꼴(글꼴 묶음)**: `define config.font_name_map["pygaki_text"] = FontGroup().add("영문 글꼴", 0x0020, 0x007e).add("나머지 글꼴", None, None)`을 적고 그 자리 값을 `define gui.text_font = "pygaki_text"`처럼 이름 글자로 바꿉니다(이름은 `pygaki_` + `text` `name` `interface` `choice`). 값이 글자로 남으니 `gui.text_font`를 쓰는 플러그인 설정은 그대로 돌고, 렌파이가 `config.font_name_map`으로 묶음을 찾습니다. 플러그인이 글꼴 파일이 있는지 볼 때(스플래시 검사)는 이 이름을 파일로 보지 않습니다. 대본 편집기는 이 꼴만 알아봅니다.
- **굵은 글꼴**: `define config.font_replacement_map["fonts/a.ttf", True, False] = ("fonts/a-Bold.ttf", False, False)`. `{b}`·굵게일 때 렌파이가 그 파일로 그립니다(경로 글자가 똑같아야 걸림, 묶음 안 글꼴에도).

**글꼴 줄이기**는 `game/fonts` 등의 글꼴 파일을 같은 이름의 작은 파일(쓴 글자만)로 바꿔 씁니다. 원본은 처음 한 번 `ui_kit_backup/fonts/이름.full.확장자`에 남기고 [원본으로 되돌리기]가 다시 씁니다. 글꼴 넣기는 `game/fonts/`에 복사, 빼기는 `game/fonts/` 안의 안 쓰는 글꼴만 `ui_kit_backup/fonts/`로 옮겨 남긴 뒤 지웁니다.

## 7. `game/pykaki_preview.json` (렌파이 실시간 미리보기, 없앰)

대본 편집기 글자 효과 칸의 [렌파이에서 보기] 스위치와 이 파일은 없앴습니다(2026-11-11). 대본 편집기는 이 파일을 쓰지 않고 pygaki 플러그인은 읽지 않습니다. 글자 효과는 대본 편집기의 미리보기로 보고, 게임에서는 자동 내보내기(7-1)로 그 줄에 가서 봅니다.

예전 프로젝트의 `game` 폴더에 이 파일이 남아 있을 수 있습니다. 지워도 되고, 그대로 두어도 배포판과 묶음에서 빠집니다(`editor_preview.rpy`의 `build.classify`, `bundle/make_bundle.py`).

### 7-1. 자동 내보내기와 `game/pykaki_goto.json` 

대본 편집기는 렌파이 연결(`renpyLink`)을 켜고 폴더를 연결했으면, 대본이 바뀌고 자동 저장할 때(0.7초 뒤) `script_flow.rpy`를 다시 씁니다(Ctrl+E와 같은 원고, 바뀐 것이 없거나 검사 오류가 있으면 쓰지 않음). 쓰기 바로 전에 `pykaki_goto.json`을 씁니다. Ctrl+E로 내보낼 때도 같습니다.

```json
{ "format": "pykaki-goto", "version": 1, "file": "game/script_flow.rpy", "line": 12, "time": 1794282904000 }
```

- `line`: 지금 쓰는 줄(`# @l:<줄 id>` 표시 다음의 첫 문장)의 원고 줄 번호. 쓰는 줄이 없으면 고른 상자의 첫 줄. 툴바 [게임 줄 따라가기]를 끄면(`localStorage["pykaki-follow-line"] = "off"`) `null`
- pygaki 플러그인(개발 모드)은 0.25초마다 `script_flow.rpy`의 고친 시각과 크기를 보고, 같은 값을 두 번 보면 다시 불러옵니다(`renpy.reload_script`, Shift+R과 같음). 첫 줄에 "pygaki가 만든 파일이에요"(예전 판은 "PyKaki가 만든 파일이에요")가 없으면 다시 불러오지 않습니다. pygaki editor에 저장 안 한 값이 있으면 다시 불러오지 않고 알립니다. 다만 커서·클릭 대기 표시(`custom_ui`)와 UI 글(`ui_text`) 탭의 값은 줄과 상관없어서 막지 않고, 다시 불러오기 전에 `renpy.session`에 맡겼다가 되살립니다(`editor_preview.rpy` `CARRY_TABS`. 대본 편집기 [GUI 편집]에서 고친 값도 여기로 들어옴)
- 번역 파일(`game/tl/<지금 언어>/**/*.rpy`)이 게임이 읽은 뒤 바뀌어도(2026-12, 대본 편집기 [번역] 탭의 번역 표·표 받기) 1초마다 보고 같은 값을 두 번 보면 보던 줄 그대로 다시 불러옵니다(`editor_preview.rpy` `tl_poll`). 원본 언어로 보는 중이면 보지 않고, 다른 언어 파일만 바뀌었으면 그 언어로 바꿀 때(`game_lang` 명령) 다시 불러옵니다. 저장 안 한 편집기 값이 있으면 알리기만 합니다
- 화면 원고 `pykaki_screens.rpy`만 바뀌어도(대본 편집기가 화면만 고쳐 내보낼 때) 같은 방법으로 다시 불러옵니다(pygaki 2.0. 첫 줄 근처에 "pygaki가 만든 화면이에요"가 있을 때만, 보던 줄로 되돌아감)
- 다시 불러오기 전에 `line`을 `renpy.session`에 두고, 다시 불러온 뒤 그 줄로 옮깁니다(앱 원고 칸의 줄 누르기와 같은 `goto_line`: 지나온 줄이면 되감기, 아니면 warp). 원고보다 5초 넘게 먼저 쓴 파일은 지난번 것이라 쓰지 않습니다
- `line`이 `null`이면 게임은 있던 자리에 남습니다. 렌파이는 warp로 들어간 게임을 다시 불러오면 타이틀로 가 버리므로, 그때는 보던 줄의 `# @l:` 표시를 새 원고에서 찾아 그 줄로 되돌립니다(다시 불러온 뒤 10초 안에 타이틀에 닿으면)
- 배포판에서 빠집니다
- **원고 덮어쓰기 막기**: 대본 편집기는 창을 열고 처음 `script_flow.rpy`를 쓰기 전에 있던 원고의 `# @node:<상자 id>` 표시를 봅니다. 표시가 둘 이상이고 그 절반 넘게가 지금 대본에 없는 상자면 다른 대본으로 만든 원고로 보고, 자동 내보내기는 쓰지 않고 알리며 Ctrl+E는 물어봅니다. 처음 덮어쓰기 전의 원고는 `game/script_flow.rpy.bak`으로 남깁니다(렌파이는 읽지 않고 배포판에서 빠짐)

## 8. 등장 효과 셰이더 (`text_effects.glsl`)

등장 효과의 셰이더 코드는 `showpy/game/ui_kit/engine/text_effects.glsl` 하나에 있습니다. 대본 편집기는 사본 없이 이 파일을 바로 가져다 빌드합니다(`pykaki/src/fx/textShaders.ts`의 `?raw` 가져오기).

| 누가 | 어떻게 쓰나 |
|---|---|
| pygaki 플러그인 `engine/text_effects.rpy` | init에서 읽어 효과마다 `renpy.register_textshader`로 등록. 편집기 대사 탭의 효과 버튼 이름도 여기서 |
| 대본 편집기 `src/fx/textShaders.ts`, `src/fx/FxCanvas.tsx` | 같은 코드를 렌파이가 셰이더 조각을 합치는 방식대로 합쳐 WebGL로 미리보기를 그림. 효과 목록, 한글 이름, 글자/초 기본값(`@cps`)도 여기서 |

**렌파이 8.6 값** (세션 130): 계속 움직이는 효과는 시간으로 `u_text_time`(글이 보인 뒤 초, 렌파이 8.6)을 씁니다. 대본 편집기 미리보기는 그 값을 넣고, 플러그인은 렌파이 8.5 이하에서 등록할 때 `u_text_time`을 `u_time`으로 바꿉니다(`_tfx_text_time`). 렌파이 효과 `jitter`의 `u__duration`·`u__individual`(8.6)은 8.5에서 "Unknown uniform"으로 멈추므로 플러그인이 8.5에서 빼고 풀이합니다(`parse_textshader`를 감싼 곳, 대사 괄호·`{shader=}` 태그·`Text(textshader=)` 모두). 대본 편집기는 이 값 칸에 "8.6" 표시(`stage.ts` `R86_KNOBS`, 플러그인 `_JITTER_86`과 같게).

**한 번에 (`cps=0`)**: 대사 괄호의 `cps=0`은 글을 한 번에 다 보입니다. 렌파이는 이때 `u_text_slow_duration`을 0으로 줘서 `@cps` 효과가 바로 끝 모습이 되므로, 플러그인은 그 값을 쓰는 `@cps` 효과마다 "한 번에" 판 `이름_atonce`를 더 등록합니다(`_tfx_register_once`: `u_text_slow_duration` → `1.0 / u__oncecps`, `u__oncecps` 기본 30, 기다릴 시간은 `@slow` 값 ÷ `u__oncecps` 초를 `extra_slow_time`으로). `say_style`은 줄의 `cps`가 0이면 효과 값의 이름을 그 판으로 바꿉니다(`tfx_at_once`, 판이 없는 효과와 렌파이 효과는 그대로). 대본 편집기 미리보기도 같은 규칙입니다(`textShaders.ts` `parseTextShader(…, once)`). 대본 형식은 그대로(`say.cps` 0)라 `FEATURE`는 안 올렸습니다.

적는 법은 파일 맨 위에 있습니다. `@effect 이름 한글이름`, `@cps`, `@slow 식`, `@slowtime 식`(초), `@redraw`, `@outline`, `@set u__이름 값`, `@variables`, `@vertex_N`, `@fragment_N`, `@part`/`@use`, `RAND(n)`. 두 프로그램의 읽는 코드(pygaki 플러그인 `tfx_parse`, 대본 편집기 `parseShaders`)는 같은 규칙이라 표시를 새로 만들면 둘 다 고칩니다.

### 8-1. 효과 폴더 (`ui_kit/effects/*.glsl`)

기본 효과는 위의 한 파일에 그대로 두고, 더하는 효과는 `showpy/game/ui_kit/effects/`(게임에서는 `game/ui_kit/effects/`)에 파일 하나씩 둡니다. 같은 형식이고 기본 파일의 `@part`를 `@use`로 씁니다.

| 누가 | 어떻게 읽나 |
|---|---|
| pygaki 플러그인 `engine/text_effects.rpy` | 기본 파일 다음에 폴더의 `.glsl`을 이름 순서로. 틀린 파일은 건너뛰고 `say_style.TFX_ERRORS`에 이유 |
| pygaki 플러그인 `engine/image_effects.rpy` | 그 가운데 `@transition`을 장면 전환으로 등록. 원고에는 `with img_fx.use("이름"[, 초][, 값=…])` |
| 대본 편집기 `src/fx/textShaders.ts` | 플러그인(`ui_kit`)이 있는 게임 폴더를 연결했으면 그 폴더의 파일만 읽음(`scanFolder` → `setFolderEffects`. 게임에서 뺀 샘플은 앱 목록에서도 빠짐). 연결하지 않았으면 빌드할 때 가져온 저장소의 샘플(`import.meta.glob`)을 씀. 못 읽은 파일은 알림 |
| 대본 편집기 `src/effectsLib.ts` | 효과 파일을 넣고 뺌. 넣기 전에 위와 같은 규칙으로 검사해서 틀리면 쓰지 않음. 뺀 파일은 프로젝트 폴더의 `ui_kit_backup/effects/`에 남김(같은 이름이 있으면 `이름.날짜-시각.glsl`. 웹에서 game 폴더를 바로 골랐으면 `game/ui_kit_backup/effects/`) |

새 표시: `@transition 이름 한글이름`, `@time 초`, `@fragment`(전환의 색 코드. `l__t`, `l__sec`(시작한 뒤 초), `l__uv`, `l__size`, `l__old`, `l__new`를 씀. 다른 자리의 색은 `texture2D(tex0, 자리)` 앞 그림, `texture2D(tex1, 자리)` 새 그림), `@param u__이름 최소 최대 한글이름`(막대), `@redraw always`(계속 도는 그림 효과, 예: `boil` 울렁거림. 글 상자 그림 효과 `media_fx`로 쓰면 `l__t`가 1이 된 뒤에도 `l__sec`을 늘리며 그 대사가 있는 동안 계속 그림. 대본 편집기는 이런 효과를 `media_fx` 고르기 창에만 내고(" · 계속") 나타나는 방식(`scene`·`show`) 목록에서는 뺌. 원고에 적으면 전환 시간 동안만 돎). 글자 효과(`@effect`)는 대본 편집기 고르기 창에서 새 표시 없이 이미 있는 표시로 [등장]·[지속] 칸을 나눔: `@redraw always`·`@redraw u__값`은 [지속] "계속", `u__keep` 값이 있으면 [지속] "남음"(`textShaders.ts` `textHold`). 두 프로그램의 읽는 규칙(이름은 `[a-z][a-z0-9_]*`, 이미 있는 이름은 못 씀, 코드가 없으면 틀린 파일)은 같아야 합니다.

### 8-2. 끈 효과 (`ui_kit/effects/effects_off.txt`)

효과를 지우지 않고 고르는 목록에서만 감추는 파일입니다. 효과 폴더 안에 있고, 없으면 모두 켠 것입니다.

```
# 끈 효과. 한 줄에 이름 하나
sweep
bands
```

- 한 줄에 효과 이름 하나. `#`부터 줄 끝까지는 설명, 빈 줄은 건너뜀. UTF-8(맨 앞 BOM은 무시)
- 글자 효과(`@effect`, 기본 효과와 렌파이 효과 `dissolve` 등 포함)와 그림 효과(`@transition`) 이름을 한 파일에 같이 적음. 모르는 이름은 그냥 둠(파일을 다시 넣으면 꺼진 채로 돌아옴)
- **등록은 다 합니다.** 끈 효과도 셰이더는 그대로 있어서 이미 쓴 대사, 타이틀, `img_fx.use("이름")`은 그대로 돎. 고르는 목록에서만 빠지고, 지금 그 효과를 쓰는 곳에서는 이름이 그대로 보임
- pygaki 플러그인: `say_style.TFX_OFF`(`text_effects.rpy`), 목록은 `say_style.tfx_listed`, `tmenu.effect_names`, `img_fx.listed`. 게임을 껐다 켜거나 Shift+R로 다시 읽음
- 대본 편집기: `scanFolder` 때 읽어 `EFFECTS`, `TRANSITIONS`(고르는 목록)에서 뺌. 그 효과를 쓴 줄의 칸에는 이름이 그대로 보이고 내보내기도 그대로. 켜고 끌 때(`effectsLib.ts` `setEffectOn`) 이 파일을 고쳐 씀: 그 이름의 줄만 더하거나 빼고, 설명 줄과 다른 이름은 그대로 둠

### 8-3. 효과 모음 (없앰)

예전에는 `showpy/effects_library/`의 효과를 앱의 [넣기]로 게임에 복사했지만, 2026-11-14에 없앴습니다(그 셋 `slide`, `mosaic`, `blinds`는 효과 폴더 샘플로 옮김). 앱 [효과] 화면은 숨김·숨김 해제(`effects_off.txt`, 8-2)만 하고 파일을 넣거나 빼지 않습니다. `effectsLib.ts`의 넣기·빼기 함수는 남아 있지만 화면에서 부르지 않습니다(smoke 시험만 씀).

**없는 효과 이름** (2026-11-14): 효과 파일이나 셰이더 엔진을 지운 게임에서도 멈추지 않습니다. 글자 효과는 `typewriter`(pygaki 플러그인이 렌파이 `renpy.text.shader.parse_textshader`를 감쌈), 그림 전환 `img_fx.use`는 `Dissolve(시간)`, 화면 셰이더 이름은 `screen_fx.alias()`에서 `"none"`으로 바뀌고 지운 셰이더의 이름공간 함수(`set`, `preset`, `Toggle` …)는 아무 일도 안 합니다(`screen_fx.SHIPPED`). 개발 모드에서는 이름마다 한 번 `renpy.notify`.

대본에는 글자 효과가 이름 그대로(`say.effect`), 그림 전환이 `trans` 칸에 `img_fx.use("이름")`로 들어갑니다. pygaki 플러그인 연결이 꺼진 대본은 그림 전환을 `dissolve`로 내보냅니다. 적는 법 전체는 `showpy/game/ui_kit/effects/README.md`.

렌파이에 들어 있는 효과(`dissolve` 등 7개)는 렌파이가 등록하므로 pygaki 플러그인 파일에 없고, 대본 편집기가 미리보기용으로 `src/fx/renpy_textshaders.glsl`에 같은 형식으로 옮겨 둡니다.

## 9. 실시간 연결 (`game/showpy_live.json`, pygaki 플러그인 4.15, 커서/대사 소리 4.16, 패널 통째로 4.17)

pygaki 데스크톱 앱의 [GUI 편집] 화면이 게임 안 편집기를 바깥에서 조종하는 연결입니다. 게임 창은 그대로 두고, 패널(숫자, 목록, 대본)만 앱에서 봅니다. 게임 화면에는 끌어서 옮기는 표시만 남습니다. 웹 버전 대본 편집기에는 없습니다.

**찾기**: 게임이 개발 모드(`config.developer`)로 켜지면 pygaki 플러그인 `editor/editor_live.rpy`가 `127.0.0.1`의 빈 포트를 열고 이 파일을 씁니다. 게임을 끄면 지웁니다. 배포판에는 넣지 않습니다.

```json
{ "version": 1, "port": 51234, "token": "9f2c...", "pid": 1234, "showpy": "3.14" }
```

앱(`pykaki/app/main.cjs`)은 `game` 폴더를 지켜보다가 이 파일이 생기거나 바뀌면 그 포트로 붙습니다. 끊기면 3초마다 다시 해 봅니다. 게임을 Shift+R로 다시 불러오면 포트가 바뀌어 파일이 다시 써지므로 앱이 따라옵니다. 다시 불러오기 직전에 게임이 `reloading`을 보내면, 앱은 다시 붙을 때까지 "게임 수정 중"으로 보여 줍니다. 그 사이 `pid`의 프로세스가 없어지거나 2분이 지나면 그냥 끊김으로 봅니다.

**주고받기**: TCP, 한 줄에 JSON 하나(UTF-8, 줄 끝 `\n`). 앱이 처음 보내는 줄은 `{"hello": "<token>", "client": "pykaki"}`이고, 토큰이 틀리면 게임이 끊습니다. 붙는 앱은 하나뿐이라 새로 붙으면 앞의 연결을 끊습니다.

게임 → 앱 (`type`):

| type | 언제 | 내용 |
|---|---|---|
| `state` | 붙자마자, 그 뒤 바뀔 때마다 (0.1초마다 비교, 같으면 안 보냄) | 아래 |
| `files` | 붙자마자 한 번, 앱이 `files`를 보낼 때 (3.15) | `{"type": "files", "audio": ["audio/type.ogg"], "images": ["gui/ctc/ctc1.png",...], "movies": ["movies/title.webm"]}` 게임 폴더 기준(`movies`는 3.19부터). 렌파이 `list_files`라 `.rpa` 안 파일도 들어감 |
| `error` | 명령 처리가 실패했을 때 | `{"type": "error", "text": "..."}` |
| `reloading` | 원고를 다시 읽기 직전(Shift+R, 자동 다시 읽기. 렌파이 `renpy.session["_reload"]`), 연결을 닫기 바로 전 | `{"type": "reloading"}`. 앱은 다시 붙을 때까지 연결 단추를 "◐ 게임 수정 중"으로 |
| `bands` | 게임 창에서 F8로 경계선을 켜거나 껐을 때 | `{"type": "bands", "on": true}`. 앱은 환경 설정 `gameBands`를 이 값으로 바꾸고 다시 보내지 않음 |
| `panel` | 게임 창에서 F9로 pygaki editor 패널 모양을 바꿨을 때 | `{"type": "panel", "mode": "full", "hide": false}`. `mode`는 `compact`(축약형) / `full`(대형) / `hidden`(숨김), `hide`는 `mode == "hidden"`(예전 앱용, pygaki v1.9). 앱은 이 값을 기억했다가(`localStorage` `pygaki-game-panel`, 예전 값 `show`/`hide`도 읽음) 다음에 붙을 때 `panel` 명령으로 보냄. 앱의 F9(단축키 `gamePanel`)도 같은 차례로 돎 |
| `open` | 게임 창 패널의 [pygaki 앱에서 고르기]를 눌렀을 때 (pygaki v1.9) | `{"type": "open", "tab": "stage", "field": "transition"}` (`tab`은 pygaki editor의 탭 id, `field`는 누른 칸 id로 없을 수 있음: `text_effect` 타이틀·ESC 메뉴 항목의 글자 효과, `img_fx` 그림 효과, `transition` 그림 전환). 앱은 창을 앞으로 가져오고 [GUI 편집]의 그 칸을 엶(`watermorph`는 `title_fx` 칸). `field`가 있으면 그 칸의 줄로 내려가 잠깐 강조함: 앱 자체 칸은 그 칸, 옮겨 그린 패널(`panel`)은 `f`가 같은 글이 있는 줄. 앱이 붙어 있지 않으면 게임이 `<렌파이 SDK>/pygaki/app/pygaki.exe --project <게임 폴더> --tab <탭 id> [--field <칸 id>]`로 앱을 켬. 앱은 게임과 붙으면 게임에도 그 탭을 열고, 붙은 뒤 5초 안에 그 칸이 안 오면 그만둠. 앱이 이미 켜져 있으면 그 창이 받아서 같은 일을 함. 예전 앱은 `field`를 모르고 탭만 엶 |

```json
{
  "type": "state",
  "where": { "file": "game/script_flow.rpy", "line": 18, "screens": ["say", "quick_menu"], "main_menu": false, "menu": false },
  "editor": { "open": true, "tab": "title", "hide_panel": true, "view": "hidden", "bands": true, "message": "", "pending": 1,
              "tabs": [ { "id": "title", "label": "타이틀 메뉴", "ok": true, "why": "" } ],
              "info": [ "타이틀 메뉴  항목 1/5..." ] },
  "title": { "ok": true, "menu": "title", "sel": 0, "mode": "base", "scope": "item",
             "items": [ { "id": "start", "text": "시작하기", "x": 77, "y": 302, "anchor": [0.06, 0.42],
                          "rotate": -4, "skew": 0, "zoom": 1, "size": 36, "font": "...", "color": "#...",
                          "hover": { "offset": [10, 0], "rotate": -4, "skew": 0, "zoom": 1.15, "size": 36, "font": "...", "color": "#..." },
                          "edited": true } ] },
  "custom_ui": { "ok": true, "why": "", "cps": 30, "fps": 24, "max_frames": 12, "screen": [1280, 720], "playing": false,
                 "values": { "text_cps": null, "typing_sound": "audio/type.ogg", "typing_volume": 1.0,
                             "ctc": true, "ctc_frames": ["gui/ctc/ctc1.png"], "ctc_hold": 2, "ctc_offset": [0, 0],
                             "cursor": false, "cursor_frames": [], "cursor_hold": 2, "cursor_mode": "software", "cursor_hotspot": [0, 0],
                             "quick_menu": true },
                 "edited": ["typing_sound"], "reload_keys": ["cursor", "cursor_frames", "cursor_mode", "cursor_hotspot", "ctc"] }
}
```

- `where.file`은 프로젝트 폴더 기준 경로입니다(렌파이 `get_filename_line`). 앱이 그 파일을 읽어 `line` 앞뒤 줄을 보여줍니다.
- `custom_ui`(3.15)는 편집기 "커서/대사 소리" 탭입니다. `values`는 편집 중인 값 → `custom_ui_layout.rpy` → 설정 파일 순서로 지금 쓰는 값이고, 이름은 `custom_ui.EDIT_KEYS`와 같습니다. `cps`는 `text_cps`가 `null`일 때 환경설정의 지금 값. `edited`는 저장 안 한 값 이름, `reload_keys`는 저장한 뒤 게임을 다시 불러와야 적용되는 값(저장할 때 게임이 저절로 다시 불러옴). 플러그인이 없으면 `null`, 꺼져 있으면 `{"ok": false, "why": "..."}`. 3.14 게임은 이 값이 없습니다. `ctc_offset`(v2.0-beta9 플러그인부터, 예전 판은 없음)은 클릭 대기 표시를 옮길 [x, y] 픽셀(오른쪽·아래가 +, -200~200)로, 저장하기 전에도 게임 대사창에 바로 보입니다. `screen`은 게임 화면 크기 [가로, 세로]로, 앱이 커서·클릭 대기 미리보기를 게임과 같은 비율로 그릴 때 씁니다(없는 예전 판이면 1280×720으로 봄).
- `custom_ui.cursor_lines`(3.21)는 커서와 셰이더 '여기에서부터': `choices`([자리, 이름] `effect` 1번·2번 다 받음 / `overlay` 2번만 / `top` 안 받음), `now`(칸에 보일 자리), `picked`, `file`, `line`(고른 줄), `follow`, `here`([파일, 줄] 게임의 지금 줄), `rows`(고른 줄 주변 `{line, text, sel, here, dirty}`), `have`(고른 줄 위에 이미 있는 커서 줄), `pending`, `changes`(이 파일에서 커서가 바뀌는 줄 `{line, target, label, kind, pending}`). 셰이더 칸과 같은 줄 고르기를 씁니다.
- `panel`(3.16)은 게임 안 편집기 패널을 통째로 옮긴 것입니다. 편집기가 열려 있으면 있고, 아니면 `null`. pygaki 플러그인 전에는 게임 안 패널이 숨어 있을 때(`panel` 명령 `hide: true`)만 있었습니다. 4.20부터는 게임 창 패널을 보이게 해도(`hide: false`) 게임 창에는 짧은 판(탭 줄에서 값만 고르는 탭을 빼고, 자리 줄과 조작 안내만)이 나오고 값 칸은 이 `panel`로 앱에 계속 옵니다. 고르기 창도 연결된 동안은 늘 앱에서 엽니다. 게임 패널에서 고르기 창을 열면(`popup_kind`가 생기면) 앱은 [GUI 편집]의 그 탭 칸으로 가고 창을 앞으로 가져오며, 게임 패널에는 "고르기 창은 pygaki 앱에 열었습니다" 안내가 나옵니다(그동안 게임 화면 입력은 막히고 Esc로 닫음). 게임이 패널(`ui_editor_panel_body`)과 고르기 창(글꼴, 색, 그림/영상, 프레임 그림)을 화면 밖에 그려 두고(`ui_editor_live_mirror` 스크린) 그 위젯을 나무 모양으로 보냅니다.
  ```json
  "panel": { "tab": "screen_fx", "popup_kind": null, "popup": null,
             "body": { "k": "v", "c": [ { "k": "t", "t": "효과:" },
                                        { "k": "h", "c": [ { "k": "b", "id": "p.0.5.0.2", "t": "ASCII", "on": false, "ok": true } ] },
                                        { "k": "bar", "id": "p.0.5.5.1", "r": 1.0, "v": 0.5, "s": 0.01 } ] } }
  ```
  | k | 뜻 | 값 |
  |---|---|---|
  | `v`, `h`, `g` | 세로, 가로(줄바꿈), 격자 | `c` 안의 것들 |
  | `sp` | 가로 줄의 빈 칸 (세모 없는 줄의 왼쪽 자리 등, pygaki 플러그인 4.11) | `w` 너비(게임 픽셀). 4픽셀 아래는 안 보냄, 세로 묶음 안의 것은 뺌 |
  | `t` | 글 | `t`, 회색이 아닌 글자색이면 `c`. 칸 이름 글(`글자 효과:`, `효과:`, `전환:`)이면 `f`에 칸 id(`open`의 `field`와 같은 값, pygaki v1.9). 게임 쪽 글에 고정 폭(글의 `min_width`·`xsize`, 또는 글 하나만 든 `fixed`의 `xsize`. 줄 이름 칸)이 있으면 `mw`(게임 픽셀). 앱도 그 폭을 둬서 줄마다 막대·버튼이 같은 자리에서 시작(pygaki v2.0-beta2. 예전 앱은 무시) |
  | `b` | 버튼 | `id`, `t`(글), `on`(고른 상태), `ok`(누를 수 있음), 안에 그림/색이 있으면 `c`, 앱 [📂] 버튼이면 `pick`(`"media"`: 앱이 탐색기로 그림·영상을 골라 game 기준 경로를 `panel.do`의 `value`로 보냄. 게임 밖 파일은 앱이 game/images·movies로 복사. 앱에 보내는 패널에만 있음, 2026-12 스플래시 바탕·로고) |
  | `bar` | 막대 | `id`, `r`(범위, 0부터), `v`(지금 값), `s`(간격) |
  | `in` | 입력칸 | `id`, `t`(지금 글), `w`(1이면 넓은 글 칸: 게임 쪽 `xmaximum`이 300 이상. 앱은 패널 폭 가득, 다섯 줄 이상 칸으로 그림. 앱 칸에서는 `t`의 `\n`을 진짜 줄로 보이고 Enter 줄바꿈·Ctrl+Enter 끝내기, 보낼 때 다시 `\n` 두 글자로. 글꼴 버블(글자 모양 태그만)도 붙음) |
  | `img` | 그림 | `p`(game 기준 경로) |
  | `col` | 색 견본 | `v`(#rrggbbaa) |

  어느 것이든 `i`(게임 픽셀)가 있으면 그만큼 안쪽으로 들여 그립니다(frame·window의 왼쪽 여백, 세부 속성 묶음. pygaki 플러그인 4.11). 예전 대본 편집기는 `sp`를 모르는 줄로 보고 그리지 않습니다.

  `id`는 위젯 자리 번호라 화면이 바뀌면 다른 것을 가리킬 수 있습니다. 버튼은 `t`를 같이 보내서 글이 다르면 게임이 누르지 않습니다. 창 바탕, 세로 스크롤바, 거의 투명한 색, 무지개 띠 같은 꾸밈은 보내지 않습니다.
- `title`은 `tmenu`가 없거나 꺼져 있으면 `null`입니다. `menu`는 지금 보이는 메뉴(`"title"` 타이틀 / `"pause"` ESC 메뉴), `x`, `y`는 화면 픽셀입니다.
  - 3.19부터: `items`의 메뉴 항목 뒤에 제목, 부제가 `"kind": "label"`, `"name": "제목"`으로 붙습니다(`sel` 번호도 이어짐). 항목마다 `"kind": "item"`, `"effect"`(글자 효과 이름 또는 `null`). `title`에 `"background"`(이 메뉴의 배경 그림/영상 경로, 없으면 `null` = 타이틀 검은 화면 / ESC 메뉴 투명), `"effects"`(고를 수 있는 글자 효과 `[[이름, 표시],...]`, 첫째는 `[null, "없음"]`).
  ```json
  "flow": { "open": true, "file": "game/script.rpy", "range": [5, 9], "sel": 15, "here": 10,
            "points": [ ["game/script.rpy", 16] ],
            "rows": [ { "l": 12, "k": "fx", "d": 0, "g": [0], "t": "셰이더: 1번 아스키 + 2번 기본 (설정대로)", "c": "#ff8fbf",
                        "a": "#4fc3f7", "b": null, "s": "1번 아스키 + 2번 기본", "p": ["game/script.rpy", 13], "i": false } ] }
  ```
  행(`rows`)은 원고 줄 순서이고 가지(선택지, `if`)는 그 블록이 이어서 나옵니다. `l` 원고 줄, `k` 종류(`label`, `branch` 선택지/조건 머리, `say`, `stmt`, `fx` 셰이더 줄, `jump`(return 포함), `call`, `show`(scene/show/hide/with), `menu`(menu/if/while)), `d` 깊이, `g` 이 행을 지나는 세로선 깊이, `t` 보일 글, `c` 글자색(어두운 바탕용), `a`/`b` 그 줄에 덮인 1번/2번 셰이더 색(없으면 `null`), `s` 두 자리 이름, `p` 전환 점이면 그 대상 [파일, 줄](전환을 바꾸면 이 줄 위의 셰이더 줄이 바뀜), `i` 고를 수 있는 줄. `range`는 고른 구간(행 번호), `sel` 고른 줄, `here` 게임의 지금 줄, `points` 고른 전환 점. [이 구간에 적용], 되돌리는 곳, 전환 고르기는 `panel`의 버튼입니다.
- `splash`는 스플래시 페이지 목록입니다. `{"pages": [{"id": "logo", "title": "…", "new": false}], "cur": "logo"}`. 차례는 편집기의 페이지 차례, `new`는 `splash_config.rpy`에 없고 편집기에서 만든 페이지, `cur`는 편집기에서 고른 페이지. 스플래시가 없거나 예전 판이면 `null`(또는 없음). 앱은 GUI 편집 왼쪽 "스플래시" 카드에 페이지마다 항목을 보여 줍니다(`logo` 로고, `warning` 경고, `controls` 조작 안내 화면, 나머지는 제목). pygaki 플러그인 페이지에 `"keys": true`가 붙으면 조작 안내 화면(표가 있는 첫 페이지)이고, 게임 편집기에 `hotkeys` 탭("단축키 수정")이 있으면 앱은 그 항목 바로 아래에 [단축키 수정]을 둡니다. 그 페이지의 표가 `"keys": "hotkeys"`면 단축키 수정 표에서 `"keys_show"`(기능 id 목록)에 든 기능을 보여 줍니다(플러그인 안의 일이라 앱은 몰라도 됨).
- `editor.bands`는 경계선이 켜져 있는지입니다(이름은 처음 "여백 띠" 그대로). 게임 안 편집기가 열려 있는 동안, 창이 게임 화면보다 커서 둘레에 검은 띠가 남으면 게임 화면 가장자리 안쪽에 붉은 선을 긋습니다(렌파이는 게임 화면 밖에 그리지 못해서 띠는 칠하지 않음). 게임의 `persistent._pygaki_bands`에 기억하고 처음은 켬. 예전 판은 이 값이 없습니다.
- `menus`(2026-12)는 메뉴 사본(15장)과 같은 꼴에 저장 안 한 편집까지 넣은 것입니다. 예전 판은 없습니다.
- `game_lang`(2026-12)은 `{"cur": "english", "known": ["english"]}`: 지금 게임 언어(`null` = 원본 언어)와 game/tl에 있는 언어(`renpy.known_languages()`). 예전 판은 없고, 앱은 그때 [게임에서 이 언어로 보기]를 막습니다.
- `editor.pending`은 저장할 것의 수입니다. 3.19부터 원고에 넣을 줄(화면 효과 "여기에서부터 적용" 등)도 셉니다.

앱 → 게임 (`cmd`):

| cmd | 값 | 하는 일 |
|---|---|---|
| `editor` | `open`(참/거짓), `tab`(선택), `line` `file`(선택) | 편집기 열기/닫기. 열 때 그 탭으로. `tab`이 `stage`이고 `line`(원고 줄 번호)이 있으면 게임이 `file`(이름만 맞춤, 없으면 `script_flow.rpy`)에 있을 때 그 줄(아니면 그 뒤 가장 가까운 show/scene 줄)을 고름. 게임이 다시 시작해도(warp) 열 때 다시 고름. 예전 판은 `line`을 모르고 그냥 엶 |
| `tab` | `id` | 탭 바꾸기 (그 화면에서 쓸 수 있을 때) |
| `panel` | `mode`(`compact`/`full`/`hidden`), 예전 `hide`(참/거짓) | 게임 창 pygaki editor 패널 모양 (pygaki v1.9). 축약형은 자리 줄과 조작 안내만(값만 고르는 탭은 탭 줄에서 뺌), 대형은 패널 전부, 숨김은 구석 한 줄(끌기와 단축키는 그대로). `mode`가 없으면 `hide: true`는 숨김, `false`는 (숨김이었으면) 축약형. 게임 창의 F9(편집 화면 키): 꺼져 있으면 축약형으로 켜고, 켜져 있으면 축약형 → 대형 → 숨김. 끄기는 Esc |
| `lang` | `lang`(`ko`/`ja`/`en`) | pygaki editor(게임 안 편집 화면) 글의 언어 (pygaki v1.9). 앱은 붙을 때마다, 그리고 앱 언어를 바꿀 때 보냄. 게임은 `persistent._pygaki_app_lang`에 기억하고, 받은 적이 없으면 PC 언어(`renpy.translation.detect_user_locale`: 일본어, 영어, 그 밖은 한국어). 예전 판 게임은 모르는 명령이라 무시 |
| `game_lang` | `code`(game/tl 안 언어 이름, `null` = 원본 언어) | 게임 언어 바꾸기(2026-12, 앱 [번역] 탭 [▶ 게임에서 이 언어로 보기]). `renpy.change_language`로 바꾸고(플레이어 설정에 남음), 그 언어의 번역 파일이 게임이 읽은 뒤 바뀌었으면 보던 줄 그대로 다시 불러옴(7-1). 편집 화면 언어 `lang`과 다른 것. 예전 판 게임은 모르는 명령이라 무시 |
| `bands` | `on`(참/거짓) | 경계선 켜기/끄기. 앱은 붙을 때마다, 그리고 환경 설정 [게임 화면 가장자리에 붉은 경계선]이나 단축키(기본 F8 `gameBands`)로 바꿀 때 보냄. 예전 판 게임은 모르는 명령이라 무시 |
| `goto` | `where`: `"pause"`, `"title"`, `"start"`, `"line"` (+ `file`: `"game/…rpy"`, `line`: 줄 번호) | ESC 메뉴 열기 / 타이틀로 가기(진행 중인 게임은 끝남) / 타이틀에서 게임 시작(3.16) / 원고의 그 줄로(3.20): 이번에 지나온 줄이면 되감기, 아니면 렌파이 warp(게임을 다시 시작해서 그 줄까지 scene/show만 따라 함, 변수는 빠질 수 있음). 빈 줄, 주석 줄은 그 뒤 첫 문장, 아니면 그 줄이나 그 앞 문장 |
| `panel.do` | `id`, 버튼은 `t`, 막대와 입력칸은 `value`, 입력칸은 `enter`(참이면 Enter까지), `pick` 버튼은 `value`(game 기준 경로, 게임은 파일 목록을 다시 읽고 넣음) | `panel`의 그 자리 위젯을 누름 / 막대 값 바꿈 / 입력칸 글 넣기 (3.16) |
| `title.select` | `index` | 고친 항목 고르기 |
| `title.mode` | `mode`: `"base"`, `"hover"` | 평소 / 선택됐을 때 |
| `title.scope` | `scope`: `"item"`, `"all"` | 이 항목만 / 모든 항목 공통 |
| `title.set` | `key`, `value` | 고른 항목(공통이면 공통 값)의 값. `key`는 `title_menu_layout.rpy`와 같은 이름(`text`, `x`, `y`, `rotate`, `skew`, `zoom`, `size`, `font`, `color`, `effect`, `hover_offset`, `hover_rotate`...). 제목, 부제를 골랐으면 그 글자의 값(공통 값으로 가지 않음, 3.19). `value`가 `null`이면 그 값을 지움 |
| `title.reset` | | 고른 항목(공통이면 공통 값)의 저장 안 한 변경 되돌리기 |
| `title.background` | `value`(경로 또는 `null`) | 지금 메뉴의 배경 그림/영상 (3.19). `null`이면 타이틀은 검은 화면, ESC 메뉴는 투명 |
| `custom_ui.set` | `key`, `value` | 커서/대사 소리 값 하나 (3.15). `key`는 `values`의 이름. 그림은 game 기준 경로 목록(12장까지), `*_hold`는 1 또는 2, `text_cps`가 `null`이면 options.rpy 값, `typing_sound`가 `null`이면 끔. `ctc`, `cursor`를 켤 때 그림이 없으면 첫 그림 폴더를 넣음. `ctc_offset`은 [x, y] 정수 |
| `custom_ui.reset` | `key` | 그 값의 저장 안 한 변경 되돌리기 |
| `custom_ui.listen` | | 지금 고른 대사 소리를 게임에서 1.5초 들려줌 (`playing`이 참) |
| `custom_ui.stop` | | 들려주던 소리 멈춤 |
| `custom_ui.cursor` | `do`: `mode`(+ `mode`) / `pick`(+ `file`, `line`, 게임도 그 줄로) / `step`(+ `n`) / `here` / `apply` / `remove` / `leave` | 커서와 셰이더 '여기에서부터' (3.21). `mode`는 미리 보기도 함, `apply`는 고른 줄 위에 `$ screen_fx.set_cursor("…")`(저장하면 원고에), `leave`는 미리 보기 끝 |
| `menus.patch` | `patch` | 메뉴 값 고치기 (2026-12). 꼴은 15장. 저장 안 한 편집으로 들어감 |
| `splash.page` | `id` | 스플래시 편집 탭에서 그 페이지를 고름. 목록에 없는 `id`는 무시 |
| `files` | | 파일 목록(`files`)을 다시 보내 달라고 함 |
| `save` | | 편집기 Ctrl+S와 같음 (배치 파일과 원고 저장) |
| `discard` | | 지금 탭의 저장 안 한 변경을 모두 버림 |

저장은 지금처럼 게임이 합니다(`*_layout.rpy`, 원고). 앱은 값을 보내기만 하고 pygaki 플러그인 파일을 직접 쓰지 않습니다.

## 12. 화면 자리 (`game/pykaki_screens.json`, 표시 `# @s:` `# @i:`, 대본 편집기 `FEATURE` 23)

대본 편집기의 [화면] 탭에서 만든 화면과 HUD를 pygaki editor의 [화면] 탭에서 고치기 위한 약속입니다. 대본 편집기가 `pykaki_screens.rpy`를 쓸 때 같이 씁니다(바뀐 것만). 개발용 파일이라 배포판과 묶음에서 뺍니다.

```json
{ "format": "pygaki-screens", "version": 1, "screens": [
  { "id": "s1", "name": "hud_map", "title": "미니맵", "kind": "hud", "w": 260, "h": 190, "anchor": "br", "dx": -20, "dy": -20,
    "cw": 700, "bg": "#000000", "bgAlpha": 55,
    "items": [ { "id": "i1", "kind": "textbutton", "x": 24, "y": 52, "text": "거실", "size": 24 },
               { "id": "i2", "kind": "look", "x": 14, "y": 140, "w": 240, "h": 24, "flag": "love" } ] } ] }
```

- 화면: `kind`(`hud`, `full`), HUD면 `w` `h` `anchor` `dx` `dy`, 스크롤이면 `cw` `ch`(안쪽 크기), 배경 `bg` `bgAlpha`
- 항목: 그리는 차례(뒤 → 앞, 대본 편집기 `FEATURE` 35의 앞뒤 숫자 차례. 원고 `pykaki_screens.rpy`도 같은 차례)로 놓입니다. `id` `kind` `x` `y`(화면 칸 왼쪽 위 기준). 글 종류(`text` `textbutton` `drop`)는 `text`, 그림은 `image`, 크기를 아는 것(`bar` `drop` `look`)은 `w` `h`, `size` `color` `flag` `drag`. 글·그림 크기는 게임이 그려 보고 잽니다
- `pykaki_screens.rpy`의 표시: `screen 이름():  # @s:화면 id`, 항목 첫 줄 끝 `  # @i:항목 id`. 게임은 이 표시로 고칠 줄을 찾습니다. HUD는 화면 다음 `fixed:`의 `xysize` `align` `offset`(없으면 넣고 0이면 지움)과 스크롤 `viewport:`의 `xysize`, 항목은 그 블록의 `pos`(끌기 항목은 `_PkBack(x, y)`도)와 글(`text "…"`, `textbutton "…"`, 놓는 곳 안의 `text "…"`)을 고칩니다. 글은 JSON 글자 그대로(큰따옴표)
- 저장(Ctrl+S): `pykaki_screens.rpy`를 고치고(앞 것은 `ui_kit_backup/`), `pykaki_screens.json`에도 고친 값을 적고, `showpy_inbox.json`에 `screen`/`screen_item` 기록을 더한 뒤 다시 불러옵니다. 표시를 못 찾으면(예전 대본 편집기로 내보낸 원고) 저장하지 않고 알립니다
- 대본 편집기는 받아 적은 뒤 같은 값으로 다시 내보내므로 원고가 같아집니다
- **더하기·지우기·크기** (pygaki 2.0): 맨 위에 `flags`(플래그 목록 `{ "name", "kind", "ref", "look": [w, h] }`. `ref`는 원고에서 부르는 이름(게임 밖에도 남으면 `persistent.이름`), `look`은 꼴 처음 크기)가 더해졌습니다. 없으면(예전 대본 편집기) 게임은 플래그 꼴을 못 더합니다
  - 지우기(Delete): 항목 블록을 지우고, 그 항목만 들어 있던 `if`/`showif`·`draggroup:` 줄도 지웁니다. 지운 끌기 항목을 받던 놓는 곳은 `_PkDrop(None, …)`(아무거나 받음). 대본 편집기도 항목을 지우고 그 놓는 곳의 `accept`를 지웁니다
  - 더하기: 글(`text "…":` `pos`), 글 버튼(`textbutton "…":` `pos` `action NullAction()`, 전체 화면이면 `action Return("")`), 그림(`add "이름":` `pos`, 영상이면 `Movie(play=…, loop=True)`), 플래그 꼴을 화면 블록 끝에 씁니다(들여쓰기: 전체 화면 4칸, HUD 8칸, 스크롤 HUD 16칸). 대본 편집기의 처음 꼴과 글자까지 같습니다. 꼴의 모양은 대본 편집기만 만들어서 게임은 `null:` `pos` `xysize`로 자리만 둡니다. 막대·놓는 곳·끌 수 있는 것은 대본 편집기에서도 새로 못 만들어서(`FEATURE` 29) 게임도 못 더합니다
  - 크기: 막대(블록의 첫 `xysize`), 놓는 곳(`fixed:`의 `xysize`), 음성 빛(`_PkVoiceGlow(w, h,`), 새 꼴 자리(`null:`의 `xysize`)는 원고를 고칩니다. 대본 편집기가 만든 꼴은 크기로 여러 줄이 계산돼 있어 원고는 그대로 두고 json과 기록만 고칩니다
  - 꼴을 더하거나 크기를 바꾸면, 대본 편집기가 받아 적고 다시 내보낸 `pykaki_screens.rpy`를 게임이 보고 다시 불러옵니다(7장 원고 지켜보기와 같은 방법. 첫 줄 근처에 "pygaki가 만든 화면이에요"가 있을 때만)

## 13. 음성 빛의 소리 크기 (`game/pykaki_voice_levels.json`, 대본 편집기 `FEATURE` 34)

[화면] 탭의 HUD·화면 항목 **음성 빛**(`kind: "voice"`)은 음성(더빙) 대사가 나오는 동안 목소리 크기에 맞춰 움직이는 셰이더 빛입니다. 렌파이는 지금 나는 소리의 크기를 알려 주지 않아서, 대본 편집기가 내보낼 때 음성 파일마다 소리 크기를 재서 이 파일에 적고, 게임은 `voice` 채널에서 나오는 파일과 재생 자리(`renpy.music.get_playing("voice")`, `get_pos("voice")`)로 값을 읽습니다. **게임 실행에 쓰는 파일이라 배포판에 들어갑니다**(개발용 파일이 아님).

```json
{ "format": "pygaki-voice-levels", "version": 1, "fps": 30,
  "files": { "audio/voice/mina_ward_012.ogg": { "size": 48213, "lv": "AAQRJk..." } } }
```

- `files`의 이름은 원고의 `voice "…"`에 적는 game 기준 경로 그대로(빗금 `/`). `audio/voice/`의 파일 모두와 줄마다 직접 고른 음성 파일
- `lv`: 1/`fps`초마다 한 칸, 0~255(그 파일의 가장 큰 소리가 255, 0.6제곱으로 작은 소리도 보이게)를 바이트로 늘어놓고 base64
- `size`: 잴 때의 파일 크기(바이트). 크기가 같으면 다시 재지 않습니다. 없어진 파일은 뺍니다
- 화면 원고(`pykaki_screens.rpy`)에 음성 빛이 있을 때만 씁니다. 게임 쪽 코드(`_PkVoiceGlow`, 셰이더 `pygaki.voice`)도 그 원고에 같이 들어가서 pygaki 플러그인이 없어도 됩니다
- 표에 없는 음성 파일이 나오면(내보낸 뒤 더한 파일 등) 말하는 듯 흔들리는 값을 씁니다. 음성이 없으면 0이고, 항목의 "쉴 때 빛"만큼만 남습니다
- 원고 항목: `add _PkVoiceGlow(가로, 세로, 모양, [색 넷], 진하기, 소리 키우기, 쉴 때 빛):` + `pos`. 모양은 0 아래 띠, 1 테두리, 2 둥근 빛. `pykaki_screens.json`(12장)에는 `w` `h`만

## 14. 카메라 (`ui_kit/camera/*.cam`, 원고 `cam_fx.move`, 대본 편집기 `FEATURE` 45, 그림 효과의 카메라 효과·울렁거림 46)

화면 전체나 그림 하나를 시간에 따라 옮기고(팬·틸트), 키우고(줌), 돌리고, 흔듭니다. 그림 전환(8-1, 끝나면 새 화면 그대로)과 달리 **끝난 모습이 남고**, 다음 움직임은 거기서 이어집니다.

계산하는 곳은 두 곳(pygaki 플러그인 `engine/camera.rpy`, 대본 편집기 `src/camera.ts`)이고 식이 같아야 합니다. 움직임 하나는 `ui_kit/camera/` 폴더의 `.cam` 파일 하나이고, 파일에는 아래 값의 기본값만 적습니다. 파일을 넣으면 움직임이 생기고 빼면 없어집니다(게임을 껐다 켬. 앱은 게임 폴더를 다시 읽을 때).

```
// 줄 설명 (@camera 앞의 // 줄은 대본 편집기가 움직임 설명으로 보여 줌)
@camera zoomin 줌인
@time 2.0
@set zoom 30
@param zoom 0 300 얼마나 (%)
```

| 표시 | 뜻 |
|---|---|
| `@camera 이름 한글이름` | 움직임의 시작. 이름은 `[a-z][a-z0-9_]*`, 파일끼리 겹치면 뒤 파일은 건너뜀. `reset_all`은 못 씀 |
| `@time 초` | 시간의 기본값 |
| `@set 이름 값` | 값의 기본값 (숫자만). 아래 표의 이름만 |
| `@param 이름 최소 최대 한글이름` | 대본 편집기 카메라 줄에 보일 값 막대. `ease`, `sdir`은 고르기 칸 |

**값** (이름과 기본값은 `camera.rpy` `DEFAULTS` = `camera.ts` `CAM_DEFAULTS`). `x` `y` `zoom` `angle`은 지금 모습에 더하는 양입니다.

| 이름 | 기본 | 뜻 |
|---|---|---|
| `x`, `y` | 0 | 카메라를 옮김(칸 폭·높이의 %). `x` 양수 = 카메라가 오른쪽으로(그림은 왼쪽으로), `y` 양수 = 아래로 |
| `zoom` | 0 | 더 가까이(%, 배율에 더함. 음수면 멀리) |
| `angle` | 0 | 그림이 시계 방향으로 도는 도 |
| `px`, `py` | 0.5 | 줌·회전의 축(0~1). 화면 전체면 화면, 그림 하나면 그 그림의 원래 크기(`stage.pos`로 줄이거나 기울이기 전) 안의 자리 |
| `shake`, `count`, `decay`, `sdir` | 0, 6, 1, 0 | 흔들림 폭(픽셀), 횟수, 잦아듦, 방향(0 모두·1 가로·2 세로). 움직임 시간 동안 잦아들어 0 |
| `hand`, `hspeed` | 없음, 1 | 손떨림 폭(픽셀)과 빠르기. 움직임이 끝나도 계속 흔들림. 없으면 앞 모습 그대로, 0이면 멈춤 |
| `ease` | 1 | 0 일정하게, 1 천천히 시작·멈춤, 2 천천히 시작, 3 천천히 멈춤 |
| `cover` | 1 | 1이면 화면 전체 카메라에서 모서리의 빈 곳이 안 보이게 알아서 키움(그림 하나에는 안 씀) |
| `reset` | 0 | 1이면 처음 모습(옮김·배율·회전 없음, 손떨림 없음)에 위 값을 더한 모습이 끝 모습. 지금 모습에서 그 끝 모습으로 이징대로 서서히 감(배율은 비율로, 각도·옮김·투명도는 고르게) |
| `enter` | 0 | 1이면 등장(FEATURE 46): 그 움직임을 그대로 하고 처음 모습에서 멈춤. 처음 모습에 값을 거꾸로 한 것(`x`·`y`·`angle`은 부호 반대, `zoom`은 배율 역수, 축은 그대로. `camera.rpy` `_undo` = 대본 편집기 `camUndo`)을 더한 모습(투명도 `1 - fade`)이 시작 모습이고, 거기서 처음 모습으로 `reset`과 같은 식으로 감. 지금 모습은 쓰지 않음. 손떨림·울렁거림·둥둥은 끝나도 값대로 남음. 등장 카메라는 그 태그를 다른 그림으로 다시 보이면(같은 캐릭터의 다른 표정도) 빠짐(`cam_fx.keep`, 같은 그림을 다시 보이면 남음). 카메라 줄로 건 것은 표정을 바꿔도 남음 |
| `fade` | 0 | 등장의 처음 투명한 정도(0~1) |
| `boil`, `bfps`, `bsize` | 없음, 10, 40 | 울렁거림(FEATURE 46): 폭(픽셀), 1초에 바뀌는 수, 무늬 크기(픽셀). 손떨림처럼 끝나도 남고, 없으면 앞 모습 그대로, 0이면 멈춤 |
| `bob`, `bobsec` | 없음, 2 | 둥둥(FEATURE 50): 폭(픽셀), 한 번 오르내리는 초. 세로 옮김에 `-bob·sin(2π·(st mod bobsec)/bobsec)`를 더함(st는 움직임이 시작된 뒤 초). 손떨림처럼 끝나도 남고, 없으면 앞 모습 그대로, 0이면 멈춤. 움직임 파일 `float.cam`, 원래대로(`reset.cam`)는 `bob 0` |
| `scroll`, `way` | 0, 0 | 스크롤(FEATURE 55): 그림이 가는 거리(화면 픽셀)와 방향(0 위, 1 아래, 2 왼쪽, 3 오른쪽). 움직임 파일 `scroll.cam`. 지금 자리에서 시작해 간 자리에 멈춤. 등장(`enter=1`)이어도 거꾸로 하지 않고 처음 모습 자리에서 시작해 간 자리에 멈춤 |

**계산**: 모습은 (배율 z, 회전 θ, 옮김 t, 손떨림)이고, 칸(화면 또는 그림, 폭 w·높이 h, 가운데 c)의 점 q는 `c + t + z·R(θ)(q - c)`로 갑니다. 움직임은 지금 모습 뒤에 `g(x) = p + k·R(φ)(x - p)`(p는 축 자리, `k = 1 + (z1/z0 - 1)·e`, `φ = angle·e`, `z1 = z0 + zoom/100`)를 붙이고 옮김에서 `x/100·w·e`, `y/100·h·e`를 뺍니다. e는 이징한 진행입니다. 흔들림은 `shake·(1-e)^decay·sin(2π·count·e)`(세로는 `sin(… ·1.37 + 1)`, 이징 전 진행), 손떨림은 두 사인의 합입니다. `cover`는 화면 네 모서리를 그림 안에 두는 가장 작은 배율로 키웁니다(가운데 기준).

**스크롤** (FEATURE 55): 모습에 옮김 t와 따로 스크롤 s(화면 픽셀)를 둡니다. 움직임마다 `s = k·R(φ)s + d·e`(d는 `scroll`을 `way` 쪽으로 놓은 것)이고, 칸의 점은 `c + t + f·s + z·R(θ)(q - c)`로 갑니다. `cover`는 s를 빼고 계산해서 스크롤한 만큼은 화면을 키우지 않습니다(화면보다 크거나 긴 그림을 훑는 데 씀. 그림이 모자라면 빈 곳이 보임). `f`는 `cover`가 더 키운 비율(z의 앞뒤 비, 그림 하나는 1). 그림 하나는 안쪽 변형(줄이기·기울이기)과 상관없이 화면 픽셀·화면 방향으로 옮깁니다. 원래대로(`reset`)면 s도 0으로 돌아갑니다.

**울렁거림**: 플러그인은 그 변형에 셰이더 `pygaki.cam_boil`(`mesh=True`, 그림 하나면 둘레에 폭만큼 `mesh_pad`)을 걸어 점마다 노이즈 방향(`noise·4π`)으로 `boil` 픽셀 밀린 자리의 색을 읽습니다. 노이즈 무늬는 `floor(st·bfps)`로 정한 장마다 바뀝니다(뚝뚝). 대본 편집기 미리보기는 SVG 필터(노이즈 + 밀기)로 비슷하게만 그립니다.

**그림 효과의 카메라 효과** (FEATURE 46): 보이기 줄의 `cam`(움직임 이름, `time`, `v`. `tag`는 적지 않고 그 줄의 그림 태그). 원래대로(`@set reset 1`)만 빼고 어느 움직임이나 고름. 원고는 `show` 줄 바로 뒤에 `$ cam_fx.move("이름"[, 초], tag="태그", enter=1, fade=1[, 값=…], wait=False)`(`enter=1`은 늘, `fade`는 `v`에 없으면 움직임 파일의 `@set fade`, 그것도 없으면 1. `scroll.cam`은 0), 나타나는 방식이 있으면 그 뒤에 `with …` 줄, 다음으로(pause 등)는 그 뒤. `at`에 넣지 않는 것은 게임 안 편집으로 정한 자리(원고에 `at`이 없을 때만 씀)를 그대로 쓰려고. 대본 편집기는 보이기 줄의 그림 효과 고르기 창에 [카메라 효과] 탭으로 보이고(플러그인 연결을 켰을 때만), 값은 [세부 값]에서 고침. FEATURE 46 첫 판(판에 안 나감)의 등장 전용 파일 `enter_zoom`·`enter_spin`·`enter_rise`는 없앴고, 그 이름이 든 대본은 열 때 `zoomin`·`rotate`·`tilt`로 바꿈(값은 버림). 게임의 `camera.rpy`가 `enter`·`boil`을 모르면(예전 판) 대본 편집기는 카메라 효과를 빼고, 그 값이 든 카메라 줄은 주석으로 내보냅니다(예전 판은 모르는 값 이름에서 멈춤). `bob`을 모르면(FEATURE 50 전, `DEFAULTS`에 `bob=None`이 없음) 둥둥 값이 든 카메라 효과는 빼고, 카메라 줄은 주석으로 내보냅니다. `scroll`을 모르면(FEATURE 55 전, `DEFAULTS`에 `scroll=0.0`이 없음) 스크롤도 똑같이 합니다.

**원고**:

```renpy
$ cam_fx.move("zoomin")                                  # 화면 전체, 파일의 시간·값
$ cam_fx.move("zoomin", 3.0, zoom=40)                    # 3초, 40% 가까이
$ cam_fx.move("rotate", 2.0, tag="mina", angle=30, px=0.5, py=0.2)   # 그림 하나
$ cam_fx.move("pan", 2.0, wait=False)                    # 기다리지 않음
$ cam_fx.reset(1.0)                                      # 원래대로 (reset 파일이 없어도 됨)
```

- 화면 전체는 렌파이 `camera`(`renpy.show_layer_at(…, camera=True)`)에 걸어서 `scene`으로 그림이 바뀌어도 남고, 대사창(screens 층)은 안 움직입니다. 지금 모습은 `cam_fx.screen`(저장·되감기 됨)
- 그림 하나는 그 그림의 at 목록 끝에 붙입니다. 모습(옮김·배율·회전)은 그 그림의 원래 크기 기준으로 계산하고, 안쪽 변형(`stage.pos`, `at left`, 게임 안 편집으로 줄이고 기울인 것)의 자리·기준점·배율·회전을 읽어 그 위에 겹칩니다: 플러그인이 그림 가운데가 갈 화면 자리를 정하고 가운데를 축으로 키우고 돌림(줄이고 기울인 그림에서도 고른 축이 제자리에 남음). 표정을 바꿔 다시 보여도(`show mina happy`) 남고(`stage._show` → `cam_fx.keep`), 숨기거나 `scene`이면 없어짐. 그 그림이 화면에 없으면 아무 일도 안 함(개발 모드 알림)
- `wait`: 없으면(또는 `"end"`) 움직임 시간만큼 기다리고, 누르면(건너뛰기 포함) 끝난 모습으로 바로 갑니다. `False` 바로 다음 줄, `True` 클릭할 때까지, 숫자 그 초. **대본 편집기 기본은 움직임이 끝나면**(사용자 2026-12-04)
- 파일에 없는 이름은 멈추지 않고 기본값과 적은 값만으로 움직임(개발 모드 알림). 모르는 값 이름은 오류
- 고르는 목록은 `cam_fx.listed()`(`effects_off.txt`에 적은 이름은 빠짐)

**대본 편집기**: 줄 종류 `camera`(연출 칸 🎥 카메라). 대본 값 `cam: { name, time?, tag?, v? }`(`v`는 파일 기본값과 다른 값만), 다음으로는 줄의 `wait`(없음 = 움직임이 끝나면, `false` 바로, `true` 클릭, 숫자 초). 원고는 위 꼴 한 줄(`camera.ts` `camCode`)이고 되읽기도 같은 꼴만(`parseCamCode`). 플러그인 연결을 끄거나 게임의 플러그인에 `engine/camera.rpy`가 없으면 그 줄을 주석으로 내보내고 알림. 게임 폴더를 연결했고 플러그인이 카메라를 알면 그 게임의 `ui_kit/camera/*.cam`, 아니면 빌드할 때 가져온 저장소 파일을 씀(`setCamFiles`). 카메라 칸의 미리보기는 같은 상자에서 이 줄 앞의 배경(그림 하나면 그 그림)과 앞 카메라 줄들의 끝 모습에서 시작해 같은 식으로 움직이고, 누르면 그 자리가 축(`px`, `py`)이 됨.

## 15. 메뉴 사본과 게임 없이 고친 값 (`game/pykaki_menus.json`, `game/pykaki_menus_pending.json`, 2026-12)

앱 [GUI 편집]에서 게임을 켜지 않아도 타이틀 메뉴 값을 고치고, ESC 메뉴·퀵메뉴 항목을 켜고 끄기 위한 약속입니다. 게임 쪽은 pygaki 플러그인 `editor/editor_menus.rpy`, 앱 쪽은 `src/ShowpyMenus.tsx`. 두 파일 다 개발용이라 배포판(`build.classify`)과 묶음에서 뺍니다.

**사본** `pykaki_menus.json`: 게임이 개발 모드로 켜져 있는 동안 1초마다 보고, 메뉴 탭(타이틀, 퀵메뉴, 커서/퀵메뉴 보이기)에 저장 안 한 변경이 없을 때 지금 값이 바뀌었으면 다시 씁니다(= 저장된 값). 실시간 상태(9장)의 `menus`도 같은 꼴이고, 거기엔 저장 안 한 편집까지 들어갑니다. 예전 판 게임은 `menus`가 없습니다.

```json
{ "version": 1, "showpy": "2.0-beta5", "screen": [1280, 720],
  "title": { "items": [ { "id": "start", "kind": "item", "text": "시작하기", "x": 77, "y": 302, "anchor": [0.06, 0.42], "hidden": false, "...": "9장 title.items와 같음" } ],
             "background": null },
  "pause": { "items": [ ... ], "background": null },
  "common": { "size": 36, "color": "#...", ... },
  "effects": [ [null, "없음"], ["dissolve", "서서히"] ],
  "quick": { "on": true, "items": [ { "id": "back", "text": "되감기", "hidden": false } ] } }
```

- `title`·`pause`는 9장 `title.items`와 같은 항목(제목·부제 `kind: "label"` 포함, `edited`는 저장 안 한 값), `hidden`은 숨긴 항목. `tmenu`가 없거나 꺼져 있으면 둘 다 `null`, ESC 메뉴를 렌파이 기본으로 쓰면(`tmenu.pause = False`) `pause`만 `null`. `effects`는 끈 효과를 뺀 글자 효과 목록.
- `quick.on`은 새 게임을 시작할 때 퀵메뉴를 보일지(`custom_ui.quick_menu`), 항목 `hidden`은 퀵메뉴 탭의 숨김(`qmenu.layout`의 `"hidden"`). 퀵메뉴 기능이 없으면 `null`.

**고친 값 (patch)**: 실시간이면 명령 `{"cmd": "menus.patch", "patch": {...}}`(저장 안 한 편집으로 들어가고 저장은 다른 값처럼 `save`), 게임이 꺼져 있으면 앱이 `pykaki_menus_pending.json`에 합쳐 적습니다(같은 이름의 값은 나중 것). 게임은 개발 모드로 켜져 있는 동안 1초마다 이 파일을 보고, 있으면 이름을 `….applying`으로 바꿔 읽고 지운 뒤, 편집으로 넣고 메뉴 탭만 저장해서(`title_menu_layout.rpy`, `quick_menu_layout.rpy`, `custom_ui_layout.rpy`) 사본을 새로 씁니다.

```json
{ "title": { "items": { "start": { "x": 80, "y": 300, "anchor": [0.06, 0.42], "color": "#ffffff" } },
             "labels": { "title": { "text": "새 제목" } }, "background": "images/title.png" },
  "pause": { "items": { "about": { "hidden": true } } },
  "common": { "size": 40 },
  "quick": { "on": false, "items": { "auto": { "hidden": true } } } }
```

- 항목 값 이름은 `title.set`(9장)과 같습니다(`hover_` 붙이면 선택됐을 때). `x`, `y`는 화면 픽셀이라 `anchor`를 같이 보냅니다. `null`이면 그 편집을 지움(설정 파일·저장된 값으로). `hidden`만은 `false`도 적어서 저장된 `true`를 덮습니다.
- `labels`는 제목·부제(`title`, `subtitle`), `background`는 그 메뉴 배경(`null` 타이틀은 검은 화면, ESC 메뉴는 투명), `common`은 모든 항목 공통 값(`tmenu.layout_default`).
- ESC 메뉴 항목의 `"hidden": True`(`tmenu.pause_layout`, 타이틀 항목도 같음)는 게임에서 그리지 않고, 편집 중에는 흐리게 그립니다.

## 16. 번역(다국어) 설정 (`ui_kit/language_config.rpy`, 2026-12)

앱 [번역] 탭(`src/TranslateView.tsx`, `src/translateLib.ts`)이 쓰고, pygaki 플러그인 `ui_kit/engine/language.rpy`(이름공간 `pygaki_lang`)가 읽습니다. 대본 형식은 안 바뀝니다(`FEATURE` 그대로). 앱은 이 파일을 통째로 다시 씁니다(머리말 주석만 남음).

```renpy
define pygaki_lang.enabled = True                 # 다국어 대응
define pygaki_lang.source_name = "한국어"          # 원본 언어(렌파이 언어 None)의 이름
define pygaki_lang.source_font = None             # 원본 언어일 때 글꼴 (None = gui.rpy 그대로)
define pygaki_lang.languages = [                  # ( 코드 = game/tl 폴더 이름, 그 언어로 쓴 이름, 글꼴 또는 None )
    ("english", "English", None),
    ("japanese", "日本語", "fonts/xxx.ttf"),
]
define pygaki_lang.splash_select = True           # 스플래시 맨 앞 언어 고르기
```

- 값은 한 줄에 하나, 글은 큰따옴표(JSON과 같은 탈출), `None`·`True`·`False`. `languages`는 `[`와 `]` 사이에 튜플 한 줄씩. 코드는 영문·숫자·`_`(숫자로 시작 안 함).
- 글꼴: 그 언어로 바뀔 때(`config.language_callbacks`) gui의 `*_font` 값 중 `gui.text_font`·`name_text_font`·`interface_text_font`와 같은 값을 모두 그 글꼴로 바꿈. 렌파이가 언어를 바꿀 때 gui 값을 되돌리고 스타일을 다시 만들어서 다른 언어로 가면 원래대로. 다국어가 꺼져 있으면 걸지 않음.
- 스플래시 언어 고르기: `enabled`이고 번역 언어가 하나 이상이고 `splash_select`면 splash 플러그인이 id `"language"` 페이지를 늘 맨 앞에 넣습니다(`splash.lang_raw()`, 처음 값 `pygaki_lang.SPLASH_PAGE`, `"languages": True`, 처음 한 번만 `once`). 조작 안내 표 자리(`keys`, 끌기·회전도 같음)에 언어 단추가 원본 → 번역 언어 차례로, 이름은 그 언어 글꼴로. 누르거나 ↑↓·Enter로 고르면 `renpy.change_language`. 편집기에서 고친 값은 `splash_layout.rpy`의 `"language"`에 저장되고, 페이지 순서(`splash.page_order`)에는 적지 않습니다(적혀 있어도 무시). 이 페이지는 지우기·옮기기·복제·이름 바꾸기가 없음. 단추 글자 모양은 `key_size`, `key_color`, `key_hover_color`, 줄 사이 `keys_spacing`.
- 다시 고르기 단추: `textbutton "Language" action pygaki_lang.Choose()`(언어 고르기 페이지를 다시 보여 줌. 스플래시가 없으면 차례로 바꿈).
- 번역 파일: 앱이 렌파이 SDK의 `translate <코드>`(필요하면 `--empty`) 명령을 돌려 `game/tl/<코드>`를 만들거나 새 글을 더함. 앱은 tl 파일을 읽어 남은 글을 셈: 대사 블록은 번역 줄이 `# 원문` 줄과 같거나 `""`이면, `strings`는 `new`가 `old`와 같거나 `""`이면 안 한 것. `common.rpy`와 `*/editor/` 파일은 "렌파이 기본 글"로 따로.

## 11. 화면 셰이더 목록 (`screen_fx/shader_list.json`, `shaders_off.txt`,. 세부 값 5.5)

상자와 label에 거는 셰이더(2장)의 이름을 대본 편집기가 게임 폴더에서 읽습니다. 번호는 10장 뒤지만 쓰이는 차례 때문에 여기에 둡니다.

**`game/screen_fx/shader_list.json`** — 플러그인이 씁니다(`screen_fx.rpy` `_write_shader_list`, 개발 모드에서 게임을 켤 때, 내용이 달라졌을 때만). 저장소에도 기본 셰이더의 목록이 들어 있어서 게임을 한 번도 켜지 않은 새 프로젝트에도 있습니다. 대본 편집기는 읽기만 합니다.

```json
{ "version": 2, "screen_fx": "5.4",
  "shaders": [
    { "id": "boil", "label": "지글거림", "name": "지글거림", "order": 52, "overlay_only": false,
      "params": { "strength": ["float", 1.0], "amount": ["float", 1.5] },
      "groups": [ ["떨림", [ ["strength", "전체 세기", 0.0, 1.0, 0.01, 2] ]] ],
      "prefix": "u_boil_", "extra": false,
      "glsl": [ { "name": "boil.effect", "variables": "uniform sampler2D tex0; …",
                  "vertex_functions": "", "fragment_functions": "float bo_hash(vec2 p) { … }",
                  "vertex": [[200, "v_tex_coord = a_tex_coord;"]], "fragment": [[300, "…"]] } ] } ] }
```

- `shaders`의 차례는 편집기 버튼 차례. 끈 셰이더도 들어 있습니다(끈 것은 아래 파일로 가름).
- `id`는 `$ screen_fx.shaders("id", …)`에 적는 이름, `label`은 고르는 칸에 보이는 이름(`slot_label`), `name`은 효과의 이름.
- `params`는 값 이름 → `[종류, 기본값]`(`"choice"`면 세 번째에 고를 수 있는 값). 종류는 `float` `bool` `color` `vec2` `resolution` `choice` `str`.
- `groups`는 편집기 막대 묶음 `[묶음 이름, [줄…]]`. 줄은 `[값 이름, 보일 글, 최소, 최대, 한 칸, 소수 자리]` 또는 `[값 이름, 보일 글, "bool" | "color" | "options", …]`. 플러그인의 `GROUPS`를 그대로 적은 것입니다.
- 2판(`"version": 2`)부터 샘플용으로 `prefix`(값 이름 앞에 붙는 유니폼 머리. 값 `amount`는 `u_boil_amount`), `extra`(효과가 `extra()`로 값이나 그림을 더 넣는지. `true`면 대본 편집기는 샘플을 그리지 않음), `glsl`(렌파이에 등록한 셰이더 조각: `renpy.gl2.gl2shadercache.shader_part`의 `raw_variables`, `vertex_functions`, `fragment_functions`, `vertex_parts`, `fragment_parts`. 못 꺼내면 `null`)이 더해집니다. 1판 파일도 그대로 읽고, 샘플만 "코드가 없어요"로 알립니다.
- 대본 편집기 샘플(`fx/ScreenFxCanvas.tsx`): `glsl`의 변수(uniform, varying)와 함수, `fragment`를 차례대로 합쳐 WebGL로 그립니다. 값은 `ShaderEffect._apply_values`와 같은 규칙(`choice`는 순서 번호, `bool`은 0/1, `color`는 0~1 세 값, `resolution`이 비면 화면의 절반, `str`은 안 보냄)이고, 렌파이가 넣는 `u_time` `u_model_size` `u_drawable_size` `u_lod_bias`와 플러그인의 `u_sfx_base`(1) `u_sfx_text`(0)도 넣습니다.
- 파일이 없거나 읽을 수 없으면 대본 편집기는 빌드할 때 가져온 저장소의 목록(`showpy/game/screen_fx/shader_list.json`)을 씁니다. 폴더를 연결하지 않았을 때도 같습니다.

**`game/screen_fx/shaders_off.txt`** — 끈 셰이더. 한 줄에 `id` 하나, `#` 뒤는 설명, 파일이 없으면 다 켠 것(8-2장 `effects_off.txt`와 같은 규칙).

- 플러그인: `screen_fx.slot_choices()`가 끈 것을 뺍니다. 지금 고른 것은 남깁니다(`keep`). 효과 등록과 `screen_fx.shaders()`는 그대로라 이미 쓴 원고는 돕니다.
- 대본 편집기(`shader.ts` `shaderNames`): 고르는 목록에서 뺍니다. 이미 정해 둔 상자·label에는 "(끔)"으로 남고, 목록에 없는 이름은 "(이 게임에 없음)"으로 남습니다. 내보내는 줄은 대본 값 그대로입니다.
- 대본 편집기 [효과] 화면의 [셰이더] 칸에서 켜고 끄면 대본 편집기가 이 파일을 씁니다(`shaderLib.ts` `setShaderOn`). 적혀 있던 설명 줄과 다른 이름은 그대로 둡니다. 게임은 껐다 켜야(또는 다시 불러와야) 읽습니다.

**그림 줄의 계속 걸기** (대본 편집기 `FEATURE` 52): 보이기 줄의 `sfx`(셰이더 `id` 하나). 그 그림에만, 그림이 화면에 있는 동안 계속 걸립니다. 원고는 `show 이름 at [위치, ]screen_fx.image_fx("id")`이고 값은 게임의 `<id>_config.rpy` 설정대로입니다.

- 세부 값 (대본 편집기 `FEATURE` 53): 보이기 줄의 `sfxv`(`{값 이름: 값}`, 값 이름은 셰이더 목록 파일(11장)의 `params`, `str` 종류는 빼고). 원고는 `screen_fx.image_fx("id", 값=…)`(숫자, `True`/`False`, `"#rrggbb"`, 고르는 값은 그 값 그대로). 적은 값만 설정 파일 값을 덮습니다. 대본 편집기는 게임 목록에 없는 값 이름을 빼고 내보내고, 셰이더를 바꾸면 값을 버립니다. 고치기는 그림 효과 고르기 창 오른쪽 [세부 값] 카드(나타나기 효과의 시간·값, 카메라 효과 값도 같은 카드). 게임 안 pygaki editor의 이미지 효과 버튼으로 셰이더를 바꾸면 적어 둔 값은 빠집니다(5.x 그대로).

- 플러그인: `screen_fx.image_fx`(5.0부터)는 그 그림 하나에 셰이더를 씌우고, 없는 `id`면 그림을 그대로 둡니다. `stage.rpy` `fx_only`는 `at`이 이것뿐이면 자리를 정하지 않는 `at`으로 보고, 게임 안 편집으로 정한 자리(4장)를 앞에 붙입니다(`at`이 없을 때와 같음). 정한 자리가 없고 그 그림이 처음 보이는 것이면 렌파이 기본 자리(`config.default_transform`)를 앞에 붙입니다(렌파이는 `at`이 하나라도 있으면 기본 자리를 안 줌). 같은 그림을 다시 보일 때: `at`이 있는데 `image_fx`가 없으면 셰이더가 꺼지고(`screen_fx.tidy_image`. 렌파이가 새 변형에 예전 변형의 셰이더 값을 물려줘서 그 전에는 남았음), `at`이 없으면 렌파이 규칙대로 예전 `at`과 함께 셰이더도 그대로 남습니다. 카메라 효과(14장)가 덧붙어도 셰이더는 한 번만 걸립니다.
- 대본 편집기: 그림 효과 고르기 창의 [계속 걸기] 묶음(플러그인 연결을 켰을 때만, 끈 셰이더는 빠짐). 게임의 `stage.rpy`에 `def fx_only(`가 없거나 `screen_fx` 폴더가 없으면(예전 판) 빼고 내보내며 알립니다. ASCII·레트로 터미널·VHS는 투명한 곳까지 그림 네모 전체를 칠해서 "네모째"로 표시합니다.

## 10. 확인 상태 (pygaki 플러그인 4.13, 렌파이 8.5.3)

**자동으로 실행해서 확인함:**
- `cps`로 대사 속도가 바뀜 (`preferences.text_cps = 0`인 프로젝트에서. `speed`는 이 프로젝트에서 효과 없음)
- 대사 탭 함수로 위치와 화면 효과 저장 → 받아 적기 → 다시 내보내기를 하면 값이 그대로 남음. pygaki 원고에서 글자 크기 바꾸기는 막힘
- `script.rpy`가 그대로 있거나, 지웠거나, 플러그인이 없어도 게임 시작이 첫 상자로 이어짐
- 샘플의 세 갈래와 call에서 지금 상자 추적이 맞음. `label ward:` 아래 `label ward.n1:`이 이어져도 동작함
- 줄 넣기 → 받아 적기 → 다시 내보내기를 하면 `.rpy`가 글자 하나까지 같음
- 대사 저장 막기, 위치 저장과 우선순위
- 대본 편집기 화면에서 폴더 연결, 목록 찾기, 창으로 돌아올 때 받아 적기, 내보내기. **브라우저의 폴더 선택창은 시험 도구로 바꿔서 돌림**

- 등장 효과 셰이더 파일: 새 `text_effects.rpy`가 파일을 읽어 등록하는 값(셰이더 코드, 기본값, 기다리는 시간, 다시 그리기)이 4.12와 20개 모두 같음 (렌파이 없이 등록 함수를 바꿔 끼워 비교). **렌파이 Lint와 실행은 아직 안 함**
- 대본 편집기 WebGL 미리보기: 효과 27개를 렌파이 견본 영상과 같은 조건(1280x720, 글자 40, 30글자/초, 같은 문장)으로 프레임마다 찍어 나란히 비교해 모양과 순서가 맞음. 여러 줄, 색과 굵기 태그, WebGL을 끈 브라우저(CSS로 돌아감)도 확인

**아직 사람이 확인해야 함:**
- 바뀐 pygaki 플러그인(4.13)을 렌파이에서 Lint하고 실행해 효과가 그대로 나오는지
- 실제 폴더 선택창과 권한 창을 누르는 것
- 미리보기와 렌파이의 글자 효과, 전환이 비슷해 보이는지
- 편집기에서 마우스로 끌어 그림과 대사 위치를 저장하는 것 (같은 함수를 코드로 불러서 확인함)
- 자동 다시 불러오기가 켜진 채 대본 편집기가 파일을 쓰는 것 (다른 방법으로 파일을 바꾼 경우만 확인함)
