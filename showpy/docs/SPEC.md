# pygaki 플러그인 명세서

코드를 고치는 사람과 AI가 읽는 문서입니다. 사용법은 [CUSTOM_GUIDE.md](CUSTOM_GUIDE.md)에 있습니다.

- 묶음 버전 5.0  = pygaki v1.3 (2026-11-09)
- 5.0에 들어간 것: pygaki 플러그인 (새 화면 효과 일곱), pygaki 플러그인 (pygaki editor 이름, UI 글 탭, 폴더 열기, F9), pygaki 플러그인 (글자 효과 11개, 글 상자 `bubble` `pill`. 둘은 2.0에서 없앰)
- 렌파이 8.6.1 기준 (8.5.3에서도 동작. 셰이더는 예전 문법 GLSL ES 1.00으로 쓰고 8.6에서는 `glsl=100`을 붙여 등록)
- 작업 규칙: [DEV_RULES.md](DEV_RULES.md)
- 대본 편집기 연결 형식: [LINK.md](../../docs/LINK.md)
- 대본 편집기 명세: https://github.com/halftomatodev/pygaki/blob/main/pykaki/docs/SPEC.md

## 1. 목적

렌파이를 쓸 때 코드와 툴 사용법을 먼저 배워야 하는 부담을 낮춥니다. 글은 대본 편집기에서 쓰고, 화면에 보이는 것은 게임을 실행한 채 pygaki editor에서 마우스로 고칩니다.

원칙:
- 폴더를 `game/`에 넣는 것만으로 동작합니다. 렌파이 기본 파일(`screens.rpy` 등)은 고치지 않습니다.
- 대본 편집기 없이도 전부 동작합니다. pygaki 원고일 때만 저장 방식이 바뀝니다.
- 폴더 4개는 서로 없어도 동작합니다. 다른 폴더 기능은 `getattr(store, "screen_fx", None)`처럼 있는지 확인하고 씁니다.
- 사용자가 고치는 파일은 `*_config.rpy`뿐입니다. `*_layout.rpy`는 편집기가 만들고 설정보다 우선합니다.

## 2. 폴더

| 폴더 | 버전 | 하는 일 |
|---|---|---|
| `game/ui_kit` | 4.20 | 타이틀 메뉴(배경, 제목, 부제, 글자 효과), ESC 메뉴, 선택지, 커서, 클릭 대기 표시, 대사 소리, 대사 스타일, 글 상자(`text_box`), 그림과 영상 배치(`stage`), 확인 창 글과 버튼 글자(`ui_text`), pygaki editor(개발 모드 F9, 화면 이름 "pygaki editor", [언어] 단추로 한·일·영, 4.13 [화면] 탭에서 대본 편집기가 만든 화면·HUD 자리와 글 고치기, 2.0에서 항목 더하기(글, 글 버튼, 그림, 플래그 꼴)·지우기(Delete)·크기와 화면 원고가 바뀌면 다시 불러오기), 원고 쓰기 도구(`script_edit`) |
| `game/screen_fx` | 5.9 | 셰이더 두 자리(기본, 아스키, VHS, 단말기, 게임보이, 글리치, 지글거림, 망점, 홀로그램, 나이트비전, 일렁임, 포토 콜라주, 파편 흩날림 중 둘. 자리마다 세부 값 `values=`), 타이틀과 게임 내 메뉴 셰이더(따로 두 자리), TV 전환, 그림 전환으로 셰이더 바꾸기(`pending_with`), 글자 빼기, 커서 자리, 타이틀 일렁임, 이미지 하나에 거는 효과, 셰이더 전환 틀 |
| `game/hotkeys` | 1.3 | 단축키, 조작방법 화면, 편집기 "단축키 수정" 탭(ui_kit이 있을 때, 기능마다 키를 바꾸고 겹치면 경고, `hotkeys_layout.rpy`의 `"keys"` `"desc"`, 스플래시 조작 안내 화면으로 내보내기) |
| `game/splash` | 2.5 | 타이틀 전 로고, 경고, 조작 방법 페이지, 편집기 "스플래시" 탭(ui_kit이 있을 때, 화면에서 끌고 돌리고 글 고치기, 페이지 더하기) |

기능마다 자세한 값은 폴더 안 `README.md`에 있습니다.

## 3. 렌파이에서 차지하는 것

다른 코드와 겹칠 수 있는 곳입니다.

| 종류 | 내용 |
|---|---|
| 스크린 교체 | `choice`, `main_menu`, `navigation`, `game_menu`, `keyboard_help` |
| 새 스크린 | `tmenu_pause`, `title_menu`, `cmenu_choice`, `splash_page`, `ui_editor_*` (`ui_editor_pk_watch`: pygaki 원고가 바뀌는지 지켜봄) |
| 층 | `sfx_say`, `sfx_choice` (screens 아래), `ui_editor` (top_layers. 게임을 실제 화면에서 키워 그리면 패널·고르기 창·이름표에 `ui_editor.zoom_t()`로 1/배율, 4.20. 렌파이는 비율 기준점과 소수 pos를 줄이기 전 크기·화면 비율로 읽으므로 패널은 왼쪽 위 정수 좌표, 가운데 창은 변환의 `align`. 경계선은 `ui_editor_border`(게임 화면 가장자리 안쪽 선, 렌파이는 게임 화면 밖에 못 그림)) |
| config | `say_arguments_callback`(`screen_fx` → `say_style` 순서로 이어짐), `layer_transforms`, `say_layer`, `choice_layer`, `nvl_layer`, `nvl_choice_layer`, `context_clear_layers`, `mouse`, `mouse_displayable`, `always_shown_screens`, `top_layers`, `label_overrides["splashscreen"]`, `end_splash_transition`, `all_character_callbacks`, `start_callbacks`, `after_load_callbacks`, `after_default_callbacks`, `default_text_cps`, `keymap`, `underlay`, `language_callbacks`, `lint_hooks`, `show`, `hide`, `scene`, `with_callback`, `start_interact_callbacks`, `label_callbacks`, `build_styles_callbacks`(`say_style.clear_textbox`가 True(기본)면 스타일을 다시 만들 때마다 `style.window.background`를 None으로, 렌파이 기본 대사창 띠를 뺌), `replace_text`(개발 모드에서만, 편집기 언어. 게임이 둔 것이 있으면 그 앞에서 바꾸고 이어 부름. `Text.update`도 감싸서 편집기 스타일 글만 바꿈, `ui_kit/editor/editor_lang.rpy`) |
| 그 밖 | `_game_menu_screen`, `gui.main_menu_background` |
| 세이브 값 | `screen_fx.current`, `cur_overlay`, `cur_target`, `cur_cursor`, `overrides`, `changes`, `stage.cur_box` |
| persistent | `splash_seen`, `splash_hidden`, `screen_fx_off`, `vhs_crt_off`, `ascii_off`, `retro_term_off`, `gameboy_off`, `_ui_kit_text_cps`, `_pygaki_editor_lang`(편집기 언어 ko/ja/en, 4.12) |
| 프로젝트 폴더 | `ui_kit_backup/` (원고 백업), 대본 편집기의 대본 원본 `*.flow.json`·번역 표 `*_translation.csv`·스티커 보관함 `.pygaki_stickers.json`·서류 보관함 `.pygaki_docs.json`(셋 다 `engine/ui_kit.rpy`가 배포판에서 뺌. 원고 `game/script_flow.rpy`도 빼고 `.rpyc`만 넣음, 2026-12-23), `game/showpy_inbox.json` (대본 편집기 전달, 배포판 제외), `game/pykaki_goto.json` (대본 편집기가 적는 옮겨 갈 줄, 배포판 제외), `game/pykaki_preview.json` (없앤 실시간 미리보기의 파일. 예전 프로젝트에 남아 있으면 배포판에서만 뺌) |

## 4. 스크립트 문법

대본 편집기가 내보내는 문법이기도 합니다.

### 4-1. 대사 괄호

`e "글" (x=520, fx="ascii")`

| 이름 | 값 | 뜻 |
|---|---|---|
| `fx` | `"ascii"` `"retro_term"` `"gameboy"` `"none"` `"default"` | 이 대사부터 화면 효과. `"default"`는 선택취소 |
| `fx_transition` | `"tv"` `"fade"` `None` | 이 줄의 전환 |
| `fx_overlay` | `True` `False` | VHS 덮개 |
| `fx_warp` | 숫자 0~5, `"default"` | 덮개 휘어짐 |
| `fx_cursor` | `"effect"` `"overlay"` `"top"` `"default"` | 커서 자리 |
| `fx_exclude` | `()` `("say",)` `("say", "choice", "screens")` | 효과에서 뺄 글자 |
| `x` `y` `pos` | 숫자 | 대사 위치 |
| `size` `font` `color` `outline` `spacing` `bold` `italic` `kerning` `width` `align` | | 글자 모양 |
| `cps` | 숫자 | 나오는 속도, 1초에 몇 글자 (플레이어 설정과 상관없이). pygaki editor [대사]의 속도 단추도 이것 |
| `speed` | 배율 | 예전 원고용. 플레이어 설정에 곱함 (편집기는 더 쓰지 않고, 속도를 고르면 지움) |
| `effect` | `"dissolve"` `"flip"` `"zoom"` `"jitter"` `"wave"`, pygaki 플러그인이 등록한 `"scatter"` `"drop"` `"shuffle"` `"flash"` `"slam"` `"typecursor"` `"echo"` `"glitch"` `"blurin"` `"blockglitch"` `"liquid"` `"vhs"` `"rise"` `"lean"` `"stretch"` `"slidein"` `"shake"` `"glyphbox"` `"stamp"` `"squash"` `"extrude"` (셰이더는 `ui_kit/engine/text_effects.glsl`, `text_effects.rpy`가 init에서 읽어 등록. 대본 편집기도 같은 파일의 사본으로 미리보기를 그림. `echo`는 `outlines`가 없으면 `say_style`이 파일의 `@outline` 겹을 넣음. pygaki 플러그인에서 `spin` `glow` `wipe` `inkfill` `punch`와 효과 폴더 샘플 `popin`을 뺌: 예전 원고의 그 이름은 `REMOVED_EFFECTS`로 한 글자씩 나옴) | 등장 효과 |
| `name_x` `name_y` `name_font` `name_size` `name_color` | | 이름 |

**루비** (`say_style._ruby_style`): 대사 글에 `{rt}`/`{art}`가 있으면 그 줄의 `what_ruby_style`/`what_altruby_style`을 만들어 넣습니다. 루비 스타일에 그 줄의 글자 효과(없으면 None)를 넣어 "The ruby style removes a textshader" 오류를 막고, 게임에서 `style ruby_text`의 `yoffset`을 정하지 않았으면 본문 크기의 절반 크기로 본문 바로 위(yoffset = -0.85 × 본문 크기)에 두고 `ruby_line_leading`을 줍니다. 루비 글의 크기·색은 대본 편집기가 `{rt}` 안에 `{size=}` `{color=}`로 그 자리에서 적습니다.

`screen_fx` 값은 다시 바꿀 때까지 유지되고 세이브에 저장됩니다. 플러그인을 빼면 이 괄호에서 오류가 납니다.

### 4-2. 명령 줄

```renpy
$ screen_fx.shaders("ascii", "vhs_crt")     # 4.3: 1번, 2번 (편집기 [여기에서부터 적용]이 넣는 줄)
$ screen_fx.shaders("none", "none")         # 전부 셰이더 적용 취소
$ screen_fx.use("ascii", overlay=False, transition="fade", cursor="overlay")
$ screen_fx.clear()
$ screen_fx.set_overlay(True)
$ screen_fx.set_warp(3)
$ screen_fx.set_cursor("top")
```

