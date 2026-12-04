################################################################################
## pygaki — 편집기: 레이어 창
##
## 게임 안 pygaki editor를 열면 어느 탭에서든 지금 화면의 개체를 앞 → 뒤 차례로 보여 줍니다.
## (포토샵·클립 스튜디오의 레이어 창처럼. 겹쳐서 화면에서 누르기 어려운 개체를 여기서 고름)
##   - 줄을 누르면 그 탭으로 가서 그 개체가 골라짐 (선택지 글·뒤 그림, 대사 이름·글·그림 상자, 그림)
##   - [보임]/[숨김]: 편집하는 동안만 그 개체를 숨김 (원고에는 안 적힘, 편집기를 닫으면 다시 보임)
##   - 그림의 [앞]/[뒤]: 한 칸 앞·뒤로 (이미지/영상 탭의 앞뒤와 같음, Ctrl+S로 show 줄의 zorder에 저장)
##   - 대사·선택지는 렌파이가 늘 그림보다 앞(screens 층)에 그려서 위에 둠. 대사·선택지의 앞뒤는 못 바꿈
## 창은 편집 패널의 반대쪽 위에 뜨고, [접기]로 제목 한 줄만 남김.
################################################################################

init offset = 1

init -7 python in ui_editor:

    ## ── 편집하는 동안만 숨기기: (층, 태그) 모음. 그 층을 만들 때 빼고 그림 ──

    import builtins as _bi

    ## 되감기에 안 들어가는 파이썬 set (렌파이 store의 set은 되감기에 기록됨)
    state.hidden = _bi.set()
    state.layers_open = True

    _hide_layer = [ None ]

    def is_hidden(layer, tag):
        return bool(state.open and (layer, tag) in state.hidden)

    def screen_layer(name):
        """화면(say, choice …)이 그려진 층. 화면에 없으면 None"""
        try:
            s = store.renpy.get_screen(name)
        except Exception:
            s = None
        return getattr(s, "layer", None) if s is not None else None

    def screen_hidden(name):
        lay = screen_layer(name)
        return lay is not None and is_hidden(lay, name)

    def toggle_hidden(layer, tag):
        k = (layer, tag)
        if k in state.hidden:
            state.hidden.discard(k)
        else:
            state.hidden.add(k)
        store.renpy.restart_interaction()

    def clear_hidden():
        if state.hidden:
            state.hidden = _bi.set()
            store.renpy.restart_interaction()

    def _install_layer_hide():
        import renpy.display.scenelists as _SL
        import renpy.display.layout as _L
        C = _SL.SceneLists
        if getattr(C.make_layer, "_ui_kit_hide", False):
            return
        orig_make = C.make_layer
        M = _L.MultiBox
        orig_append = M.append_scene_list

        def make_layer(self, layer, properties):
            if state.open and state.hidden and any(l == layer for l, _t in state.hidden):
                _hide_layer[0] = layer
            try:
                return orig_make(self, layer, properties)
            finally:
                _hide_layer[0] = None

        def append_scene_list(self, l):
            lay = _hide_layer[0]
            if lay is not None:
                _hide_layer[0] = None
                l = [ e for e in l if (lay, e.tag) not in state.hidden ]
            return orig_append(self, l)

        make_layer._ui_kit_hide = True
        make_layer._ui_kit_orig = orig_make
        C.make_layer = make_layer
        M.append_scene_list = append_scene_list

    _install_layer_hide()

    ## ── 목록 ──

    class LayerRow(python_object):
        """레이어 창의 줄 하나.
        label: 보일 글, sub: 들여쓴 줄(묶음의 부분), selected: 지금 고른 것,
        eye: 숨길 수 있으면 (층, 태그), pick: 누르면 할 일 (함수, 인자…), move: 그림이면 (태그 탭, 키)"""
        def __init__(self, label, pick=None, selected=False, eye=None, sub=False, move=None, locked=False):
            self.label = label
            self.pick = pick
            self.selected = selected
            self.eye = eye
            self.sub = sub
            self.move = move
            self.locked = locked

    def _ok(tid):
        t = get_tab(tid)
        return t if (t is not None and tab_available(t)[0]) else None

    def layer_rows():
        """지금 화면의 개체 [LayerRow] (앞 → 뒤)"""
        rv = [ ]
        cur = state.tab

        ## 선택지 (choice 화면)
        t = _ok("choice")
        if t is not None:
            lay = screen_layer("choice")
            rv.append(LayerRow("선택지", eye=(lay, "choice") if lay else None))
            for i, c in enumerate(t.choices()):
                sel = cur == "choice" and t.sel == i
                rv.append(LayerRow(u"{}. {}".format(i + 1, esc(c.caption)), pick=(pick_choice, i, "button"),
                    selected=sel and t.part != "media", sub=True))
                if t.has_media(c):
                    rv.append(LayerRow(u"{}. 뒤 그림".format(i + 1), pick=(pick_choice, i, "media"),
                        selected=sel and t.part == "media", sub=True))

        ## 대사 (say 화면)
        t = _ok("say")
        if t is not None:
            lay = screen_layer("say")
            rv.append(LayerRow("대사", eye=(lay, "say") if lay else None))
            on = cur == "say"
            if t.name_ok()[0]:
                who = ""
                try:
                    ch = getattr(store, t.char_name() or "", None)
                    n = getattr(ch, "name", None)
                    who = esc(n) if isinstance(n, str) and n else ""
                except Exception:
                    who = ""
                rv.append(LayerRow(u"이름 ({})".format(who) if who else u"이름", pick=(pick_say, "name"),
                    selected=on and t.target == "name", sub=True))
            media = t.media_ok()[0]
            linked = media and t.media_link() is not None
            rv.append(LayerRow(u"대사 글 (그림에 묶음)" if linked else u"대사 글", pick=(pick_say, "media" if linked else "what"),
                selected=on and t.target == ("media" if linked else "what"), sub=True))
            if media and not linked:
                rv.append(LayerRow(u"그림 상자", pick=(pick_say, "media"), selected=on and t.target == "media", sub=True))

        ## 그림 (master 층 등, 앞 → 뒤)
        t = _ok("stage")
        if t is not None:
            rows = t.shown_list()
            movable = set(r[0] for r in t.layer_rows())
            for lay, tag, key, name in reversed(rows):
                bg = t.st().is_bg(tag)
                rv.append(LayerRow(u"{} (배경)".format(esc(" ".join(name))) if bg else esc(" ".join(name)), pick=(pick_image, key),
                    selected=cur == "stage" and t.sel == key, eye=(lay, tag),
                    move=key if (lay == "master" and tag in movable) else None, locked=bg))
        return rv

    def layers_shown():
        """레이어 창을 그릴지 (편집기가 열려 있고 게임 화면에 개체가 있을 때)"""
        return state.open and not state.peek and bool(layer_rows())

    ## ── 누르기 ──

    def _go(tid):
        if state.tab != tid:
            switch_tab(tid)
        return state.tab == tid

    def pick_choice(i, part):
        if not _go("choice"):
            return
        t = get_tab("choice")
        t.sel = i
        t.set_part(part)
        t._sync_preview()
        store.renpy.restart_interaction()

    def pick_say(target):
        if not _go("say"):
            return
        t = get_tab("say")
        t.set_target(target)
        t.refresh()
        store.renpy.restart_interaction()

    def pick_image(key):
        if not _go("stage"):
            return
        get_tab("stage").set_sel(key)
        store.renpy.restart_interaction()

    def layer_pick(row):
        if row.pick is None:
            return
        f = row.pick[0]
        f(*row.pick[1:])

    def layer_move(key, where):
        """그림 줄을 한 칸 앞(1)·뒤(-1)로. 이미지/영상 탭에서 고른 뒤 그 탭의 앞뒤 바꾸기를 씀"""
        if not _go("stage"):
            return
        t = get_tab("stage")
        t.set_sel(key)
        t.move_layer(where)

    def layers_place():
        """레이어 창 자리 (x, y, xanchor): 편집 패널과 좌우 반대쪽 위"""
        X, Y, W, H = win_rect()
        M = margin()
        if state.corner_used in (1, 2):
            return (int(X + M), int(Y + M), 0.0)
        return (int(X + W - M), int(Y + M), 1.0)


