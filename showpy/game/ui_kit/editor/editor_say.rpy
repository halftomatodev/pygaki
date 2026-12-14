################################################################################
## pygaki — 편집기: 대사 탭
##
## 화면에 떠 있는 대사 한 줄을 고칩니다.
##   - 대사 글자: 끌어서 옮기기, 글자 크기·글꼴·색
##   - 이름: 이름 상자를 끌어서 옮기기(배경 그림째), 이름 글자 크기·글꼴·색
##   - 대사 나오는 속도(배율)와 등장 효과. R로 그 줄을 다시 보여줍니다.
##   - 화면 효과 (screen_fx 플러그인이 있을 때): 이 대사부터 켤 효과, 선택취소, 전환, 덮개(VHS), 휘어짐
##       e "갑자기 눈앞이…" (fx="ascii")                      # 이 대사부터 ASCII
##       e "돌아왔다." (fx="default")                          # 선택취소 (기본 효과로)
##       e "천천히." (fx="gameboy", fx_transition="fade")      # 전환을 따로
##       e "덮개 없이." (fx="ascii", fx_overlay=False)          # 덮개(VHS) 끔. True면 켬
##       e "화면이 휜다." (fx_warp=3.0)                          # 덮개 휘어짐. "default"면 설정값으로
##       e "커서는 깨끗하게." (fx_cursor="top")                   # 커서 자리 
##       e "대사창까지." (fx="ascii", fx_exclude=())             # 글자 빼기: () 안 뺌 / ("say", "choice") 대사·선택지 빼기
##
## Ctrl+S로 저장하면 원고(.rpy)의 그 대사 줄 괄호에 바로 적힙니다.
##     e "어디 갔었어?" (x=520, y=60, name_x=820, name_y=-60, cps=20, effect="jitter")
## 원래 괄호에 적혀 있던 다른 값은 그대로 두고, 바꾼 값만 고칩니다.
## 원고에 바로 쓸 수 없는 줄(여러 줄에 걸친 대사 등)은 Ctrl+C로 복사해서
## 붙여넣으세요.
##
## PyKaki가 만든 원고에서는 위치(대사, 이름)와 화면 효과만 고칩니다. 저장하면 원고와
## showpy_inbox.json에 같이 적습니다. 글자 모양, 속도, 등장 효과는 PyKaki에서 고칩니다.
##
## 캐릭터의 기본 모양은 say_style_config.rpy 등의 캐릭터 정의에서 고칩니다.
################################################################################

init offset = 1