1번 = `current`(기본 효과 자리), 2번 = `cur_overlay`(덮개 자리). `overlay=`에는 True(VHS), False, 효과 이름을 씁니다. 타이틀(`main_menu`)과 메뉴(`_menu`) 안에서는 이 값 대신 `screen_fx.title_shaders`, `screen_fx.menu_shaders`를 화면 전체에 씌웁니다(`menu_context()`). `use()`, `clear()`는 부를 때마다 덮개를 설정대로 다시 정합니다. 커서 자리는 `cursor=`를 적을 때만 바뀝니다.

### 4-3. 선택지 괄호

`"문을 연다" (x=300, y=350, size=25, color="#aa0000", rotate=-4):`. 메뉴 전체는 `menu (font=..., size=28):`. 값 목록은 `ui_kit/README.md` 6장.

### 4-4. 그림

```renpy
show ghost at stage.pos(420, 720)          # 그림의 아래 가운데를 화면 (420, 720)에
show ghost at stage.pos(420, 720, zoom=1.2, angle=-8)   # 1.2배, 왼쪽으로 8도 (기준점이 축)
show ghost zorder 2                        # 앞뒤 (클수록 앞)
show ghost with stage.move("inleft", 0.8)
hide ghost with stage.ease("outright", 1.2)
$ stage.wait_end(movie="ghost idle")       # 영상이 다 나올 때까지 (반복이면 한 바퀴), 클릭하면 바로
$ stage.wait_end("audio/door.ogg", channel="sound")   # 효과음·음악도 같음 (audio 채널은 겹친 채널까지 봄)
```

`stage.wait_end`는 대본 편집기의 [다음으로] "다 틀고 나서"(`FEATURE` 42)가 씁니다. 0.1초마다 `renpy.pause(0.1)`로 그 파일이 나오는 채널을 보고, 채널이 멈추거나 자리가 앞으로 돌아가면(반복) 넘어갑니다. 건너뛰기·되감기 뒤에는 바로 넘어가고, 3초 안에 소리가 안 나오면(파일 없음, 소리 끔) 넘어갑니다.

## 5. 편집기가 저장하는 곳

| 편집기 탭 | 일반 원고 | pygaki 원고 |
|---|---|---|
| 타이틀 메뉴(배경, 제목, 부제 포함), 커서/대사 소리, 화면 효과 값, 타이틀/게임 내 메뉴 셰이더, 타이틀 일렁임 | `*_layout.rpy` | 같음 |
| 이미지/영상의 위치, 크기, 회전 | 원고의 그 줄 `at` | `ui_kit/stage_layout.rpy` |
| 이미지/영상의 앞뒤 (`zorder`) | 원고의 그 show 줄 | 원고 + `showpy_inbox.json` (`replace`) |
| 이미지/영상의 전환, 그림 바꾸기, 줄 넣기, 소리 넣기 | 원고 | 원고 + `showpy_inbox.json` |
| 대사의 위치(대사, 이름)와 화면 효과 | 원고 | 원고 + `showpy_inbox.json` |
| 대사 글자 모양, 속도, 등장 효과, 선택지, 화면 효과 줄에 넣기 | 원고 | **저장 안 함.** 대사 탭은 칸을 숨기고, 나머지는 이유를 보여 줌 |

## 6. pygaki 원고 처리 (3.11)

- 알아보기: `script_edit.is_pykaki(filename)`. 파일 앞 5줄의 표시 문구.
- 저장: `script_edit.apply`가 파일을 읽은 뒤 `_pk_prepare`로 거릅니다.
  - `show`, `hide`, `scene` 줄 고치기: 쓴 뒤 `replace` 기록을 남깁니다.
  - 줄 넣기: 줄이 모두 `show`, `scene`, `hide`, `play`, `stop`이면 `# @l:새id`를 함께 쓰고(예전 형식은 윗줄에, 4.5의 줄 끝 형식은 그 줄 끝에) `insert` 기록을 남깁니다. 앞에 넣을 때는 기준 줄의 표시 위에 넣어서 표시와 줄이 떨어지지 않게 합니다.
  - 대사의 위치와 화면 효과: `SayTab.script_edits`가 `e.pk_pos`, `e.pk_fx`를 붙이면 괄호에 쓴 뒤 `say_pos`, `say_fx` 기록을 남깁니다.
  - 나머지: `e.reason`에 이유를 담아 실패로 돌려줍니다.
- 앞뒤: `StageTab.move_layer`(레이어 창 ▲▼·끌어 놓기. Ctrl+] Ctrl+[는 2.0-beta9부터 레이어 창 위·아래 개체 고르기 `layer_select_step`, Shift는 맨 위·맨 아래, 고를 수 없는 줄은 건너뜀, 단축키 글은 레이어 창 아래)가 화면 그림(`master` 층, 배경 빼고)의 새 차례를 만들고, 되도록 고른 그림 하나만, 사이에 넣을 숫자가 없으면 1부터 다시 매긴 `zorder`를 그 그림을 지금 띄운 show 줄의 편집 `zorder`에 넣습니다(`renpy.change_zorder`로 바로 보임, 다시 보기는 `stage._show`가 편집 값을 씀). 저장은 `rewrite_image`의 `zorder`(behind 지움)로 보통 줄 고치기와 같은 길입니다.
- 레이어 창 (`editor/editor_layers.rpy`, 2026-12-04): 편집기가 열려 있으면 어느 탭에서든 `layer_rows()`가 지금 화면의 개체를 앞 → 뒤로 모음(선택지 화면의 글·뒤 그림, 대사 화면의 이름·글·그림 상자, `StageTab.shown_list()`의 그림). 줄을 누르면 `switch_tab` 뒤 그 탭의 고르기(`ChoiceTab.sel`·`set_part`, `SayTab.set_target`, `StageTab.set_sel`), 그림의 [앞]/[뒤]는 `move_layer`. [보임]/[숨김]은 `state.hidden`의 (층, 태그)를 `SceneLists.make_layer`가 층을 만들 때 빼고 그림(되감기에 안 들어가는 set, 편집기를 닫으면 비움, 원고에는 안 적힘). 숨긴 개체는 각 탭의 화면 누르기·테두리에서도 빠짐. 줄은 무리(맨 위: 그림·대사 묶음·선택지 묶음 / 대사 안: 이름·그림 상자·대사 글 / 선택지끼리: 자리를 정한 것만) 안에서 ▲▼(`layer_step`)나 끌어 놓기(`LayerDrag`, 6px 넘게 움직이면 끌기, `layer_drop`)로 앞뒤를 바꿈(`apply_order`). 맨 위 무리는 `_apply_top`이 그림 zorder(`StageTab.set_zorders`, 태그로)와 대사·선택지 `layer_z`로 바꾸고(맨 앞에 몰린 대사·선택지는 `layer_z`를 지워 렌파이 기본으로), 대사·선택지를 옮기면 장면을 다시 보여 줌.
- 메뉴 사본 (`editor/editor_menus.rpy`, 2026-12): 개발 모드에서 `live_tick`이 1초마다 `menus_tick()`. 메뉴 탭(title·quick·custom_ui)에 저장 안 한 변경이 없으면 `menus_snapshot()`을 `game/pykaki_menus.json`에 씀(바뀌었을 때만). `game/pykaki_menus_pending.json`이 있으면 `….applying`으로 이름을 바꿔 읽고 지운 뒤 `menus_apply()`로 편집에 넣고 그 탭만 저장(`_save_menu_tabs`). 실시간 명령 `menus.patch`도 `menus_apply()`. ESC·타이틀 항목의 `"hidden"`은 `tmenu.get_items`가 편집 중이 아닐 때 빼고, 편집 중에는 투명도 0.35배. 형식은 LINK.md 15장
- 카메라 (`engine/camera.rpy`, `ui_kit/camera/*.cam`, FEATURE 45): `cam_fx.move(이름, 초, tag=, wait=, 값=…)`, `cam_fx.reset(초)`. 움직임 파일은 값의 기본값만(`parse`), 계산은 `Move`(Transform 함수) 하나. 화면 전체는 `renpy.show_layer_at(…, camera=True)`와 `cam_fx.screen`(default, 저장·되감기), 그림 하나는 그 태그의 at 목록 끝(안쪽 변형의 기준점을 물려받아 축 맞춤, `stage._show`가 `cam_fx.keep`으로 다시 보일 때도 붙임. 등장 카메라 `enter`는 다른 그림·표정이면 안 붙임, 렌파이 시험 2026-12-09). `wait` 기본 "end"는 `renpy.pause(시간)` 뒤 `done`으로 끝 모습. 형식·식은 LINK.md 14장, 대본 편집기 `src/camera.ts`와 같아야 함. 렌파이 시험(2026-12-04)으로 줌·회전·scene 뒤 남기·원래대로·그림 하나 회전/표정 바꿔도 남기·흔들기, 기다리기 1.0초·누르면 0.5초에 끝 모습을 봄
- 스크롤 (FEATURE 55): 카메라 값 `scroll`(화면 픽셀)·`way`(0 위·1 아래·2 왼쪽·3 오른쪽), 움직임 파일 `scroll.cam`. `Look.sx`·`sy`에 `tx`·`ty`와 따로 두어 `cover_zoom`이 세지 않음. 등장(`enter`)이어도 `_undo`가 0으로 두어 제자리에서 시작해 간 자리에 멈춤. 식은 LINK.md 14장. 렌파이 시험(2026-12-25)으로 화면 두 배 높이 그림 훑기, 이어서 줌인·원래대로, 줄인 그림 하나의 등장과 이어 가기를 봄
- 등장·울렁거림 (FEATURE 46): `enter=1`이면 `Move.look`이 처음 모습에 값을 더한 모습(투명도 `1 - fade`)에서 처음 모습으로 감(`_toward`). `Look`에 `alpha`, `boil`, `bfps`, `bsize`(예전 저장은 `__setstate__`로 채움). 울렁거림은 셰이더 `pygaki.cam_boil`(fragment_300: 렌파이 기본 텍스처 셰이더가 200에서 색을 덮으므로), 그림 하나는 `mesh_pad`로 둘레 여백(`config.mesh_pad_compat`이면 안 줌), 움직임이 끝난 뒤에는 다음 장까지 초를 돌려줘 다시 그림. 렌파이 시험(2026-12-08)으로 등장 처음 0.2배·투명에서 끝 1배, 돌며 나오기, 울렁거림이 장마다 바뀜, 표정 바꿔도·다른 카메라 뒤에도 남음, 원래대로면 꺼짐을 봄
- 둥둥 (FEATURE 50): `Look`에 `bob`, `bobsec`(예전 저장은 `__setstate__`로 채움). `Move.state`가 세로 옮김에 `-bob·sin(2π·(st mod bobsec)/bobsec)`을 더하고 계속 다시 그림. 원래대로(`reset.cam`, `reset()`)는 `bob=0`. 렌파이 시험(2026-12-11)으로 그림 하나가 오르내리고 원래대로면 0이 됨을 봄. 글자 효과 `floating`, 그림 효과 `bob`(글 상자 `media_fx`면 계속)은 효과 폴더 파일만
- 앞뒤 엔진 (`engine/layer_order.rpy`, FEATURE 44): 대사 괄호 `layer_z`(`say_style`이 `state.say_z`에)나 선택지 `layer_z`가 있으면 `show_screen`을 감싸 say·choice 화면을 `_layer="master"`, `_zorder=값`으로 띄움(screen_fx가 옮긴 `sfx_say`·`sfx_choice` 층에서도). `get_screen`도 감싸 master에서 찾음. 대사 안 차례 `order`(`state.say_order`)는 `Window.render`를 감싸 say 화면 window 판의 자식 차례를 바꾸고, 그림 상자는 `text_box._wrap_media`가 뒤(그림)·앞(글)을 따로 그려 `FRONT`에 둠. 선택지끼리는 `choice_menu`의 자리 정한 선택지를 `z`로 정렬
- 크기·회전: `stage.pos(x, y, zoom=…, angle=…, xzoom=…, yzoom=…)`(`Transform` `zoom`, `xzoom`, `yzoom`, `rotate`, `rotate_pad=False`, `transform_anchor=True`). 위치와 같은 식이라 저장도 위치와 같습니다. A/D·휠은 `zoom`(비율 유지), 변 점은 `xzoom`·`yzoom`(가로·세로가 같아지면 `zoom` 하나로).
- 공통 손잡이 (조작 하나로 맞추기): `editor.rpy`의 `frame_*` 함수가 개체를 틀(기준점, 가로·세로 배율, 회전, 크기·회전 전 너비·높이, 기준 비율, 기울기)로 보고 변 가운데 점 자리(`frame_edges`), 변 끌기 뒤 새 기준점·배율(`frame_edge_resize`: 반대쪽 변 가운데 제자리, Ctrl 비율 유지, Shift 5%씩), 회전 손잡이 자리(`frame_rot_handle`: 위쪽 가운데보다 위, 화면 밖이면 기준점 쪽으로 당김)와 새 회전(`frame_rot_angle`, Shift 15도씩)을 셈. 탭은 `corner_dots()`(노란 변 점)·`rot_center()`·`rot_handle()`과 끌기 토큰 `("edge", …)`·`("rot", …)`만 내고, 그리기와 집기는 대사 탭의 `CornerDots`. 쓰는 탭: [이미지/영상](기준점이 축, 크기·회전 전 크기는 `renpy.render`, 영상처럼 모르면 테두리에서 거꾸로), [타이틀 메뉴](글자 가운데가 축, 지금 보이는 평소/선택됐을 때 값 `xzoom`·`yzoom`·`hover_xzoom`·`hover_yzoom`과 위치·`hover_offset`, 그리기는 `ui_kit.ShapeMatrixXY`), [퀵메뉴](항목 가운데가 축, `xzoom`·`yzoom`·`rotate`, 옮긴 항목에만 걸리고 아래 줄 항목은 손잡이를 끌면 그 자리로 꺼냄. 크기는 버튼 foreground의 `qmenu.Measure`, 줄 안 자리는 `qmenu.item_rect`), [대사](글 상자 없는 글 `text_zoom`·이름 `name_zoom`·그림 상자 `media_zoom`을 가로·세로 두 값으로, 글·이름은 반대쪽 변이 제자리에 있게 `x`·`y`(`name_x`·`name_y`)도 같이 옮김, 그림은 `media_offset`. 이름 칸 모양 `name_zoom`·`name_angle`·`name_quad`는 `say_style.state.name_shape`에 두고 `text_box.rpy`가 `Window.render`를 끼워 `say` 화면의 `namebox`만 그림(`name_wrap`). 글을 그림에 묶은 줄은 이름 손잡이 없음. 게임 화면을 누르면 그 자리의 이름·글·그림이 골라짐(`pick_at`, 지금 고른 것의 손잡이나 안이면 그대로, 묶은 줄은 글·이름을 눌러도 그림(묶음 전체))), [선택지](버튼 `xzoom`·`yzoom`·`hover_xzoom`·`hover_yzoom`·`rotate`, 그리기는 `cmenu_shape`의 `ui_kit.ShapeMatrixXY`, 크기는 버튼을 render해서 잼. 뒤 그림 `media_zoom` 두 값·`media_angle`, 토큰은 `(번호, ("edge"|"medge"|"mrot"|"rot", …))`). 틀 f의 열한째 값은 네 점 변형(8개 숫자, 너비·높이에 대한 비율)이고, 있으면 변 점은 **변형 뒤 두 모서리의 가운데**(`frame_edge_uv`), 회전 손잡이도 그 위쪽 변 가운데에서 나감. 배율 값 `zoom_xy`·`zoom_value`(같으면 숫자 하나로 적음), 묶기 `link_value`(배율이 같으면 4개, 다르면 5개)는 `text_box.rpy`.
- 위치: `StageTab`이 `pk_pos_edits`를 모아 `layout_file`로 `stage_layout.rpy`를 씁니다. 저장 범위는 `pos_scope` ("box" 이 상자에서만, "all" 어디서나).
- 원고 지켜보기(`editor_preview.rpy` `script_poll`): 다시 불러오는 도중(원고를 읽은 뒤)에 대본 편집기가 또 내보내면 게임이 옛 줄 번호를 들고 켜지므로, 켜진 뒤 처음 볼 때 `script_flow.rpy`가 `.rpyc`보다 나중에 바뀌었으면 한 번 더 불러옴(같은 원고로는 한 번만, `renpy.session` `_pykaki_stale`). 그래도 옛 줄 번호로 저장하면 `script_edit._pk_old`가 "줄 자리가 바뀜, [모두 버리기] 뒤 Shift+R"로 알림 (2.0-beta9)
- 저장한 뒤 다시 불러오기 전: 렌파이는 예전 줄을 갖고 있고 편집기를 닫을 때 되감기(`rollback`)가 store 값도 되돌리므로, 저장한 값은 되감기에 안 들어가는 `stage.rt`에 둡니다. `stage_layout.rpy`에 쓴 자리는 `rt.placed`(`placed_now()`가 파일 값 `stage.placed`보다 먼저 씀), 원고에 쓴 줄의 값은 `rt.saved`(`_pending`이 편집 중이 아닐 때도 씀). 다시 불러오면 `rt`가 새로 만들어져 파일 값으로 (2026-12-04)
- 지금 상자: `stage._label_reached`가 `config.label_callbacks`에서 label 끝부분을 `stage.cur_box`(세이브에 저장됨)에 넣습니다.
- 위치 적용: `stage._show`. 원고에 `at`이 없고 ATL이 없고 배경이 아니면 `stage.placed_expr(cur_box, tag)`를 `at_list`로 넣습니다.

