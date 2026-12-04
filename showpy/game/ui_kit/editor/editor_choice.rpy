################################################################################
## pygaki — 편집기: 선택지 탭
##
## 화면에 떠 있는 선택지 하나를 끌어서 배치하고 모양·글꼴·색을 바꿉니다.
##
## Ctrl+S로 저장하면 원고(.rpy)의 그 선택지 줄 괄호에 바로 적힙니다.
##     "꺼져, 듣고 싶지 않으니까!" (x=300, y=350, rotate=-4):
## 원래 괄호에 적혀 있던 다른 값은 그대로 두고, 바꾼 값만 고칩니다.
## 원고에 바로 쓸 수 없는 줄은 Ctrl+C로 복사해서 붙여넣으세요.
##
## 모든 선택지의 기본값은 choice_menu_config.rpy에서 고칩니다.
################################################################################

init offset = 1

init -8 python in ui_editor:

    import math

    class ChoiceTab(Tab):

        id = "choice"
        label = "선택지"
        panel_screen = "ui_editor_choice_panel"
        overlay_screen = "ui_editor_choice_overlay"
        uses_mode = True
        uses_scope = False
        mode_labels = ("평소", "마우스 올렸을 때")
        shows_line = True
        copy_hint = "원고에 바로 저장되지 않는 줄에 쓰세요. 그 선택지 줄을 바꿔 붙여넣습니다."

        def __init__(self):
            self.sel = 0
            self.mode_ = "base"
            self.preview = True
            self.part = "button"    # "button" 선택지, "media" 뒤 그림/영상 (4.15)

            ## (파일, menu 줄, 선택지 번호) -> (선택지 줄, 선택지 글, 괄호 정보)
            self.lines = { }

        def cm(self):
            return getattr(store, "cmenu", None)

        ## ── 지금 화면의 선택지 ──

        def available(self):
            cm = self.cm()
            if cm is None:
                return (False, "선택지 기능이 없습니다.")
            if not cm.cfg("enabled"):
                return (False, "선택지 기능이 꺼져 있습니다. (cmenu.enabled)")
            if store.renpy.get_screen("choice") is None:
                return (False, "선택지가 화면에 있을 때 쓸 수 있습니다.")
            if cm.current_menu_key() is None:
                return (False, "스크립트의 menu 문에서 나온 선택지만 편집할 수 있습니다.")
            if not self.choices():
                return (False, "선택지를 읽는 중입니다.")
            return (True, "")

        def menu_key(self):
            return self.cm().current_menu_key()

        def choices(self):
            last = self.cm().state.last
            if last is None:
                return [ ]
            return last.all

        def _choice(self):
            cs = self.choices()
            if not cs:
                return None
            self.sel = max(0, min(self.sel, len(cs) - 1))
            return cs[self.sel]

        ## ── 뒤 그림/영상 (4.15): 끌면 media_offset, 휠·A/D 크기 media_zoom, Q/E 회전 media_angle ──
        ## 평소·올렸을 때·확정할 때 그림에 똑같이 씁니다.
        MEDIA_KEYS = ("media_offset", "media_zoom", "media_angle", "media_link", "media_quad", "media_text_quad")

        def has_media(self, c=None):
            c = c or self._choice()
            if c is None:
                return False
            return any(c.values.get(k) for k in ("idle_media", "hover_media", "select_media"))

        def set_part(self, part):
            if part == "media" and not self.has_media():
                msg("이 선택지에는 뒤 그림/영상이 없습니다. 대본 편집기의 선택지 [[🖼]에서 넣으세요.")
                return
            self.part = part
            msg("")

        def _media_part(self, c=None):
            if self.part != "media":
                return False
            if not self.has_media(c):
                self.part = "button"
                return False
            return True

        def _media_val(self, c, k, default):
            key = self.menu_key() + (c.number,)
            d = self._combined(key)
            v = d.get(k, c.values.get(k, default))
            if isinstance(v, str) and v == self.cm().REMOVE:
                return default
            return default if v is None else v

        def media_offset(self, c):
            v = self._media_val(c, "media_offset", (0, 0))
            try:
                return (int(v[0]), int(v[1]))
            except Exception:
                return (0, 0)

        def media_zoom(self, c):
            """뒤 그림 배율 (가로, 세로)"""
            try:
                return store.say_style.zoom_xy(self._media_val(c, "media_zoom", 1.0))
            except Exception:
                return (1.0, 1.0)

        def zoom_label(self, c):
            zx, zy = self.media_zoom(c)
            return "{:g}".format(round(zx, 3)) if abs(zx - zy) < 1e-3 else "{:g}×{:g}".format(round(zx, 3), round(zy, 3))

        def media_angle(self, c):
            try:
                return float(self._media_val(c, "media_angle", 0.0))
            except Exception:
                return 0.0

        def _put_media(self, c, k, v, default):
            if v == default:
                key = self.menu_key() + (c.number,)
                own = k in self.cm().state.saved.get(key, { }) or k in getattr(c, "own_keys", ( ))
                e = self._edits_for(c)
                if own:
                    e[k] = self.cm().REMOVE
                else:
                    e.pop(k, None)
                self._sync_preview()
            else:
                self._set(c, **{ k : v })

        def set_media_offset(self, c, x, y):
            self._put_media(c, "media_offset", (int(round(x)), int(round(y))), (0, 0))

        def set_media_zoom(self, c, zx, zy=None):
            zy = zx if zy is None else zy
            v = store.say_style.zoom_value(max(0.05, min(20.0, zx)), max(0.05, min(20.0, zy)))
            self._put_media(c, "media_zoom", v, 1.0)

        def scale_media_zoom(self, c, amount):
            """A/D·휠: 가로세로 비율은 그대로, 큰 쪽이 amount만큼"""
            zx, zy = self.media_zoom(c)
            m = max(zx, zy)
            f = max(0.05, m + amount) / m
            self.set_media_zoom(c, zx * f, zy * f)

        def set_media_angle(self, c, a):
            a = round(a, 1)
            while a > 180:
                a -= 360
            while a <= -180:
                a += 360
            if a == int(a):
                a = int(a)      # 원고에 12.0이 아니라 12로 (대본 편집기가 내보내는 것과 같게)
            self._put_media(c, "media_angle", a, 0)

        def reset_media(self):
            c = self._choice()
            if c is None:
                return
            for k, d in (("media_offset", (0, 0)), ("media_zoom", 1.0), ("media_angle", 0.0),
                    ("media_link", None), ("media_quad", None), ("media_text_quad", None)):
                self._put_media(c, k, d, d)
            msg("뒤 그림 자리, 크기, 회전, 묶기, 네 점 변형을 처음으로 돌렸습니다.")

        ## ── 묶기, 네 점 변형 (4.18): 하나라도 있으면 뒤 그림을 글의 상자로 그려서 글도 같이 받음 ──

        def media_link(self, c=None):
            c = c or self._choice()
            if c is None:
                return None
            v = self._media_val(c, "media_link", None)
            try:
                return store.say_style.link_base(v)
            except Exception:
                return None

        def toggle_link(self):
            c = self._choice()
            if c is None or not self.has_media(c):
                return
            if self.media_link(c) is not None:
                self._put_media(c, "media_link", None, None)
                msg("묶음을 풀었습니다. 글은 제자리로 돌아갑니다.")
            else:
                ox, oy = self.media_offset(c)
                self._set(c, media_link=store.say_style.link_value(self.media_zoom(c), self.media_angle(c), ox, oy))
                msg("글을 뒤 그림에 묶었습니다. 이제 그림의 크기, 회전, 옮김, 네 점 변형을 글도 같이 받습니다.")

        def _quad(self, c, k):
            v = self._media_val(c, k, None)
            try:
                return store.say_style.quad_corners(v)
            except Exception:
                return None

        def reset_quads(self):
            c = self._choice()
            if c is None:
                return
            self._put_media(c, "media_quad", None, None)
            self._put_media(c, "media_text_quad", None, None)
            msg("네 점 변형을 처음으로 돌렸습니다.")

        def _geom(self, c):
            """선택지 뒤 그림의 자리와 글의 화면 왼쪽 위. 상자로 그린 선택지면 그린 값, 아니면 버튼 크기로 짐작."""
            ss = store.say_style
            r = self.rects().get(c.number)
            if r is None:
                return None, None
            bx, by, bw, bh = r
            geom = None
            w = None
            try:
                import renpy.text.text as _rtt
                btn = store.renpy.get_displayable("choice", "cmenu_btn_%d" % c.number)
                ## 버튼 안의 선택지 글
                w = getattr(btn, "child", None)
                for _n in range(4):
                    if w is None or isinstance(w, _rtt.Text):
                        break
                    w = getattr(w, "child", None)
                if w is not None and not isinstance(w, _rtt.Text):
                    w = None
                geom = ss.GEOM.get(id(w)) if w is not None else None
            except Exception:
                geom = None
            ## 렌파이가 남긴 버튼 영역은 모양(회전, 기울기, 확대, 옮김)을 건 뒤의 자리라 가운데만 씀 (폭은 잘려 있을 때가 있음)
            center = (bx + bw / 2.0, by + bh / 2.0)
            pl = self._place(c, None, center)
            if geom is None:
                ## 아직 버튼 배경으로 그리는 선택지: 글을 재서 버튼 크기 = 글 + media_padding
                if self._media_val(c, "media_fit", "text") != "text" or w is None:
                    return None, None
                try:
                    tw, th = store.renpy.render(w, store.config.screen_width, store.config.screen_height, 0, 0).get_size()
                except Exception:
                    return None, None
                pl_, pt, pr, pb = ss._padding(self._media_val(c, "media_padding", (36, 14)))
                W, H = max(1.0, float(tw)), max(1.0, float(th))
                zx, zy = self.media_zoom(c)
                mw, mh = (W + pl_ + pr) * zx, (H + pt + pb) * zy
                ox, oy = self.media_offset(c)
                geom = dict(W=W, H=H, rot=0.0, angle=self.media_angle(c), dest=(W / 2.0 + (pr - pl_) / 2.0 + ox, H / 2.0 + (pb - pt) / 2.0 + oy),
                    tq=None, link=None, size=(mw, mh), rect=(0.0, 0.0, mw, mh), mq=None, Hm=None, g=(0.0, 0.0), pv=(mw / 2.0, mh / 2.0), zoom=(zx, zy))
            ## 글 왼쪽 위 (모양을 걸기 전): 글은 버튼 가운데
            pl["o"] = (center[0] - geom["W"] / 2.0, center[1] - geom["H"] / 2.0)
            return geom, pl

        def _place(self, c, o, center):
            """글 기준 자리 → 화면 자리. 버튼 전체에 걸린 모양(cmenu_shape: 회전, 기울기, 확대를 버튼 가운데 기준으로, 옮김)까지.
            마우스가 버튼 위면 선택됐을 때(hover) 모양. 옮김은 버튼 영역에 이미 들어 있어서 더하지 않습니다."""
            hov = False
            try:
                import renpy.display.focus as _f
                f = _f.get_focused()
                hov = (getattr(f, "id", None) or "") == "cmenu_btn_%d" % c.number
            except Exception:
                pass
            if hov:
                r, sk, z, dx, dy = c.h_rotate, c.h_skew, c.h_zoom, c.h_dx, c.h_dy
                X, Y = z * c.h_xzoom, z * c.h_yzoom
            else:
                r, sk, z, dx, dy = c.rotate, c.skew, c.zoom, c.idle_dx, c.idle_dy
                X, Y = z * c.xzoom, z * c.yzoom
            a = math.radians(r)
            cs, sn = math.cos(a), math.sin(a)
            t = math.tan(math.radians(max(-80.0, min(80.0, sk))))
            ## ui_kit.shape_matrix와 같음: 기울기 → 가로·세로 배율 → 회전
            M = (X * cs, -X * cs * t - Y * sn, X * sn, Y * cs - X * sn * t)
            det = M[0] * M[3] - M[1] * M[2]
            if abs(det) < 1e-9:
                M, det = (1.0, 0.0, 0.0, 1.0), 1.0
            Mi = (M[3] / det, -M[1] / det, -M[2] / det, M[0] / det)
            return dict(o=o, center=center, M=M, Mi=Mi, off=(0.0, 0.0))

        def _scr(self, pl, p):
            """글 기준 자리 p → 화면 자리."""
            x = pl["o"][0] + p[0] - pl["center"][0]
            y = pl["o"][1] + p[1] - pl["center"][1]
            M = pl["M"]
            return (pl["center"][0] + M[0] * x + M[1] * y + pl["off"][0], pl["center"][1] + M[2] * x + M[3] * y + pl["off"][1])

        def _unscr(self, pl, dx, dy):
            """화면에서 끈 만큼 → 글 기준으로 끈 만큼 (모양을 거꾸로)."""
            Mi = pl["Mi"]
            return (Mi[0] * dx + Mi[1] * dy, Mi[2] * dx + Mi[3] * dy)

        ## ── 손잡이 (공통 손잡이, 2단계): 변 가운데 노란 점 = 그 방향 크기 (반대쪽 변 제자리, Ctrl 비율 유지, Shift 5%씩),
        ## 위로 튀어나온 분홍 네모 = 회전 (Shift 15도씩). [고칠 것: 선택지]면 버튼 전체, [뒤 그림]이면 그림만.
        ## 그리기와 집기는 CornerDots (editor_say.rpy)

        ROT_GRAB = HANDLE_ROT_GRAB

        def _btn_size(self, c):
            """선택지 버튼의 모양(회전·배율) 걸기 전 크기. 모르면 None"""
            try:
                btn = store.renpy.get_displayable("choice", "cmenu_btn_%d" % c.number)
                w, h = store.renpy.render(btn, store.config.screen_width, store.config.screen_height, 0, 0).get_size()
            except Exception:
                return None
            return (float(w), float(h)) if w >= 1 and h >= 1 else None

        def _btn_frame(self, c):
            """선택지 버튼의 틀 (가운데 x, y, 가로 배율, 세로 배율, 회전, 너비, 높이, 0.5, 0.5, 기울기). 없으면 None"""
            r = self.rects().get(c.number)
            wh = self._btn_size(c)
            if r is None or wh is None:
                return None
            if self._hovered(c):
                rr, sk, z, xz, yz = c.h_rotate, c.h_skew, c.h_zoom, c.h_xzoom, c.h_yzoom
            else:
                rr, sk, z, xz, yz = c.rotate, c.skew, c.zoom, c.xzoom, c.yzoom
            return (float(r[0] + r[2] / 2.0), float(r[1] + r[3] / 2.0), float(z * xz), float(z * yz), float(rr), wh[0], wh[1], 0.5, 0.5, float(sk))

        def _hovered(self, c):
            try:
                import renpy.display.focus as _f
                return (getattr(_f.get_focused(), "id", None) or "") == "cmenu_btn_%d" % c.number
            except Exception:
                return False

        def _media_frame(self, c):
            """뒤 그림의 글 기준 틀 (그림 가운데, 가로·세로 배율, 회전, 배율 전 크기, 네 점 변형)과 버튼 모양 pl. 없으면 (None, None)"""
            geom, pl = self._geom(c)
            if geom is None or "zoom" not in geom:
                return None, None
            zx, zy = geom["zoom"]
            ctr = store.say_style._geom_final(geom, geom["dest"])
            mw, mh = geom["rect"][2], geom["rect"][3]
            f = (float(ctr[0]), float(ctr[1]), float(zx), float(zy), float(geom["angle"] + geom["rot"]),
                float(mw / zx), float(mh / zy), 0.5, 0.5, 0.0, geom["mq"])
            return f, pl

        def _media_handles(self, c):
            """뒤 그림의 (변 점 [(화면 x, y, 변 번호)], 회전 손잡이 화면 자리, 축 화면 자리). 없으면 None"""
            f, pl = self._media_frame(c)
            if f is None:
                return None
            ## 글 기준 틀 위의 자리를 버튼 모양까지 걸어 화면으로 (변형 뒤 모서리 사이 가운데)
            def scr(p):
                x, y = self._scr(pl, p)
                return (float(x), float(y))
            edges = [ scr(frame_pt(f, *frame_edge_uv(f, i))) + (i,) for i in range(4) ]
            tu, tv = frame_edge_uv(f, 0)
            top = scr(frame_pt(f, tu, tv))
            ctr = scr((f[0], f[1]))
            ## 손잡이는 화면에서 위쪽 가운데 바깥으로 HANDLE_ROT_GAP만큼
            vx, vy = top[0] - ctr[0], top[1] - ctr[1]
            L = math.hypot(vx, vy) or 1.0
            gap = px(HANDLE_ROT_GAP)
            h = (top[0] + vx / L * gap, top[1] + vy / L * gap)
            return edges, h, ctr

        def corner_dots(self):
            c = self._choice()
            if c is None:
                return [ ]
            if not self._media_part(c):
                f = self._btn_frame(c)
                if f is None:
                    return [ ]
                return [ (x, y, HANDLE_SIZE_COLOR) for x, y, _i in frame_edges(f) ]
            geom, pl = self._geom(c)
            if geom is None:
                return [ ]
            ss = store.say_style
            rv = [ ]
            mh = self._media_handles(c)
            if mh is not None:
                rv += [ (x, y, HANDLE_SIZE_COLOR) for x, y, _i in mh[0] ]
            rv += [ self._scr(pl, p) + ("#ff3b8d",) for p in ss.geom_media_corners(geom) ]
            rv += [ self._scr(pl, p) + ("#3bd6ff",) for p in ss.geom_text_corners(geom) ]
            return rv

        def rot_center(self):
            c = self._choice()
            if c is None:
                return None
            if self._media_part(c):
                mh = self._media_handles(c)
                return mh[2] if mh is not None else None
            f = self._btn_frame(c)
            return (f[0], f[1]) if f is not None else None

        def rot_handle(self):
            c = self._choice()
            if c is None:
                return None
            if self._media_part(c):
                mh = self._media_handles(c)
                return mh[1] if mh is not None else None
            f = self._btn_frame(c)
            return frame_rot_handle(f) if f is not None else None

        def _handle_at(self, c, x, y):
            """(x, y)가 고른 선택지의 회전 손잡이·변 점 위면 끌기 토큰. 아니면 None"""
            g = px(HANDLE_ROT_GRAB)
            if self._media_part(c):
                mh = self._media_handles(c)
                if mh is None:
                    return None
                edges, h, ctr = mh
                if abs(x - h[0]) <= g and abs(y - h[1]) <= g:
                    return (c.number, ("mrot", ctr, math.atan2(x - ctr[0], -(y - ctr[1])), self.media_angle(c)))
                for ex, ey, i in edges:
                    if abs(ex - x) <= px(10) and abs(ey - y) <= px(10):
                        f, pl = self._media_frame(c)
                        geom, _pl = self._geom(c)
                        return (c.number, ("medge", i, f, pl, self.media_offset(c), geom["rot"]))
                return None
            f = self._btn_frame(c)
            if f is None:
                return None
            h = frame_rot_handle(f)
            if abs(x - h[0]) <= g and abs(y - h[1]) <= g:
                return (c.number, ("rot",))
            side = frame_edge_at(f, x, y)
            if side is not None:
                st = self._start(c)
                if st is None:
                    return None
                return (c.number, ("edge", side, f, (x, y), st, float(self._cur(c, "zoom", 1.0) or 1.0)))
            return None

        def _rot_move(self, c):
            f = self._btn_frame(c)
            if f is None:
                return
            deg = frame_rot_angle(f, game_mouse())
            if deg is not None:
                self._set(c, **{ self._key("rotate") : deg })

        def _edge_move(self, c, t):
            _e, side, f0, m0, st, z0 = t
            snap, keep = mods_now()
            cx, cy, zx, zy = frame_edge_resize(f0, side, m0, game_mouse(), keep=keep, snap=snap, minz=0.1)
            if abs(zx - zy) < 0.005:
                kw = { "zoom": round(zx, 3), "xzoom": 1.0, "yzoom": 1.0 }
            else:
                kw = { "zoom": round(z0, 3), "xzoom": round(zx / z0, 3), "yzoom": round(zy / z0, 3) }
            REMOVE = self.cm().REMOVE
            e = self._edits_for(c)
            for k, v in kw.items():
                if v == 1.0 and not self._hover():
                    if k in c.own_keys or k in self.cm().state.saved.get(self.menu_key() + (c.number,), { }):
                        e[k] = REMOVE
                    else:
                        e.pop(k, None)
                else:
                    e[self._key(k)] = v
            ## 반대쪽 변이 제자리에 있도록 위치도 (가운데가 옮겨 간 만큼)
            kind, sx, sy = st
            self._apply(c, kind, sx + cx - f0[0], sy + cy - f0[1])

        def _medge_move(self, c, t, dx, dy):
            """뒤 그림 변 점 끌기: 버튼 모양을 거꾸로 풀어 글 기준으로 끈 만큼 → 그 방향 배율과 옮김"""
            _e, side, f0, pl, start, rot = t
            snap, keep = mods_now()
            ux, uy = self._unscr(pl, dx, dy)
            m0 = frame_pt(f0, *frame_edge_uv(f0, side))
            cx, cy, zx, zy = frame_edge_resize(f0, side, m0, (m0[0] + ux, m0[1] + uy), keep=keep, snap=snap)
            self.set_media_zoom(c, zx, zy)
            ddx, ddy = cx - f0[0], cy - f0[1]
            r = math.radians(-rot)
            cs, sn = math.cos(r), math.sin(r)
            self.set_media_offset(c, start[0] + ddx * cs - ddy * sn, start[1] + ddx * sn + ddy * cs)

        def _mrot_move(self, c, t):
            _r, ctr, a0, deg0 = t
            mx, my = game_mouse()
            if abs(mx - ctr[0]) + abs(my - ctr[1]) < 4:
                return
            deg = deg0 + math.degrees(math.atan2(mx - ctr[0], -(my - ctr[1])) - a0)
            if mods_now()[0]:
                deg = round(deg / 15.0) * 15.0
            self.set_media_angle(c, deg)

        def _set_quad_corner(self, c, k, i, qx, qy):
            q = list(self._quad(c, k) or [ 0.0 ] * 8)
            q[i * 2] = round(max(-2.0, min(2.0, qx)), 4)
            q[i * 2 + 1] = round(max(-2.0, min(2.0, qy)), 4)
            if all(abs(n) < 1e-4 for n in q):
                self._put_media(c, k, None, None)
            else:
                self._set(c, **{ k : tuple(q) })

        def _all(self):
            ## "모든 선택지 기본값"은 이제 choice_menu_config.rpy에서 고칩니다.
            return False

        def _hover(self):
            return self.mode_ == "hover"

        def _edits_for(self, c):
            key = self.menu_key() + (c.number,)
            edits = self.cm().state.edits
            if key not in edits:
                ## 처음 고칠 때 그 선택지 줄을 기억해 둡니다 (저장할 때 다른 프로그램이 바꿨는지 확인)
                info = self._choice_line(key)
                se = getattr(store, "script_edit", None)
                if info is not None and se is not None:
                    se.remember(key[0], info[0])
            return edits.setdefault(key, { })

        def _combined(self, key):
            """원고에 이미 쓴 값 + 아직 안 쓴 값."""
            s = self.cm().state
            rv = dict(s.saved.get(key, { }))
            rv.update(s.edits.get(key, { }))
            return rv

        def _choice_line(self, key):
            """(파일, menu 줄, 번호) → (선택지 줄 번호, 선택지 글, 괄호 정보). 모르면 None."""
            import renpy
            if key in self.lines:
                return self.lines[key]
            fn, menu_line, number = key
            node = find_node(fn, menu_line, renpy.ast.Menu)
            if node is None or not (0 <= number < len(node.items)):
                return None
            label, _cond, block = node.items[number]
            if not block:
                return None
            arginfo = None
            if getattr(node, "item_arguments", None) and number < len(node.item_arguments):
                arginfo = node.item_arguments[number]
            se = getattr(store, "script_edit", None)
            line = se.find_choice_line(fn, menu_line, block[0].linenumber) if se is not None else None
            rv = (line, label, arginfo)
            self.lines[key] = rv
            return rv

        def _set(self, c, **kw):
            s = self.cm().state
            if self._all():
                s.default_edits.update(kw)
            else:
                self._edits_for(c).update(kw)
            self._sync_preview()

        def _sync_preview(self):
            s = self.cm().state
            c = self._choice()
            s.ed_number = c.number if c is not None else None
            if self._hover() and self.preview and c is not None:
                s.preview_hover = c.number
            else:
                s.preview_hover = None

        def on_open(self):
            self.sel = 0
            under = self._under()
            if under is not None:
                self.sel = under
            self._sync_preview()

        def on_close(self):
            cm = self.cm()
            if cm is not None:
                cm.state.preview_hover = None
                cm.state.ed_number = None

        ## ── 화면 위치 (렌파이가 기록한 클릭 영역) ──

        def rects(self):
            """선택지 번호 → (x, y, w, h)"""
            import renpy.display.focus
            rv = { }
            for f in renpy.display.focus.focus_list:
                wid = getattr(f.widget, "id", None) or ""
                if wid.startswith("cmenu_btn_") and f.x is not None:
                    try:
                        rv[int(wid[10:])] = (f.x, f.y, f.w, f.h)
                    except Exception:
                        pass
            return rv

        def focus_rect(self):
            """고른 선택지의 클릭 영역 (패널이 가리면 비킵니다). 뒤 그림을 고칠 때는 모서리 점을 모두 감싸는 사각형 (4.18)."""
            c = self._choice()
            if c is None:
                return None
            if self._media_part(c):
                r = dots_rect(self.corner_dots())
                if r is not None:
                    return r
            return self.rects().get(c.number)

        def _under(self):
            """마우스가 올라간 선택지의 목록 번호."""
            try:
                import renpy.display.focus
                f = renpy.display.focus.get_focused()
                wid = getattr(f, "id", None) or ""
                if wid.startswith("cmenu_btn_"):
                    number = int(wid[10:])
                    for i, c in enumerate(self.choices()):
                        if c.number == number:
                            return i
            except Exception:
                pass
            return None

        ## ── 위치 ──

        def _abs(self, c):
            uk = store.ui_kit
            return (uk.to_pixels(c.x, store.config.screen_width), uk.to_pixels(c.y, store.config.screen_height))

        def _start(self, c):
            """드래그를 시작할 기준 위치와 쓰는 방법."""
            s = self.cm().state

            if self._all():
                ## 세로 목록 전체 위치
                lp = s.list_pos if s.list_pos is not None else self.cm().cfg("list_pos")
                if lp is not None:
                    return ("list", lp[0], lp[1])
                rs = self.rects()
                boxes = [ rs[i.number] for i in self.choices() if not i.free and i.number in rs ]
                if not boxes:
                    msg("세로 목록 선택지가 없습니다. 자유 배치 선택지는 '이 선택지만'에서 옮기세요.")
                    return None
                x1 = min(b[0] for b in boxes)
                y1 = min(b[1] for b in boxes)
                x2 = max(b[0] + b[2] for b in boxes)
                y2 = max(b[1] + b[3] for b in boxes)
                return ("list", (x1 + x2) / 2.0, (y1 + y2) / 2.0)

            if self._hover():
                return ("hover", c.h_dx, c.h_dy)

            if c.free:
                x, y = self._abs(c)
                return ("pos", x, y)

            r = self.rects().get(c.number)
            if r is None:
                return None
            return ("pos_center", r[0] + r[2] / 2.0, r[1] + r[3] / 2.0)

        def _apply(self, c, kind, x, y):
            s = self.cm().state
            REMOVE = self.cm().REMOVE

            if kind == "list":
                s.list_pos = (int(round(x)), int(round(y)))
            elif kind == "hover":
                self._edits_for(c).update(hover_offset=(int(round(x)), int(round(y))))
            else:
                e = self._edits_for(c)
                e.update(x=int(round(x)), y=int(round(y)), xalign=REMOVE, yalign=REMOVE)
                anchor = (0.5, 0.5) if kind == "pos_center" else tuple(c.anchor)
                if anchor != (0.5, 0.5):
                    e["anchor"] = anchor
                elif "anchor" in c.own_keys:
                    e["anchor"] = REMOVE
            self._sync_preview()

        def drag_begin(self, x, y):
            ## 고른 선택지의 회전 손잡이·변 점(2단계)과 뒤 그림 모서리 점(4.18)은 버튼 밖에 있어도 먼저 집음
            if screen_hidden("choice"):
                return None     # 레이어 창에서 숨김
            c = self._choice()
            if c is not None:
                tok = self._handle_at(c, x, y)
                if tok is not None:
                    return tok
            if c is not None and self._media_part(c):
                geom, pl = self._geom(c)
                if geom is not None:
                    ss = store.say_style
                    for k, pts in (("media_text_quad", ss.geom_text_corners(geom)), ("media_quad", ss.geom_media_corners(geom))):
                        for i, p in enumerate(pts):
                            sx, sy = self._scr(pl, p)
                            if abs(sx - x) <= store.ui_editor.px(10) and abs(sy - y) <= store.ui_editor.px(10):
                                return (c.number, ("corner", k, i, p, pl))
            under = self._under()
            if under is not None:
                self.sel = under
                self._sync_preview()
            elif not self._all():
                return None
            c = self._choice()
            if c is None:
                return None
            if self._media_part(c):
                ## 모서리 점 위면 그 모서리만 (네 점 변형, 4.18)
                geom, pl = self._geom(c)
                if geom is not None:
                    ss = store.say_style
                    for k, pts in (("media_text_quad", ss.geom_text_corners(geom)), ("media_quad", ss.geom_media_corners(geom))):
                        for i, p in enumerate(pts):
                            sx, sy = self._scr(pl, p)
                            if abs(sx - x) <= store.ui_editor.px(10) and abs(sy - y) <= store.ui_editor.px(10):
                                return (c.number, ("corner", k, i, p, pl))
                return (c.number, ("media",) + self.media_offset(c))
            st = self._start(c)
            if st is None:
                return None
            return (c.number, st)

        def drag_move(self, token, dx, dy):
            number, t = token
            if t[0] in ("rot", "edge", "medge", "mrot"):
                for c in self.choices():
                    if c.number == number:
                        if t[0] == "rot":
                            self._rot_move(c)
                        elif t[0] == "edge":
                            self._edge_move(c, t)
                        elif t[0] == "medge":
                            self._medge_move(c, t, dx, dy)
                        else:
                            self._mrot_move(c, t)
                return
            if t[0] == "corner":
                _c, k, i, p, pl = t
                for c in self.choices():
                    if c.number == number:
                        geom, _pl = self._geom(c)
                        if geom is None:
                            return
                        ss = store.say_style
                        ## 끌기 시작할 때의 버튼 모양으로 거꾸로 (끄는 동안 마우스가 버튼을 드나들어도 흔들리지 않게)
                        ux, uy = self._unscr(pl, dx, dy)
                        P = (p[0] + ux, p[1] + uy)
                        qx, qy = ss.geom_text_q(geom, P, i) if k == "media_text_quad" else ss.geom_media_q(geom, P, i)
                        self._set_quad_corner(c, k, i, qx, qy)
                        return
                return
            kind, sx, sy = t
            if kind == "media":
                for c in self.choices():
                    if c.number == number:
                        self.set_media_offset(c, sx + dx, sy + dy)
                        return
                return
            for c in self.choices():
                if c.number == number:
                    self._apply(c, kind, sx + dx, sy + dy)
                    return

        def move(self, dx, dy):
            c = self._choice()
            if c is None:
                return
            if self._media_part(c):
                ox, oy = self.media_offset(c)
                self.set_media_offset(c, ox + dx, oy + dy)
                return
            st = self._start(c)
            if st is None:
                return
            kind, sx, sy = st
            self._apply(c, kind, sx + dx, sy + dy)

        ## ── 모양 ──

        def _key(self, key):
            return ("hover_" + key) if self._hover() else key

        def _cur(self, c, key, fallback):
            if self._all():
                d = self.cm().default_values()
                if self._hover() and ("hover_" + key) in d:
                    return d["hover_" + key]
                return d.get(key, fallback)
            d = c.values
            if self._hover() and ("hover_" + key) in d:
                return d["hover_" + key]
            return d.get(key, fallback)

        def nudge(self, what, amount):
            c = self._choice()
            if c is None:
                return
            if self._media_part(c):
                if what == "rotate":
                    self.set_media_angle(c, self.media_angle(c) + amount)
                elif what == "zoom":
                    self.scale_media_zoom(c, amount)
                elif what == "size":
                    self.scale_media_zoom(c, amount * 0.01)
                return
            if what == "rotate":
                self._set(c, **{ self._key("rotate") : round(float(self._cur(c, "rotate", 0.0)) + amount, 2) })
            elif what == "skew":
                self._set(c, **{ self._key("skew") : round(float(self._cur(c, "skew", 0.0)) + amount, 2) })
            elif what == "zoom":
                self._set(c, **{ self._key("zoom") : round(max(0.05, float(self._cur(c, "zoom", 1.0)) + amount), 2) })
            elif what == "size":
                cur = self._cur(c, "size", store.gui.choice_button_text_size)
                self._set(c, **{ self._key("size") : int(max(4, int(cur) + amount)) })

        def wheel(self, sign, shift):
            under = self._under()
            if under is not None:
                self.sel = under
                self._sync_preview()
            if self._media_part():
                self.nudge("zoom", -sign * (0.1 if shift else 0.02))
            elif shift:
                self.nudge("size", -sign)
            else:
                self.nudge("rotate", sign)

        ## ── 선택·모드 ──

        def select(self, step):
            n = len(self.choices())
            if n:
                self.sel = (self.sel + step) % n
            self._sync_preview()

        def set_mode(self, mode):
            self.mode_ = mode
            if mode == "hover":
                self.preview = True
            self._sync_preview()

        def mode(self):
            return self.mode_

        def scope(self):
            return "item"

        def toggle_preview(self):
            self.preview = not self.preview
            self._sync_preview()

        def reset_item(self):
            s = self.cm().state
            c = self._choice()
            if c is not None:
                s.edits.pop(self.menu_key() + (c.number,), None)
                msg("이 선택지의 저장 안 한 변경을 되돌렸습니다.")
            self._sync_preview()

        def discard(self):
            s = self.cm().state
            s.edits = { }
            msg("모든 선택지의 저장 안 한 변경을 버렸습니다.")
            self._sync_preview()

        ## ── 글꼴·색 ──

        def value_label(self, key):
            return {
                "font": "글꼴", "color": "색",
                "hover_font": "올렸을 때 글꼴", "hover_color": "올렸을 때 색",
                }.get(key, key)

        def style_keys(self):
            if self._hover():
                return ("hover_font", "hover_color")
            return ("font", "color")

        def get_value(self, key):
            c = self._choice()
            hover = key.startswith("hover_")
            name = key[6:] if hover else key
            d = self.cm().default_values() if (self._all() or c is None) else c.values
            if hover and key in d:
                return d[key]
            v = d.get(name, None)
            return v if isinstance(v, str) else None

        def set_value(self, key, value):
            c = self._choice()
            if c is None:
                return
            self._set(c, **{ key : value })

        ## ── 원고에 쓰기·복사 ──

        def pending_lines(self):
            cm = self.cm()
            if cm is None:
                return 0
            return len([ v for v in cm.state.edits.values() if v ])

        def script_edits(self):
            cm = self.cm()
            se = getattr(store, "script_edit", None)
            if cm is None or se is None:
                return [ ]
            rv = [ ]
            for key, edits in cm.state.edits.items():
                if not edits:
                    continue
                info = self._choice_line(key)
                if info is None or info[0] is None:
                    continue
                line, label, arginfo = info
                args = merge_arguments(arginfo, self._combined(key), remove=cm.REMOVE)
                e = se.Edit(key[0], line, se.CHOICE, args, expect=label)
                e.key = key
                if se.is_pykaki(key[0]):
                    ## pygaki 원고: 뒤 그림의 자리·크기·회전만 저장하고 대본 편집기에 넘김 (4.15)
                    e.pk_media = self._pk_media(self._combined(key))
                    ## 앞뒤 (레이어 창, FEATURE 44): 선택지끼리 z, 선택지 묶음과 그림의 앞뒤 layer_z
                    e.pk_order = self._pk_order(self._combined(key))
                rv.append(e)
            return rv

        def _pk_order(self, c):
            """괄호의 z, layer_z → 대본 편집기에 넘길 값. 지운 값은 None. 없으면 빈 dict"""
            REMOVE = self.cm().REMOVE
            rv = { }
            for k in ("z", "layer_z"):
                if k in c:
                    v = c[k]
                    rv[k] = None if (v is None or (isinstance(v, str) and v == REMOVE)) else int(v)
            return rv

        def _pk_media(self, c):
            """괄호 값 → 대본 편집기에 넘길 그림 값 (x, y, zoom, angle). 지운 값은 None."""
            REMOVE = self.cm().REMOVE
            rv = { }
            for k in self.MEDIA_KEYS:
                if k not in c:
                    continue
                v = c[k]
                gone = isinstance(v, str) and v == REMOVE
                if k == "media_offset":
                    rv["x"] = None if gone else int(v[0])
                    rv["y"] = None if gone else int(v[1])
                elif k == "media_link":
                    rv["link"] = None if gone or v is None or v is False else [ round(float(n), 3) for n in store.say_style.link_base(v) ]
                elif k == "media_zoom":
                    if gone:
                        rv["zoom"] = None
                    else:
                        z = store.say_style.zoom_value(*store.say_style.zoom_xy(v))
                        rv["zoom"] = list(z) if isinstance(z, tuple) else z
                elif k in ("media_quad", "media_text_quad"):
                    q = None if gone else store.say_style.quad_corners(v)
                    rv[k[6:]] = [ round(n, 4) for n in q ] if q else None
                else:
                    rv[k[6:]] = None if gone else round(float(v), 3)
            return rv

        def after_script_save(self, edits):
            s = self.cm().state
            for e in edits:
                if not e.ok:
                    continue
                s.saved[e.key] = self._combined(e.key)
                s.edits.pop(e.key, None)
            self._sync_preview()

        def _arguments(self, c):
            key = self.menu_key() + (c.number,)
            info = self._choice_line(key)
            arginfo = info[2] if info is not None else None
            return merge_arguments(arginfo, self._combined(key), remove=self.cm().REMOVE)

        def _label(self, c):
            node = current_node()
            try:
                return node.items[c.number][0]
            except Exception:
                return c.caption

        def line_text(self, c):
            args = self._arguments(c)
            s = store.ui_kit.format_value(self._label(c))
            if args:
                s += " (" + ", ".join(args) + ")"
            return s + ":"

        def copy_text(self):
            c = self._choice()
            if c is None:
                return None
            return self.line_text(c)

        def copy_all(self):
            lines = [ "    " + self.line_text(c) for c in sorted(self.choices(), key=lambda i: i.number) ]
            text = "\n".join(lines)
            try:
                store.CopyToClipboard(text)()
                msg("메뉴의 선택지 줄을 모두 복사했습니다. 스크립트의 선택지 줄을 바꿔 붙여넣으세요.")
            except Exception:
                msg("클립보드를 쓸 수 없습니다.")

        ## ── 패널 ──

        def info_lines(self):
            c = self._choice()
            if c is None:
                return [ ]

            rv = [ ]
            n = len(self.choices())
            key = self.menu_key() + (c.number,)
            info = self._choice_line(key)
            fn = key[0].replace("\\", "/")
            if fn.startswith("game/"):
                fn = fn[5:]
            where_line = "{} {}번째 줄".format(fn, info[0]) if (info is not None and info[0]) else node_place(current_node())

            rv.append("선택지 {}/{}  \"{}\"".format(self.sel + 1, n, c.caption))    # 파일·줄 번호는 안 보임 (pygaki v1.9)
            if self._hover():
                rv.append("이동 ({}, {})   회전 {:.1f}   기울기 {:.1f}   확대 {}   크기 {}".format(
                    c.h_dx, c.h_dy, c.h_rotate, c.h_skew, self._zl(c.h_zoom, c.h_xzoom, c.h_yzoom),
                    c.values.get("hover_size", c.values.get("size", "-"))))
            else:
                if c.free:
                    x, y = self._abs(c)
                    where = "x {:.0f}   y {:.0f}".format(x, y)
                else:
                    where = "세로 목록 (끌면 자유 배치)"
                rv.append("{}   회전 {:.1f}   기울기 {:.1f}   확대 {}   크기 {}".format(
                    where, c.rotate, c.skew, self._zl(c.zoom, c.xzoom, c.yzoom), c.values.get("size", "-")))
            if self._media_part(c):
                ox, oy = self.media_offset(c)
                rv.append("뒤 그림 옮김 x {:+d}   y {:+d}   (선택지 가운데 기준)   크기 {}배   회전 {:g}도   {}".format(ox, oy, self.zoom_label(c), self.media_angle(c),
                    "글 묶음" if self.media_link(c) is not None else "글 따로"))
            rv.append("괄호: " + self.line_text(c))

            l = self.pending_lines()
            if l:
                rv.append("원고에 저장 안 한 선택지 {}개 (Ctrl+S)".format(l))
            elif key in self.cm().state.saved:
                rv.append("이 선택지는 원고에 저장했습니다.")
            else:
                rv.append("변경 없음")
            return rv

        def _zl(self, z, xz, yz):
            if abs(xz - 1.0) < 1e-3 and abs(yz - 1.0) < 1e-3:
                return "{:.2f}".format(z)
            return "{:.2f}×{:.2f}".format(z * xz, z * yz)

        def help_lines(self):
            if self.part == "media":
                return [
                    "뒤 그림: 드래그 이동 (Shift: 한 방향) | 노란 변 점: 그 방향 크기 (Ctrl: 비율 유지) | 분홍 손잡이: 회전 | 모서리 점: 네 점 변형 | 휠 크기 (Shift: 크게)",
                    "방향키 이동 (Shift: 10배) | Q/E 회전 | A/D 크기 | Tab 다음 선택지 | Backspace 이 선택지 되돌리기",
                    ]
            return [
                "마우스: 드래그 이동 (Shift: 한 방향) | 노란 변 점: 그 방향 크기 (Ctrl: 비율 유지, Shift: 5%씩) | 분홍 손잡이: 회전 (Shift: 15도) | 휠 회전 | Shift+휠 글자 크기",
                "방향키 이동 (Shift: 10배) | Q/E 회전 | Z/C 기울기 | A/D 확대 | S/W 글자 크기",
                "Tab 다음 선택지 | 1/2 평소/올렸을 때 | H 미리보기 | Backspace 이 선택지 되돌리기",
                ]

        ## Shift+R이나 저장 뒤 다시 불러와도 원고에 아직 안 쓴 값이 남도록
        def session(self):
            cm = self.cm()
            edits = { k : dict(v) for k, v in cm.state.edits.items() if v } if cm is not None else { }
            return dict(sel=self.sel, mode=self.mode_, preview=self.preview, part=self.part, edits=edits)

        def restore(self, d):
            if not d:
                return
            self.sel = d.get("sel", 0)
            self.mode_ = d.get("mode", "base")
            self.preview = d.get("preview", True)
            self.part = d.get("part", "button")
            cm = self.cm()
            if cm is not None:
                for k, v in (d.get("edits") or { }).items():
                    cm.state.edits.setdefault(k, { }).update(v)

    register(ChoiceTab())