init -8 python in ui_editor:

    import math

    class SayTab(Tab):

        id = "say"
        label = "대사"
        panel_screen = "ui_editor_say_panel"
        overlay_screen = "ui_editor_say_overlay"
        uses_mode = False
        uses_scope = False
        shows_line = True
        copy_hint = "원고에 바로 저장되지 않는 줄에 쓰세요. 그 대사 줄 괄호에 붙여넣습니다."

        ## 고칠 대상별 짧은 이름
        KEYS = {
            "what": dict(x="x", y="y", size="size", font="font", color="color"),
            "name": dict(x="name_x", y="name_y", size="name_size", font="name_font", color="name_color"),
            ## 그림(4.15)은 대사 글을 기준으로 보여 주므로 값 이름은 대사와 같음 (글자 모양은 안 고침)
            "media": dict(x="x", y="y", size="size", font="font", color="color"),
            }

        ## say 스크린의 부분(id)과 그 기본 스타일
        WIDGETS = (("what", "say_dialogue"), ("who", "say_label"), ("namebox", "namebox"), ("window", "window"))

        ## 속도 배율 버튼
        ## 대사 속도: 1초에 몇 글자 (None = 게임 설정 그대로). 예전 원고의 speed=배율도 읽어서 보여 줌
        CPS_CHOICES = (None, 10, 20, 30, 45, 60, 90)

        ## 등장 효과 버튼 (렌파이 내장 텍스트 셰이더)
        EFFECTS = (
            (None, "없음"),
            ("dissolve", "서서히"),
            ("flip", "뒤집히며"),
            ("zoom", "커지며"),
            ("jitter", "떨림"),
            ("wave", "물결"),
            ) + tuple(
            ## showpy가 등록한 효과 (engine/text_effects.glsl의 @effect 이름과 한글 이름)
            (e["name"], e["label"]) for e in store.say_style.TFX_EFFECTS
            )

        def __init__(self):
            self.target = "what"        # "what" 대사 글자, "name" 이름
            self.orig_screen = None
            self.orig_props = None      # 편집 전 say 스크린 부분별 속성 { "what": {...},... }
            self.origs = { }            # id(화면) -> (화면, 편집 전 속성). 남긴 대사 화면까지 닫을 때 모두 되돌림

            ## 고치는 대사: None이면 지금 줄, 아니면 상자 끝까지 남긴 앞 대사의 화면 태그 "_retain_번호"
            ## (say_style.state.kept, 레이어 창·화면 누르기로 고름). 다음 줄로 넘어가면 지금 줄로 돌아옴
            self.focus = None
            self.focus_last = None

            ## (파일, 줄) -> 그 줄의 Say 문장. 원고에 쓸 때 원래 괄호와 대사를 확인합니다.
            self.nodes = { }

            ## Ctrl+Z 되돌리기: (파일, 줄) -> 바꾸기 전 그 줄의 저장 안 한 값들 [ {...}, ... ]
            self.undo_hist = { }
            self._undo_last = None      # (줄, 묶음, 시각): 휠을 굴리는 동안처럼 잇단 변경은 한 단계로
            self._undo_drag = None      # 마우스로 끄는 동안은 끌기 하나가 한 단계

        def ss(self):
            return getattr(store, "say_style", None)

        def se(self):
            return getattr(store, "script_edit", None)

        def k(self, name):
            """지금 대상의 짧은 이름. k("x") → "x" 또는 "name_x"."""
            return self.KEYS[self.target][name]

        ## PyKaki 원고에서 저장하는 값
        PK_POS = ("x", "y", "name_x", "name_y", "size", "name_size")
        ## 그림/영상 상자의 자리·크기·회전 (4.15). 대본 편집기에는 media_x, media_y, media_zoom, media_angle로
        MEDIA_KEYS = ("media_offset", "media_zoom", "media_angle", "media_link", "media_quad", "media_text_quad")
        ## 대본 편집기에 그대로 넘기는 값 (4.18): 묶기는 [크기, 회전, 가로, 세로], 네 점 변형은 숫자 8개
        MEDIA_LISTS = ("media_link", "media_quad", "media_text_quad", "text_quad", "name_quad")
        ## 글 상자 없는 대사 글의 크기, 회전, 네 점 변형 (FEATURE 39, text_box.rpy free_box). 대본 편집기에 그대로 넘김
        TEXT_KEYS = ("text_zoom", "text_angle", "text_quad")
        ## 이름 칸의 크기, 회전, 네 점 변형 (2단계, FEATURE 43, say_style.name_shape)
        NAME_KEYS = ("name_zoom", "name_angle", "name_quad")
        ## 배율 값: 숫자 하나나 (가로, 세로) (2단계, FEATURE 43). 대본 편집기에는 숫자나 [가로, 세로]로
        ZOOM_KEYS = ("media_zoom", "text_zoom", "name_zoom")
        ## 앞뒤 (레이어 창, FEATURE 44): 대사 묶음과 그림의 앞뒤 layer_z, 대사 안 차례 order
        ORDER_KEYS = ("layer_z", "order")

        def _pk_media(self, c):
            """괄호 값 → 대본 편집기에 넘길 그림 값. 지운 값은 None."""
            REMOVE = self.ss().REMOVE
            rv = { }
            for k in self.MEDIA_KEYS + self.TEXT_KEYS + self.NAME_KEYS:
                if k not in c:
                    continue
                v = c[k]
                gone = isinstance(v, str) and v == REMOVE
                if k in self.ZOOM_KEYS:
                    if gone:
                        rv[k] = None
                    else:
                        z = self.ss().zoom_value(*self.ss().zoom_xy(v))
                        rv[k] = list(z) if isinstance(z, tuple) else z
                elif k == "media_offset":
                    rv["media_x"] = None if gone else int(v[0])
                    rv["media_y"] = None if gone else int(v[1])
                elif k in self.MEDIA_LISTS:
                    if gone or v is None or v is False:
                        rv[k] = None
                    elif k == "media_link":
                        rv[k] = [ round(float(n), 3) for n in self.ss().link_base(v) ]
                    else:
                        q = self.ss().quad_corners(v)
                        rv[k] = [ round(n, 4) for n in q ] if q else None
                else:
                    rv[k] = None if gone else round(float(v), 3)
            ## 앞뒤 (레이어 창, engine/layer_order.rpy): layer_z 정수, order 이름 목록 (뒤 → 앞)
            for k in self.ORDER_KEYS:
                if k not in c:
                    continue
                v = c[k]
                if (isinstance(v, str) and v == REMOVE) or v is None:
                    rv[k] = None
                elif k == "layer_z":
                    rv[k] = int(v)
                else:
                    o = store.layer_order.clean_order(v)
                    rv[k] = list(o) if o else None
            return rv
        PK_FX = ("fx", "fx_transition", "fx_overlay", "fx_warp", "fx_cursor", "fx_exclude")

        def _pk_fx_value(self, k, v):
            """괄호의 화면 효과 값 → PyKaki 대본에 적는 값. 지운 값은 None."""
            if isinstance(v, str) and v == self.ss().REMOVE:
                return None
            if k == "fx":
                return "default" if v is None else v
            if k == "fx_transition":
                return "none" if v is None else v
            if k == "fx_overlay":
                return "on" if v else "off"
            if k == "fx_warp":
                return "default" if v in (None, "default") else "{:g}".format(float(v))
            if k == "fx_exclude":
                return list(v)
            return v

        def pk(self):
            """지금 줄이 PyKaki 원고인지. 그러면 위치만 고칩니다."""
            se = self.se()
            last = self.line() if self.ss() is not None else None
            return bool(se is not None and last is not None and se.is_pykaki(last.filename))

        ## ── 지금 화면의 대사 ──

        def available(self):
            ss = self.ss()
            if ss is None:
                return (False, "대사 스타일 기능이 없습니다.")
            if not ss.is_on():
                return (False, "대사 스타일 기능이 꺼져 있습니다. (say_style.enabled)")
            if store.renpy.get_screen("say") is None:
                return (False, "대사가 화면에 있을 때 쓸 수 있습니다.")
            if self.line() is None:
                return (False, "스크립트의 대사 줄에서 쓸 수 있습니다.")
            return (True, "")

        ## ── 상자 끝까지 남긴 앞 대사 (retain=True) ──

        def kept_tags(self):
            """화면에 남아 있는 앞 대사의 태그 (앞에 그린 것부터 = 나중에 나온 줄부터). 그 줄 기록이 없으면 뺌"""
            ss = self.ss()
            kept = getattr(getattr(ss, "state", None), "kept", None)
            if not kept:
                return [ ]
            rv = [ ]
            for sd in ss._kept_screens():
                tag = getattr(sd, "tag", None)
                if tag in kept and kept[tag] is not None:
                    rv.append(tag)
            def num(t):
                try:
                    return int(t.rsplit("_", 1)[1])
                except Exception:
                    return 0
            rv.sort(key=num, reverse=True)
            return rv

        def focus_tag(self):
            """고친 대상이 남긴 앞 대사면 그 태그, 지금 줄이면 None. 줄이 넘어갔거나 화면에서 사라졌으면 지금 줄로"""
            if self.focus is None:
                return None
            ss = self.ss()
            if ss is None or ss.state.last is not self.focus_last or self.focus not in self.kept_tags():
                self.focus = None
                return None
            return self.focus

        def set_focus(self, tag):
            """고칠 대사를 바꿈 (None = 지금 줄)"""
            if tag is not None and tag not in self.kept_tags():
                tag = None
            self.focus = tag
            self.focus_last = self.ss().state.last if tag is not None else None
            self.orig_screen = None
            self.orig_props = None
            if self.target == "name" and not self.name_ok()[0]:
                self.target = "what"
            if self.target == "media" and not self.media_ok()[0]:
                self.target = "what"

        def kept_label(self, tag):
            """레이어 창에 보일 남긴 대사 이름: 글 앞 몇 글자"""
            sd = self.ss().kept_screen(tag)
            what = ""
            try:
                what = sd.scope.get("what") or ""
            except Exception:
                pass
            try:
                what = store.renpy.filter_text_tags(what, allow=[ ])
            except Exception:
                pass
            what = what.replace("\n", " ").strip()
            return what[:12] + (u"…" if len(what) > 12 else "")

        def wd(self, wid):
            """고치는 대사 화면의 부분 (what, namebox, window 등). 없으면 None"""
            if self.focus_tag() is None:
                try:
                    return store.renpy.get_displayable("say", wid)
                except Exception:
                    return None
            scr = self._screen()
            if scr is None:
                return None
            try:
                if scr.child is None:
                    scr.update()
                return scr.widgets.get(wid, None)
            except Exception:
                return None

        def line(self):
            """지금 고치는 대사 줄의 기록 (say_style 엔진이 남긴 것). 남긴 앞 대사를 골랐으면 그 줄."""
            import renpy
            if self.focus_tag() is not None:
                return self.ss().state.kept.get(self.focus)
            node = current_node()
            last = self.ss().state.last
            if node is None or last is None or not isinstance(node, renpy.ast.Say):
                return None
            if (last.filename, last.linenumber) != (node.filename, node.linenumber):
                return None
            return last

        def char_name(self):
            last = self.line()
            if last is None:
                return None
            return self.ss().character_name(last.who)

        def line_key(self):
            last = self.line()
            return (last.filename, last.linenumber)

        def name_ok(self):
            """이름을 고칠 수 있는지. (True, "") 또는 (False, "이유")"""
            if "namebox" not in store.config.character_id_prefixes:
                return (False, "screens.rpy에 config.character_id_prefixes.append('namebox') 줄이 없어서 이름 위치를 바꿀 수 없습니다.")
            try:
                if self.wd("namebox") is None:
                    return (False, "이 대사에는 이름이 없습니다.")
            except Exception:
                return (False, "이 대사에는 이름이 없습니다.")
            return (True, "")

        def media_ok(self):
            """그림/영상 상자 대사인지. (True, "") 또는 (False, "이유")"""
            if self.line() is None or self._line_value("box")[1] != "media":
                return (False, "그림/영상 상자(box=\"media\")를 쓰는 대사가 아닙니다. 대본 편집기의 [[글 상자]에서 [[그림/영상]을 고르세요.")
            return (True, "")

        def set_target(self, target):
            if target == "media":
                ok, why = self.media_ok()
                if not ok:
                    msg(why)
                    return
            if target == "name":
                ok, why = self.name_ok()
                if not ok:
                    msg(why)
                    return
            self.target = target
            msg("")

        def select(self, step):
            order = [ "what", "name" ] + ([ "media" ] if self.media_ok()[0] else [ ])
            i = order.index(self.target) if self.target in order else 0
            for j in range(1, len(order) + 1):
                t = order[(i + j * (1 if step >= 0 else -1)) % len(order)]
                if t != "name" or self.name_ok()[0]:
                    self.target = t
                    break
            msg("")

        ## ── 바꾼 값 ──

        def _edits(self):
            """지금 줄의 바꾼 값 (처음 고칠 때 그 줄을 기억해 둡니다)."""
            key = self.line_key()
            self._undo_push(key)
            if key not in self.nodes:
                self.nodes[key] = current_node() if self.focus_tag() is None else self._node(key)
                se = self.se()
                if se is not None:
                    se.remember(key[0], key[1])
            return self.ss().state.line_edits.setdefault(key, { })

        def _combined(self, key):
            """원고에 이미 쓴 값 + 아직 안 쓴 값."""
            s = self.ss().state
            rv = dict(s.saved.get(key, { }))
            rv.update(s.line_edits.get(key, { }))
            return rv

        def _script_has(self, short):
            """원고의 이 줄 괄호에 이 값(같은 뜻의 다른 이름 포함)이 적혀 있는지."""
            last = self.line()
            if last is None:
                return False
            ss = self.ss()
            n = ss.native(short)
            return any(ss.native(k) == n for k in last.kwargs)

        def _set_or_default(self, short, value):
            """value가 None이면 '기본으로' (원고에 적혀 있었으면 지움)."""
            e = self._edits()
            if value is None:
                if self._script_has(short):
                    e[short] = self.ss().REMOVE
                else:
                    e.pop(short, None)
            else:
                e[short] = value

        ## ── 화면에 바로 보여주기 ──
        ## say 스크린의 부분별 속성을 바꿔서 다시 그립니다. (끌기·크기·색은 바로 보임)

        def _split(self, short):
            """짧은 이름 → (부분 id, 속성). x → ("what", "xpos"), name_x → ("namebox", "xpos")"""
            n = self.ss().native(short)
            for wid, _st in self.WIDGETS:
                if n.startswith(wid + "_"):
                    return wid, n[len(wid) + 1:]
            return None

        def _screen(self):
            if self.focus_tag() is not None:
                return self.ss().kept_screen(self.focus)
            return store.renpy.get_screen("say")

        def _ensure_orig(self):
            scr = self._screen()
            if scr is None:
                return None
            if self.orig_screen is not scr:
                had = self.origs.get(id(scr))
                if had is not None and had[0] is scr:
                    self.orig_props = had[1]
                else:
                    self.orig_props = { wid : dict(scr.widget_properties.get(wid, { }) or { }) for wid, _st in self.WIDGETS }
                    if len(self.origs) > 40:
                        self.origs.clear()
                    self.origs[id(scr)] = (scr, self.orig_props)
                self.orig_screen = scr
            return scr

        def _as(self, tag):
            """잠깐 다른 대사를 고치는 대사로 (refresh·누르기 판단용). 돌려받은 값으로 _back"""
            old = (self.focus, self.focus_last, self.orig_screen, self.orig_props)
            self.focus = tag
            self.focus_last = self.ss().state.last if tag is not None else None
            return old

        def _back(self, old):
            self.focus, self.focus_last, self.orig_screen, self.orig_props = old

        def _props(self, wid):
            """지금 줄에 보여줄 부분(wid)의 속성."""
            scr = self._ensure_orig()
            if scr is None:
                return { }
            base = dict(self.orig_props.get(wid, { }))
            if self.line() is not None:
                REMOVE = self.ss().REMOVE
                for k, v in self._combined(self.line_key()).items():
                    s = self._split(k)
                    if s is None or s[0] != wid:
                        continue
                    if isinstance(v, str) and v == REMOVE:
                        base.pop(s[1], None)
                    else:
                        base[s[1]] = v
                ## 그림/영상 상자: 끄는 동안 자리·크기·회전을 상자에 바로 넣어 보여 줌 (4.15)
                bg = base.get("background")
                if wid == "what" and getattr(bg, "ui_kit_box", False) and bg.kind == "media":
                    up = { }
                    for k, o in (("media_offset", "offset"), ("media_zoom", "zoom"), ("media_angle", "angle"),
                            ("media_link", "link"), ("media_quad", "quad"), ("media_text_quad", "text_quad")):
                        has, v = self._line_value(k)
                        up[o] = v if has else self.ss().box_style("media").get(o)
                    base["background"] = bg.with_opts(**up)
                ## 글 상자 없는 글: 크기·회전·네 점 변형을 바로 넣어 보여 줌 (FEATURE 39)
                elif wid == "what" and (bg is None or (getattr(bg, "ui_kit_box", False) and bg.kind == "free")) and self.box_kind() is None:
                    ## 바꾼 게 없어도 편집하는 동안은 빈 변형을 깔아서 글 자리(모서리 점)를 받음. 닫으면 원래대로 (restore_screen)
                    ss = self.ss()
                    base["background"] = ss.free_box(self.text_zoom(), self.text_angle(), self._quad("text_quad")) or ss.TextBox("free", dict(zoom=(1.0, 1.0), angle=0.0, text_quad=None))
                ## 예전 판(글을 그림에 묶으면 이름도 그림 판 안에)이 치워 둔 이름 칸은 제자리로. 지금은 묶어도 이름은 따로
                if wid == "namebox" and base.get("yoffset") == -100000:
                    base.pop("yoffset", None)
            return base

        def _apply(self):
            """고치는 대사 화면에 지금 값을 넣음"""
            scr = self._ensure_orig()
            if scr is None:
                return None
            for wid in ("what", "who", "namebox"):
                if wid in scr.widget_properties or self._props(wid):
                    scr.widget_properties[wid] = self._props(wid)
            return scr

        def refresh(self):
            ## 상자 끝까지 남긴 앞 대사도 고친 값과 글 자리 변형을 깔아 둠 (레이어 창·화면 누르기로 고를 수 있게)
            ft = self.focus_tag()
            for tag in self.kept_tags():
                if tag == ft:
                    continue
                old = self._as(tag)
                try:
                    if self.line() is not None:
                        self._apply()
                except Exception:
                    pass
                self._back(old)
            if self._ensure_orig() is None:
                return
            if self.target == "media" and not self.media_ok()[0]:
                self.target = "what"
            self._apply()
            ## 이름 칸 모양은 편집하는 동안 늘 깔아 둠 (바꾼 게 없어도 이름 칸 자리를 받아 손잡이를 그림)
            ## 이름 칸 모양(say_style.state.name_shape)은 지금 줄 하나에만 걸림 → 남긴 앞 대사를 고칠 때는 건드리지 않음
            if ft is None and self.line() is not None:
                self.ss().state.name_shape = (self.name_zoom(), self.name_angle(), self._quad("name_quad"))
                ## 이름 칸 속성은 그대로라 렌파이가 전에 그린 판을 다시 쓰므로, 다시 그리게 함
                try:
                    nb = store.renpy.get_displayable("say", "namebox")
                    if nb is not None:
                        store.renpy.display.render.invalidate(nb)
                except Exception:
                    pass
            store.renpy.restart_interaction()

        def restore_screen(self):
            ## 고친 값을 깔았던 대사 화면(남긴 앞 대사 포함)을 모두 원래대로
            changed = False
            for scr, props in list(self.origs.values()):
                for wid in ("what", "who", "namebox"):
                    if wid in scr.widget_properties:
                        scr.widget_properties[wid] = dict(props.get(wid, { }))
                        changed = True
            if changed:
                store.renpy.restart_interaction()
            self.origs = { }
            self.focus = None
            self.focus_last = None
            self.orig_screen = None
            self.orig_props = None
            ## 이름 칸 모양을 원고에 적힌 값으로 (편집 중 깔아 둔 빈 모양을 거둠)
            ss = self.ss()
            last = ss.state.last if ss is not None else None
            if ss is not None:
                try:
                    ss.state.name_shape = ss.name_shape(last.kwargs) if last is not None else None
                except Exception:
                    ss.state.name_shape = None

        def on_open(self):
            if self.target == "name" and not self.name_ok()[0]:
                self.target = "what"
            if self.target == "media" and not self.media_ok()[0]:
                self.target = "what"
            if self.available()[0]:
                self.refresh()

        def on_close(self):
            self.restore_screen()

        def replay_on_close(self):
            """닫을 때 그 줄을 다시 보여줘야 하는지. (다시 보기로 편집 값이 들어간 채 보이고 있으면)"""
            last = self.ss().state.last if self.ss() is not None else None
            return bool(last is not None and getattr(last, "injected", False))

        ## ── 다시 보기 ──
        ## 렌파이 말풍선 편집기와 같은 방법: 그 줄의 처음으로 되감아 다시 보여줍니다.
        ## 다시 보여줄 때 say_style 엔진이 편집 중인 값을 그 줄에 넣어 줍니다.

        def replay(self):
            if self.line() is None:
                return
            self.restore_screen()
            store.renpy.rollback(checkpoints=0, force=True, greedy=True)

        ## ── 값 읽기 ──

        def _style_value(self, wid, prop):
            props = self._props(wid)
            if prop in props:
                return props[prop]
            st = props.get("style", dict(self.WIDGETS)[wid])
            try:
                if isinstance(st, str):
                    st = getattr(store.style, st)
                return getattr(st, prop)
            except Exception:
                return None

        def cur(self, short):
            s = self._split(short)
            if s is None:
                return None
            return self._style_value(*s)

        def _num(self, v, size):
            if v is None:
                return 0
            if hasattr(v, "absolute") and hasattr(v, "relative"):
                return float(v.absolute) + float(v.relative) * size
            if type(v).__name__ == "absolute":
                return float(v)
            if isinstance(v, float) and abs(v) <= 1.0:
                return v * size
            try:
                return float(v)
            except Exception:
                return 0

        def speed(self):
            v = self.cur("speed")
            try:
                return float(v) if v is not None else 1.0
            except Exception:
                return 1.0

        def cps(self):
            v = self.cur("cps")
            try:
                return int(v) if v is not None else None
            except Exception:
                return None

        def speed_label(self):
            c = self.cps()
            if c is not None:
                return "한 번에" if c == 0 else "1초에 {}글자".format(c)
            sp = self.speed()
            if abs(sp - 1.0) > 1e-9:
                return "게임 설정의 {:g}배 (예전 speed=)".format(sp)
            return "게임 설정"

        def effect(self):
            v = self.cur("effect")
            return v if isinstance(v, str) else None

        def effect_label(self):
            e = self.effect()
            for name, label in self.EFFECTS:
                if name == e:
                    return label
            return e or "없음"

        def effect_choices(self):
            """고르는 목록에 내놓을 등장 효과 [(이름, 표시)]. effects_off.txt에 적어 끈 효과는 빠지고,
            지금 줄이 쓰는 효과는 꺼져 있어도 남습니다(4.4). 이름표는 EFFECTS 전체에서 찾습니다."""
            return store.say_style.tfx_listed(self.EFFECTS, self.effect())

        ## ── 대사 창 위치 (화면 기준 숫자를 보여주기 위해) ──

        def window_origin(self):
            """대사 창 왼쪽 위의 화면 좌표 (x, y). 계산할 수 없으면 None."""
            if self._ensure_orig() is None:
                return None
            props = dict(self.orig_props.get("window", { }))
            st = props.get("style", "window")
            try:
                if isinstance(st, str):
                    st = getattr(store.style, st)
            except Exception:
                return None

            ## 묶음 속성 풀기 (yalign → ypos + yanchor 등)
            for short, (a, b) in (("align", ("xalign", "yalign")), ("pos", ("xpos", "ypos")),
                    ("anchor", ("xanchor", "yanchor")), ("xysize", ("xsize", "ysize"))):
                if short in props and props[short] is not None:
                    props.setdefault(a, props[short][0])
                    props.setdefault(b, props[short][1])
            for ax in "xy":
                if ax + "align" in props:
                    props.setdefault(ax + "pos", props[ax + "align"])
                    props.setdefault(ax + "anchor", props[ax + "align"])

            def prop(name):
                if name in props:
                    return props[name]
                return getattr(st, name, None)

            def axis(ax, full):
                size = prop(ax + "size")
                if size is None:
                    ## xsize/ysize는 스타일에 xminimum/xmaximum으로 들어 있습니다.
                    lo = prop(ax + "minimum")
                    hi = prop(ax + "maximum")
                    if lo is not None and lo == hi:
                        size = lo
                if size is None and prop(ax + "fill"):
                    size = full
                pos = self._num(prop(ax + "pos"), full)
                anchor = prop(ax + "anchor")
                if anchor is None:
                    return pos
                if isinstance(anchor, float) and not hasattr(anchor, "absolute") and type(anchor).__name__ != "absolute":
                    if size is None:
                        return pos if anchor == 0 else None
                    return pos - anchor * self._num(size, full)
                return pos - self._num(anchor, full)

            x = axis("x", store.config.screen_width)
            y = axis("y", store.config.screen_height)
            if x is None or y is None:
                return None
            return (x, y)

        def focus_rect(self):
            """고르고 있는 대사 글자(또는 이름)의 대략 둘레. 패널이 가리면 비킵니다.
            그림을 고칠 때는 모서리 점(그림, 글)을 모두 감싸는 사각형 (4.18, 끌어 나간 점도 패널에 안 가리게)."""
            if self.line() is None:
                return None
            if self.target in ("media", "name") or self.free_ok():
                h = self.rot_handle()
                r = dots_rect(self.corner_dots() + ([ (h[0], h[1], None) ] if h is not None else [ ]))
                if r is not None:
                    return r
            org = self.window_origin()
            if org is None:
                return None
            x, y = self._start()
            if self.target == "name":
                return (org[0] + x - 20, org[1] + y - 10, 260, 70)
            w = self._num(self.cur("width"), store.config.screen_width) or 600
            return (org[0] + x - 10, org[1] + y - 10, min(int(w), 900) + 20, 140)

        ## ── 위치 ──

        def _start(self):
            return (self._num(self.cur(self.k("x")), store.config.screen_width),
                    self._num(self.cur(self.k("y")), store.config.screen_height))

        def _set(self, **kw):
            self._edits().update(kw)
            self.refresh()

        ## ── 그림/영상 상자 (4.15): 끌면 media_offset, 휠·A/D 크기 media_zoom, Q/E 회전 media_angle ──

        def media_offset(self):
            has, v = self._line_value("media_offset")
            try:
                return (int(v[0]), int(v[1])) if has and v is not None else (0, 0)
            except Exception:
                return (0, 0)

        def _zxy(self, k):
            """배율 값 (가로, 세로). 없으면 (1, 1)"""
            has, v = self._line_value(k)
            try:
                return self.ss().zoom_xy(v if has else None)
            except Exception:
                return (1.0, 1.0)

        def _set_zxy(self, k, zx, zy):
            zx = max(0.05, min(20.0, zx))
            zy = max(0.05, min(20.0, zy))
            self._set_media(k, self.ss().zoom_value(zx, zy), 1.0)

        def _scale_zxy(self, k, amount):
            """A/D·휠: 가로세로 비율은 그대로 두고 큰 쪽이 amount만큼 커지게"""
            zx, zy = self._zxy(k)
            m = max(zx, zy)
            f = max(0.05, m + amount) / m
            self._set_zxy(k, zx * f, zy * f)

        def zoom_label(self, k):
            zx, zy = self._zxy(k)
            return "{:g}".format(round(zx, 3)) if abs(zx - zy) < 1e-3 else "{:g}×{:g}".format(round(zx, 3), round(zy, 3))

        def media_zoom(self):
            return self._zxy("media_zoom")

        def media_angle(self):
            has, v = self._line_value("media_angle")
            try:
                return float(v) if has and v is not None else 0.0
            except Exception:
                return 0.0

        def _set_media(self, k, v, default):
            self._set_or_default(k, None if v == default else v)
            self.refresh()

        def set_media_offset(self, x, y):
            self._set_media("media_offset", (int(round(x)), int(round(y))), (0, 0))

        def set_media_zoom(self, z):
            self._set_zxy("media_zoom", z, z)

        def set_media_angle(self, a):
            a = round(a, 1)
            while a > 180:
                a -= 360
            while a <= -180:
                a += 360
            if a == int(a):
                a = int(a)      # 원고에 12.0이 아니라 12로 (대본 편집기가 내보내는 것과 같게)
            self._set_media("media_angle", a, 0)

        def reset_media(self):
            self._undo_break()
            for k in self.MEDIA_KEYS:
                self._set_or_default(k, None)
            self.refresh()
            msg("그림 자리, 크기, 회전, 묶기, 네 점 변형을 처음으로 돌렸습니다.")

        ## ── 묶기, 네 점 변형 (4.18) ──

        def media_link(self):
            has, v = self._line_value("media_link")
            if not has or isinstance(v, str):
                return None
            try:
                return self.ss().link_base(v)
            except Exception:
                return None

        def toggle_link(self):
            """글을 그림에 묶기/풀기. 묶을 때의 그림 값을 적어 두고, 그 뒤로 달라진 만큼 글이 따라감."""
            if not self._check_target_media():
                return
            if self.media_link() is not None:
                self._set_or_default("media_link", None)
                msg("묶음을 풀었습니다. 글은 제자리로 돌아갑니다.")
            else:
                ox, oy = self.media_offset()
                self._set_or_default("media_link", self.ss().link_value(self.media_zoom(), self.media_angle(), ox, oy))
                msg("글을 그림에 묶었습니다. 이제 그림의 크기, 회전, 옮김, 네 점 변형을 글도 같이 받습니다.")
            self.refresh()

        def _quad(self, k):
            has, v = self._line_value(k)
            if not has or isinstance(v, str):
                return None
            try:
                return self.ss().quad_corners(v)
            except Exception:
                return None

        def reset_quads(self):
            if not self._check_target_media():
                return
            self._undo_break()
            self._set_or_default("media_quad", None)
            self._set_or_default("media_text_quad", None)
            self.refresh()
            msg("네 점 변형을 처음으로 돌렸습니다.")

        ## ── 글 상자 없는 글의 크기, 회전, 네 점 변형 (FEATURE 39): text_zoom, text_angle, text_quad ──

        def free_ok(self):
            """[고칠 것: 대사]로 글을 키우고 돌리고 휠 수 있는지 (글 상자가 없는 대사)."""
            return self.target == "what" and self.line() is not None and self.box_kind() is None

        def text_zoom(self):
            return self._zxy("text_zoom")

        def text_angle(self):
            has, v = self._line_value("text_angle")
            try:
                return float(v) if has and v is not None else 0.0
            except Exception:
                return 0.0

        def set_text_zoom(self, z):
            self._set_zxy("text_zoom", z, z)

        def set_text_angle(self, a):
            a = round(a, 1)
            while a > 180:
                a -= 360
            while a <= -180:
                a += 360
            if a == int(a):
                a = int(a)
            self._set_media("text_angle", a, 0)

        def text_shaped(self):
            """글 크기·회전·네 점 변형 중 하나라도 바꿨는지."""
            return not self.ss().zoom_is_one(self.text_zoom()) or abs(self.text_angle()) > 0.01 or self._quad("text_quad") is not None

        def reset_text(self):
            self._undo_break()
            for k in self.TEXT_KEYS:
                self._set_or_default(k, None)
            self.refresh()
            msg("글 배율, 회전, 네 점 변형을 처음으로 돌렸습니다.")

        ## ── 이름 칸의 크기, 회전, 네 점 변형 (2단계, FEATURE 43): name_zoom, name_angle, name_quad ──

        def name_zoom(self):
            return self._zxy("name_zoom")

        def name_angle(self):
            has, v = self._line_value("name_angle")
            try:
                return float(v) if has and v is not None else 0.0
            except Exception:
                return 0.0

        def set_name_angle(self, a):
            a = round(a, 1)
            while a > 180:
                a -= 360
            while a <= -180:
                a += 360
            if a == int(a):
                a = int(a)
            self._set_media("name_angle", a, 0)

        def name_shaped(self):
            return not self.ss().zoom_is_one(self.name_zoom()) or abs(self.name_angle()) > 0.01 or self._quad("name_quad") is not None

        def reset_name(self):
            self._undo_break()
            for k in self.NAME_KEYS:
                self._set_or_default(k, None)
            self.refresh()
            msg("이름 배율, 회전, 네 점 변형을 처음으로 돌렸습니다.")

        def _check_target_media(self):
            ok, why = self.media_ok()
            if not ok:
                msg(why)
            return ok

        def _geom(self):
            """마지막으로 그린 그림/영상 상자 자리와 글의 화면 왼쪽 위."""
            try:
                w = self.wd("what")
            except Exception:
                w = None
            geom = self.ss().GEOM.get(id(w)) if w is not None else None
            if geom is None:
                return None, None
            ## 렌파이가 그린 실제 자리 (text_box.rpy mark_geom). 다음 화면부터 생기므로 없으면 스타일 값으로 짐작
            o = self.ss().screen_origin(w)
            if o is not None:
                return geom, o
            org = self.window_origin()
            if org is None:
                return None, None
            x, y = self._start()
            if x is None or y is None:
                return None, None
            return geom, (org[0] + x, org[1] + y)

        def _name_geom(self):
            """마지막으로 그린 이름 칸 자리 (say_style.name_wrap)와 화면 왼쪽 위. 없으면 (None, None)"""
            if not self.name_ok()[0]:
                return None, None
            try:
                nb = self.wd("namebox")
            except Exception:
                nb = None
            geom = self.ss().GEOM.get(id(nb)) if nb is not None else None
            o = self.ss().screen_origin(nb) if geom is not None else None
            if geom is None or o is None:
                return None, None
            return geom, o

        def _frame(self):
            """고른 것의 틀 (editor.rpy frame_*: 가운데 x, y, 가로 배율, 세로 배율, 회전, 너비, 높이, 0.5, 0.5, 0, 네 점 변형).
            변 점·회전 손잡이를 그릴 수 없으면 None"""
            if self.line() is None:
                return None
            if self.target == "name":
                geom, o = self._name_geom()
                if geom is None:
                    return None
            elif self.target == "media":
                if not self.media_ok()[0]:
                    return None
                geom, o = self._geom()
                if geom is None or geom.get("free") or "zoom" not in geom:
                    return None
                ## 그림: 가운데 = 놓을 자리(dest)를 상자 기울기까지 돌린 자리, 회전 = 그림 회전 + 상자 기울기
                zx, zy = geom["zoom"]
                mw, mh = geom["rect"][2], geom["rect"][3]
                c = self.ss()._geom_final(geom, geom["dest"])
                return (float(o[0] + c[0]), float(o[1] + c[1]), float(zx), float(zy), float(geom["angle"] + geom["rot"]),
                    float(mw / zx), float(mh / zy), 0.5, 0.5, 0.0, geom["mq"])
            elif self.free_ok():
                geom, o = self._geom()
                if geom is None or not geom.get("free"):
                    return None
            else:
                return None
            zx, zy = geom["zoom"]
            return (float(o[0] + geom["W"] / 2.0), float(o[1] + geom["H"] / 2.0), float(zx), float(zy), float(geom["angle"]),
                geom["W"], geom["H"], 0.5, 0.5, 0.0, geom["tq"])

        def corner_dots(self):
            """손잡이 점 [(화면 x, y, 색)]. 변 가운데 노란 점 = 크기, 모서리 점 = 네 점 변형 (그림은 분홍, 글·이름은 하늘색)."""
            rv = [ ]
            f = self._frame()
            if f is not None:
                rv += [ (x, y, HANDLE_SIZE_COLOR) for x, y, _i in frame_edges(f) ]
            ss = self.ss()
            if self.target == "name":
                geom, o = self._name_geom()
                if geom is not None:
                    rv += [ (o[0] + p[0], o[1] + p[1], "#3bd6ff") for p in ss.geom_text_corners(geom) ]
                return rv
            if self.free_ok():
                ## 글 상자 없는 글: 하늘색 글 모서리 (FEATURE 39). 편집하는 동안은 _props가 빈 변형이라도 깔아 두어 자리가 있음
                geom, o = self._geom()
                if geom is None or not geom.get("free"):
                    return rv
                return rv + [ (o[0] + p[0], o[1] + p[1], "#3bd6ff") for p in ss.geom_text_corners(geom) ]
            if self.target != "media" or not self.media_ok()[0]:
                return rv
            geom, o = self._geom()
            if geom is None or geom.get("free"):
                return rv
            rv += [ (o[0] + p[0], o[1] + p[1], "#ff3b8d") for p in ss.geom_media_corners(geom) ]
            rv += [ (o[0] + p[0], o[1] + p[1], "#3bd6ff") for p in ss.geom_text_corners(geom) ]
            return rv

        ## ── 회전 손잡이 (공통 손잡이, editor.rpy frame_*): 고른 것 위로 튀어나온 분홍 네모를 끌면 가운데를 축으로 돎 ──

        ROT_GRAB = HANDLE_ROT_GRAB

        def rot_center(self):
            """회전 축 (화면 x, y). 없으면 None."""
            f = self._frame()
            return (f[0], f[1]) if f is not None else None

        def rot_handle(self):
            """회전 손잡이 자리 (x, y). 없으면 None."""
            f = self._frame()
            return frame_rot_handle(f) if f is not None else None

        def _rot_move(self):
            f = self._frame()
            if f is None:
                return
            deg = frame_rot_angle(f, game_mouse())
            if deg is None:
                return
            if self.target == "name":
                self.set_name_angle(deg)
            elif self.target == "media":
                geom, _o = self._geom()
                self.set_media_angle(deg - (geom["rot"] if geom is not None else 0.0))
            else:
                self.set_text_angle(deg)

        def _edge_move(self, token):
            """변 가운데 점 끌기: 그 방향 배율. 반대쪽 변이 제자리에 있도록 자리도 같이 (Ctrl 비율 유지, Shift 5%씩)"""
            _e, target, side, f0, m0, start, rot = token
            snap, keep = mods_now()
            cx, cy, zx, zy = frame_edge_resize(f0, side, m0, game_mouse(), keep=keep, snap=snap)
            dx, dy = cx - f0[0], cy - f0[1]
            if target == "media":
                self._set_zxy("media_zoom", zx, zy)
                ## 옮김 값은 상자 기울기 전 방향
                r = math.radians(-rot)
                c, s = math.cos(r), math.sin(r)
                self.set_media_offset(start[0] + dx * c - dy * s, start[1] + dx * s + dy * c)
                return
            self._set_zxy("name_zoom" if target == "name" else "text_zoom", zx, zy)
            keys = (self.KEYS["name"] if target == "name" else self.KEYS["what"])
            self._set(**{ keys["x"] : int(round(start[0] + dx)), keys["y"] : int(round(start[1] + dy)) })

        def _set_quad_corner(self, k, i, qx, qy):
            q = list(self._quad(k) or [ 0.0 ] * 8)
            q[i * 2] = round(max(-2.0, min(2.0, qx)), 4)
            q[i * 2 + 1] = round(max(-2.0, min(2.0, qy)), 4)
            self._set_or_default(k, None if all(abs(n) < 1e-4 for n in q) else tuple(q))
            self.refresh()

        def _check_target(self):
            if self.target == "media":
                ok, why = self.media_ok()
                if not ok:
                    self.target = "what"
                    msg(why)
                    return False
                return True
            if self.target == "name":
                ok, why = self.name_ok()
                if not ok:
                    self.target = "what"
                    msg(why)
                    return False
            return True

        def drag_begin(self, x, y):
            token = self._drag_begin(x, y)
            ## 끌기 하나를 되돌리기 한 단계로 (끄는 동안 바뀌는 값은 처음 한 번만 기억)
            self._undo_drag = object() if token is not None else None
            return token

        def drag_end(self, token):
            self._undo_drag = None
            self._undo_last = None

        def _hit_polys(self):
            """게임 화면에서 누를 수 있는 개체 [(고칠 것, 화면 네 모서리)], 위에 그려진 것부터.
            글을 그림에 묶은 줄은 글·그림이 한 장이라 글을 눌러도 그림(묶음 전체)을 고름 (이름은 따로)"""
            rv = [ ]
            if self.line() is None or screen_hidden("say"):
                return rv
            ss = self.ss()
            media = self.media_ok()[0]
            linked = media and self.media_link() is not None
            if self.name_ok()[0]:
                geom, o = self._name_geom()
                if geom is not None:
                    rv.append(("name", [ (o[0] + p[0], o[1] + p[1]) for p in ss.geom_text_corners(geom) ]))
            geom, o = self._geom()
            if geom is not None:
                if geom.get("free") or media:
                    rv.append(("media" if linked else "what", [ (o[0] + p[0], o[1] + p[1]) for p in ss.geom_text_corners(geom) ]))
                if media and not geom.get("free"):
                    rv.append(("media", [ (o[0] + p[0], o[1] + p[1]) for p in ss.geom_media_corners(geom) ]))
            return rv

        def _on_own_handle(self, x, y):
            """(x, y)가 지금 고른 것의 회전 손잡이·변 점·모서리 점 위인지"""
            f = self._frame()
            if f is not None:
                h = frame_rot_handle(f)
                if abs(x - h[0]) <= px(self.ROT_GRAB) and abs(y - h[1]) <= px(self.ROT_GRAB):
                    return True
                if frame_edge_at(f, x, y) is not None:
                    return True
            for cx, cy, _c in self.corner_dots():
                if abs(cx - x) <= px(10) and abs(cy - y) <= px(10):
                    return True
            return False

        def pick_at(self, x, y):
            """게임 화면을 누른 자리의 개체(이름, 대사 글, 그림)를 고름. 지금 고른 것의 손잡이나 안을 누르면 그대로"""
            if self.line() is None or self._on_own_handle(x, y):
                return False
            ## 지금 줄 → 상자 끝까지 남긴 앞 대사(나중 줄부터) 차례로 [(대사 태그, 고칠 것)]
            ft = self.focus_tag()
            hits = [ ]
            for tag in [ None ] + self.kept_tags():
                old = self._as(tag)
                try:
                    hits += [ (tag, t) for t, pts in self._hit_polys() if poly_hit(pts, x, y) ]
                except Exception:
                    pass
                self._back(old)
            if not hits or (ft, self.target) in hits:
                return False
            tag, target = hits[0]
            if tag != ft:
                self.set_focus(tag)
            self.target = target
            msg("")
            self.refresh()
            return True

        def _drag_begin(self, x, y):
            if not self._check_target() or screen_hidden("say"):
                return None
            self.pick_at(x, y)
            ## 집는 차례: 회전 손잡이 → 변 가운데 점 → 모서리 점 → 고른 것 옮기기
            f = self._frame()
            if f is not None:
                h = frame_rot_handle(f)
                if abs(x - h[0]) <= px(self.ROT_GRAB) and abs(y - h[1]) <= px(self.ROT_GRAB):
                    return ("rot",)
                side = frame_edge_at(f, x, y)
                if side is not None:
                    if self.target == "media":
                        geom, _o = self._geom()
                        return ("edge", "media", side, f, (x, y), self.media_offset(), geom["rot"] if geom is not None else 0.0)
                    return ("edge", self.target, side, f, (x, y), self._start(), 0.0)
            if self.target == "media":
                ## 모서리 점 위면 그 모서리만 (네 점 변형, 4.18)
                geom, o = self._geom()
                if geom is not None and not geom.get("free"):
                    ss = self.ss()
                    for k, pts in (("media_text_quad", ss.geom_text_corners(geom)), ("media_quad", ss.geom_media_corners(geom))):
                        for i, p in enumerate(pts):
                            if abs(o[0] + p[0] - x) <= px(10) and abs(o[1] + p[1] - y) <= px(10):
                                return ("corner", k, i, p)
                return ("media",) + self.media_offset()
            if self.target == "name":
                geom, o = self._name_geom()
                if geom is not None:
                    for i, p in enumerate(self.ss().geom_text_corners(geom)):
                        if abs(o[0] + p[0] - x) <= px(10) and abs(o[1] + p[1] - y) <= px(10):
                            return ("corner", "name_quad", i, p)
            elif self.free_ok():
                ## 하늘색 모서리 점 위면 그 모서리만 (text_quad, FEATURE 39)
                geom, o = self._geom()
                if geom is not None and geom.get("free"):
                    for i, p in enumerate(self.ss().geom_text_corners(geom)):
                        if abs(o[0] + p[0] - x) <= px(10) and abs(o[1] + p[1] - y) <= px(10):
                            return ("corner", "text_quad", i, p)
            return self._start()

        def drag_move(self, token, dx, dy):
            if token[0] == "rot":
                self._rot_move()
                return
            if token[0] == "edge":
                self._edge_move(token)
                return
            if token[0] == "corner":
                _c, k, i, p = token
                geom, o = self._name_geom() if k == "name_quad" else self._geom()
                if geom is None:
                    return
                ss = self.ss()
                P = (p[0] + dx, p[1] + dy)
                qx, qy = ss.geom_text_q(geom, P, i) if k in ("media_text_quad", "text_quad", "name_quad") else ss.geom_media_q(geom, P, i)
                self._set_quad_corner(k, i, qx, qy)
                return
            if token[0] == "media":
                self.set_media_offset(token[1] + dx, token[2] + dy)
                return
            sx, sy = token
            self._set(**{ self.k("x") : int(round(sx + dx)), self.k("y") : int(round(sy + dy)) })

        def move(self, dx, dy):
            if not self._check_target():
                return
            if self.target == "media":
                ox, oy = self.media_offset()
                self.set_media_offset(ox + dx, oy + dy)
                return
            sx, sy = self._start()
            self._set(**{ self.k("x") : int(round(sx + dx)), self.k("y") : int(round(sy + dy)) })

        def nudge(self, what, amount):
            if self.target == "media":
                if not self._check_target():
                    return
                if what == "rotate":
                    self.set_media_angle(self.media_angle() + amount)
                elif what == "zoom":
                    self._scale_zxy("media_zoom", amount)
                elif what == "size":
                    self._scale_zxy("media_zoom", amount * 0.01)
                return
            if what in ("rotate", "zoom"):
                ## Q/E 회전, A/D 배율. 휠·S/W는 아래 글자 크기
                if not self._check_target():
                    return
                if self.target == "name":
                    if what == "rotate":
                        self.set_name_angle(self.name_angle() + amount)
                    else:
                        self._scale_zxy("name_zoom", amount)
                    return
                if self.box_kind() is not None:
                    msg("글 상자를 쓰는 대사입니다. 글 배율·회전·네 점 변형은 글 상자가 없는 대사에서 됩니다 (그림/영상 상자는 [[고칠 것: 그림]).")
                    return
                if what == "rotate":
                    self.set_text_angle(self.text_angle() + amount)
                else:
                    self._scale_zxy("text_zoom", amount)
                return
            if what != "size" or not self._check_target():
                return
            cur =self.cur(self.k("size")) or store.gui.text_size
            self._set(**{ self.k("size") : int(max(4, min(200, int(cur) + amount))) })

        def wheel(self, sign, shift):
            if self.target == "media":
                ## 그림: 크기 배율. 대사·이름은 글자 크기 (배율은 A/D)
                self.nudge("zoom", -sign * (0.1 if shift else 0.02))
                return
            self.nudge("size", -sign * (5 if shift else 1))

        ## ── 속도·효과 (바꾸면 그 줄을 다시 보여줌) ──

        def set_cps(self, v):
            self._set_or_default("cps", v)
            self._set_or_default("speed", None)
            self.replay()

        def set_effect(self, name):
            self._set_or_default("effect", name)
            self.replay()

        ## ── 글 상자 (engine/text_box.rpy). 그림/영상 상자만 (말풍선·둥근 테두리는 2.0에서 없앰) ──

        def box_kind(self):
            has, v = self._line_value("box")
            return v if has and v == "media" else None

        ## ── 화면 효과 (screen_fx 플러그인이 있을 때) ──
        ## fx는 그 대사가 나오기 전에 화면 효과를 바꾸고, 다음에 바꿀 때까지 유지됩니다.

        FX_TRANSITIONS = (("tv", "TV 껐다 켜기"), ("fade", "서서히"), (None, "바로"))

        def sfx(self):
            m = getattr(store, "screen_fx", None)
            if m is None or not hasattr(m, "choices") or not hasattr(m, "rt"):
                return None
            return m

        def fx_choices(self):
            m = self.sfx()
            return m.choices() if m is not None else [ ]

        def _line_value(self, short):
            """이 줄 괄호의 값 (편집 중인 값 포함). (있는지, 값)"""
            key = self.line_key()
            c = self._combined(key)
            REMOVE = self.ss().REMOVE
            if short in c:
                v = c[short]
                if isinstance(v, str) and v == REMOVE:
                    return (False, None)
                return (True, v)
            last = self.line()
            if last is not None and short in last.kwargs:
                return (True, last.kwargs[short])
            return (False, None)

        def fx_line(self):
            """이 줄에서 켜는 효과 이름. 이 줄에서 안 바꾸면 None."""
            has, v = self._line_value("fx")
            if not has:
                return None
            return "default" if v is None else v

        def fx_transition_value(self):
            has, v = self._line_value("fx_transition")
            if has:
                return v
            m = self.sfx()
            return m.cfg("transition") if m is not None else "tv"

        def set_fx(self, name):
            """name: 효과 이름, "default"(선택취소), None(이 줄에서 안 바꿈)"""
            self._set_or_default("fx", name)
            if name is None:
                ## 덮개·휘어짐은 효과와 따로 고르므로 그대로 둠
                self._set_or_default("fx_transition", None)
                self._set_or_default("fx_target", None)
                self._set_or_default("fx_exclude", None)
            self.replay()

        ## 덮개 (fx_overlay): FOLLOW = 괄호에 안 적음(앞에서 이어짐/설정대로), True = 켬, False = 끔
        FOLLOW = "__follow__"

        def fx_overlay_value(self):
            has, v = self._line_value("fx_overlay")
            if not has:
                return self.FOLLOW
            m = self.sfx()
            f = m.overlay_flag(v) if (m is not None and hasattr(m, "overlay_flag")) else v
            return self.FOLLOW if f == "default" else f

        def set_fx_overlay(self, v):
            if v == self.FOLLOW:
                self._set_or_default("fx_overlay", None)
            else:
                self._edits()["fx_overlay"] = bool(v)
            self.replay()

        def overlay_choices(self):
            return [ (self.FOLLOW, "그대로"), (True, "켬"), (False, "끔") ]

        ## 덮개 휘어짐 (fx_warp): FOLLOW = 괄호에 안 적음(앞에서 이어짐), "default" = 설정값으로, 숫자
        WARPS = ((0.0, "0 평평"), (0.5, "0.5"), (1.0, "1 기본"), (2.0, "2"), (3.0, "3"), (5.0, "5 크게"))

        def has_warp(self):
            m = self.sfx()
            return m is not None and hasattr(m, "set_warp")

        def fx_warp_value(self):
            has, v = self._line_value("fx_warp")
            if not has:
                return self.FOLLOW
            if v is None or v == "default":
                return "default"
            try:
                return float(v)
            except Exception:
                return v

        def set_fx_warp(self, v):
            if v == self.FOLLOW:
                self._set_or_default("fx_warp", None)
            else:
                self._edits()["fx_warp"] = v
            self.replay()

        def warp_now(self):
            m = self.sfx()
            w = m.warp_value() if (m is not None and hasattr(m, "warp_value")) else None
            return None if w is None else "{:g}".format(float(w))

        ## 커서 자리 (fx_cursor): FOLLOW = 괄호에 안 적음(앞에서 이어짐), "default" = 설정대로,
        ##   "effect" 효과까지 / "overlay" 덮개 밑 / "top" 효과 안 받음
        def has_cursor(self):
            m = self.sfx()
            return m is not None and hasattr(m, "set_cursor")

        def fx_cursor_value(self):
            has, v = self._line_value("fx_cursor")
            if not has:
                return self.FOLLOW
            return "default" if v is None else v

        def set_fx_cursor(self, v):
            if v == self.FOLLOW:
                self._set_or_default("fx_cursor", None)
            else:
                self._edits()["fx_cursor"] = v
            self.replay()

        def cursor_choices(self):
            m = self.sfx()
            return [ (self.FOLLOW, "그대로"), ("default", "설정값") ] + list(m.CURSOR_LABELS)

        ## 글자 빼기 (fx_exclude): FOLLOW = 괄호에 안 적음(효과의 설정대로), 튜플 = 뺄 글자 묶음
        ##   예전 괄호 fx_target="screen"/"scene"도 읽음
        def has_exclude(self):
            m = self.sfx()
            return m is not None and hasattr(m, "TEXT_GROUPS")

        def text_groups(self):
            m = self.sfx()
            return [ (g, m.TEXT_LABELS[g]) for g in m.TEXT_GROUPS ]

        def fx_exclude_value(self):
            """괄호에 적힌 값 (튜플) 또는 FOLLOW."""
            m = self.sfx()
            has, v = self._line_value("fx_exclude")
            if has:
                try:
                    return m.norm_exclude(v)
                except Exception:
                    return self.FOLLOW
            has, v = self._line_value("fx_target")
            if has and v in m.TARGETS:
                return m.target_exclude(v)
            return self.FOLLOW

        def fx_exclude_effective(self):
            """이 줄에서 실제로 빠지는 글자 묶음 (설정대로일 때는 고른 효과의 설정)."""
            m = self.sfx()
            v = self.fx_exclude_value()
            if v != self.FOLLOW:
                return v
            name = self.fx_line()
            fx = m.EFFECTS.get(m.resolve(name)) if name is not None else None
            return fx.exclude() if fx is not None else ()

        def follow_exclude(self):
            self._set_or_default("fx_exclude", None)
            self._set_or_default("fx_target", None)
            self.replay()

        def toggle_exclude(self, group):
            cur = list(self.fx_exclude_effective())
            if group in cur:
                cur.remove(group)
            else:
                cur.append(group)
            m = self.sfx()
            self._set_or_default("fx_target", None)
            self._edits()["fx_exclude"] = m.norm_exclude(cur)
            self.replay()

        def set_fx_transition(self, kind):
            m = self.sfx()
            if m is not None and kind == m.cfg("transition"):
                self._set_or_default("fx_transition", None)
            else:
                self._edits()["fx_transition"] = kind
            store.renpy.restart_interaction()

        def fx_preview_on(self):
            """편집 중 화면 효과 보기 (screen_fx의 값, V 키와 같음)"""
            m = self.sfx()
            return bool(m is not None and m.editor_preview_on())

        def toggle_fx_preview(self):
            toggle_fx_preview()

        def _fx_record(self):
            """이 줄이 나올 때 기록된 (바뀌기 전, 바뀐 뒤). 없으면 None."""
            m = self.sfx()
            last = self.line()
            r = m.rt.last_say if m is not None else None
            if r is None or last is None or (r[0], r[1]) != (last.filename, last.linenumber):
                return None
            return (r[2], r[3])

        def _fx_states(self):
            """이 줄이 나올 때 기록된 (바뀌기 전 상태, 바뀐 뒤 상태). 상태 = (효과, 덮개, 적용 대상)"""
            m = self.sfx()
            last = self.line()
            r = m.rt.last_say if m is not None else None
            if r is None or last is None or (r[0], r[1]) != (last.filename, last.linenumber) or len(r) < 7:
                return None
            return (r[5], r[6])

        def preview_fx(self):
            """이 줄의 전환을 다시 보여줍니다. (편집 중에는 효과를 보여주도록 켬)"""
            m = self.sfx()
            rec = self._fx_record()
            if m is None or rec is None:
                return
            m.rt.editor_preview = True
            kind = self.fx_transition_value()
            if kind is None:
                msg("이 줄의 전환은 '바로'라서 보여줄 전환이 없습니다.")
                store.renpy.restart_interaction()
                return
            st = self._fx_states()
            if st is not None:
                m.preview_transition(kind, st[0], st[1])
            else:
                m.preview_transition(kind, rec[0], rec[1])

        def fx_info(self):
            m = self.sfx()
            if m is None:
                return None
            rec = self._fx_record()
            fx = self.fx_line()
            st = self._fx_states()
            extra = ""
            if st is not None:
                after = st[1]
                if after[1]:
                    extra += " + 덮개 VHS"
                    if self.warp_now() is not None:
                        extra += " (휘어짐 {})".format(self.warp_now())
                else:
                    extra += ", 덮개 끔"
                extra += ", " + m.target_label(after[2])
                if hasattr(m, "current_cursor"):
                    extra += ", 커서 " + dict(m.CURSOR_LABELS).get(m.current_cursor(), "")
            if fx is not None:
                tl = dict(self.FX_TRANSITIONS).get(self.fx_transition_value(), str(self.fx_transition_value()))
                shown = m.effect_label(m.resolve(fx))
                if fx == "default":
                    return "화면 효과: 선택취소 → {}{} ({})".format(shown, extra, tl)
                return "화면 효과: 이 줄부터 {}{} ({})".format(shown, extra, tl)
            if rec is not None:
                return "화면 효과: {}{} (앞에서 이어짐)".format(m.effect_label(rec[1]), extra)
            return "화면 효과: {} (앞에서 이어짐)".format(m.effect_label(m.current_effect()))

        ## ── 되돌리기 ──

        ## Ctrl+Z: 이 줄의 저장 안 한 값을 한 단계 전으로. 글 배율·회전·네 점 변형, 자리, 그림, 글꼴·색 모두.
        ## 휠·키를 잇달아 누른 것(UNDO_GAP초 안)과 마우스 끌기 하나는 한 단계. 저장(Ctrl+S)한 줄은 기록을 비움
        UNDO_MAX = 100
        UNDO_GAP = 0.6
        ## 이 값만 바뀌었으면 화면만 다시 그림 (그 밖은 그 줄을 다시 보여 줌)
        UNDO_LIGHT = ("x", "y", "name_x", "name_y", "size", "font", "color", "name_size", "name_font", "name_color") + MEDIA_KEYS + TEXT_KEYS + NAME_KEYS

        def _undo_push(self, key):
            import time
            now = time.time()
            group = self._undo_drag or "key"
            last = self._undo_last
            self._undo_last = (key, group, now)
            if last is not None and last[0] == key and last[1] == group and now - last[2] < (self.UNDO_GAP if group == "key" else 10.0):
                return
            stack = self.undo_hist.setdefault(key, [ ])
            stack.append(dict(self.ss().state.line_edits.get(key, { })))
            del stack[:-self.UNDO_MAX]

        def _undo_break(self):
            """다음 변경은 앞 변경과 묶지 않고 새 단계로."""
            self._undo_last = None

        def can_undo(self):
            if self.line() is None:
                return False
            cur = self.ss().state.line_edits.get(self.line_key(), { })
            return any(snap != cur for snap in self.undo_hist.get(self.line_key(), [ ]))

        def undo(self):
            if self.line() is None:
                msg("되돌릴 대사가 없습니다.")
                return
            key = self.line_key()
            s = self.ss().state
            cur = dict(s.line_edits.get(key, { }))
            stack = self.undo_hist.get(key, [ ])
            snap = None
            while stack:
                snap = stack.pop()
                if snap != cur:
                    break
                snap = None
            if snap is None:
                msg("되돌릴 것이 없습니다. (저장한 뒤의 변경만 되돌립니다)")
                return
            missing = object()
            changed = set(k for k in set(snap) | set(cur) if snap.get(k, missing) != cur.get(k, missing))
            if snap:
                s.line_edits[key] = snap
            else:
                s.line_edits.pop(key, None)
            self._undo_break()
            if all(k in self.UNDO_LIGHT for k in changed):
                self.refresh()
            else:
                self.replay()
            msg("한 단계 되돌렸습니다. (Ctrl+Z)")

        def reset_item(self):
            self._undo_break()
            self._undo_push(self.line_key())
            self._undo_break()
            self.ss().state.line_edits.pop(self.line_key(), None)
            msg("이 줄의 저장 안 한 변경을 되돌렸습니다.")
            self.replay()

        def discard(self):
            self.ss().state.line_edits = { }
            msg("모든 줄의 저장 안 한 변경을 버렸습니다.")
            self.replay()

        ## ── 글꼴·색 ──

        def style_keys(self):
            if self.pk() or self.target == "media":
                return ()
            return (self.k("font"), self.k("color"))

        def value_label(self, key):
            return {
                "font": "글꼴", "color": "색",
                "name_font": "이름 글꼴", "name_color": "이름 색",
                }.get(key, key)

        def get_value(self, key):
            v = self.cur(key)
            return v if isinstance(v, str) else None

        def set_value(self, key, value):
            self._set(**{ key : value })

        ## ── 원고에 쓰기 ──

        def pending_lines(self):
            ss = self.ss()
            if ss is None:
                return 0
            return len([ v for v in ss.state.line_edits.values() if v ])

        def _node(self, key):
            import renpy
            node = self.nodes.get(key)
            if node is None:
                node = find_node(key[0], key[1], renpy.ast.Say)
                if node is not None:
                    self.nodes[key] = node
            return node

        def _arguments(self, key):
            node = self._node(key)
            arginfo = getattr(node, "arguments", None)
            ss = self.ss()
            return merge_arguments(arginfo, self._combined(key), canon=ss.native, remove=ss.REMOVE)

        def script_edits(self):
            ss = self.ss()
            se = self.se()
            if ss is None or se is None:
                return [ ]
            rv = [ ]
            for key, edits in ss.state.line_edits.items():
                if not edits:
                    continue
                node = self._node(key)
                if node is None:
                    continue
                e = se.Edit(key[0], key[1], se.SAY, self._arguments(key), expect=node.what)
                if se.is_pykaki(key[0]):
                    REMOVE = ss.REMOVE
                    c = self._combined(key)
                    e.pk_pos = { k : v for k, v in c.items() if k in self.PK_POS and not (isinstance(v, str) and v == REMOVE) }
                    e.pk_pos.update(self._pk_media(c))
                    e.pk_fx = { ("fx" if k == "fx" else k[3:]) : self._pk_fx_value(k, v) for k, v in c.items() if k in self.PK_FX }
                e.key = key
                rv.append(e)
            return rv

        def after_script_save(self, edits):
            s = self.ss().state
            for e in edits:
                if not e.ok:
                    continue
                key = e.key
                s.saved[key] = self._combined(key)
                s.line_edits.pop(key, None)
                ## 원고에 쓴 줄은 되돌리기 기록을 비움 (저장한 값 앞으로는 Ctrl+Z로 못 감)
                self.undo_hist.pop(key, None)
            self.refresh()

        def line_text(self):
            args = self._arguments(self.line_key())
            return "(" + ", ".join(args) + ")" if args else "(괄호 없음)"

        def copy_text(self):
            if self.line() is None or not self._arguments(self.line_key()):
                return None
            return self.line_text()

        ## ── 패널 ──

        def info_lines(self):
            last = self.line()
            if last is None:
                return [ ]
            node = current_node()
            name = self.char_name() or "(이름 없는 캐릭터)"
            rv = [ ]
            rv.append("캐릭터: {}".format(name))    # 파일·줄 번호는 보여 주지 않음 (pygaki v1.9)
            if self.focus_tag() is not None:
                rv[-1] += u"   (상자 끝까지 남긴 앞 대사: {})".format(esc(self.kept_label(self.focus)))

            x, y = self._start()
            org = self.window_origin()
            where = ", 화면 기준 {:.0f}, {:.0f}".format(org[0] + x, org[1] + y) if org is not None else ""
            if self.target == "media":
                ox, oy = self.media_offset()
                rv.append("그림 옮김 x {:+d}   y {:+d}   (글 가운데 기준)   크기 {}배   회전 {:g}도   {}".format(ox, oy, self.zoom_label("media_zoom"), self.media_angle(),
                    "글 묶음" if self.media_link() is not None else "글 따로"))
            else:
                what = "이름 상자" if self.target == "name" else "대사"
                rv.append("{} x {:.0f}   y {:.0f}   (대사 창 기준{})   크기 {}".format(
                    what, x, y, where, self.cur(self.k("size")) or "-"))
                if self.free_ok():
                    rv[-1] += "   배율 {}   회전 {:g}도{}".format(self.zoom_label("text_zoom"), self.text_angle(),
                        "   네 점 변형" if self._quad("text_quad") is not None else "")
                elif self.target == "name":
                    rv[-1] += "   배율 {}   회전 {:g}도{}".format(self.zoom_label("name_zoom"), self.name_angle(),
                        "   네 점 변형" if self._quad("name_quad") is not None else "")

            if self.pk():
                rv.append("pygaki 원고입니다. 여기서는 위치, 글자 크기, 글의 배율·회전·네 점 변형(글 상자 없는 대사), 이름의 배율·회전·네 점 변형, 그림/영상 상자의 자리, 크기, 회전을 고치고, 글꼴·색, 속도, 등장 효과, 상자는 대본 편집기에서 고칩니다.")
            else:
                rv.append("속도 {}   효과 {}   상자 {}".format(self.speed_label(), self.effect_label(),
                    "그림/영상" if self.box_kind() == "media" else "없음"))

            fxi = self.fx_info()
            if fxi:
                rv.append(fxi + ("" if self.fx_preview_on() else " - 편집 중에는 꺼 둠 (V로 켜기)"))

            try:
                import renpy
                if renpy.game.preferences.text_cps == 0:
                    rv.append("텍스트 속도가 '즉시'라서 속도와 서서히/타자기 같은 효과는 안 보입니다. (물결, 떨림은 보임)")
                    rv.append("보려면 게임의 환경설정에서 텍스트 속도를 낮추세요.")
            except Exception:
                pass

            rv.append("괄호: " + self.line_text())
            n = self.pending_lines()
            if n:
                rv.append("원고에 저장 안 한 대사 {}줄 (Ctrl+S)".format(n))
            elif self.line_key() in self.ss().state.saved:
                rv.append("이 줄은 원고에 저장했습니다.")
            else:
                rv.append("변경 없음")
            return rv

        def shape_keys_line(self):
            """패널(축약형·대형)에 늘 보이는 크기·배율 단축키 한 줄. 고칠 것(대사/이름/그림)에 맞춤."""
            if self.target == "media":
                return "휠/A/D 그림 크기 조절 · 노란 점 끌기 가로·세로 크기 (Ctrl 비율 유지) · Q/E·분홍 손잡이 회전 · 모서리 점 끌기 네 점 변형"
            if self.target == "name":
                return "휠/S/W 이름 글자 크기 조절 · A/D 배율 · 노란 점 끌기 가로·세로 크기 (Ctrl 비율 유지) · Q/E·분홍 손잡이 회전 · 하늘색 점 네 점 변형"
            if self.free_ok():
                return "휠/S/W 글자 크기 조절 · A/D 배율 조절 · 노란 점 끌기 가로·세로 크기 (Ctrl 비율 유지) · Q/E·분홍 손잡이 회전 · 하늘색 점 네 점 변형"
            return "휠/S/W 글자 크기 조절 · A/D 배율 조절과 Q/E 회전은 글 상자 없는 대사에서"

        place_screen = "ui_editor_say_place"

        def place_lines(self):
            rv = self.info_lines()[:2]
            if self.line() is not None:
                rv.append(self.shape_keys_line())
            return rv

        def help_lines(self):
            if self.pk():
                return [
                    "마우스: 드래그하면 고르는 것(대사/이름/그림)이 움직임 (Shift: 한 방향) | 노란 변 점을 끌면 그 방향 크기 (Ctrl: 비율 유지, Shift: 5%씩) | 분홍 손잡이를 끌면 회전 (Shift: 15도) | 모서리 점을 끌면 네 점 변형 | 휠·S/W 글자 크기, A/D 배율, Q/E 회전 (그림은 휠·A/D 크기)",
                    "Tab 대사/이름/그림 바꾸기 | 방향키 이동 (Shift: 10배) | R 다시 보기 | Ctrl+Z 한 단계 되돌리기 | Backspace 이 대사 되돌리기",
                    ]
            if self.target == "media":
                return [
                    "마우스: 드래그하면 그림이 움직임 (Shift: 한 방향) | 노란 변 점: 그 방향 크기 (Ctrl: 비율 유지) | 분홍 손잡이: 회전 | 모서리 점: 분홍 그림, 하늘색 글을 끌면 네 점 변형 | 휠 크기 (Shift: 크게)",
                    "Tab 대사/이름/그림 바꾸기 | 방향키 이동 | A/D 크기 | Q/E 회전 (Shift: 5도) | R 다시 보기 | Ctrl+Z 한 단계 되돌리기",
                    ]
            return [
                "마우스: 드래그하면 고르는 것(대사/이름)이 움직임 (Shift: 한 방향) | 휠 글자 크기 | 노란 변 점을 끌면 그 방향 크기 (Ctrl: 비율 유지, Shift: 5%씩) | 분홍 손잡이를 끌면 회전 (Shift: 15도) | 하늘색 모서리 점을 끌면 네 점 변형",
                "Tab 대사/이름 바꾸기 | 방향키 이동 (Shift: 10배) | S/W 글자 크기 | A/D 배율 | Q/E 회전 (Shift: 5도) | R 다시 보기 | Ctrl+Z 한 단계 되돌리기 | Backspace 이 대사 되돌리기",
                ]

        ## Shift+R이나 저장 뒤 다시 불러와도 원고에 아직 안 쓴 값이 남도록
        def session(self):
            ss = self.ss()
            if ss is None:
                return { }
            return dict(
                target=self.target,
                line_edits={ k : dict(v) for k, v in ss.state.line_edits.items() if v },
                )

        def restore(self, d):
            ss = self.ss()
            if not d or ss is None:
                return
            self.target = d.get("target", "what")
            for k, v in (d.get("line_edits") or { }).items():
                ss.state.line_edits.setdefault(k, { }).update(v)

    register(SayTab())

    def is_corner_token(token):
        """끌기 토큰이 모서리 점·변 점·회전 손잡이 끌기인지 (대사 탭 ("corner", …)·("rot",)·("edge", …), 이미지·타이틀 ("edge", …),
        선택지 탭 (번호, ("corner" / "rot" / "edge" / "medge" / "mrot", …)))."""
        try:
            return token[0] in ("corner", "rot", "edge") or token[1][0] in ("corner", "rot", "edge", "medge", "mrot")
        except Exception:
            return False

    class CornerDots(store.renpy.Displayable):
        """그림/영상 상자의 모서리 점 (4.18). 그릴 때마다 지금 탭의 corner_dots()를 읽어서,
        값을 바꿔 글 그림이 새로 만들어진 뒤에도 점이 바로 따라옵니다 (화면을 계산할 때 읽으면 그 순간엔 자리가 아직 없음).
        편집 패널보다 위에 두어 패널 밑의 점도 보이고 먼저 집히며, 점을 끄는 동안은 패널을 숨깁니다."""

        def event(self, ev, x, y, st):
            import pygame_sdl2 as pygame
            if ev.type != pygame.MOUSEBUTTONDOWN or ev.button != 1 or state.popup is not None:
                return None
            tab = current_tab()
            dots = getattr(tab, "corner_dots", None)
            if tab is None or dots is None or not tab_available(tab)[0]:
                return None
            g = px(10)
            pts = [ (dx, dy, g) for dx, dy, _c in dots() ]
            h = tab.rot_handle() if hasattr(tab, "rot_handle") else None
            if h is not None:
                pts.append((h[0], h[1], px(tab.ROT_GRAB)))
            if not any(abs(dx - x) <= gg and abs(dy - y) <= gg for dx, dy, gg in pts):
                return None
            token = tab.drag_begin(x, y)
            if token is None or not is_corner_token(token):
                return None
            editor_input.drag = (token, x, y)
            state.corner_peek = True
            state.peek = True
            store.renpy.restart_interaction()
            raise store.renpy.IgnoreEvent()

        _key_text = (None, None)

        def key_text(self):
            size = int(px(15))
            if self._key_text[0] != size:
                self._key_text = (size, store.Text(u"Q/E 회전 · A/D 크기", style="ui_editor_text", size=size, color="#ffffff",
                    outlines=[ (max(1, int(px(2))), "#000000cc", 0, 0) ], substitute=False))
            return self._key_text[1]

        def render(self, width, height, st, at):
            rv = store.renpy.Render(width, height)
            tab = current_tab()
            dots = getattr(tab, "corner_dots", None)
            def square(x, y, size, col):
                r = store.renpy.render(store.Solid(col), size, size, st, at)
                rv.blit(r, (x - size / 2.0, y - size / 2.0))
            ## 회전 손잡이 (축 → 분홍 네모, 공통 손잡이). 모서리 점보다 밑에
            h = tab.rot_handle() if hasattr(tab, "rot_handle") else None
            if h is not None:
                c = tab.rot_center()
                n = max(2, int(math.hypot(h[0] - c[0], h[1] - c[1]) / px(5)))
                for i in range(n):
                    t = i / float(n)
                    square(c[0] + (h[0] - c[0]) * t, c[1] + (h[1] - c[1]) * t, px(2), "#ff3b8daa")
                square(h[0], h[1], px(16), "#ff3b8d")
                square(h[0], h[1], px(6), "#ffffff")
                ## 쓸 수 있는 키 표시 (회전 손잡이가 있을 때 = Q/E 회전·A/D 크기가 먹을 때, 2.0-beta9)
                kr = store.renpy.render(self.key_text(), width, height, st, at)
                kw, kh = kr.get_size()
                kx = h[0] + px(14)
                if kx + kw > width:
                    kx = h[0] - px(14) - kw
                rv.blit(kr, (int(kx), int(h[1] - kh / 2.0)))
            for x, y, c in (dots() if dots else ( )):
                for size, col in ((px(13), "#000000"), (px(9), c)):
                    square(x, y, size, col)
            store.renpy.redraw(self, 0)
            return rv

    CORNER_DOTS = CornerDots()

    def dots_rect(dots, margin=24):
        """모서리 점들을 감싸는 사각형 (x, y, w, h). 점이 없으면 None. 패널 자동 비키기에 씀 (4.18)."""
        if not dots:
            return None
        xs = [ d[0] for d in dots ]
        ys = [ d[1] for d in dots ]
        x0, y0 = min(xs) - margin, min(ys) - margin
        return (x0, y0, max(xs) + margin - x0, max(ys) + margin - y0)