알아 둘 제약:
- 같은 상자에서 같은 태그를 두 자리에 띄우면 구분되지 않습니다. 대본 편집기 직접 명령에 `show ghost at stage.pos(420, 720)`을 적습니다.
- 상자를 지우면 그 값은 쓰이지 않고 파일에 남습니다. 해는 없습니다.
- 대본 편집기 저장본으로 되돌려도 위치는 되돌아가지 않습니다.
- 편집기에 줄 지우기 기능은 없습니다. 넣은 줄을 지우려면 받아 적은 뒤 대본 편집기에서 지웁니다.

## 7. 시험

렌파이 SDK로 Lint를 돌립니다. (경로는 자기 컴퓨터에 맞춥니다)

```bash
renpy.exe <프로젝트> lint
```

`examples/pykaki_sample`이 시험장입니다. 사용법은 그 폴더의 `README.md`에 있습니다.

## 8. 큰 판: pygaki 2.0 계획 → v1.3으로 냄 (2026-11-09)

2026-11-09 사용자와 정한 것. 스플래시를 화면에서 고치기, 새 화면 효과 여덟 가지(파편 흩날림, 지글거림 포함), 새 글자 효과와 글자 꾸미기를 한 판에 넣습니다. 만들기 전에 이 장을 먼저 읽고, 만든 것은 각 플러그인 README와 위쪽 장으로 옮깁니다.

### 8-1. 판 번호

| 무엇 | 지금 | 다음 |
|---|---|---|
| pygaki 묶음·앱 (Releases 태그) | v1.2 (2026-11-09) | **v1.3** (계획은 v2.0) |
| pygaki 플러그인 묶음 | 4.23 | **5.0** |
| `ui_kit` | 3.22 | **4.0** (글자 효과, 글 상자 꾸미기, 편집기 입력·회전 틀) |
| `screen_fx` | 5.1 (새 효과 일곱 만듦, 트레이싱지는 뺌) | **5.1** |
| `splash` | 2.0 (화면에서 고치기, 페이지 더하기, 만듦) | 2.0 |
| `hotkeys` | 1.0 | 1.0 |

- 2026-11-09 사용자와 정해서 이 장의 것을 다 모아 **v1.3**(pygaki 플러그인 5.0)으로 냄(이름만 v2.0 대신 v1.3).
- 2026-11-09 사용자가 확인하려고 중간 판 **v1.2**(pygaki 플러그인 4.23)를 냄: 태그 상자, 웹에서 쓰고 앱에서 이어 쓰기, pygaki 플러그인, pygaki 플러그인 바탕. 새 화면 효과·글자 효과는 v2.0에.
- 한 번에 다 만들지 않고 8-7의 순서대로 나눠 커밋합니다. 단계마다 Lint, 시험 프로젝트 복사, `.rpyc` 지우기, 대본 편집기 빌드를 지킵니다.

### 8-2. 스플래시를 화면에서 고치기  — 만듦 (2026-11-09)

만든 방법: 엔진의 vbox 대신 `splash.SplashLayout`(그림·제목·본문·표를 직접 쌓고 `*_offset`, `*_rotate`를 적용, 그린 자리를 `rects`/`cells`에 남김)이 그립니다. 편집기의 `SplashEditView`가 이것을 이어받아 테두리와 손잡이를 그리고, 끌기·글 입력은 그 자리 값을 씁니다. 편집기 공통 틀(`EditorInput`)은 글 입력 칸이 켜져 있으면 Esc(입력 취소)와 Ctrl+S(입력 끝내고 저장)만 하고 다른 단축키를 끕니다. 예전에 말한 묶음 가운데에 붙기는 화면 가운데 줄과 묶음 가운데 줄 둘 다에 붙습니다. 앱 패널 글 칸은 줄바꿈을 `
` 두 글자로 보여 주고 고칩니다(LINK.md는 안 바뀜). 설정 파일에 있는 페이지 이름은 바꾸지 않고, 새 페이지도 저장한 뒤에는 이름을 바꾸지 못합니다(복제로 새 이름).

**지금(1.2)**: 스플래시 탭은 `overlay_screen = None`이라 가운데에 뒤의 게임 화면이 그대로 보이고, 페이지는 [이 페이지 보기]로만 봅니다. 글은 번역 때문에 `splash_config.rpy`에서 고치게 해 두었습니다.

**되는지 확인한 것**

| 할 일 | 되는지 | 근거 |
|---|---|---|
| 가운데에 페이지 그리기 | 됨 | 탭의 `overlay_screen`이 게임 화면 위에 그려짐(타이틀 탭과 같음) |
| 끌기, 회전, 늘리기 | 됨 | 편집기 공통 `drag_begin`/`drag_move`/`drag_end`. 회전 손잡이는 타이틀 탭(3.19)에 이미 있음 |
| 화면 위에서 글 입력 | 됨 | 렌파이 `input`을 편집기 입력층(`EditorInput`)보다 위에 두면 글자 키(`KEYDOWN`의 글자, `TEXTINPUT`)를 입력 칸이 먼저 먹음(`renpy/display/behavior.py` `Input.event`). 단축키와 안 겹침. 한글 입력기 됨. 여러 줄은 `multiline True` + Shift+Enter |
| 설정 파일 대신 저장해도 번역 | 됨 | 렌파이는 번역할 글을 모든 `.rpy`에서 `_("…")`로 찾음(`renpy/translation/scanstrings.py`) |
| 페이지 더하기·지우기·순서 | 됨 | 페이지 목록을 `splash_layout.rpy`에 따로 적고 엔진이 그 순서를 먼저 봄 |
| 앱 패널 글 칸 | 됨 | 패널 입력칸(`in`)은 이미 앱으로 옮겨짐(LINK.md 9장) |

