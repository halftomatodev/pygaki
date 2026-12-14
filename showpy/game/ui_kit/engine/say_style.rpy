################################################################################
## pygaki — 대사 스타일 엔진
##
## 이 파일은 고칠 필요가 없습니다. 설정은 say_style_config.rpy에서 하세요.
##
## 대사 뒤 괄호에 짧은 이름으로 위치·글꼴·크기·색 등을 적으면
## 그 한 줄에만 적용됩니다.
##
##     t "글쎄, 난 봤다니까요." (x=520, y=264, size=30, color="#aa0000")
##     e "어디 갔었어?" (name_x=820, name_y=-60, cps=20, effect="jitter")
##
## say_style.enabled = False면 괄호의 짧은 이름(x, size...)은 무시하고
## 캐릭터 기본값으로 보여줍니다. (렌파이 원래 이름 what_xpos 등은 그대로 적용)
################################################################################

init -10 python in say_style:

    import store

    VERSION = store.ui_kit.VERSION

    DEFAULT_ALIAS = {
        "x": "what_xpos",
        "y": "what_ypos",
        "pos": "what_pos",
        "font": "what_font",
        "size": "what_size",
        "color": "what_color",
        "outline": "what_outlines",
        "spacing": "what_line_spacing",
        "bold": "what_bold",
        "italic": "what_italic",
        "kerning": "what_kerning",
        "width": "what_xmaximum",
        "align": "what_text_align",

        ## 대사 나오는 속도 (예전 배율. 지금은 아래 cps=1초에 몇 글자를 씁니다. 예전 원고를 위해 남겨 둠)
        "speed": "what_slow_cps_multiplier",

        ## 대사 나오는 속도 (1초에 몇 글자. 플레이어의 텍스트 속도 설정과 상관없이 이 값으로)
        "cps": "what_slow_cps",

        ## 대사 등장 효과 (렌파이 텍스트 셰이더: "dissolve", "typewriter", "wave"...)
        "effect": "what_textshader",

        ## 이름 상자 위치 (대사 창 왼쪽 위 기준). 이름 배경 그림도 같이 움직입니다.
        "name_x": "namebox_xpos",
        "name_y": "namebox_ypos",

        ## 이름 글자
        "name_font": "who_font",
        "name_size": "who_size",
        "name_color": "who_color",
        }

    ## 편집기가 다루는 짧은 이름 (저장·복사할 때 이 순서로 적습니다).
    EDIT_KEYS = ("x", "y", "size", "font", "color", "cps", "speed", "effect",
                 "name_x", "name_y", "name_size", "name_font", "name_color")

    ## 편집기가 "이 값은 원고에서 지움"을 나타낼 때 쓰는 표시
    REMOVE = "__ui_kit_remove__"

    _previous = None

    ## 편집 상태는 되감기(롤백)에 영향받지 않습니다. (편집기의 '다시 보기'가 되감기를 씀)
    class _State(store.NoRollback):
        def __init__(self):
            self.last = None            # 마지막으로 보여준 대사 줄 (편집기용)

            ## 편집기 (editor/editor_say.rpy가 씀)
            self.editing = False
            self.line_edits = { }       # (파일, 줄) -> {짧은 이름: 값}  원고에 아직 안 쓴 값
            self.saved = { }            # (파일, 줄) -> {짧은 이름: 값}  원고에 썼지만 다시 불러오기 전인 값
            self.name_shape = None      # 지금 대사 이름 칸의 (배율 (가로, 세로), 회전, 네 점 변형). text_box.rpy가 이름 칸을 그릴 때 씀
            self.keep_tag = None        # 지금 줄이 상자 끝까지 남는 대사(retain=True)면 그 화면 태그 "_retain_번호" (layer_order.rpy get_screen)
            self.kept = { }             # 남긴 화면 태그 → 그 줄의 기록 (LineInfo). 게임 안 편집기가 남긴 대사를 고칠 때 씀

    state = _State()

    def is_on():
        return bool(globals().get("enabled", True))

    def alias_map():
        a = dict(DEFAULT_ALIAS)
        a.update(globals().get("alias", { }) or { })
        return a

    def native(name):
        """짧은 이름 → 렌파이 속성 이름 (what_xpos 등)."""
        return alias_map().get(name, name)

    def short_name(native_name):
        for k, v in alias_map().items():
            if v == native_name:
                return k
        return native_name

    def character_name(who):
        """캐릭터 객체의 변수 이름. (define t = Character(...) 이면 "t")"""
        if who is None:
            return "narrator"
        for k, v in vars(store).items():
            if v is who and not k.startswith("_"):
                return k
        return None

    class LineInfo(store.python_object):
        pass

    def _needs_textshader(who):
        """지금 줄의 글에 {shader=} 태그가 있는데 등장 효과가 정해진 곳이 없는지."""
        try:
            if store.config.default_textshader:
                return False
            node = store.renpy.game.script.lookup(store.renpy.game.context().current)
            what = getattr(node, "what", None)
            if not isinstance(what, str) or ("{shader=" not in what and "{hscale=" not in what):
                return False
            if who is None:
                who = store.narrator
            return not getattr(who, "what_args", { }).get("textshader")
        except Exception:
            return False

    ## ── 장평 (글자 가로 비율) ──
    ##     e "보통 글 {hscale=0.8}좁은 글{/hscale} 보통 글"      (대본 편집기 글 고르기 [장평], FEATURE 47)
    ## 렌파이 글에는 가로 비율이 없어서, 고른 글을 {size=*0.8}로 줄이고(가로 간격은 렌파이가 그 크기로 다시 짬, 영문도 맞음)
    ## 셰이더(pygaki_hscale, text_effects.rpy)로 세로만 기준선에서 1/0.8배 늘여 원래 높이로 되돌립니다.
    ## 렌파이의 {shader=} 태그는 그 글의 등장 효과를 갈아 끼우므로, 이 줄의 효과(HSCALE_FX)와 "pygaki_hscale|효과"로 합칩니다.
    ## 안에 든 {shader=이름}도 같이 합칩니다. 대사 글에만 씁니다(등장 효과가 없는 글에서는 렌파이가 멈춤)
    HSCALE_FX = [ None ]

    def _hscale_tag(tag, argument, contents):
        try:
            w = float(argument)
        except Exception:
            return contents
        w = max(0.3, min(3.0, w))
        if abs(w - 1.0) < 0.001 or not HSCALE_FX[0]:
            return contents
        TT = store.renpy.TEXT_TAG
        sh = "pygaki_hscale:u__h=%g|" % (1.0 / w)
        out = [ (TT, "size=*%g" % w), (TT, "shader=" + sh + HSCALE_FX[0]) ]
        for kind, text in contents:
            if kind == TT and text.startswith("shader="):
                text = "shader=" + sh + text[len("shader="):]
            out.append((kind, text))
        out += [ (TT, "/shader"), (TT, "/size") ]
        return out

    store.config.custom_text_tags["hscale"] = _hscale_tag

    def _line_what():
        try:
            node = store.renpy.game.script.lookup(store.renpy.game.context().current)
            what = getattr(node, "what", None)
            return what if isinstance(what, str) else ""
        except Exception:
            return ""

    _ruby_cache = { }

    def _ruby_style(who, kwargs):
        """루비가 있는 줄의 루비 스타일.

        렌파이는 루비 글에 style ruby_text를 쓰는데, 두 가지가 걸립니다.
        - 대사에 글자 효과(textshader)가 있으면 루비 스타일에도 같은 효과가 있어야 합니다
          (없으면 "The ruby style removes a textshader" 오류로 멈춤). 그래서 이 줄의 효과를 그대로 넣습니다.
        - 기본 ruby_text는 본문 기준선에 붙어 글에 겹칩니다. 게임에서 ruby_text의 yoffset을 따로 정하지 않았으면
          본문 크기의 절반 크기로 본문 바로 위에 올리고, 줄 위에 그만큼 자리를 둡니다.
        루비 글의 크기·색은 PyKaki 태그 상자가 {rt} 안에 {size=}, {color=}로 그 자리에서 적습니다.
        """
        what = _line_what()
        if "{rt}" not in what and "{art}" not in what:
            return None
        ts = kwargs.get("what_textshader")
        if ts is None and who is not None:
            ts = getattr(who, "what_args", { }).get("textshader")
        if ts is None:
            ts = store.style.say_dialogue.textshader or store.config.default_textshader
        base = kwargs.get("what_size")
        if base is None and who is not None:
            base = getattr(who, "what_args", { }).get("size")
        if not isinstance(base, (int, float)):
            base = store.style.say_dialogue.size or 22
        custom = bool(store.style.ruby_text.yoffset)
        key = (ts, base, custom)
        st = _ruby_cache.get(key)
        if st is None:
            st = store.Style(store.style.ruby_text)
            st.textshader = ts
            if not custom:
                st.size = max(8, int(round(base * 0.5)))
                st.yoffset = -int(round(base * 0.85))
            alt = store.Style(store.style.altruby_text)
            alt.textshader = ts
            if not store.style.altruby_text.yoffset:
                alt.size = max(8, int(round(base * 0.5)))
                alt.yoffset = int(round(base * 0.6))
            st = (st, alt)
            _ruby_cache[key] = st
        rv = { "what_ruby_style": st[0], "what_altruby_style": st[1] }
        if not custom and not store.style.say_dialogue.ruby_line_leading:
            rv["what_ruby_line_leading"] = int(round(base * 0.55))
        return rv

    ## ── 세로 쓰기 띄어쓰기 ──
    ## 지금 보이는 대사가 세로 글인지 (custom_ui의 클릭 대기 표시 자리 조정이 화면 기준으로 옮기려고 봄)
    vertical_now = [ False ]

    _space_memo = { }

    def _space_px(who, kwargs):
        """이 대사 글꼴·크기의 가로 띄어쓰기 폭(픽셀). 렌파이로 "가 가"와 "가가"를 재서 뺍니다."""
        wa = getattr(who, "what_args", None) or { }
        props = { "style": wa.get("style", "say_dialogue") }
        for k in ("font", "size", "bold", "italic"):
            if k in wa:
                props[k] = wa[k]
            if ("what_" + k) in kwargs:
                props[k] = kwargs["what_" + k]
        key = repr(sorted(props.items()))
        if key not in _space_memo:
            try:
                w1 = store.renpy.render(store.Text(u"가 가", **props), 4000, 4000, 0, 0).get_size()[0]
                w0 = store.renpy.render(store.Text(u"가가", **props), 4000, 4000, 0, 0).get_size()[0]
                _space_memo[key] = max(1, int(round(w1 - w0)))
            except Exception:
                _space_memo[key] = None
        return _space_memo[key]

    import re as _re
    _TAG_SPLIT = _re.compile(r"(\{\{|\{[^{}]*\})")

    def narrow_spaces(s, px):
        """태그 밖의 띄어쓰기를 {space=px}로 (태그 안과 {{는 그대로)"""
        parts = _TAG_SPLIT.split(s)
        sp = "{space=%d}" % px
        for i in range(0, len(parts), 2):
            parts[i] = parts[i].replace(u" ", sp)
        return u"".join(parts)

    def vertical_filter(what):
        """config.say_menu_text_filters: 세로 쓰기 대사(what_vertical=True)면 띄어쓰기를 가로 글 폭으로.
        렌파이는 화면에 넘긴 글이 이 글과 같은지 보고 글자 나오는 차례도 이 글로 세서, 대사를 처리하기 전 여기서 바꿉니다"""
        try:
            if u" " not in what or not is_on():
                return what
            node = store.renpy.game.script.lookup(store.renpy.game.context().current)
            ai = getattr(node, "arguments", None)
            if not isinstance(node, store.renpy.ast.Say) or ai is None:
                return what
            if not any(n == "what_vertical" for n, _ in ai.arguments):
                return what
            _, kw = ai.evaluate()
            if not kw.get("what_vertical"):
                return what
            who = store.renpy.python.py_eval(node.who) if node.who else getattr(store, "narrator", None)
            px = _space_px(who, kw)
            return narrow_spaces(what, px) if px else what
        except Exception:
            return what

    def say_arguments(who, *args, **kwargs):
        a = alias_map()

        ## extend "글"(앞 대사에 이어서): 화자는 앞 대사의 캐릭터로 봅니다 (편집기 캐릭터 값, 효과·루비 판단)
        orig_who = who
        if who is getattr(store, "extend", None) and hasattr(who, "get_who"):
            try:
                who = who.get_who()
            except Exception:
                pass

        ## 편집기용: 이 줄의 정보 기록 (원고에 적힌 값 그대로)
        info = LineInfo()
        info.who = who
        info.kwargs = dict(kwargs)
        info.filename, info.linenumber = store.renpy.get_filename_line()
        info.injected = False
        state.last = info

        ## 편집기가 열려 있으면, 이 줄에서 고치는 중인 값을 같이 보여줍니다.
        ## (편집기가 "다시 보기"로 같은 줄을 다시 보여줄 때 쓰임)
        if state.editing:
            key = (info.filename, info.linenumber)
            extra = dict(state.saved.get(key, { }))
            extra.update(state.line_edits.get(key, { }))
            if extra:
                kwargs = dict(kwargs)
                for k, v in extra.items():
                    n = a.get(k, k)
                    for old in [ o for o in kwargs if a.get(o, o) == n ]:
                        del kwargs[old]
                    if not (isinstance(v, str) and v == REMOVE):
                        kwargs[k] = v
                info.injected = True

        ## 상자 끝까지 남기기 (retain=True, 렌파이 원래 값): 남길 화면 태그를 미리 알아 둡니다 (_keep_prepare)
        if kwargs.get("retain"):
            _keep_prepare()

        ## 이름 칸 크기·회전·네 점 변형(name_zoom, name_angle, name_quad)도 렌파이 속성이 아니라서 꺼냅니다 (text_box.rpy name_wrap)
        name_args = { k : kwargs.pop(k) for k in NAME_SHAPE_KEYS if k in kwargs }
        state.name_shape = name_shape(name_args, keep=state.editing) if is_on() else None

        ## 앞뒤(layer_z: 그림과 같은 층의 zorder, order: 이름·그림·글 차례)도 렌파이 속성이 아님 (layer_order.rpy)
        lz = kwargs.pop("layer_z", None)
        lorder = kwargs.pop("order", None)
        lo = getattr(store, "layer_order", None)
        if lo is not None:
            lo.state.say_z = lo.clean_z(lz) if is_on() else None
            lo.state.say_order = lo.clean_order(lorder) if is_on() else None

        ## 글 상자 값(box, tail, bubble_..., pill_...)은 렌파이 속성이 아니라서 먼저 꺼냅니다 (text_box.rpy)
        box_args, kwargs = split_box_args(kwargs)

        if is_on():
            kwargs = { a.get(k, k) : v for k, v in kwargs.items() }
        else:
            kwargs = { k : v for k, v in kwargs.items() if k not in a }
            box_args = { }

        ## 색 잔상(echo)은 외곽선 겹으로 복사본을 그립니다. 외곽선을 따로 적지 않았으면 넣어 줍니다.
        ## (text_effects.glsl의 @outline. text_effects.rpy가 읽어 TFX_OUTLINES에 둠)
        ## 한 번에(cps=0): 글자가 하나씩 나올 때 움직이는 효과는 한 번에 판으로 바꿔서 모든 글자에 같이 겁니다 (text_effects.rpy tfx_at_once)
        cps = kwargs.get("what_slow_cps")
        if isinstance(cps, (int, float)) and not isinstance(cps, bool) and cps == 0 and isinstance(kwargs.get("what_textshader"), str):
            kwargs["what_textshader"] = tfx_at_once(kwargs["what_textshader"])

        ts = kwargs.get("what_textshader")
        if isinstance(ts, str) and ts.split(":")[0] in TFX_OUTLINES and "what_outlines" not in kwargs:
            kwargs["what_outlines"] = list(TFX_OUTLINES[ts.split(":")[0]])

        ## 글의 일부에만 효과({shader=이름}글{/shader})를 쓴 줄: 렌파이는 그 줄에 등장 효과가 하나도 없으면
        ## 오류로 멈춥니다. 줄에도 캐릭터에도 효과가 없으면 한 글자씩 나오기(typewriter)를 넣어 줍니다.
        if "what_textshader" not in kwargs and _needs_textshader(who):
            kwargs["what_textshader"] = "typewriter"

        ## 장평 {hscale=}: 그 글에 거는 셰이더를 이 줄의 등장 효과와 합치려고 줄 효과를 적어 둡니다 (_hscale_tag)
        hfx = kwargs.get("what_textshader") or getattr(who if who is not None else store.narrator, "what_args", { }).get("textshader") or store.config.default_textshader
        HSCALE_FX[0] = hfx if isinstance(hfx, str) else None

        ## 루비({rb}글{/rb}{rt}읽는 법{/rt})가 있는 줄: 루비 스타일을 이 줄에 맞게 만들어 줍니다 (_ruby_style).
        if "what_ruby_style" not in kwargs:
            rs = _ruby_style(who, kwargs)
            if rs is not None:
                kwargs.update(rs)

        ## 세로 쓰기 (what_vertical=True, 렌파이 원래 이름. 대본 편집기 글꼴 버블 [특수], FEATURE 51)
        ## 렌파이는 세로 글의 줄 길이를 대사창 높이로 정하고, 대사창은 세로 글 크기를 가로로 잘못 재서
        ## 그대로 두면 몇 글자마다 줄이 바뀌거나 화면 아래로 넘칩니다. 그래서 대사창을 화면 높이로 늘리고
        ## (대사창 배경 그림은 가로 글용이라 끔) 줄 길이는 화면 높이의 VERTICAL_LENGTH까지로 합니다.
        ## 글 자리(x, y)는 그대로 대사창 왼쪽 위 기준이라 화면 위쪽부터 나옵니다. 괄호에 직접 적은 값이 먼저입니다.
        vertical_now[0] = bool(kwargs.get("what_vertical"))
        if is_on() and kwargs.get("what_vertical"):
            kwargs.setdefault("window_ysize", store.config.screen_height)
            kwargs.setdefault("window_background", None)
            kwargs.setdefault("what_ymaximum", int(store.config.screen_height * globals().get("VERTICAL_LENGTH", 0.8)))
            ## 띄어쓰기 폭은 vertical_filter가 미리 좁힘 (렌파이 세로 글은 띄어쓰기 한 칸이 글자 한 칸만큼 벌어짐)

        ## 글 상자: 대사 글의 background에 넣으면 text_box.rpy가 글 둘레에 그립니다.
        tb = box_from_args(box_args) if box_args else None
        if tb is not None:
            kwargs["what_background"] = tb
            if tb.opts.get("text_color") is not None and "what_color" not in kwargs:
                kwargs["what_color"] = tb.opts["text_color"]
            if tb.opts.get("text_outlines") is not None and "what_outlines" not in kwargs:
                kwargs["what_outlines"] = list(tb.opts["text_outlines"])
            ## 그림/영상 상자: 기본 대사창과 이름 칸 배경은 늘 투명하게 (그림이 대사창을 대신함)
            if tb.kind == "media":
                kwargs.setdefault("window_background", None)
                if "namebox" in store.config.character_id_prefixes:
                    kwargs.setdefault("namebox_background", None)
                    ## 글을 그림에 묶어도 이름 칸은 따로 (제자리, 이름 배율·회전·네 점 변형도 따로)

        ## 이름 상자 위치(name_x, name_y)는 screens.rpy의 이 줄이 있어야 동작합니다.
        if any(k.startswith("namebox_") for k in kwargs) and "namebox" not in store.config.character_id_prefixes:
            raise Exception(
                "[say_style] 이름 상자 위치(name_x, name_y)를 쓰려면 screens.rpy에 아래 두 줄이 있어야 합니다.\n"
                "init python:\n"
                "    config.character_id_prefixes.append('namebox')\n"
                "(렌파이로 새로 만든 프로젝트의 screens.rpy에는 say 스크린 바로 아래에 들어 있습니다)")

        ## 다른 곳에서 이미 지정해 둔 콜백이 있으면 이어서 호출
        if _previous is not None:
            return _previous(orig_who, *args, **kwargs)

        return args, kwargs

    ## ── 상자 끝까지 남기기 (대본 편집기 글꼴 버블 [진행] 탭, FEATURE 48) ──
    ##     e "금이 간다." (x=300, y=120, effect="crack", retain=True)
    ##     e "연기 속에서." (x=700, y=400, effect="fume", retain=True)
    ##     $ renpy.clear_retain(layer=config.say_layer)          # 상자 끝에서 대본 편집기가 적음
    ## 렌파이의 retain(말풍선에 쓰는 것)을 그대로 씁니다: 그 줄의 대사 화면이 "say" 대신 "_retain_번호" 태그로 남아서
    ## 다음 대사가 나와도 글(상자, 등장 효과의 끝 모습째)이 그 자리에 있고, renpy.clear_retain()까지 남습니다.
    ## pygaki가 더하는 것:
    ## - 남길 층: 렌파이는 "screens" 층에서만 빈 번호를 찾는데, 화면 효과(screen_fx)를 쓰면 대사가 다른 층(config.say_layer)에 뜸.
    ##   그래서 bubble.retain_layer를 그 층으로 맞춥니다(안 그러면 늘 _retain_0이라 앞 줄을 덮음)
    ## - 그 줄을 보여 주는 동안 renpy.get_displayable("say", …)이 그 화면을 찾게 (편집기·이름 칸 모양·앞뒤, layer_order.rpy)
    ## - 다음 대사가 나오면 남긴 줄의 이름 칸은 지웁니다 (keep_name = True면 이름도 남김)
    def _keep_prepare():
        try:
            b = getattr(store, "bubble", None)
            if b is not None:
                b.retain_layer = store.config.say_layer or "screens"
            import renpy.character as _rc
            state.keep_tag = _rc.allocate_retain_tag()
        except Exception:
            state.keep_tag = None
        ## 남긴 화면 태그 → 그 줄의 기록 (게임 안 편집기가 남긴 대사도 고르게, editor_say.rpy kept_tags)
        if state.keep_tag is not None:
            kept = getattr(state, "kept", None)
            if kept is None:
                kept = state.kept = { }
            if len(kept) > 30:
                showing = set(getattr(s, "tag", None) for s in _kept_screens())
                for t in list(kept):
                    if t not in showing:
                        del kept[t]
            kept[state.keep_tag] = state.last

    def kept_screen(tag):
        """남긴 대사 화면 (태그 "_retain_번호"). 없으면 None"""
        import renpy as _r
        for layer in (store.config.say_layer or "screens", "screens", "master"):
            try:
                sd = _r.display.screen.get_screen(tag, layer, True)
            except Exception:
                sd = None
            if sd is not None:
                return sd
        return None

    def _kept_screens():
        import renpy as _r
        out = [ ]
        for layer in set([ store.config.say_layer or "screens", "screens" ]):
            try:
                tags = store.renpy.get_showing_tags(layer)
            except Exception:
                continue
            for t in tags:
                if t.startswith("_retain_"):
                    sd = _r.display.screen.get_screen(t, layer, True)
                    if sd is not None:
                        out.append(sd)
        return out

    def _keep_statement(name):
        state.keep_tag = None
        if not name.startswith("say") or globals().get("keep_name", False):
            return
        for sd in _kept_screens():
            try:
                if sd.scope.get("who") is not None:
                    sd.scope["who"] = None
            except Exception:
                pass

    ## 이름 칸의 크기(가로, 세로 따로도), 회전, 네 점 변형 (pygaki 2단계, 대본 편집기 FEATURE 43)
    ##     e "안녕." (name_zoom=(1.4, 1.0), name_angle=-8, name_quad=(0.1, 0, 0, 0, 0, 0, 0, 0))
    ## 이름 칸(배경 그림째) 가운데가 축. 네 점 변형 → 배율 → 회전 차례. 자리와 대사창 배치는 그대로
    NAME_SHAPE_KEYS = ("name_zoom", "name_angle", "name_quad")

    def name_shape(args, keep=False):
        """괄호 값 → (배율 (가로, 세로), 회전, 네 점 변형). 바뀌는 게 없으면 None (keep이면 그래도 돌려줌: 편집 중 자리 받기)."""
        z = zoom_xy(args.get("name_zoom"), "name_zoom")
        try:
            a = float(args.get("name_angle") or 0.0)
        except Exception:
            raise Exception("[say_style] name_angle은 숫자입니다: {!r}".format(args.get("name_angle")))
        q = quad_corners(args.get("name_quad"))
        if not keep and zoom_is_one(z) and abs(a) < 0.01 and q is None:
            return None
        return (z, a, q)

    def apply_layout():
        """편집기가 저장한 캐릭터 기본값(say_style_layout.rpy)을 캐릭터에 적용."""
        if not is_on():
            return

        for name, props in (globals().get("layout", None) or { }).items():
            ch = getattr(store, name, None)
            if not isinstance(ch, store.ADVCharacter):
                continue
            for k, v in props.items():
                n = native(k)
                if n.startswith("what_"):
                    ch.what_args[n[5:]] = v


