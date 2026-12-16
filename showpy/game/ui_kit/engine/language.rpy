################################################################################
## pygaki — 번역(다국어) 엔진
##
## 설정은 ui_kit/language_config.rpy (pygaki 앱 [번역] 탭이 씀).
##   - 언어마다 글꼴: 그 언어로 바뀌면 gui.rpy의 글꼴 값(*_font)을 그 글꼴로 바꿈
##     (렌파이가 언어를 바꿀 때 gui 값을 처음으로 되돌리고 스타일을 다시 만드는 때에 끼어듦)
##   - 스플래시 맨 앞 언어 고르기 페이지 (splash 플러그인이 splash_page()를 읽음)
##   - 언어 다시 고르기 버튼: textbutton "Language" action pygaki_lang.Choose()
##
## 이 파일이 만드는 이름 (전부 pygaki_lang): store.pygaki_lang
################################################################################

init offset = 1

init -10 python in pygaki_lang:

    import store
    from store import Action, DictEquality

    DEFAULTS = dict(
        enabled=False,
        source_name="한국어",
        source_font=None,
        languages=[ ],
        splash_select=True,
        )

    ## 스플래시 언어 고르기 페이지의 처음 모양 (편집기에서 고치면 splash_layout.rpy의 "language"가 우선)
    SPLASH_PAGE = {
        "id": "language",
        "languages": True,
        "title": "Language",
        "once": True,
        "skippable": False,
        "duration": None,
        "min_time": 0.3,
        "yalign": 0.5,
        "spacing": 48,
        "keys_spacing": 20,
        "key_size": 32,
        "key_color": "#8a8a8a",
        "key_hover_color": "#ffffff",
        "title_size": 28,
        "title_color": "#888888",
        }

    def cfg(name):
        g = globals()
        if name in g:
            return g[name]
        return DEFAULTS[name]

    def lang_list():
        """[ (코드, 이름, 글꼴), … ] 번역 언어만. 모양이 틀린 줄은 건너뜀."""
        rv = [ ]
        for item in cfg("languages") or [ ]:
            if isinstance(item, str):
                item = (item, )
            if not isinstance(item, (list, tuple)) or not item or not item[0]:
                continue
            item = list(item) + [ None, None ]
            rv.append((str(item[0]), item[1] or str(item[0]), item[2] or None))
        return rv

    def choices():
        """[ (코드, 이름, 글꼴), … ] 원본 언어(코드 None)가 먼저."""
        return [ (None, cfg("source_name") or "Original", cfg("source_font") or None) ] + lang_list()

    def on():
        """다국어 대응이 켜져 있고 번역 언어가 하나 이상"""
        return bool(cfg("enabled")) and bool(lang_list())

    def splash_page():
        """스플래시 맨 앞 언어 고르기 페이지 덩어리. 안 쓰면 None. (splash 플러그인이 부름)"""
        if not (on() and cfg("splash_select")):
            return None
        return dict(SPLASH_PAGE)

    def current():
        return store._preferences.language

    ## ── 언어마다 글꼴 ──

    FONT_BASE = ("text_font", "name_text_font", "interface_text_font")

    def _apply_font(font):
        """gui의 글꼴 값 중 기본 글꼴 셋과 같은 값을 모두 font로. (button_text_font처럼 따라 정한 값도)"""
        if not font:
            return
        import renpy
        g = renpy.python.store_dicts.get("store.gui")
        if g is None:
            return
        base = set(g.get(n) for n in FONT_BASE if g.get(n))
        for n in list(g.keys()):
            if n.endswith("_font") and isinstance(g.get(n), str) and g.get(n) in base:
                g[n] = font

    def _font_callback(font):
        return lambda: _apply_font(font)

    ## ── 언어 다시 고르기 ──

    class Choose(Action, DictEquality):
        """언어 고르기 페이지를 다시 보여 줌 (타이틀 메뉴·설정 화면 버튼에):
        textbutton "Language" action pygaki_lang.Choose()
        스플래시가 없으면 원본 → 번역 언어 차례로 돌아가며 바꿈."""

        def __call__(self):
            sp = getattr(store, "splash", None)
            if sp is not None and hasattr(sp, "ShowPage") and splash_page() is not None:
                return sp.ShowPage("language")()
            codes = [ c for c, _n, _f in choices() ]
            cur = current()
            i = codes.index(cur) if cur in codes else -1
            store.renpy.change_language(codes[(i + 1) % len(codes)])
            store.renpy.restart_interaction()

        def get_sensitive(self):
            return on()

    def _lint():
        import os
        if not cfg("enabled"):
            return
        if not lang_list():
            print("pygaki_lang: 다국어 대응이 켜져 있지만 번역 언어가 없습니다. (language_config.rpy)")
        for code, _name, font in choices():
            if font and not store.renpy.loadable(font):
                print("pygaki_lang: '{}' 글꼴 파일을 찾을 수 없습니다: {}".format(code or "원본", font))
        for code, _name, _font in lang_list():
            if code not in store.renpy.known_languages():
                print("pygaki_lang: '{}' 번역 파일(game/tl/{})이 없습니다. pygaki 앱 [번역] 탭에서 [번역 파일 만들기]를 누르세요.".format(code, code))


init 990 python in pygaki_lang:
    ## 설정 파일을 다 읽은 뒤: 언어마다 글꼴 (다국어를 켰을 때만)
    if on():
        for _code, _name, _font in choices():
            if _font:
                store.config.language_callbacks[_code].append(_font_callback(_font))
    store.config.lint_hooks.append(_lint)