**가운데 화면**

- 스플래시 탭을 열면 고른 페이지를 화면 전체에 다 나타난 모습 그대로 계속 그립니다. 나타나기·사라지기, 시간, 깜빡임 없이, 클릭해도 넘어가지 않습니다. 영상은 반복해서 돕니다.
- 엔진의 `splash_page`를 그리는 부분(`splash_page_body(run, edit=False)`)과 시간·클릭 부분으로 나눕니다. 편집기는 그리는 부분만 써서 진짜와 똑같이 보입니다.
- 페이지 단추를 누르면 바로 그 페이지로. [이 페이지 보기], [처음부터 보기]는 진짜 시간대로 보기로 남깁니다.

**고르기, 끌기, 회전, 늘리기**

| 대상 | 끌기 | 회전 | 모서리 늘리기 |
|---|---|---|---|
| 묶음 전체 (빈 곳을 끌기) | `xalign`, `yalign` | 없음 | 없음 |
| 바탕 그림·영상 (패널 [바탕 고르기]를 켠 동안만, 그동안은 글보다 먼저 집힘) | `background_pos` (화면 정가운데면 지움) | `background_rotate` | `background_zoom` |
| 로고 | `image_offset` (`image_pos`를 적은 페이지는 `image_pos`) | `image_rotate` | `image_zoom` (영상에 `image_size`를 적었으면 `image_size`) |
| 제목 | `title_offset` | `title_rotate` | `title_size` |
| 본문 | `body_offset` | `body_rotate` | `body_size` (`body_line_spacing`도 같은 비율) |
| 조작 방법 표 | `keys_offset` | `keys_rotate` | `key_size`와 `desc_size`, `key_width`를 같은 비율 |
| 안내 글 | `prompt_xalign`, `prompt_yalign` | `prompt_rotate` | `prompt_size` |
| 보지 않기 버튼 | `option_xalign`, `option_yalign` | 없음 | `option_size` |

- 바탕·로고 그림·영상은 `background_fit`·`image_fit`로 맞춥니다: `"width"` 가로로 채우기(바탕 기본), `"height"` 세로로 채우기, `"none"` 원래 크기(로고 기본). 비율은 그대로이고 `*_zoom`은 맞춘 크기에 곱합니다(`FitMedia`, 영상은 첫 장면 전 크기 0이면 그대로). 바탕은 색이 아니면 배치(`SplashLayout`)가 맨 아래에 그립니다. 패널 [가운데로]는 바탕은 `background_pos`를 지우고, 로고는 `image_pos`를 화면 가운데로.
- `*_offset`은 `(x, y)` 픽셀입니다. 묶음 안 자리는 두고 그만큼 비켜 그립니다(`xoffset`, `yoffset`). 하나를 끌어도 나머지가 튀지 않고, 묶음을 끌면 같이 따라갑니다.
- `*_rotate`는 도(°). 자기 가운데를 축으로 돕니다(`Transform(rotate=…, rotate_pad=False)`, 묶음 안 자리는 그대로).
- 고른 것에 테두리, 이름, 네 모서리 손잡이, 위쪽 회전 손잡이(타이틀 탭과 같은 분홍 네모)를 그립니다. 모서리를 끌면 가운데 기준으로 늘고 줄어듭니다. Shift+회전은 15°씩.
- 방향키 1픽셀, Shift+방향키 10픽셀. 휠은 크기(모서리 손잡이와 같은 값). Shift+끌기는 가로나 세로로만.
- 묶음 가운데나 화면 가운데 줄에서 8픽셀 안이면 붙고, Alt를 누르고 끌면 붙지 않습니다.
- 패널 [자리 되돌리기]: 고른 것의 자리·회전·크기 값만 지움.

**화면에서 글 고치기**

- 대상: 제목, 본문, 표의 키 칸과 설명 칸 하나하나, 안내 글, 보지 않기 버튼 글.
- 더블클릭하거나 고른 뒤 Enter → 그 자리에 같은 글꼴·크기·색의 입력 칸. Enter로 끝, Esc로 취소, Shift+Enter로 줄바꿈. Ctrl+S는 입력을 끝내고 저장. 입력 중에는 편집기 단축키가 꺼집니다(`EditorInput`이 `renpy.get_editable_input_value()`를 보고 넘김, `ui_kit` 공통 틀).
- 회전한 글은 고치는 동안만 바로 세워서 보여 줍니다.
- 입력 칸에는 적힌 글 그대로(태그 `{b}`, 치환 `[이름]` 포함). 대괄호를 글자로 쓰려면 `[[`.
- 빈 글로 끝내면 그 글을 없앰(표는 키와 설명이 둘 다 비면 그 줄을 지움).
- 패널 [제목 넣기] [본문 넣기] [안내 넣기] [보지 않기 넣기]: 임시 글을 넣고 바로 입력 칸을 엶.
- 표: 패널에 [줄 더하기] [줄 지우기] [위로] [아래로].
- `"keys": "auto"` 표는 보이지만 못 고침. 더블클릭하면 안내와 [직접 적기로 바꾸기](지금 목록을 복사).

**페이지 더하기·지우기·순서**

- 패널 페이지 줄 끝에 [+ 새 페이지] [복제] [지우기] [◀] [▶].
- 새 페이지: id는 `page2`, `page3`…(패널에서 이름 바꾸기 가능, 영문·숫자·`_`만, 겹치면 안 됨). 처음 값은 바탕 검정, 제목 "새 페이지", 클릭할 때까지.
- `splash_layout.rpy`에 `define splash.page_order = ["logo", "page2", "warning", "controls"]`를 적습니다. 엔진은 이 목록이 있으면 그 순서로 보여 주고, 목록에 없는 설정 파일 페이지는 보여 주지 않습니다(지운 페이지). 새 페이지의 값은 `splash.layout["page2"]`에 전부 들어갑니다.
- 설정 파일에 있는 페이지를 지우면 설정 파일 글은 남고 순서에서만 빠집니다. 패널에 "숨긴 페이지 1개 [되살리기]".
- Lint: 순서에 있는데 어디에도 없는 id, 같은 id 두 번을 알림.

**저장**

- 지금처럼 `splash/splash_layout.rpy`에 바꾼 값만. 우선 순서: 엔진 기본 → `splash.default` → 페이지 → `splash_layout.rpy`.
- 글은 `_("…")`로 감싸 적고, 표는 `"keys": [ (_("키"), _("설명")), … ]`, 줄바꿈은 `\n`.
  ```renpy
  define splash.page_order = [ "logo", "warning", "page2", "controls" ]
  define splash.layout = {
      "warning": {
          "body": _("이 게임에는 깜빡이는 화면이 있습니다.\n주의해 주세요."),
          "title": _("주의"),
          "title_offset": (0, -12),
          "title_rotate": -3.0,
      },
      "page2": { "title": _("새 페이지"), "color": "#000000" },
  }
  ```
- 엔진에 새 값 이름(`*_offset`, `*_rotate`, `page_order`)을 더하고 Lint가 알아보게 합니다.
- 설정 파일 원래 글은 남고 편집기 글이 이깁니다. 패널에서 그 글 옆에 "편집기 글"과 [설정 파일 글로 되돌리기]. `splash_config.rpy` 머리 주석에 "편집기로 고친 값은 splash_layout.rpy에 있고 그쪽이 이깁니다".
- 이미 만든 번역(`game/tl`)은 원문이 바뀌면 맞지 않게 됩니다(렌파이 원래 동작). 안내에만 적습니다.

**앱**: 끌기·회전·늘리기·화면에서 고치기는 게임 창에서. 앱 패널에는 글 칸(제목, 본문, 안내, 보지 않기, 표 줄마다)과 페이지 단추. 본문 같은 여러 줄 글을 앱 `in` 칸이 못 받으면 `in`에 여러 줄 표시(`m`)를 더하고 `docs/LINK.md` 9장과 앱 코드를 같은 커밋에서 고칩니다.

**언어 고르기 페이지 (2026-12-16)**: pygaki 번역(`ui_kit/engine/language.rpy`, `pygaki_lang`)이 다국어를 켜고 스플래시 언어 고르기를 고르면 id `"language"` 페이지가 늘 맨 앞에 생깁니다(`splash.lang_raw()`, `order_ids()`가 앞에 붙이고 순서 파일에서는 뺌). 조작 안내 표 자리에 `LangList`(언어 이름을 그 언어 글꼴로)를 그리고, `SplashLayout.event`가 마우스 올리기·누르기와 ↑↓·Enter를 받아 `renpy.change_language` 뒤 다음 페이지로. 편집기에서는 지우기·옮기기·복제·이름 바꾸기를 막고 패널에 [언어 단추](색·올렸을 때 색·글자 크기·줄 사이·회전). 형식은 `docs/LINK.md` 16장.

**스플래시 중 F9 (2026-12-16)**: `splash.show()`가 지금 페이지 id를 `state.showing`에 두고(`splash.showing()`), F9는 편집기 탭의 `claim()`(기본 False)이 참인 탭을 먼저 엽니다 → 스플래시 페이지가 떠 있으면 [스플래시] 탭이 그 페이지를 고른 채 열림. 편집기를 닫으면 스플래시 탭 `on_close`가 `splash.refresh()` → `PageRun.tick`이 `"refresh"`를 돌려주고 `show()`가 같은 페이지를 고친 값(저장 안 한 값 포함)으로 다시 만듭니다(나타나기 없이, 최소 시간 건너뜀).

### 8-3. 새 화면 효과 

참고한 모양 (참고 그림·영상은 저장소에 두지 않음): 트레이싱지(흐림 + 우윳빛 막 + 종이 결), 색 망점 포스터, 홀로그램(가로줄 가림막 + 옆으로 번진 복사본 두 장 + 한 색으로 통일 + 빛 번짐), 나이트비전, 크기가 다른 네모 칸으로 갈라져 칸마다 조금 어긋나거나 다른 그림이 보이는 화면, 어두운 화면에 붉은 작은 파편이 흩날리는 화면, 손그림 애니메이션의 보일링(그림 테두리가 1/12초마다 1~2픽셀씩 떨리고 인쇄물 같은 고운 알갱이가 매번 바뀜).

모두 지금 효과(아스키, VHS, 게임보이)와 같은 방식, 화면 층에 거는 셰이더로 됩니다(`config.layer_transforms`, `screen_fx.register`). 파편도 셰이더 안에서 그려서(그림 없이, 칸마다 해시로 조각 하나) 다른 효과처럼 자리에 넣습니다.