init 990 python in say_style:

    if store.config.say_arguments_callback is not say_arguments:
        _previous = store.config.say_arguments_callback
        store.config.say_arguments_callback = say_arguments

    apply_layout()

    if _keep_statement not in store.config.statement_callbacks:
        store.config.statement_callbacks.append(_keep_statement)

    ## 세로 쓰기 대사의 띄어쓰기 폭 (렌파이 8.x의 say_menu_text_filters 목록이 있을 때만. store의 list는 렌파이 것이라 isinstance로 보지 않음)
    _filters = getattr(store.config, "say_menu_text_filters", None)
    if _filters is not None and vertical_filter not in _filters:
        _filters.append(vertical_filter)

    ## 기본 대사창 배경(gui/textbox.png, 검은 반투명 띠)을 뺍니다 (say_style.clear_textbox, 기본 True).
    ## 그림 위에 대사를 띄우면 띠가 그림을 가렸습니다. 대사창 모양이 필요하면 글 상자(box=)를 씁니다.
    ## gui의 style 문은 언어를 정할 때 다시 적용되므로(config.defer_styles), 스타일을 다시 만들기 바로 전마다 뺍니다.
    def _clear_textbox():
        if globals().get("clear_textbox", True):
            store.style.window.background = None

    if _clear_textbox not in store.config.build_styles_callbacks:
        store.config.build_styles_callbacks.append(_clear_textbox)