screen ui_editor_say_panel(tab):

    hbox:
        spacing 6
        text "고칠 것:" style "ui_editor_text" yalign 0.5
        textbutton "대사" style "ui_editor_button" action Function(tab.set_target, "what") selected (tab.target == "what")
        textbutton "이름" style "ui_editor_button" action Function(tab.set_target, "name") selected (tab.target == "name") sensitive tab.name_ok()[0]
        if tab.media_ok()[0]:
            textbutton "그림" style "ui_editor_button" action Function(tab.set_target, "media") selected (tab.target == "media")

    if tab.box_kind() == "media":
        hbox:
            spacing 4
            text "그림/영상 상자:" style "ui_editor_text" yalign 0.5
            textbutton "그림 처음으로" style "ui_editor_button" text_size ui_editor.T(13) action Function(tab.reset_media)
            textbutton ("묶음 풀기" if tab.media_link() is not None else "글과 묶기") style "ui_editor_button" text_size ui_editor.T(13) action Function(tab.toggle_link) selected (tab.media_link() is not None)
            textbutton "네 점 처음으로" style "ui_editor_button" text_size ui_editor.T(13) action Function(tab.reset_quads)
        text "[[고칠 것: 그림]에서 끌기 자리, 휠 크기, Q/E 회전, 모서리 점(분홍 그림, 하늘색 글) 끌기 네 점 변형. 묶으면 글도 그림을 따라 움직임" style "ui_editor_text" size ui_editor.T(12) xmaximum ui_editor.W(632)

    if tab.free_ok():
        hbox:
            spacing 4
            text "글 모양:" style "ui_editor_text" yalign 0.5
            textbutton "되돌리기 (Ctrl+Z)" style "ui_editor_button" text_size ui_editor.T(13) action Function(tab.undo) sensitive tab.can_undo()
            textbutton "글 처음으로" style "ui_editor_button" text_size ui_editor.T(13) action Function(tab.reset_text) sensitive tab.text_shaped()
    if tab.target == "name" and tab.name_ok()[0]:
        hbox:
            spacing 4
            text "이름 모양:" style "ui_editor_text" yalign 0.5
            textbutton "되돌리기 (Ctrl+Z)" style "ui_editor_button" text_size ui_editor.T(13) action Function(tab.undo) sensitive tab.can_undo()
            textbutton "이름 처음으로" style "ui_editor_button" text_size ui_editor.T(13) action Function(tab.reset_name) sensitive tab.name_shaped()
    if tab.line() is not None:
        text tab.shape_keys_line() style "ui_editor_text" size ui_editor.T(12) color "#7fe3ff" xmaximum ui_editor.W(632)

    use ui_editor_style_row(tab, tab.style_keys())

    if not tab.pk():
        hbox:
            spacing 4
            box_wrap True
            box_wrap_spacing 4
            xmaximum ui_editor.W(632)
            text "속도:" style "ui_editor_text" yalign 0.5
            for _v in tab.CPS_CHOICES:
                textbutton ("설정대로" if _v is None else "{}자".format(_v)) style "ui_editor_button" text_size ui_editor.T(13) action Function(tab.set_cps, _v) selected (tab.cps() == _v and (_v is not None or abs(tab.speed() - 1.0) < 1e-9))
            text "(1초에 몇 글자)" style "ui_editor_text" size ui_editor.T(12) yalign 0.5

    ## 3.21: 글자 등장 효과, 줄마다 화면 효과·덮개·휘어짐·커서는 이 탭에서 뺌.
    ## 원고에 이미 적힌 괄호(fx=, fx_overlay=, fx_warp=, fx_cursor=, 등장 효과)는 그대로 돌아감
    text "대사 효과(글자 등장 효과)는 pygaki 앱 [[대본 편집]에서 고칩니다. 셰이더와 커서도 대본 편집기에서 상자마다 고릅니다." style "ui_editor_small" color "#ffd23b" xmaximum ui_editor.W(632)

    hbox:
        spacing 6
        textbutton "R 다시 보기" style "ui_editor_button" action Function(tab.replay)
        textbutton "이 대사 되돌리기" style "ui_editor_button" action Function(tab.reset_item)
        textbutton "모두 버리기" style "ui_editor_button" action Function(tab.discard)


## 짧은 판 패널(앱이 붙어 있을 때 게임 창)의 글 모양 단추: 되돌리기와 처음으로
screen ui_editor_say_place(tab):
    if tab.target == "name" and tab.name_ok()[0]:
        hbox:
            spacing 4
            textbutton "되돌리기 (Ctrl+Z)" style "ui_editor_button" text_size ui_editor.T(13) action Function(tab.undo) sensitive tab.can_undo()
            textbutton "이름 처음으로" style "ui_editor_button" text_size ui_editor.T(13) action Function(tab.reset_name) sensitive tab.name_shaped()
    if tab.free_ok():
        hbox:
            spacing 4
            textbutton "되돌리기 (Ctrl+Z)" style "ui_editor_button" text_size ui_editor.T(13) action Function(tab.undo) sensitive tab.can_undo()
            textbutton "글 처음으로" style "ui_editor_button" text_size ui_editor.T(13) action Function(tab.reset_text) sensitive tab.text_shaped()


## 그림/영상 상자의 모서리 점 (4.18): 분홍은 그림, 하늘색은 글. 끌면 그 모서리만 옮김
screen ui_editor_say_overlay():
    ## 모서리 점은 편집 패널 위에 그림 (editor.rpy ui_editor_main)
    pass