| 이름 | 한글 이름 | 하는 일 | 주요 값 | 되는지 |
|---|---|---|---|---|
| `tracepaper` (5.1에서 뺌, 없음) | 트레이싱지 | 화면을 흐리게(가우시안), 우윳빛 막을 덮고, 종이 결 노이즈와 살짝 바랜 색 | `blur`(픽셀), `veil`(막 진하기), `veil_color`, `grain`, `fade`(바램) | 됨. 흐림은 렌파이 `blur`(8.1+)처럼 두 번 나눠 그리기(가로, 세로) |
| `halftone` | 망점 | 화면을 망점으로. 흑백 한 색 또는 CMYK 네 색 겹침, 점·선 모양 | `mode`(`"mono"`, `"cmyk"`), `cell`(점 간격), `shape`(`"dot"`, `"line"`), `angle`, `ink`, `paper` | 됨. 한 번 그리기 셰이더 |
| `glitch` | 무작위 글리치 | 평소에는 깨끗하다가 가끔 무작위로 화면이 가로 띠로 찢기고, 블록이 밀리고, 색이 갈라짐 | `rate`(초당 횟수), `length`(한 번 길이), `strength`, `blocks`, `rgb_split` | 됨. 시간으로 정하는 무작위(`u_time` 칸 해시). 글자 효과 `blockglitch`, VHS 코드를 같이 씀 |
| `hologram` | 홀로그램 | 한 색(기본 하늘색)으로 통일 + 가로 주사선 가림막 + 옆으로 번진 복사본(두 겹) + 빛 번짐 + 살짝 떨림 | `color`, `lines`(줄 간격), `line_dark`, `smear`(번짐 거리 두 개), `glow`, `flicker` | 됨. 화면 전체에도, 이미지 하나에도(`show ghost at screen_fx.image_fx("hologram")`) |
| `nightvision` | 나이트비전 | 밝기만 남겨 초록 한 색, 어두운 곳 노이즈, 가장자리 어둡게, 살짝 번짐 + 화면 글(「Standard NVG」, 「40° FOV」, 녹화 시간, [ZOOM]) | `color`, `gain`, `noise`, `vignette`, `hud`(켬/끔), `hud_text`(왼쪽 위 글 목록), `timer`(켬/끔) | 됨. 화면 글은 셰이더가 아니라 효과가 켜질 때 함께 띄우는 스크린(`screen_fx_hud`), 시간은 게임 시간으로 셈 |
| `shards` | 파편 흩날림 | 화면 위로 작은 뾰족한 조각이 바람에 날리듯 흩날림. 깊이 세 겹(먼 조각은 작고 흐리고 느림), 조각마다 돌고 깜빡임. 화면은 그대로 보이고 그 위에 조각만 얹힘 | `count`(양, 0~400개 정도), `colors`(색 1~3개, 조각마다 무작위), `size`(크기 범위 두 개), `speed`, `direction`(도), `spread`, `spin`, `twinkle`, `depth_blur` | 됨. 칸 나눔 + 해시로 칸마다 조각 하나를 움직여 그림(그림·스프라이트 없이 셰이더 한 번). `count`는 칸 밀도로 바꿈 |
| `boil` | 지글거림 | 화면 전체가 손그림 애니메이션처럼 계속 지글거림: 테두리가 조금씩 떨리고 고운 알갱이가 매번 바뀜. 떨림은 뚝뚝 끊겨서(초당 `fps`번) 손그림 느낌 | `amount`(떨림 픽셀, 기본 1.5), `fps`(기본 12), `scale`(떨림 무늬 크기), `grain`, `grain_size`, `soft`(살짝 번짐) | 됨. 시간을 `fps`로 끊은 노이즈만큼 화면을 밀고, 알갱이를 덧씌우는 셰이더 한 번 |
| `tiles` (5.3에서 `collage`로 바꿈, 아래) | 조각 어긋남 | 화면을 크기가 다른 네모 칸(격자에 맞춘 1×1~3×2 칸)으로 나누고, 칸마다 조금 밀리거나 확대되거나 색이 바뀜. 칸 나눔은 `shuffle`초마다 새로. 칸 테두리에 가는 선 | `grid`(기본 칸 크기), `offset`(최대 밀림), `zoom`(칸 안 확대), `tint`, `tint_amount`, `lines`, `shuffle`(초, 0이면 고정) | 됨. 칸 나눔은 격자 칸마다 해시로 정해서 셰이더 한 번에 그림 |

- **`collage` 포토 콜라주 (2026-11-10)**: `tiles`(격자 칸으로 나눠 서로 붙은 칸이 어긋남)를 없애고 바꿈. 화면 가운데 `area` 비율 안에 네모 조각 `count`장(1~10)을 해시로 놓고, 셰이더가 0~9번을 차례로 그려 마지막에 덮은 조각이 보임(겹침). 조각 크기는 가운데 범위에 대한 비율(`size_min`~`size_max`), `strips` 확률로 가는 띠. 자리는 해시 둘의 평균이라 가운데에 몰림. 조각 안은 조각 가운데를 기준으로 `zoom` 확대, `offset` 밀림(같은 장면을 다시 찍은 사진처럼), `shade` 밝기 차이, `tint_amount` 확률로 `tint` 물들이기. 조각 안쪽 가장자리에 `line_width` 선(`line_color`, 기본 하양), 조각 밖 오른쪽 아래로 `shadow` 그림자. 조각마다 바꾸기 간격(`shuffle`×0.7~1.6)과 시작 때가 달라 몇 장씩 바뀜. 예전 이름은 `screen_fx.ALIASES`(`"tiles"` → `"collage"`)와 `screen_fx.alias()`로 `shaders`, `use`, `set_overlay`, `set_values`, `image_fx`, `norm_slots`, `resolve`, 지금 덮개에서 바꿔 읽음. `TileSwap` 전환은 `collage.rpy`에 그대로(셰이더 이름 `collage.swap`, 유니폼 `u_collage_swap_*`).
- `tiles`는 장면 전환으로도 씁니다: `scene bg2 with screen_fx.TileSwap(1.0)` → 칸마다 다른 때에 옛 장면에서 새 장면으로 바뀜(영상의 앞부분). 렌파이 `Dissolve`처럼 옛 장면·새 장면 두 장을 받아 셰이더로 그리는 전환이라 됩니다.
- 이미지 하나에 거는 효과: `hologram`, `halftone`, `tiles`(지금 `collage`), `nightvision`은 이미지 `at`로도 씁니다(`screen_fx.image_fx(이름, **값)`). 편집기 이미지/영상 탭에 [효과] 칸을 더해 고른 이미지에 겁니다(원고에 `at` 적기, pygaki 원고는 `stage_layout.rpy`).

**셰이더 자리는 지금처럼 두 개** (2026-11-09 사용자와 정함): 1번(기본 효과)과 2번(덮개) 두 자리를 그대로 두고, 효과 종류만 늘립니다. 한때 3번 자리를 만들었다가 뺐습니다. 더 겹치고 싶으면 이미지 하나에 거는 효과(`image_fx`)를 같이 씁니다.

2단계에서 만든 것 (2026-11-09): `screen_fx.image_fx()`, `screen_fx.set_values()`, `screen_fx.ShaderSwap` 전환 틀(`TileSwap`은 `tiles` 효과와 같이 3단계에서).

3단계에서 만든 것 (2026-11-09): `glitch`, `boil`, `halftone`, `hologram`, `nightvision`(+화면 글 스크린 `nightvision_hud`), `tiles`(+`screen_fx.TileSwap`). **`tracepaper`(트레이싱지)는 만들었다가 2026-11-09 사용자와 정해서 뺌** (위 표의 줄은 기록으로 남김). 위 표와 다른 점:
- `glitch`의 세기 값 이름은 `amount`(`strength`는 모든 효과의 전체 세기라서). 편집기에서 모양을 보며 고르게 `always`(늘 망가짐)를 더함. 코드는 VHS·글자 효과와 나누지 않고 `glitch.rpy` 안에 따로 씀(플러그인을 따로 넣어도 돌게)
- `hologram`의 번짐 거리는 `smear`, `smear2` 두 값. 이미지에 걸 때 쓰는 `opacity`를 더함
- `nightvision`의 화면 글은 `hud_text`(줄바꿈 `
`), `zoom_text`, 글꼴은 `nightvision.hud_font`, `hud_size`. 동그란 테두리 `scope`를 더함
- `tiles`의 다른 그림 칸 비율은 `swap`, 선 두께·색 `line_width`, `line_color`를 더함
- 새 효과는 모두 `with_overlay = False`(쓰는 동안 VHS 덮개를 기본으로 켜지 않음)
- 셰이더 함수(`fragment_functions`)에서는 효과 유니폼을 바로 못 읽음 → 인자로 넘김. 전환 셰이더(`ShaderSwap`)에서는 `u_lod_bias`도 못 읽음. GLSL에서 `gl_`로 시작하는 이름은 못 씀

**파편을 쓰는 예** (4단계에서 만듦, 2026-11-09)

```renpy
$ screen_fx.shaders("shards", "vhs_crt")
$ screen_fx.set_values("shards", count=80, colors=2, color="#d22", color2="#811", size_min=3, size_max=9, direction=200)
```

- 만든 것이 위 계획과 다른 점: 색은 목록 대신 `colors`(색 수 1~3) + `color`, `color2`, `color3`(편집기 색 칸이 값 하나씩이라), 크기는 `size_min`, `size_max`. 더한 값: `thin`(가늘기), `opacity`, `dim`(바탕 어둡게). 조각은 한쪽이 더 뾰족한 길쭉한 마름모, 돌기와 함께 판처럼 뒤집히며 빛이 바뀜. 칸의 1/4은 비워서 고르게 보이지 않게. 프리셋 `embers`, `ash`, `storm`, `dread`. `order` 59.
- 편집기 화면 효과 탭에서 고르면 양·색(세 칸)·크기·속도·방향 막대가 나옵니다. 값은 다른 효과처럼 `shards_config.rpy`에 적고, 편집기로 바꾸면 `shards_layout.rpy`에 저장됩니다.
- `screen_fx.set_values(이름, …)`는 새로 만드는 함수입니다. 게임 중에 효과 값을 바꾸고(세이브·되감기에 저장), `screen_fx.set_values(이름)`처럼 값 없이 부르면 설정대로 돌아갑니다. 모든 효과에 씁니다.
- 파편과 지글거림은 대사창 빼기(`exclude`)도 다른 효과와 같게 됩니다.

**대본 편집기**: 대사 줄 화면 효과 고르기(`pykaki/src/stage.ts`의 `FX_BASE`)에 새 이름 여덟 개를 더합니다. 플레이 미리보기는 지금처럼 이름만 보여 주고 효과는 그리지 않습니다. 효과 이름만 늘어서 내보내는 줄 모양(`fx=`, `screen_fx.shaders(…)`)은 그대로입니다.

### 8-4. 새 글자 효과 (`text_effects.glsl`)

**되는지 확인한 것**: 렌파이 글자 셰이더는 글자 하나를 "글자 폭 × 줄 높이" 네모 하나로 그리고(`renpy/text/text.py`, 줄의 글자 네모가 빈틈없이 이어짐), 외곽선 겹은 `u_text_main`(본 글자 1, 외곽선 0), `u_text_depth`로 가릴 수 있습니다. 그래서 글자마다 움직이기, 글자마다 네모 칠하기, 외곽선만 먼저 보이고 속은 나중에 채우기가 셰이더 하나로 됩니다. 모두 `text_effects.glsl`에 적으면 대본 편집기 미리보기에도 그대로 나옵니다.

