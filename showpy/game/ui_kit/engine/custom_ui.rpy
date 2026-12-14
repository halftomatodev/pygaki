################################################################################
## pygaki — 커스텀 UI 엔진 (커서·클릭 대기 표시·대사 소리·텍스트 속도·퀵메뉴)
##
## 이 파일은 고칠 필요가 없습니다. 설정은 custom_ui_config.rpy에서 하세요.
## custom_ui.enabled = False면 이 파일은 아무것도 바꾸지 않습니다 (렌파이 기본).
################################################################################

## options.rpy·screens.rpy보다 늦게 실행되어 기본값을 덮어쓰도록 합니다.
init offset = 1

init -10 python in custom_ui:

    import store
    from store import python_object

    VERSION = store.ui_kit.VERSION

    DEFAULTS = dict(
        enabled=True,
        layout={ },

        cursor=False,
        cursor_frames=[ ],
        cursor_hold=2,              # 24fps에서 그림 한 장을 몇 프레임 보여줄지 (1 또는 2)
        cursor_mode="software",     # "software" 24fps (렌파이가 그림) / "hardware" 렌파이 기본 커서 (최대 20fps)
        cursor_hotspot=(0, 0),
        cursor_fps=10,              # (3.0 전 이름. 지금은 안 씀)

        ctc=False,
        ctc_name="ctc_anim",
        ctc_frames=[ ],
        ctc_hold=2,                 # 24fps에서 그림 한 장을 몇 프레임 보여줄지 (1 또는 2)
        ctc_delay=0.1,              # (3.0 전 이름. 지금은 안 씀)
        ctc_all_characters=True,
        ctc_position="nestled",
        ctc_offset=(0, 0),          # 클릭 대기 표시를 옮길 x, y 픽셀 (오른쪽·아래가 +)

        typing_sound=None,
        typing_volume=1.0,
        typing_loop=True,
        typing_channel="typing",

        text_cps=None,
        quick_menu=True,
        )

    ## 편집기가 저장할 수 있는 값 (저장할 때 이 순서로 적습니다).
    EDIT_KEYS = ("text_cps", "typing_sound", "typing_volume",
                 "ctc", "ctc_frames", "ctc_hold", "ctc_offset",
                 "cursor", "cursor_frames", "cursor_hold", "cursor_mode", "cursor_hotspot",
                 "quick_menu")

    ## 커서·클릭 대기 표시 애니메이션은 초당 24프레임으로 고정 (3.0)
    FPS = 24
    MAX_FRAMES = 12     # 편집기에서 고를 수 있는 그림 수

    def hold_delay(hold):
        """그림 한 장을 hold 프레임 보여줄 때의 시간(초). 1 → 1/24초, 2 → 1/12초"""
        try:
            hold = int(hold)
        except Exception:
            hold = 2
        return max(1, hold) / float(FPS)

    class _Runtime(python_object):
        """편집기가 게임 실행 중에 저장한 값 (3.15).

        store 변수(custom_ui.layout)를 실행 중에 바꾸면 렌파이가 그 값을 게임 상태로 기억해서,
        저장 뒤 다시 불러오기(Shift+R 포함)를 하면 그 대사가 시작될 때의 옛 값이 새로 쓴
        custom_ui_layout.rpy 값을 덮습니다. 그래서 되감기와 저장에 들어가지 않는 보통 파이썬
        객체에 둡니다. 다시 불러오면 비워지고 파일 값을 씁니다."""
        layout = None
        pending = None      # 게임 안 편집기의 저장 안 한 값을 돌려주는 함수 (ctc_offset 미리 보기)

    runtime = _Runtime()

    def saved_layout():
        """편집기가 저장한 값: 이번 실행 중 저장한 것 → custom_ui_layout.rpy"""
        if runtime.layout is not None:
            return runtime.layout
        return globals().get("layout", None) or { }

    def cfg(name):
        """설정값. 편집기가 저장한 값(custom_ui_layout.rpy) → 설정 파일 → 기본값 순서."""
        g = globals()
        lay = saved_layout()
        if name in lay:
            return lay[name]
        if name in g:
            return g[name]
        return DEFAULTS[name]

    def on():
        return bool(cfg("enabled"))

    ## ── 클릭 대기 표시 ──

    def frame_at(frames, delay, st):
        delay = max(0.01, delay)
        if not frames:
            ## 이 장면에서는 없음: 빈 그림 (장면이 바뀌면 다시 봄)
            return store.Null(), 0.25
        n = int(st / delay) % len(frames)
        return store.renpy.displayable(frames[n]), delay

    ## ── 상자·장면마다 바꾸는 값 (PyKaki가 상자 첫 줄에 적음. docs/LINK.md 2장) ──
    ##   $ custom_ui.scene(typing_sound="audio/soft.ogg", ctc="gui/ctc/heart", cursor="gui/cursor/hand")
    ##   $ custom_ui.scene()     # 모두 대본 전체 값 → 게임 처음 값으로
    ##   $ custom_ui.scene(ctc="")   # 이 장면은 클릭 대기 표시 없음
    ## typing_sound=None이면 그 장면에서 대사 소리를 끔. ctc, cursor는 그림이 든 폴더(game 기준)이고
    ## 그 안의 그림을 이름 차례(1, 2, 10)로 돌림. ""이면 그 장면은 없음. 값은 세이브와 되감기에 남음(store.custom_ui_scene).
    ##
    ## 대본 전체 값: pygaki 대본 편집기의 [모든 상자]는 원고에
    ##   define custom_ui.script_ui = {"ctc": "gui/ctc", "cursor": "gui/cursor"}
    ## 로 적음. init에서 읽히니 게임을 켠 로고 화면부터 걸림.
    ## 찾는 차례: 장면 값 → 대본 전체 값 → 게임 처음 값(custom_ui.ctc, custom_ui.cursor를 켰을 때).
    ## 게임 처음 값을 꺼 두어도 장면 값이나 대본 전체 값이 있으면 나옴. 커서는 소프트웨어 커서로 (기본 커서 방식은 게임 처음 값만).

    _SCENE_KEEP = object()
    _frames_cache = { }

    def scene(typing_sound=_SCENE_KEEP, ctc=None, cursor=None):
        d = { }
        if typing_sound is not _SCENE_KEEP:
            d["typing_sound"] = str(typing_sound) if typing_sound else None
        if ctc is not None:
            d["ctc"] = str(ctc)
        if cursor is not None:
            d["cursor"] = str(cursor)
        if d != dict(getattr(store, "custom_ui_scene", None) or { }):
            store.custom_ui_scene = d

    def _scene():
        return getattr(store, "custom_ui_scene", None) or { }

    def folder_frames(folder):
        """그 폴더(바로 아래)의 그림을 이름 차례대로. 없으면 빈 목록."""
        folder = (folder or "").strip("/")
        if folder in _frames_cache:
            return _frames_cache[folder]
        import re
        def natural(n):
            return [ int(t) if t.isdigit() else t.lower() for t in re.split(r"(\d+)", n) ]
        out = [ ]
        for f in store.renpy.list_files():
            if f.startswith(folder + "/") and "/" not in f[len(folder) + 1:] and re.search(r"\.(png|webp|jpe?g)$", f, re.I):
                out.append(f)
        out.sort(key=natural)
        _frames_cache[folder] = out
        return out

    def _script_ui():
        """대본 전체 값 (원고의 define custom_ui.script_ui)."""
        v = globals().get("script_ui", None)
        return v if isinstance(v, dict) else { }

    def _frames(kind):
        """지금 쓸 그림: 장면 값 → 대본 전체 값 → 게임 처음 값. 없으면 빈 목록.
        폴더 값이 ""이면 없음, 폴더에 그림이 없으면 다음 차례로."""
        for src in (_scene(), _script_ui()):
            if kind in src:
                folder = src[kind]
                if not folder:
                    return [ ]
                fr = folder_frames(folder)
                if fr:
                    return fr
        if cfg(kind):
            return cfg(kind + "_frames") or [ ]
        return [ ]

    def ctc_shift():  # 설정 이름(define custom_ui.ctc_offset)과 겹치지 않게
        """클릭 대기 표시를 옮길 x, y 픽셀 (오른쪽·아래가 +). 잘못된 값이면 (0, 0)."""
        try:
            v = cfg("ctc_offset")
            if runtime.pending is not None:
                v = runtime.pending().get("ctc_offset", v)
            x, y = v
            x, y = int(x), int(y)
            ## 세로 글은 렌파이가 가로 판을 시계 방향으로 90도 돌려 그려서, 글 속 표시를 옮긴 값도 같이 돌아감
            ## (가로 판 x → 화면 아래, y → 화면 왼쪽). 화면 기준 (x, y)가 되게 거꾸로 돌려 줍니다
            ss = getattr(store, "say_style", None)
            if ss is not None and getattr(ss, "vertical_now", [ False ])[0]:
                return y, -x
            return x, y
        except Exception:
            return 0, 0

    class _Shift(store.renpy.Displayable):
        """자리(크기)는 그대로 두고 그림만 dx, dy만큼 옮겨 그림.
        글 속에 붙인 그림(nestled)은 xoffset 같은 자리 값을 무시해서 직접 옮겨 그립니다."""

        def __init__(self, child, dx, dy, **kwargs):
            super(_Shift, self).__init__(**kwargs)
            self.child = child
            self.dx = dx
            self.dy = dy

        def render(self, width, height, st, at):
            cr = store.renpy.render(self.child, width, height, st, at)
            w, h = cr.get_size()
            rv = store.renpy.Render(w, h)
            rv.blit(cr, (self.dx, self.dy))
            return rv

        def visit(self):
            return [ self.child ]

    def _ctc_frame(st, at):
        d, delay = frame_at(_frames("ctc"), hold_delay(cfg("ctc_hold")), st)
        dx, dy = ctc_shift()
        if dx or dy:
            d = _Shift(d, dx, dy)
        return d, delay

    def _setup_ctc():
        ## 게임 처음 값이 꺼져 있어도 걸어 둠: 장면 값·대본 전체 값이 생기면 나오고, 없으면 빈 그림
        if not on():
            return

        name = cfg("ctc_name")
        store.renpy.image(name, store.DynamicDisplayable(_ctc_frame))

        if not cfg("ctc_all_characters"):
            return

        ## ctc를 따로 지정하지 않은 모든 캐릭터에 기본으로 적용
        disp = store.renpy.displayable(name)
        pos = cfg("ctc_position")

        for v in list(vars(store).values()):
            if isinstance(v, store.ADVCharacter):
                if v.display_args.get("ctc", None) is None:
                    v.display_args["ctc"] = disp
                    v.display_args["ctc_position"] = pos

    ## ── 마우스 커서 ──

    def _cursor_frame(st, at):
        return frame_at(_frames("cursor"), hold_delay(cfg("cursor_hold")), st)

    def _setup_cursor():
        if not on():
            return

        hx, hy = cfg("cursor_hotspot")

        if cfg("cursor") and cfg("cursor_frames") and cfg("cursor_mode") == "hardware":
            ## 렌파이 기본 커서: 운영체제가 그려서 반응이 가장 빠르지만 초당 20프레임으로만 돌아감
            repeat = max(1, int(cfg("cursor_hold") or 1))
            frames = [ ]
            for f in cfg("cursor_frames"):
                frames.extend([ (f, hx, hy) ] * repeat)
            mouse = dict(store.config.mouse or { })
            mouse["default"] = frames
            store.config.mouse = mouse
            return

        ## 소프트웨어 커서: 렌파이가 화면에 직접 그림. 24fps가 정확하고 그림 크기 제한이 없음
        ## 렌파이는 화면을 새로 그릴 때마다 config.mouse_displayable()을 물음: 지금 그릴 그림이 없으면 None(운영체제 커서)
        d = store.DynamicDisplayable(_cursor_frame)
        _mouse.d = _Mouse(d, hx, hy)
        store.config.mouse_displayable = _mouse_now

        ## 화면 효과가 있으면 화면 효과 안에도 그릴 수 있게 넘겨줌 (screen_fx.cursor, 4.2)
        sfx = getattr(store, "screen_fx", None)
        if sfx is not None and hasattr(sfx, "set_cursor_source"):
            sfx.set_cursor_source(d, hx, hy)

    class _MouseHolder(python_object):
        d = None

    _mouse = _MouseHolder()

    def _mouse_now():
        if _mouse.d is None or not _frames("cursor"):
            return None
        return _mouse.d

    def _inside_fx():
        """커서를 screen_fx가 화면 효과 안에 그리는 중인지."""
        sfx = getattr(store, "screen_fx", None)
        try:
            return sfx is not None and sfx.cursor_inside()
        except Exception:
            return False

    class _Mouse(store.MouseDisplayable):
        """맨 위 커서. 화면 효과 안에 그리는 동안에는 비워 둠 (운영체제 커서는 계속 숨김)."""

        def render(self, width, height, st, at):
            if _inside_fx():
                store.renpy.redraw(self, 0.25)
                return store.renpy.Render(width, height)
            return super(_Mouse, self).render(width, height, st, at)

    ## ── 대사 출력 소리 ──
    ## 모든 캐릭터에 자동으로 적용됩니다.
    ## 캐릭터마다 바꾸려면:  Character("이름", cb_typing_sound="audio/other.ogg")
    ## 그 캐릭터만 끄려면:   Character("이름", cb_typing_sound=None)

    _NOT_SET = object()

    def typing_callback(event, interact=True, typing_sound=_NOT_SET, **kwargs):
        if not interact or not on():
            return

        ## 대사 줄 괄호의 cb_typing_sound= → 캐릭터에 정한 소리(cb_typing_sound) → 장면 값(custom_ui.scene) → 게임 처음 값
        if typing_sound is not _NOT_SET:
            sound = typing_sound
        elif "typing_sound" in _scene():
            sound = _scene()["typing_sound"]
        else:
            sound = cfg("typing_sound")
        channel = cfg("typing_channel")

        if event == "show_done":
            if not sound:
                return

            ## 글자가 한 번에 다 나오는 경우(속도 최대, 넘기기 중)에는 소리를 내지 않음
            if store._preferences.text_cps == 0 or store.config.skipping:
                return

            store.renpy.music.play(sound, channel=channel, loop=cfg("typing_loop"), relative_volume=cfg("typing_volume"))

        elif event in ("slow_done", "end"):
            store.renpy.music.stop(channel=channel)

    def _setup_typing():
        if not on():
            return

        channel = cfg("typing_channel")

        if not store.renpy.music.channel_defined(channel):
            store.renpy.music.register_channel(channel, "sfx", loop=cfg("typing_loop"))

        if typing_callback not in store.config.all_character_callbacks:
            store.config.all_character_callbacks.append(typing_callback)

    ## ── 퀵메뉴 ──
    ## 새 게임을 시작할 때 quick_menu 값을 정합니다. (불러온 세이브는 저장된 값 유지)

    def _start_quick_menu():
        if on():
            store.quick_menu = cfg("quick_menu")

    ## ── 텍스트 출력 속도 ──
    ## 처음 실행할 때(또는 설정 값을 바꿨을 때)만 적용하고, 그 뒤로는 플레이어가
    ## 환경설정에서 고른 값을 그대로 둡니다.
    ##
    ## options.rpy의 default preferences.text_cps와 같이 두 번째 default 문을 쓰면
    ## 두 값이 번갈아 기록되어 게임을 켤 때마다 플레이어 값이 초기화되므로,
    ## 이 플러그인은 자기 기록(persistent._ui_kit_text_cps)을 따로 둡니다.

    def apply_text_cps():
        value = cfg("text_cps")

        if not on() or value is None:
            return

        ## 환경설정 "초기화"를 눌렀을 때도 이 값으로 돌아가도록
        store.config.default_text_cps = value

        p = store.persistent

        if p._ui_kit_text_cps != value:
            store._preferences.text_cps = value
            p._ui_kit_text_cps = value


init 990 python in custom_ui:
    ## 설정 파일을 다 읽은 뒤 실행됩니다.

    _setup_cursor()
    _setup_ctc()
    _setup_typing()

    store.config.start_callbacks.append(_start_quick_menu)

    ## 처음 실행할 때 렌파이가 적용하는 기본값(config.default_text_cps)을 이 값으로
    if on() and cfg("text_cps") is not None:
        store.config.default_text_cps = cfg("text_cps")

    ## 설정 값을 바꾼 뒤 처음 실행할 때 적용 (default 문이 실행된 직후마다 확인)
    if apply_text_cps not in store.config.after_default_callbacks:
        store.config.after_default_callbacks.append(apply_text_cps)

## 상자·장면마다 바꾼 값 (custom_ui.scene). 세이브와 되감기에 남음
default custom_ui_scene = { }
