################################################################################
## pygaki — 편집기: 레이어 창
##
## 게임 안 pygaki editor를 열면 어느 탭에서든 지금 화면의 개체를 앞 → 뒤 차례로 보여 줍니다.
## (포토샵·클립 스튜디오의 레이어 창처럼. 겹쳐서 화면에서 누르기 어려운 개체를 여기서 고름)
##   - 줄을 누르면 그 탭으로 가서 그 개체가 골라짐 (선택지 글·뒤 그림, 대사 이름·글·그림 상자, 그림)
##   - [보임]/[숨김]: 편집하는 동안만 그 개체를 숨김 (원고에는 안 적힘, 편집기를 닫으면 다시 보임)
##   - ▲▼ 단추나 줄을 끌어 놓아 앞뒤를 바꿈 (Ctrl+S로 원고에 저장)
##       맨 위 줄끼리(그림, 대사 묶음, 선택지 묶음): 그림은 show 줄의 zorder, 대사·선택지는 괄호의 layer_z (engine/layer_order.rpy)
##       대사 안(이름, 그림 상자, 대사 글): 대사 괄호의 order / 자리를 정한 선택지끼리: 선택지 괄호의 z
##   - 배경, scene 줄 그림은 앞뒤를 못 바꿔서 맨 뒤에 둠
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
    ## 맨 위 줄 차례(그림, 대사 묶음, 선택지 묶음)는 그림 층(master)의 zorder 차례와 같습니다.
    ## 대사·선택지에 layer_z가 없으면 렌파이 기본대로 모든 그림 앞(대사 < 선택지).
    ## 묶음 안의 줄(대사의 이름·그림 상자·대사 글, 선택지끼리)은 그 묶음 안에서만 앞뒤를 바꿉니다.

    class LayerRow(python_object):
        """레이어 창의 줄 하나.
        label: 보일 글, sub: 들여쓴 줄(묶음의 부분), selected: 지금 고른 것,
        eye: 숨길 수 있으면 (층, 태그), pick: 누르면 할 일 (함수, 인자…),
        grp: 앞뒤를 바꾸는 무리 ("top" 맨 위 줄끼리, "say" 대사 안, "choice" 선택지끼리. None이면 못 옮김), gid: 그 무리 안의 이름"""
        def __init__(self, label, pick=None, selected=False, eye=None, sub=False, grp=None, gid=None, locked=False):
            self.label = label
            self.pick = pick
            self.selected = selected
            self.eye = eye
            self.sub = sub
            self.grp = grp
            self.gid = gid
            self.locked = locked

    def _ok(tid):
        t = get_tab(tid)
        return t if (t is not None and tab_available(t)[0]) else None

    def short_label(s, n=20):
        """레이어 창 줄 글: 길면 뒤를 줄임 (단추가 창 밖으로 밀리지 않게)"""
        s = s or ""
        return s if len(s) <= n else s[:n - 1] + u"…"

    _INF = float("inf")

    def _lo():
        return getattr(store, "layer_order", None)

    def say_z_now():
        lo = _lo()
        return lo.state.say_z if lo is not None else None

    def choice_z_now(t):
        z = None
        for c in t.choices():
            v = getattr(c, "layer_z", None)
            if v is None or (isinstance(v, str)):
                continue
            try:
                v = int(v)
            except Exception:
                continue
            z = v if z is None else max(z, v)
        return z

    def top_entries():
        """앞뒤를 바꿀 수 있는 맨 위 줄 [(gid, z, 차례 순위)] (뒤 → 앞). gid: ("img", 키) / ("say",) / ("choice",)"""
        rv = [ ]
        st = _ok("stage")
        if st is not None:
            try:
                zl = dict(store.renpy.get_zorder_list("master"))
            except Exception:
                zl = { }
            ## st.layer_rows()는 앞 → 뒤. zorder가 같으면 나중에 띄운 것이 앞이라 뒤집어서 넣음 (정렬은 안정)
            for tag, key, name, z in reversed(st.layer_rows()):
                rv.append((("img", key), zl.get(tag, z), 0))
        if _ok("say") is not None:
            rv.append((("say",), say_z_now(), 1))
        t = _ok("choice")
        if t is not None:
            rv.append((("choice",), choice_z_now(t), 2))
        rv.sort(key=lambda e: (_INF if e[1] is None else e[1], e[2]))
        return rv

    def say_parts(t):
        """대사 안 부분 (뒤 → 앞) [(이름, 보일 글)]. 묶은 그림 상자는 그림+글이 한 줄 ("what")"""
        lo = _lo()
        order = (lo.state.say_order if lo is not None else None) or ("name", "media", "what")
        media = t.media_ok()[0]
        linked = media and t.media_link() is not None
        have = [ ]
        if t.name_ok()[0]:
            who = ""
            try:
                ch = getattr(store, t.char_name() or "", None)
                n = getattr(ch, "name", None)
                who = esc(n) if isinstance(n, str) and n else ""
            except Exception:
                who = ""
            have.append(("name", u"이름 ({})".format(who) if who else u"이름"))
        if media and not linked:
            have.append(("media", u"그림 상자"))
        have.append(("what", u"대사 글 (그림에 묶음)" if linked else u"대사 글"))
        d = dict(have)
        return [ (k, d[k]) for k in order if k in d ]

    def choice_draw_order(t):
        """선택지 그리는 차례 (뒤 → 앞): 세로 목록 → 자리를 정한 것(z 차례)"""
        cs = t.choices()
        return [ c for c in cs if not c.free ] + sorted([ c for c in cs if c.free ], key=lambda c: c.z)

    def layer_rows():
        """지금 화면의 개체 [LayerRow] (앞 → 뒤)"""
        rv = [ ]
        cur = state.tab
        st = _ok("stage")

        for gid, z, _r in reversed(top_entries()):
            if gid[0] == "choice":
                t = get_tab("choice")
                lay = screen_layer("choice")
                rv.append(LayerRow(u"선택지", eye=(lay, "choice") if lay else None, grp="top", gid=gid))
                for c in reversed(choice_draw_order(t)):
                    sel = cur == "choice" and t.sel == t.choices().index(c)
                    i = t.choices().index(c)
                    rv.append(LayerRow(u"{}. {}".format(c.number + 1, esc(c.caption)), pick=(pick_choice, i, "button"),
                        selected=sel and t.part != "media", sub=True, grp="choice" if c.free else None, gid=c.number))
                    if t.has_media(c):
                        rv.append(LayerRow(u"{}. 뒤 그림".format(c.number + 1), pick=(pick_choice, i, "media"),
                            selected=sel and t.part == "media", sub=True))
            elif gid[0] == "say":
                t = get_tab("say")
                lay = screen_layer("say")
                rv.append(LayerRow(u"대사", eye=(lay, "say") if lay else None, grp="top", gid=gid))
                on = cur == "say"
                ft = t.focus_tag()
                for k, label in reversed(say_parts(t)):
                    target = "media" if (k == "what" and t.media_ok()[0] and t.media_link() is not None) else k
                    rv.append(LayerRow(label, pick=(pick_say, target), selected=on and ft is None and t.target == target,
                        sub=True, grp="say", gid=k))
                ## 상자 끝까지 남긴 앞 대사 (retain=True): 줄마다 따로, 앞뒤는 못 바꿈
                for tag in t.kept_tags():
                    rv.append(LayerRow(u"남긴 대사 ({})".format(esc(t.kept_label(tag))), pick=(pick_kept, tag, "what"),
                        selected=on and ft == tag, sub=True))
            else:
                key = gid[1]
                for lay, tag, k, name in st.shown_list():
                    if k == key:
                        rv.append(LayerRow(esc(" ".join(name)), pick=(pick_image, key),
                            selected=cur == "stage" and st.sel == key, eye=(lay, tag), grp="top", gid=gid))
                        break

        ## 앞뒤를 못 바꾸는 그림 (배경, scene 줄, 다른 층): 맨 뒤에
        if st is not None:
            movable = set(r[1] for r in st.layer_rows())
            for lay, tag, key, name in reversed(st.shown_list()):
                if key in movable and lay == "master":
                    continue
                bg = st.st().is_bg(tag)
                rv.append(LayerRow(u"{} (배경)".format(esc(" ".join(name))) if bg else esc(" ".join(name)), pick=(pick_image, key),
                    selected=cur == "stage" and st.sel == key, eye=(lay, tag), locked=True))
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
        if t.focus_tag() is not None:
            t.set_focus(None)
        t.set_target(target)
        t.refresh()
        store.renpy.restart_interaction()

    def pick_kept(tag, target):
        """상자 끝까지 남긴 앞 대사를 고칠 대사로 (editor_say.rpy focus)"""
        if not _go("say"):
            return
        t = get_tab("say")
        t.set_focus(tag)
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

    def layer_select_step(up, shift=False):
        """Ctrl+] 레이어 창에서 위(앞) 개체, Ctrl+[ 아래(뒤) 개체를 고름. Shift: 맨 위·맨 아래 (앞뒤는 안 바꿈, 2.0-beta9)"""
        rows = [ r for r in layer_rows() if r.pick is not None ]
        if not rows:
            msg(u"고를 개체가 없습니다.")
            return
        cur = [ i for i, r in enumerate(rows) if r.selected ]
        if shift or not cur:
            order = list(range(len(rows))) if up else list(range(len(rows) - 1, -1, -1))
        else:
            d = -1 if up else 1
            order = list(range(cur[0] + d, -1 if up else len(rows), d))
        ## 고를 수 없는 줄(검은 화면 같은 것)은 건너뛰고 그다음 줄로: 눌러 본 뒤 정말 골라졌는지 봄
        for j in order:
            if cur and j == cur[0]:
                break
            layer_pick(rows[j])
            picked = [ x for x in layer_rows() if x.pick is not None ]
            now = [ i for i, x in enumerate(picked) if x.selected ]
            if now and now[0] == j:
                return
        msg(u"이미 맨 위입니다." if up else u"이미 맨 아래입니다.")

    ## ── 앞뒤 바꾸기 (▲▼ 단추, 끌어 놓기) ──

    def _group_rows(rows, grp):
        return [ r for r in rows if r.grp == grp ]

    def layer_step(row, step):
        """▲(step 1) 한 칸 앞, ▼(-1) 한 칸 뒤 (같은 무리 안에서)"""
        rows = layer_rows()
        g = [ r.gid for r in _group_rows(rows, row.grp) ]     # 앞 → 뒤
        if row.gid not in g:
            return
        i = g.index(row.gid)
        j = i - step
        if not (0 <= j < len(g)):
            msg(u"이미 맨 앞입니다." if step > 0 else u"이미 맨 뒤입니다.")
            return
        g.insert(j, g.pop(i))
        apply_order(row.grp, g)

    def layer_drop(src, pos):
        """끌어 놓기: rows[src]를 줄 자리 pos(그 줄 앞, 0 = 맨 위) 쪽으로. 같은 무리 안에서만"""
        rows = layer_rows()
        if not (0 <= src < len(rows)):
            return
        row = rows[src]
        if row.grp is None:
            return
        g = _group_rows(rows, row.grp)
        ## pos 앞에 있는 같은 무리 줄 수 = 새 자리 (옮기는 줄 자신은 빼고)
        before = [ r for r in rows[:pos] if r.grp == row.grp and r is not row ]
        order = [ r.gid for r in g if r is not row ]
        j = len(before)
        order.insert(j, row.gid)
        if order == [ r.gid for r in g ]:
            return
        apply_order(row.grp, order)

    def apply_order(grp, order):
        """무리 grp의 새 차례 order(앞 → 뒤)를 적용 (편집 값으로, Ctrl+S로 원고에)"""
        if grp == "top":
            _apply_top(list(reversed(order)))
        elif grp == "say":
            _apply_say(list(reversed(order)))
        elif grp == "choice":
            _apply_choice(list(reversed(order)))
        store.renpy.restart_interaction()

    def _apply_top(bf):
        """맨 위 줄 차례 bf(뒤 → 앞) → 그림 zorder, 대사·선택지 layer_z.
        맨 앞에 몰린 대사·선택지는 layer_z를 지움 (렌파이 기본: 그림 앞). 나머지는 바닥(scene 그림) 위로 1부터 차례로 매김"""
        st = _ok("stage")
        floor = st.layer_floor() if st is not None else None
        base = 1 if floor is None else floor + 1
        n_front = 0
        for gid in reversed(bf):
            if gid[0] in ("say", "choice"):
                n_front += 1
            else:
                break
        cut = len(bf) - n_front
        want = { }
        for i, gid in enumerate(bf):
            want[gid] = (base + i) if i < cut else None
        ## 대사 다음 선택지 차례가 바뀌어 둘 다 맨 앞이면 둘에 수를 매겨야 함 (기본은 대사 < 선택지)
        if n_front == 2 and bf[cut][0] == "choice":
            want[bf[cut]] = base + cut
            want[bf[cut + 1]] = base + cut + 1

        replay = False
        cur = dict((e[0], e[1]) for e in top_entries())

        ## 그림
        zs = { }
        tags = dict((r[1], r[0]) for r in st.layer_rows()) if st is not None else { }
        for gid, z in want.items():
            if gid[0] == "img" and z is not None and cur.get(gid) != z and gid[1] in tags:
                zs[tags[gid[1]]] = z
        if zs and st is not None:
            st.set_zorders(zs)

        ## 대사
        if ("say",) in want and want[("say",)] != cur.get(("say",)):
            t = get_tab("say")
            v = want[("say",)]
            t._edits()["layer_z"] = v if v is not None else store.say_style.REMOVE
            replay = True

        ## 선택지 (모든 선택지에 같은 값)
        if ("choice",) in want and want[("choice",)] != cur.get(("choice",)):
            t = get_tab("choice")
            v = want[("choice",)]
            for c in t.choices():
                t._edits_for(c)["layer_z"] = v if v is not None else store.cmenu.REMOVE
            replay = True

        msg(u"앞뒤를 바꿨습니다. (Ctrl+S로 원고에 저장)")
        if replay:
            _replay()

    def _replay():
        """대사·선택지를 다른 층으로 옮기려면 그 화면을 다시 띄워야 함 → 지금 장면을 다시 보여줌"""
        t = _ok("say")
        if t is not None:
            t.replay()
        else:
            store.renpy.rollback(checkpoints=0, force=True, greedy=True)

    def _apply_say(bf):
        t = get_tab("say")
        lo = _lo()
        if t.media_ok()[0] and t.media_link() is not None and "what" in bf:
            ## 글을 그림에 묶었으면 그림은 목록에 따로 없음 → 늘 글 바로 뒤에 (안 그러면 이름 앞에 끼어 이름을 가림)
            bf = [ k for k in bf if k != "media" ]
            bf.insert(bf.index("what"), "media")
        full = lo.clean_order(tuple(bf)) if lo is not None else None
        e = t._edits()
        e["order"] = full if full is not None else store.say_style.REMOVE
        if lo is not None:
            lo.state.say_order = full
            try:
                w = store.renpy.get_displayable("say", "window")
                if w is not None:
                    store.renpy.display.render.invalidate(w)
            except Exception:
                pass
        msg(u"대사 안의 앞뒤를 바꿨습니다. (Ctrl+S로 원고에 저장)")

    def _apply_choice(bf):
        """자리를 정한 선택지끼리 차례 bf(뒤 → 앞, 선택지 번호) → z 0, 1, 2…"""
        t = get_tab("choice")
        by = dict((c.number, c) for c in t.choices())
        for i, n in enumerate(bf):
            c = by.get(n)
            if c is None:
                continue
            if c.z != i:
                t._edits_for(c)["z"] = i
        t._sync_preview()
        msg(u"선택지끼리 앞뒤를 바꿨습니다. (Ctrl+S로 원고에 저장)")

    def layers_place():
        """레이어 창 자리 (x, y, xanchor): 편집 패널과 좌우 반대쪽 위"""
        X, Y, W, H = win_rect()
        M = margin()
        if state.corner_used in (1, 2):
            return (int(X + M), int(Y + M), 0.0)
        return (int(X + W - M), int(Y + M), 1.0)

    ## ── 끌어 놓기 ──
    ## 줄 목록 위에 투명하게 덮어서, 줄을 누른 채 위아래로 끌면 놓을 자리에 선을 그리고 놓으면 앞뒤를 바꿈.
    ## 그냥 누르면(조금만 움직이면) 아래 줄 단추가 그대로 눌림.

    LAYER_ROW_H = 26
    LAYER_ROW_GAP = 2

    class LayerDrag(store.renpy.Displayable):

        def __init__(self, n, width, **kw):
            super(LayerDrag, self).__init__(**kw)
            self.n = n
            self.width = width

        def _step(self):
            return LAYER_ROW_H + LAYER_ROW_GAP

        def render(self, width, height, st, at):
            h = self.n * self._step()
            r = store.renpy.Render(self.width, h)
            d = state.layer_drag
            if d is not None and d.get("active"):
                y = d["pos"] * self._step() - 1
                r.place(store.Solid("#ff3b8d", xysize=(self.width, 3)), 0, max(0, y - 1))
            return r

        def event(self, ev, x, y, st):
            import pygame_sdl2 as pygame
            d = state.layer_drag
            inside = 0 <= x < self.width and 0 <= y < self.n * self._step()
            if ev.type == pygame.MOUSEBUTTONDOWN and ev.button == 1 and inside:
                src = int(y // self._step())
                rows = layer_rows()
                if 0 <= src < len(rows) and rows[src].grp is not None:
                    state.layer_drag = dict(src=src, y0=y, active=False, pos=src)
                return None
            if d is None:
                return None
            if ev.type == pygame.MOUSEMOTION:
                if not d["active"] and abs(y - d["y0"]) > 6:
                    d["active"] = True
                if d["active"]:
                    pos = int(round(y / float(self._step())))
                    d["pos"] = max(0, min(self.n, pos))
                    store.renpy.redraw(self, 0)
                    raise store.renpy.IgnoreEvent()
                return None
            if ev.type == pygame.MOUSEBUTTONUP and ev.button == 1:
                state.layer_drag = None
                store.renpy.redraw(self, 0)
                if d["active"]:
                    layer_drop(d["src"], d["pos"])
                    raise store.renpy.IgnoreEvent()
            return None

    state.layer_drag = None


## 레이어 창 (어느 탭에서든). ui_editor_main에서 그림
screen ui_editor_layers():
    $ _rows = ui_editor.layer_rows()
    $ _x, _y, _xa = ui_editor.layers_place()
    $ _W = 300
    $ _H = ui_editor.LAYER_ROW_H

    frame:
        style "ui_editor_frame"
        modal True
        at ui_editor.zoom_t()
        pos (_x, _y)
        xanchor _xa
        xmaximum _W + 20
        ymaximum ui_editor.panel_max_height()

        vbox:
            spacing 3
            hbox:
                spacing 8
                text "레이어" style "ui_editor_title" yalign 0.5
                text "위가 앞, 끌어서 앞뒤" style "ui_editor_small" yalign 0.5
                textbutton ("접기" if ui_editor.state.layers_open else "펴기") style "ui_editor_button" text_size ui_editor.T(13) action ToggleField(ui_editor.state, "layers_open") yalign 0.5

            if ui_editor.state.layers_open:
                fixed:
                    xsize _W
                    ysize len(_rows) * (_H + ui_editor.LAYER_ROW_GAP)
                    vbox:
                        spacing ui_editor.LAYER_ROW_GAP
                        for _r in _rows:
                            fixed:
                                xsize _W
                                ysize _H
                                hbox:
                                    spacing 4
                                    yalign 0.5
                                    if _r.eye is not None:
                                        $ _hid = ui_editor.is_hidden(*_r.eye)
                                        textbutton ("숨김" if _hid else "보임") style "ui_editor_button" text_size ui_editor.T(13) action Function(ui_editor.toggle_hidden, *_r.eye) selected _hid yalign 0.5 xsize 44
                                    else:
                                        null width 44
                                    if _r.sub:
                                        null width 12
                                    if _r.pick is not None:
                                        textbutton ui_editor.short_label(_r.label, 15 if _r.sub else 17) style "ui_editor_button" text_size ui_editor.T(13) action Function(ui_editor.layer_pick, _r) selected _r.selected yalign 0.5
                                    else:
                                        text ui_editor.short_label(_r.label, 17) style "ui_editor_text" yalign 0.5
                                ## 앞뒤 단추는 오른쪽 끝에 늘 같은 자리로 (글이 길어도 안 밀림)
                                if _r.grp is not None:
                                    hbox:
                                        spacing 2
                                        xalign 1.0
                                        yalign 0.5
                                        textbutton "▲" style "ui_editor_button" text_size ui_editor.T(13) action Function(ui_editor.layer_step, _r, 1) tooltip "한 칸 앞으로"
                                        textbutton "▼" style "ui_editor_button" text_size ui_editor.T(13) action Function(ui_editor.layer_step, _r, -1) tooltip "한 칸 뒤로"
                    add ui_editor.LayerDrag(len(_rows), _W)
                text "Ctrl+] 위 · Ctrl+[ 아래 고르기 (Shift: 맨 위·맨 아래)" style "ui_editor_small" substitute False