| 이름 | 한글 이름 | 하는 일 | 주요 값 |
|---|---|---|---|
| `slidein` | 미끄러져 들어와 멈춤 | 한쪽에서 빠르게 미끄러져 들어와 관성으로 살짝 지나쳤다가 돌아와 멈춤. 글자마다 조금씩 늦게(`u__stagger`) 또는 줄 통째로(`u__stagger=0`) | `u__dir`(도, 기본 0 = 오른쪽에서), `u__distance`, `u__overshoot`, `u__duration`, `u__stagger` |
| `shake` | 살짝 흔들림 | 다 나온 뒤에도 글자마다 조금씩 떨림. 다른 효과와 같이 쓰기 좋음(`effect="slidein,shake"`) | `u__amount`(픽셀), `u__speed`, `u__rotate`(도) |
| `inkfill` (에서 뺌) | 외곽선에 색 채우기 | 처음에는 외곽선만 다 보이고, 속은 글자가 나오는 차례(cps)대로 색이 차오름. 아래에서 위로 차오르기 / 한 번에 켜지기 | `u__mode`(0 한 번에, 1 아래에서 위로), `u__duration`. 외곽선이 없으면 `@outline 2 #ffffff 0 0` |
| `glyphbox` | 글자마다 상자 | 글자 하나하나 뒤에 네모 상자. 상자가 먼저 나오고 글자가 찍힘, 상자마다 살짝 다른 크기·기울기 가능 | `u__box`(색), `u__ink`(글자 색, 비우면 원래 색), `u__pad`, `u__round`(모서리), `u__jitter`, `u__pop` |
| `stamp` | 도장 | 크게·살짝 기운 채 찍히며 줄어들고, 잉크 번진 결이 남음 | `u__color`, `u__rotate`, `u__grain` |
| `punch` (에서 뺌) | 튀어나오는 줌 | 화면 깊은 곳에서 커지며 튀어나오고 뒤로 잔상이 끌림 | `u__zoom`, `u__trail` |
| `squash` | 찌그러졌다 튕김 | 납작하게 눌렸다가 고무처럼 튕기며 원래 모양 | `u__amount`, `u__bounce` |
| `extrude` | 입체 글자 | 같은 글자를 비스듬히 여러 겹 깔아 두께를 만듦, 나올 때 두께가 자라남 | `u__depth`, `u__angle`, `u__shade` |

- 5단계 1차에서 만든 것 (2026-11-09): `slidein`, `shake`, `inkfill`, `glyphbox`. 겹치기 문법은 쉼표가 아니라 `|`(`effect="slidein|shake"`, 렌파이 `parse_textshader`). `glyphbox`는 줄 끝 빈 칸(가짜 글자 `a_text_pseudo_glyph`)은 빼고, 띄어쓰기에는 상자가 생김. `inkfill`의 외곽선 겹은 굵어진 글자에서 원래 모양을 빼서(8방향 erode, `u__line`) 테두리만 남김. 글자 자리는 `a_text_pos_rect`(x, y, 폭, 높이). 렌파이에 같은 이름 `flip` 효과가 있어서 뒤집기는 `flipin`으로.
- 5단계 2차에서 만든 것 (2026-11-09): `stamp`, `punch`, `squash`, `extrude`, `flipin`, `led`, `split`(`flipin`, `led`, `split`은 에서 뺌). 공용 조각 `ROTATE`가 `l__p`를 쓰므로 효과 안에서 같은 이름을 쓰지 않음.
- pygaki 플러그인 (2026-11-12) **pygaki 원고의 줄 끝 표시**: 표시(`# @l:` `# @node:` `# @end:`)가 문장 끝에 붙은 원고도 읽음(LINK.md 2장). `script_edit`의 `_pk_end`(줄 끝 표시), `_pk_above`(윗줄 표시), `_pk_mark`(둘 중 있는 것), `_pk_strip`(표시를 뗀 글), `_pk_tail_style`(그 원고가 줄 끝 형식인지)을 쓰고, `_pk_prepare`는 고른 줄의 표시가 윗줄에 있을 때만 넣을 자리를 한 줄 올림. 새 줄은 원고의 형식대로 씀(줄 끝 형식이면 `줄  # @l:새id`). 받아 적기 기록의 `code`에는 표시를 떼고 적음. `PK_END_MARKS = True`는 대본 편집기가 이 판인지 알아보는 이름이라 지우지 않음. `ui_editor._row_mark`(게임 줄 되돌리기), 화면 셰이더 칸의 `_tree_can_insert`, `existing_lines`, `_say_kw`도 두 형식을 읽음.
- pygaki 플러그인 (2026-11-11) **끈 효과**: `text_effects.rpy`의 `_tfx_read_off`가 `ui_kit/effects/effects_off.txt`(한 줄에 이름 하나, `#` 뒤는 설명, 없으면 다 켬)를 읽어 `say_style.TFX_OFF`에 둠. 등록(`register_textshader`, `ui_kit.imgfx.*`)은 그대로 다 하고 고르는 목록에서만 뺌: `say_style.tfx_off(이름)`, `say_style.tfx_listed(목록, keep)`, `tmenu.effect_names(keep, all)`(타이틀 글자 효과 버튼, 앱에 보내는 `state.title.effects`), `img_fx.listed(keep)`, 대사 탭 `effect_choices()`. 지금 쓰는 효과는 꺼져 있어도 목록에 남김. 형식은 LINK.md 8-2.
- pygaki 플러그인 (2026-11-10) **효과 폴더**: `text_effects.rpy`의 `_tfx_register`가 기본 파일 다음에 `ui_kit/effects/*.glsl`을 파일 이름 순서로 읽음(기본 파일의 `@part`를 물려받음). 파일마다 따로 읽어서 틀리면 그 파일만 건너뛰고 `TFX_ERRORS`에 (파일, 이유). 이름은 `[a-z][a-z0-9_]*`, 이미 있는 이름은 못 씀. `@effect`는 `TFX_EFFECTS`에 더해져 편집기 목록에도 나오고, `@transition`은 `TFX_TRANSITIONS`에 모여 `image_effects.rpy`(`init -9 python in img_fx`)가 셰이더 `ui_kit.imgfx.<이름>`으로 등록함(`u__`, `l__` 이름은 `u_imgfx_<이름>_`로 바꿈, 앞 그림 `tex0`, 새 그림 `tex1`, 진행 `u_imgfx_t`, 크기 `u_imgfx_size`). `img_fx.use(이름, 시간, 값=…)`이 전환 객체를 돌려줌. 없는 이름은 개발 모드에서 오류, 배포판에서 `dissolve`. GLSL이 틀리면 처음 그릴 때 렌파이 오류 화면(등록할 때는 못 잡음).
- pygaki 플러그인 (2026-11-10)에서 뺀 효과: `melt`, `mosh`, `flipin`, `led`, `split`(셰이더를 지움), 렌파이 기본 `typewriter`, `slowalpha`(목록에서만). 예전 원고의 지운 이름은 `text_effects.rpy`의 `REMOVED_EFFECTS`가 한 글자씩 나오기로 등록해서 오류가 나지 않음(예전 `u__` 값도 받기만 함).
- 여러 효과 겹치기(`effect="slidein|shake"`)는 렌파이 글자 셰이더가 원래 됩니다. 대본 편집기 미리보기도 이미 겹친 효과를 그립니다.
- `glyphbox`는 띄어쓰기에도 상자가 생깁니다(글자 네모가 띄어쓰기 폭만큼 있음). 만들 때 확인해서, 띄어쓰기 칸을 알아낼 수 없으면 "띄어쓰기에도 상자" 그대로 두고 안내에 적습니다.
- 대본 편집기 미리보기(`pykaki/src/fx/`)가 `u_text_main`, `u_text_depth`, 외곽선 겹(`@outline`)을 렌파이와 같게 그리는지 확인합니다. `inkfill`, `glyphbox`, `extrude`가 이것에 기댑니다.
- 글자 움직임 참고 그림 중 고르지 않은 것: 글자 띠·3D 터널·원기둥·소용돌이·숫자 굴림·제목 바꾸기는 대사 한 줄 효과가 아니라서 이번에는 뺍니다. 그중 띠(12 사선 띠, 14 전광판 흐름, 16 출입 금지 테이프)는 공포 게임에 잘 맞아서 다음 판 "글자 띠 장식"으로 남깁니다.

**글 상자 꾸미기 (대사 스타일, 셰이더 아님)**: 아래 `bubble`, `pill`은 2.0에서 없앴습니다(사용자 2026-12-11). 원고에 남은 `box="bubble"`·`"pill"`, `tail=`, `bubble_…`, `pill_…`은 `text_box.rpy`가 받아서 상자 없이 그립니다(`RETIRED_KINDS`). 지금 글 상자는 그림/영상(`box="media"`)뿐입니다. 아래는 예전 기록

| 이름 | 하는 일 | 값 |
|---|---|---|
| `bubble` | 만화 말풍선 같은 흰 상자가 글을 둘러싸고 따라다님. 꼬리는 말하는 사람 쪽(이름 칸 자리나 `tail=(x, y)`). 글이 미끄러지거나 흔들리면 상자도 같이 | `bubble_color`, `bubble_border`(선 굵기, 색), `bubble_radius`, `bubble_padding`, `bubble_tail`, `bubble_pop`(튀어나오며 나타남) |
| `pill` | 글 둘레에 둥근 테두리. 속을 채울 수도, 선만 둘 수도, 살짝 기울일 수도 | `pill_line`(굵기, 색), `pill_fill`, `pill_padding`, `pill_rotate` |

- 대사 괄호 `(box="bubble")`, `(box="pill", box_rotate=-4)`. 편집기 대사 탭에 "상자" 칸.
- 상자 크기는 글 전체 크기에 맞춥니다(글이 다 나오기 전에도 상자는 다 큰 크기로 나타남). 둥근 네모는 그림 없이 셰이더로 그립니다(모서리 둥글기, 선, 꼬리).
- 참고 영상처럼 낱말마다 다른 자리의 상자는 대사 여러 줄을 각자 자리에 띄우는 것으로 합니다(대사 탭 위치 + `box`). 낱말마다 자동으로 나누기는 이번에는 안 합니다.
- 대본 편집기 미리보기: 상자는 CSS로 비슷하게 그립니다. 형식이 바뀌므로(`box=` 괄호 값) `docs/LINK.md` 2장과 `pykaki/src/types.ts`를 같은 커밋에서 고칩니다.
- 6단계에서 만든 것 (2026-11-09, `ui_kit/engine/text_box.rpy`): 렌파이 글(`Text`)은 background 스타일을 쓰지 않아서, 대사 괄호의 상자 값을 `what_background`의 `TextBox`로 넣고 `Text.render`를 감싸 그 값이 있을 때만 글 둘레에 상자를 깝니다(글 크기는 그대로라 배치가 안 바뀜). 상자는 `ui_kit.textbox` 셰이더(둥근 네모와 꼬리 세모의 거리 함수). 기울기는 상자와 글을 같이 돌림. 꼬리는 말하는 사람을 저절로 찾지 않고 방향이나 `(x, y)`로(글 그림은 화면 자리를 모름). 글자마다 움직이는 효과는 상자가 따라가지 않음. 값 이름은 `bubble_color`, `bubble_border`, `pill_line`, `pill_fill` 등 위 표 그대로, 더해서 `tail`, `box_rotate`, `*_tail_pos`, `*_tail_size`, `*_tail_width`, `*_text_color`. 기본 모양은 `say_style.box_styles`. 편집기 대사 탭 "상자" 칸(없음/말풍선/둥근 테두리, 꼬리, 기울기). pygaki 원고 줄에서는 칸을 숨김(7단계에서 대본 편집기와 같이).
- 글 상자 묶기·네 점 변형·그림 효과 (`text_box.rpy` `_wrap_media`): 그림을 배율만 걸어 그린 뒤, 묶었으면(`media_link`) 그림 기준 좌표(돌리기 전)에 글을 `-a0`만큼 돌리고 `media_zoom / z0`배로 놓아 한 장으로 모음. 그 판에 `media_quad`(그림 사각형 네 모서리 → 옮긴 네 점의 원근 행렬, `quad_homography`)를 `ui_kit.quadwarp` 셰이더로 씌우고(`warp_render`: 판 전체를 덮는 크기로 넓혀 그 안에서 역행렬로 원래 자리를 찾음, 너무 휘어 뒤로 넘어가면 그대로), `media_fx`면 효과 폴더의 그림 전환 셰이더(`ui_kit.imgfx.이름`)로 빈 그림 → 판을 돌린 뒤 `media_angle`만큼 돌려 휘기 전 그림 가운데가 글 가운데 + `media_offset`에 오게 놓음. 글만의 변형(`media_text_quad`)은 글 그림에 먼저 씌움. 그린 자리는 `say_style.GEOM`(글 그림 id → 숫자, init 뒤에 다시 넣지 않아 세이브에 안 들어감)에 남겨, pygaki editor가 모서리 점을 그리고(`geom_media_corners`, `geom_text_corners`) 끈 자리를 값으로 바꿈(`geom_media_q`, 글은 묶였으면 뉴턴법 `geom_text_q`). 선택지는 이 값이 하나라도 있으면 버튼 배경 대신 글의 `background`/`hover_background`에 그림/영상 상자를 넣어 같은 길로 그림(`choice_menu.rpy` `GROUP_KEYS`, `_media_box`). 글의 화면 자리는 편집 화면이 열렸을 때만 그 글 그림에 보이지 않는 포커스 표시(`mark_geom`, 빈 마스크라 마우스가 안 잡고 `keyboard_focus` 꺼짐)를 끼워 렌파이가 계산한 자리를 받음(`screen_origin`, 대사 탭. 없으면 스타일 값으로 짐작). 선택지는 버튼 포커스 영역이 모양(회전·기울기·확대·옮김)을 건 뒤의 자리이고 폭이 잘릴 때가 있어서, 가운데만 쓰고 크기는 글을 재서(+ `media_padding`) 구한 뒤 `cmenu_shape`과 같은 행렬(마우스가 위면 hover 값)을 걸어 점을 찍고, 끈 양은 그 역행렬로 되돌림(`editor_choice.rpy` `_place`). 점은 그릴 때마다 자리를 읽는 그림(`CornerDots`)이라 값을 바꿔 글 그림이 새로 생겨도 바로 따라옴. 점은 편집 패널 위에 그려서(`ui_editor_main`) 패널 밑의 점도 보이고 패널보다 먼저 집히며, 끄는 동안은 패널을 숨김(`state.corner_peek`). 자동 비키기는 [그림]일 때 점 전체를 감싸는 사각형을 피함(`dots_rect`). 끌기는 손을 뗄 때의 자리로 한 번 더 맞춤(빠르게 끌면 렌파이가 움직임 신호를 흘릴 때가 있음, `editor.rpy`)