## 레이어 창 (어느 탭에서든). ui_editor_main에서 그림
screen ui_editor_layers():
    $ _rows = ui_editor.layer_rows()
    $ _x, _y, _xa = ui_editor.layers_place()

    frame:
        style "ui_editor_frame"
        modal True
        at ui_editor.zoom_t()
        pos (_x, _y)
        xanchor _xa
        xmaximum 300
        ymaximum ui_editor.panel_max_height()

        vbox:
            spacing 3
            hbox:
                spacing 8
                text "레이어" style "ui_editor_title" yalign 0.5
                text "위가 앞" style "ui_editor_small" yalign 0.5
                textbutton ("접기" if ui_editor.state.layers_open else "펴기") style "ui_editor_button" text_size ui_editor.T(13) action ToggleField(ui_editor.state, "layers_open") yalign 0.5

            if ui_editor.state.layers_open:
                viewport:
                    mousewheel False
                    yfill False
                    ymaximum (ui_editor.panel_max_height() - 60)
                    vbox:
                        spacing 2
                        for _r in _rows:
                            hbox:
                                spacing 4
                                if _r.eye is not None:
                                    $ _hid = ui_editor.is_hidden(*_r.eye)
                                    textbutton ("숨김" if _hid else "보임") style "ui_editor_button" text_size ui_editor.T(13) action Function(ui_editor.toggle_hidden, *_r.eye) selected _hid yalign 0.5
                                else:
                                    null width 0
                                if _r.sub:
                                    null width 14
                                if _r.pick is not None:
                                    textbutton _r.label style "ui_editor_button" text_size ui_editor.T(13) action Function(ui_editor.layer_pick, _r) selected _r.selected xmaximum 190 yalign 0.5
                                else:
                                    text _r.label style "ui_editor_text" yalign 0.5
                                if _r.move is not None:
                                    textbutton "앞" style "ui_editor_button" text_size ui_editor.T(13) action Function(ui_editor.layer_move, _r.move, 1) yalign 0.5
                                    textbutton "뒤" style "ui_editor_button" text_size ui_editor.T(13) action Function(ui_editor.layer_move, _r.move, -1) yalign 0.5