## 세로 목록 위치 표시 (선택지 테두리는 선택지 화면이 직접 그립니다)
screen ui_editor_choice_overlay():
    $ _lp = cmenu.state.list_pos
    if _lp is not None:
        add Solid("#ffd23b", xysize=(ui_editor.px(9), ui_editor.px(9))) pos (int(_lp[0]), int(_lp[1])) anchor (0.5, 0.5)
    ## 뒤 그림의 모서리 점 (4.18)은 편집 패널 위에 그림 (editor.rpy ui_editor_main)


screen ui_editor_choice_panel(tab):

    if tab.has_media():
        hbox:
            spacing 6
            text "고칠 것:" style "ui_editor_text" yalign 0.5
            textbutton "선택지" style "ui_editor_button" action Function(tab.set_part, "button") selected (tab.part != "media")
            textbutton "뒤 그림" style "ui_editor_button" action Function(tab.set_part, "media") selected (tab.part == "media")
            textbutton "그림 처음으로" style "ui_editor_button" text_size ui_editor.T(13) action Function(tab.reset_media)
        if tab.part == "media":
            hbox:
                spacing 6
                textbutton ("묶음 풀기" if tab.media_link() is not None else "글과 묶기") style "ui_editor_button" text_size ui_editor.T(13) action Function(tab.toggle_link) selected (tab.media_link() is not None)
                textbutton "네 점 처음으로" style "ui_editor_button" text_size ui_editor.T(13) action Function(tab.reset_quads)
                text "모서리 점(분홍 그림, 하늘색 글)을 끌면 네 점 변형" style "ui_editor_text" size ui_editor.T(12) yalign 0.5

    use ui_editor_style_row(tab, tab.style_keys())

    hbox:
        spacing 6
        textbutton ("H 미리보기 켬" if tab.preview else "H 미리보기 끔") style "ui_editor_button" action Function(tab.toggle_preview)
        textbutton "메뉴 전체 복사" style "ui_editor_button" action Function(tab.copy_all)
        textbutton "이 선택지 되돌리기" style "ui_editor_button" action Function(tab.reset_item)
        textbutton "모두 버리기" style "ui_editor_button" action Function(tab.discard)