### 8-5. 편집기와 앱

- 화면 효과 탭: 새 효과 여덟 개의 값 칸(막대, 색).
- 대사 탭: 등장 효과 목록에 새 효과, 효과 겹치기(두 개까지), 상자 칸.
- 이미지/영상 탭: 고른 이미지에 걸 [효과] 칸.
- 앱은 패널을 통째로 옮겨 받으므로(LINK.md 9장) 새 칸이 저절로 나옵니다. 따로 고칠 것은 위에 적은 여러 줄 `in`뿐입니다.

### 8-6. 성능과 조건

- 렌파이 8.5.3, gl2 렌더러 기준. 흐림(`tracepaper`)과 파편(`shards`) 많이는 1280×720에서 60fps를 목표로 하고, 시험 프로젝트에서 재 봅니다. 느리면 흐림은 절반 크기로 그린 뒤 키우고, 파편은 `count`를 줄입니다.
- 두 자리와 이미지 효과를 다 켜면 무거울 수 있어 편집기에 "지금 그리는 효과 수"를 보여 줍니다.
- 웹(렌파이 웹 빌드)·모바일은 지금처럼 확인하지 않습니다.

### 8-7. 만드는 순서

1. pygaki 플러그인: 가운데 화면, 끌기·회전·늘리기, 화면에서 글 고치기, 페이지 더하기·지우기·순서, 저장.
2. pygaki 플러그인 바탕: 이미지에 거는 효과, 값 바꾸기, 셰이더 전환 틀 (만듦).
3. 화면 효과: `glitch`, `boil`, `halftone`, `hologram`, `nightvision`(+화면 글), `tiles` (만듦). `tracepaper`는 뺌.
4. 파편 흩날림(`shards`) (만듦, 2026-11-09).
5. 글자 효과: `slidein`, `shake`, `inkfill`, `glyphbox`, 그다음 `stamp`, `punch`, `squash`, `extrude`, `flip`, `led`, `split`.
6. 글 상자 `bubble`, `pill` (만듦).
7. 대본 편집기 목록·미리보기·LINK.md, 편집기 칸, README, `CUSTOM_GUIDE.md`, 공개용 구글 문서 수정안. (2026-11-09: 대본 편집기 상자 칸·효과 겹치기·`FX_BASE`·LINK.md 2장·`FEATURE` 3, 이미지 탭 [효과] 칸 만듦)
8. 묶음 태그: 사용자와 정해서 **v1.3**으로 (2026-11-09).

### 8-8. 사람이 볼 것

한글 입력기로 스플래시 제목 고치기, 회전한 글 고치기, 새 페이지가 게임을 껐다 켜도 순서대로 나오는지, 번역 만들기에 고친 글이 잡히는지, 효과마다 참고 그림과 비슷한지(특히 망점 CMYK, 홀로그램, 조각 어긋남), 두 자리와 이미지 효과를 다 켠 속도, 지글거림이 참고 영상처럼 손그림 느낌인지, 말풍선 꼬리 방향, 대본 편집기 미리보기와 게임이 같은지.

## 10. 효과 더하기 (효과 폴더, 2026-11-13)

참고한 모양(참고 영상·사이트는 저장소에 두지 않음, 코드는 가져오지 않고 모양만 보고 새로 씀): TV 노이즈, 방송 조정 화면, 늘어진 비디오테이프, 색 점멸, 오래된 게임 메뉴의 밀어 올리는 화면 전환, 물결 굴절, SVG 노이즈 변위 일렁임, 셰이더 모음 사이트의 효과 목록, 옛날 필름 영상, 유체로 녹는 그림, 유리 렌즈.

**그림 전환** (효과 폴더 `ui_kit/effects/`, `@transition`, 파일 하나에 하나. 엔진은 안 고침). 시간 값이 없어서 노이즈의 움직임은 진행 `l__t`로 셈(`u__frames` 등).

| 파일 | 한글 이름 | 하는 일 | `u__cut` |
|---|---|---|---|
| `static.glsl` | TV 지직 | 앞 화면 위로 흑백(색 섞기 가능) 노이즈가 짙어졌다 걷힘, 줄 흔들림, 흐르는 밝은 띠 | 0.5 |
| `calibrate.glsl` | 조정 화면 | 끊김 → 셰이더로 그린 조정 화면(`style` 0 컬러 바, 1 원 격자, 브라운관 느낌) → 끊김 → 새 화면 | 0.85 (`u__in`부터 나옴) |
| `tapestretch.glsl` | 테이프 늘어짐 | 가로 출렁임, 위아래 늘어짐과 처짐, 색 번짐, 흐르는 잡음 띠, 색 바램 | 0.5 |
| `blink.glsl` | 점멸 | `color`로 `count`번 고르게 깜빡임(가운데가 `(i+0.5)/count`), `on` 켜진 비율, `fade` 서서히 꺼짐. 이름 `flash`는 글자 효과가 쓰고 있어서 `blink`. 한 번 깜빡이는 시간 = 걸리는 시간 ÷ `count`(전환 셰이더는 진행만 알아서 초로 받지 못함). 대본 편집기 셰이더 전환 칸에서도 색·횟수를 고름(`FEATURE` 12) | 0.5 |
| `pushup.glsl` | 밀어 올리기 | 새 화면이 아래(`dir` 0~3)에서 밀고 들어옴, 경계를 따라오는 어두운 띠, 경계 빛과 화면 번쩍임, 움직임 번짐 | 없음 |
| `popup.glsl` | 툭 튀어나오기 | 감쇠 스프링으로 0에서 커졌다 지나쳐 제 크기(`bounce`, `wobble`), 커지는 빠르기만큼 세로로 늘고 줄 때 납작(`squash`). `only` 1이면 화면을 16x9 칸 가운데 점으로 훑어 앞·새 그림이 다른 칸의 둘레 네모를 찾고(반 칸 넓힘), 그 가운데(`base` 1이면 아래 끝)를 기준으로 키우고 그 네모 안의 다른 곳만 그림. 못 찾거나 `only` 0이면 `x`, `y` | |
| `rollin.glsl` | 돌며 나오기 | 둘레 네모(`popup`과 같은 훑기, `only` 0이면 화면 전체)를 `count`개 세로 띠로 나눠 띠마다 위아래로 이어 붙여(`fract`) `rolls`바퀴 돌다 세제곱 감속으로 멈춤(끝에 살짝 되돌아옴), 띠마다 `stagger`만큼 늦게. `dir` 0 번갈아. 빠르기만큼 세로로 여덟 번 읽어 번짐(`blur`) | |

셰이더가 바뀔 때의 전환으로도 `static`, `calibrate`, `tapestretch`, `blink`를 고름(대본 편집기 `SHADER_TRANS`, `FEATURE` 11, LINK.md 2장). 플러그인은 그림 전환 이름이면 무엇이든 받으므로 고친 곳 없음.

**화면 셰이더** (`screen_fx/engine/<이름>.rpy` + `<이름>_config.rpy`, 다른 효과와 같은 `ShaderEffect`. 모두 `with_overlay = False`, order 61, 63~69)

| 이름 | 한글 이름 | 하는 일 | 주요 값 |
|---|---|---|---|
| `waves` | 물결 | 한 점에서 동심원 물결이 퍼지며 굴절(`pulse` 초마다 `rings`개, 0이면 계속), 빗방울 물결(`drops`, 칸마다 정해진 때), 등성이 빛 | `center_x`, `center_y`, `amount`, `wavelength`, `speed`, `decay` |
| `wobble` | 일렁거림 | 펄린 노이즈 변위. 가로·세로 무늬 크기를 따로(`size_x`, `size_y`), 잔무늬, 흐름, 세기 출렁임, 위로 피어오름(아지랑이), `fps` 뚝뚝 끊기 | `amount`, `detail`, `speed`, `rise` |
| `filmgrain` | 옛날 필름 | 초당 `fps`번: 덜컹거림(가끔 크게), 바랜 색과 물드는 색, 깜빡임, 입자, 먼지 점(흰·검), 세로 긁힘 셋(몇 초씩 머묾), 머리카락(가끔 한 프레임씩 곡선), 가장자리 어둡게 | `grain`, `dust`, `scratches`, `hair`, `fade`, `tint` |
| `fisheye` | 어안렌즈 | `tan` 매핑으로 가운데 확대·가장자리 눌림, 채널마다 다른 반지름(색 번짐), `circle` 1이면 높이에 맞춘 원 안을 꽉 채운 렌즈 | `amount`, `zoom`, `chroma`, `circle`, `vignette`, `breathe` |
| `photocopy` | 복사기 | 어긋난 두 장 겹침, 대비·단계(`levels` 1이면 흑백), 토너 얼룩, 흰 빈 곳, 세로로 끌린 줄, 가장자리 그림자, 종이·토너 색 | `threshold`, `contrast`, `toner`, `streaks`, `paper`, `ink`, `fps` |
| `relief` | 양각 | 소벨 기울기로 면을 만들고 비스듬한 빛(확산 + 반짝임), 판 색, 원래 색 남기기, `invert` 음각, 도는 빛 | `depth`, `radius`, `angle`, `metal`, `shine`, `gloss` |
| `gradmap` | 그라데이션 맵 | 밝기 → 세 색(`shadow`, `mid`, `light`, `mid_pos`), `levels` 포스터화, 4x4 바이어 `dither`, 흐르는 색(`shift`) | `brightness`, `contrast` |
| `rings` | 동심원 어긋남 | 한 점을 둘러싼 고리마다 돌림·밀림·확대가 다르고 천천히 흔들림, `halves` 반으로 가름, 경계선 | `width`, `twist`, `shift`, `zoom`, `speed`, `line` |
| `liquid` | 액체 무늬 | 심플렉스 노이즈로 좌표를 두 번 휘고(`warp`, `curl`) 그 높낮이에 동심원 띠와 다섯 색 팔레트를 돌림. 원본은 같은 휨으로 비치고(`image_mix`, `image_warp`) 밝기가 띠에 더해짐(`image_lum`). 노이즈 함수는 webgl-noise(MIT, 문구는 엔진 파일) | `scale`, `rings`, `ring_flow`, `color_cycle`, `color1`~`color5` |

**글자 효과** (효과 폴더, `@effect`. 처음에 넣은 `drip` 녹아내리기는 사용자 말로 뺌: `REMOVED_EFFECTS`로 한 글자씩)

| 파일 | 한글 이름 | 하는 일 |
|---|---|---|
| `meltglitch.glsl` | 녹는 글리치 | 글자 네모를 아래로 `u__length`배 늘림(`vertex_20`에서 아래 꼭짓점의 `gl_Position.y`, `vertex_250`에서 `v_tex_coord.y`. 가짜 글자는 안 늘림). 가는 세로 줄마다 꼬리가 아래로 천천히 자라다가(줄마다 빠르기 0.7~1.5배, `u__speed`) 끝에서 흐려지고 다시 시작, 위쪽 16곳을 읽어 가장 진한 것을 남김(밝은 점이 끌린 꼬리). 빨강·초록·파랑을 다른 길이로(`u__split`), 꼬리만 밝게(`u__glow`), 가끔 가로 띠가 옆으로 튐(`u__jump`, 초당 `u__fps`번). `u__settle` 1이면 다 나오면 멈춤 |
| `backbox.glsl` | 뒤에 상자 | 맨 뒤 겹(`u_text_depth == u_text_max_depth`, 외곽선이 없으면 본 글자 겹)에 상자를 칠함. 글자 네모가 빈틈없이 붙어 있어서(렌파이 8.5.3에서 확인) 이음매가 없음. 점마다 `a_text_time`(꼭짓점마다 다름, 글자 안에서 이어짐)이 지금 + `u__lead`보다 이르면 칠해서 끊기지 않고 길어짐. 앞뒤 여백 `u__pad_x`: 줄 끝 빈 글자(오른쪽으로 넓힘), 줄 앞 빈 글자(Text 왼쪽 끝에 붙은 것, 왼쪽으로 넓힘), 줄 앞 빈 글자의 폭이 0이면(왼쪽 정렬) 줄 첫 글자를 왼쪽으로 넓힘. 바깥 모서리 `u__round`, 위아래 `u__top`·`u__bottom` 비율로 잘라 줄 사이 틈. `u__hide` 0이면 글자를 한꺼번에(노래방과 겹칠 때) |
| `karaoke.glsl` | 노래방 | 글자를 처음부터 다 보이고(`@cps`지만 숨기지 않음), `a_text_time`이 지금보다 이른 곳을 `u__color`(본 글자)·`u__outline`(외곽선 겹)으로 칠함. 경계 `u__soft`(글자 수), 경계 빛 `u__glow`, 안 칠한 글자 색 `u__base`·`u__base_amount`. `@outline 3 #000000 0 0`(대사에 외곽선이 없을 때). 상자와는 `backbox:u__grow=0:u__hide=0\|karaoke` |
| `droplets.glsl` | 물방울 | `gl_Position`(그림 픽셀) 공간에서 칸마다 물방울 하나, 3x3 이웃의 메타볼 장(모양은 각도 사인으로 일렁임). 장이 1을 넘는 곳에서 기울기로 굴절, 가운데 확대, 가장자리 색 갈라짐과 어두운 테, 빛 맺힘(본 글자 겹만). 외곽선 겹도 같이 휨. 글자 네모 안에서만 보임 |
| `boiling.glsl` | 끓기 | 1초에 `u__fps`번 바뀌는 번호(`u__frames`가 1 이상이면 그 수로 돌려 씀)를 씨앗으로, `fragment_340`에서 그림 픽셀 자리(`vertex_30`의 `gl_Position`) 값 노이즈 두 겹(덩어리 `u__grain`과 그 절반, 해시는 sin 없는 Dave Hoskins 꼴, MIT)만큼 `v_tex_coord`를 밀어 읽음. 번호는 `u__frames`가 0이어도 4096에서 다시 돎(해시에 큰 수가 안 들어가게). 렌파이 글자 셰이더는 글자 네모 밖에 여백을 줄 수 없어 폭이 크면(3픽셀 넘게) 네모 끝에서 획이 잘림 → 막대 최대 3. 외곽선·그림자 겹도 같이(`u_text_main`을 안 봄). 글자/초대로 나옴(`a_text_min_time`) |
| `shaking.glsl` | 흔들 | 같은 번호(4096에서 다시 돎)와 글자 번호로 sin 없는 해시로 정한 자리 옮김(`u__amount`)과 기울기(`u__tilt`, `@use ROTATE`)를 `vertex_30`에서. 기본 효과 `shake`(부드럽게 이어짐)와 달리 뚝뚝 바뀌고 몇 벌을 돌려 씀 |
| `rolling.glsl` | 돌며 나오기 | `vertex_20`의 `gl_Position - a_text_pos_rect.xy`(글자 네모 안 자리)로, `fragment_350`에서 세로 자리를 `fract`로 네모 높이 안에 이어 붙여 `u__rolls`바퀴 돌다 세제곱 감속으로 멈춤. 글자 번호 홀짝으로 방향 번갈아(`u__dir`), 빠르기만큼 여덟 번 읽어 번짐. 다 돌면 렌파이가 읽은 색 그대로. 외곽선 겹도 같이 |
| `inkbleed.glsl` | 잉크 번짐 | `vertex_20`에서 글자 네모를 `u__spread`+2픽셀 넓히고(가짜 글자 빼고) `vertex_250`에서 `v_tex_coord`도 같이. 제 글자 네모 안만 19곳 둥글게 흐려 읽고(옆 글자가 비치지 않게), 문턱(처음 0.14 → 0.5, 값 노이즈로 꿈틀 `u__goo`)으로 잘라 잉크 덩어리. 끝 15%에 렌파이 색으로 넘어가고, 넓힌 테두리는 제 네모 밖이라 지움(옆 글자를 두 번 그리지 않게) |
| `spray.glsl` | 스프레이 | `inkbleed`처럼 네모를 넓히고 흐려 읽되(12곳, 점마다 돌림) 덮인 정도를 칸(`u__dot`)마다의 해시와 견줘 점으로 뿌림. 흩어진 폭은 `u__spread`에서 `u__keep`×0.3배로 줄고, 뿌리는 동안 점이 1초에 `u__fps`번 바뀜(다 나오면 멈춤). 끝에는 깨끗한 글자를 군데군데 바래게 하고 둘레 점을 `u__keep`만큼 남김(0이면 렌파이 색 그대로) |
| `crack.glsl` | 금 가기 | `inkbleed`처럼 네모를 넓히고 제 네모 안만 읽음. 줄 전체 자리(`v__rect.xy + v__q`)를 30도 돌리고 1.8:0.7로 늘인 칸에서 3x3 보로노이(sin 없는 해시)로 조각을 찾아, 조각마다 해시로 정한 어긋남(`u__shift`)과 조각 가운데 둘레 기울기(`u__tilt`)로 거꾸로 옮겨 읽음. 깨진 정도는 `u__hit`에서 1을 넘게 튀었다 흔들리며 `u__keep`으로. 가장 가까운 두 점 거리 차로 틈(`u__gap`)을 지우고, 금 간 직후 틈 둘레를 하얗게(`u__flash`, 제 글자가 있던 자리만) |
| `fume.glsl` | 연기 속에서 | 네모를 `u__spread`×1.4 넓힘. 제 네모 안 19곳을 두 반지름으로 읽어 흐린 글자(점점 또렷)와 둘레 빛을 함께. 연기는 줄 전체 자리의 값 노이즈 두 겹이 진행만큼 흐르고, 글자 가운데 둘레 가우스로 가두어 피었다 걷힘. 빛과 연기는 거의 더하기(투명도는 조금만)로 얹어 옆 글자를 덮지 않음. 빛은 `u__glow`만큼 남음 |
| `refraction.glsl` | 굴절 | 네모를 옆으로만 넓힘. 줄 전체 x를 `u__slice` 띠로 나눠 띠마다 해시로 밀고 띠 안은 1보다 작게 늘여(뒤집히지 않게) 읽음. 세기는 진행 0.15부터 `u__keep`으로 풀림. 빨강·초록·파랑을 `u__chroma`만큼 다르게 밀어 읽고 투명도는 평균. 제 네모 안만 읽음 |
| `blackmail.glsl` | 협박 편지 | 네모를 넓히고(조각·밑 조각·기울기 몫) `vertex_30`에서 글자마다 크기·기울기·위아래를 해시로 흩고 툭 붙임. `fragment_350`에서 제 글자 네모를 8x8로 훑어 잉크 범위에 맞춘 조각을 그림(찍힌 곳이 없으면 띄어쓰기라 조각 없음). 여백·찢긴 폭은 잉크 높이 36픽셀 기준으로 비례. 조각은 밑 조각과 글자 조각 두 장, 찢은 조각은 값 노이즈 두 겹으로 가장자리를 흔들고 흰 결. 가로는 글자 칸 근처까지만(뒤 글자 조각이 앞 글자를 덮지 않게). 외곽선 겹은 그리지 않음 |

확인: 렌파이 8.5.3에서 `run_rpy.py`로 효과마다 그려 봄(전환은 고정 시간에 그려 진행 0.1~0.9), Lint 통과(템플릿, pygaki_branch), 대본 편집기 [효과]·[셰이더] 화면 갤러리에서 같은 코드로 그려짐. 소리(TV 지직)는 전환에 없음: `play sound`를 같이 적음.

**없는 효과는 기본값으로, 앱은 숨김만 (2026-11-14, 사용자 말)**: 효과 파일·셰이더 엔진을 지운 게임에서도 멈추지 않게 함.
- 글자 효과: `text_effects.rpy` `_tfx_safe_parse`가 렌파이 `renpy.text.shader.parse_textshader`를 감싸 모르는 이름을 `typewriter`로(대사 괄호, `{shader=}` 태그, `Text(textshader=)`, `|` 겹치기의 한쪽만 없어도). 원래 함수는 `_pygaki_orig_parse`
- 그림 전환: `img_fx.use`가 모르는 이름이면 `Dissolve(적은 시간 또는 0.5)` (개발 모드도 멈추지 않음)
- 화면 셰이더: `screen_fx.alias()`가 모르는 이름을 `"none"`으로(`shaders`, `use`, `title_shaders`, 세이브의 지금 값 …), `values=`의 모르는 이름은 건너뜀, `set_values`·`image_fx`는 아무 일도 안 함. 지운 셰이더의 이름공간(`waves.set()`, `waves.Toggle()` …)은 `init 900`에서 `SHIPPED` 목록을 보고 아무 일도 안 하는 함수로 채움(설정 파일까지 지웠으면 빈 이름공간을 만듦)
- 개발 모드에서는 이름마다 한 번 `renpy.notify`. 확인: 렌파이 8.5.3에서 없는 이름 여덟 가지와 엔진을 지운 복사본으로 돌려 봄
- 앱: [넣기]·[빼기]·[파일 넣기]·효과 모음을 없애고 [숨김]/[숨김 해제]만. 효과 모음 셋(`slide`, `mosaic`, `blinds`)은 효과 폴더 샘플로 옮김
