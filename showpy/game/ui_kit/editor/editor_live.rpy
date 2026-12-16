################################################################################
## pygaki — 편집기: PyKaki 앱과 실시간 연결 (3.14, 커서/대사 소리 3.15, 패널 통째로 3.16)
##
## PyKaki 데스크톱 앱의 showpy 화면이 이 편집기를 바깥에서 조종합니다.
## 게임 창에는 끌어서 옮기는 표시만 남고, 숫자, 목록, 대본은 앱에서 봅니다.
##
## 개발 모드로 게임을 켜면 내 컴퓨터 안(127.0.0.1)의 빈 포트를 열고 그 번호를
## game/showpy_live.json에 적습니다. 앱은 이 파일을 보고 붙습니다. 게임을 끄면 지웁니다.
## 배포판(개발 모드 꺼짐)에서는 아무것도 하지 않고, 파일도 배포판에 들어가지 않습니다.
## 주고받는 형식은 pygaki 저장소의 docs/LINK.md 9장에 있습니다.
################################################################################

init offset = 1

init -8 python in ui_editor:

    import os
    import json
    import random
    import socket
    import threading
    import time

    LIVE_FILE = "showpy_live.json"

    ## 렌파이 안에서 dict, list는 되감기용 타입을 가리킵니다. json이 만든 값은 보통 파이썬 타입이라
    ## isinstance 비교는 이 이름으로 합니다.
    _pdict = store.python_dict
    _plist = store.python_list
    LIVE_VERSION = 1

    ## 연결 스레드가 같이 쓰는 값이라, 렌파이가 되감기용으로 바꾸지 않는 보통 파이썬
    ## 객체와 목록(python_object, python_list)으로 만듭니다. (렌파이 객체를 다른 스레드에서
    ## 바꾸면 게임이 멈춥니다)
    class _Live(python_object):
        def __init__(self):
            self.server = None
            self.client = None
            self.lock = threading.Lock()
            self.inbox = store.python_list()
            self.socks = store.python_list()     # 연 소켓 전부 (다시 불러올 때 닫으려고)
            self.port = None
            self.token = None
            self.last = None
            self.view = "compact"       # 게임 창 패널: compact(축약형) / full(대형) / hidden(숨김). F9로 돎 (pygaki v1.9)
            self.failed = False
            self.files_due = False      # 파일 목록(소리, 그림)을 보내야 함 (붙을 때, 앱이 달라고 할 때)
            self.listen_until = None    # 앱에서 [들어보기]를 누른 대사 소리를 멈출 시각
            self.after_warp = None      # warp 뒤에 셰이더, 커서 상태를 맞출 (파일, 줄) (3.21)
            self.widgets = { }          # 앱으로 보낸 패널의 누를 수 있는 것: 자리 번호 -> 위젯 (3.16)

    live = _Live()

    def _live_path():
        return os.path.join(store.config.gamedir, LIVE_FILE)

    def _live_close(sock):
        try:
            sock.close()
        except Exception:
            pass

    def _live_remember(sock):
        with live.lock:
            live.socks.append(sock)

    def _live_client_loop(conn, token):
        buf = b""
        authed = False
        try:
            conn.settimeout(1.0)
            while True:
                try:
                    data = conn.recv(65536)
                except socket.timeout:
                    continue
                if not data:
                    break
                buf += data
                while b"\n" in buf:
                    line, buf = buf.split(b"\n", 1)
                    if not line.strip():
                        continue
                    try:
                        m = json.loads(line.decode("utf-8"))
                    except Exception:
                        continue
                    if not authed:
                        if isinstance(m, _pdict) and m.get("hello") == token:
                            authed = True
                            with live.lock:
                                old = live.client
                                live.client = conn
                                live.last = None
                                live.files_due = True
                            if old is not None:
                                _live_close(old)
                            continue
                        _live_close(conn)
                        return
                    if isinstance(m, _pdict):
                        with live.lock:
                            live.inbox.append(m)
        except Exception:
            pass
        with live.lock:
            if live.client is conn:
                live.client = None
        _live_close(conn)

    def _live_serve(srv, token):
        while True:
            try:
                conn, _addr = srv.accept()
            except Exception:
                return
            _live_remember(conn)
            t = threading.Thread(target=_live_client_loop, args=(conn, token))
            t.daemon = True
            t.start()

    def live_start():
        if live.server is not None or live.failed:
            return

        ## Shift+R로 다시 불러오기 전의 연결은 닫음 (앱은 바뀐 파일을 보고 다시 붙음)
        old = store.renpy.session.pop("showpy_live", None)
        if old is not None:
            for s in list(old.socks):
                _live_close(s)
        store.renpy.session["showpy_live"] = live

        try:
            srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            srv.bind(("127.0.0.1", 0))
            srv.listen(2)
        except Exception as e:
            live.failed = True
            print("pygaki live: 포트를 열지 못했습니다:", e)
            return

        live.server = srv
        live.port = srv.getsockname()[1]
        live.token = "%016x%016x" % (random.getrandbits(64), random.getrandbits(64))
        _live_remember(srv)

        t = threading.Thread(target=_live_serve, args=(srv, live.token))
        t.daemon = True
        t.start()

        info = dict(version=LIVE_VERSION, port=live.port, token=live.token, pid=os.getpid(),
                    showpy=store.ui_kit.VERSION)
        try:
            store.ui_kit.write_text(_live_path(), json.dumps(info, ensure_ascii=False))
        except Exception as e:
            print("pygaki live: {}을 쓰지 못했습니다: {}".format(LIVE_FILE, e))

    def live_cleanup():
        """게임을 끌 때 연결 파일을 지웁니다 (내가 쓴 파일일 때만)."""
        ## 원고를 다시 읽는 것이면(Shift+R, 자동 다시 읽기) 끊기 전에 앱에 알림 (4.9).
        ## 앱은 다시 붙을 때까지 "게임 수정 중"으로 보여 줌
        if store.renpy.session.get("_reload"):
            _live_send(dict(type="reloading"))
        try:
            with open(_live_path(), "rb") as f:
                d = json.loads(f.read().decode("utf-8"))
            if d.get("token") == live.token:
                os.remove(_live_path())
        except Exception:
            pass
        for s in list(live.socks):
            _live_close(s)

    def live_connected():
        return live.client is not None

    ## 효과·셰이더 목록은 pygaki 앱에서 (4.20): 게임 창 패널에는 지금 값과 [앱에서 고르기]만 두고, 누르면
    ## 앱이 붙어 있으면 앱의 [GUI 편집] 그 탭으로(type "open"), 아니면 SDK의 pygaki 앱을 켭니다(--project, --tab).
    ## 앱에 보내는 패널(ui_editor_live_mirror)에는 목록을 그대로 둡니다.
    def in_game_panel():
        """지금 그리는 패널이 게임 창 것인지 (앱에 보내는 패널이 아니라)"""
        try:
            cs = store.renpy.current_screen()
            return not (cs is not None and cs.screen_name[0] == "ui_editor_live_mirror")
        except Exception:
            return True

    ## 앱 [📂] (2026-12): 앱에 보내는 패널에만 두는 버튼의 action. 앱은 이 버튼을 📂로 그리고, 누르면 탐색기로
    ## 그림·영상을 골라(game 밖이면 game/images·movies로 복사) panel.do의 value로 game 기준 경로를 보냅니다.
    ## 그러면 파일 목록을 다시 읽고 fn(*args, 경로)를 부릅니다. 게임 창에서 누르면 아무것도 하지 않습니다.
    class AppPickFile(store.Action):
        app_pick = "media"

        def __init__(self, fn, *args):
            self.fn = fn
            self.args = args

        def __call__(self, path=None):
            if not path:
                return None
            refresh_files(True)
            self.fn(*(self.args + (path,)))
            store.renpy.restart_interaction()

    def app_exe():
        p = os.path.join(store.config.renpy_base, "pygaki", "app", "pygaki.exe")
        return p if os.path.exists(p) else None

    ## [pygaki 앱에서 고르기]가 가리키는 칸: 칸 id → 패널에서 그 줄의 이름 글. 앱에 보내는 패널에서 이 글에 f(칸 id)를 붙이고,
    ## 앱은 open의 field와 같은 f가 있는 줄로 내려가 강조합니다 (pygaki v1.9)
    FIELDS = { "text_effect": "글자 효과:", "img_fx": "효과:", "transition": "전환:" }
    _FIELD_OF = { }

    def open_in_app(tab=None, field=None):
        tab = tab or state.tab
        if field not in FIELDS:
            field = None
        if live.client is not None:
            m = dict(type="open", tab=tab)
            if field:
                m["field"] = field
            _live_send(m)
            msg("pygaki 앱에서 이 탭을 열었습니다.")
            return
        exe = app_exe()
        if exe is None:
            msg("pygaki 앱을 찾지 못했습니다 (렌파이 SDK의 pygaki/app/pygaki.exe). 앱으로 이 프로젝트를 열어 [[GUI 편집]에서 고르세요.")
            return
        try:
            import subprocess
            args = [ exe, "--project", store.config.basedir, "--tab", tab ]
            if field:
                args += [ "--field", field ]
            subprocess.Popen(args, close_fds=True)
            msg("pygaki 앱을 켭니다. 게임과 연결되면 [[GUI 편집]의 이 탭이 열립니다.")
        except Exception as e:
            msg("pygaki 앱을 켜지 못했습니다: {}".format(e))

    ## pygaki editor 게임 창 패널 세 가지 (pygaki v1.9). F9: 꺼져 있으면 축약형으로 켜고, 켜져 있으면 다음으로. Esc는 끄기.
    VIEWS = ("compact", "full", "hidden")
    VIEW_LABELS = { "compact": "축약형", "full": "대형", "hidden": "숨김" }

    def view_label(v=None):
        return VIEW_LABELS.get(v or live.view, "축약형")

    def set_view(v, tell_app=True):
        if v not in VIEWS:
            v = "compact"
        live.view = v
        if tell_app:
            _live_send(dict(type="panel", mode=v, hide=(v == "hidden")))
        store.renpy.restart_interaction()

    def cycle_view():
        """F9 (편집 화면 키): 꺼져 있으면 축약형으로 켜고, 켜져 있으면 축약형 → 대형 → 숨김 → 축약형."""
        if not state.open:
            set_view("compact")
            open_editor()
            return
        set_view(VIEWS[(VIEWS.index(live.view) + 1) % len(VIEWS)] if live.view in VIEWS else "compact")

    def live_panel_hidden():
        """숨김이면 게임 창 패널을 그리지 않습니다 (구석에 한 줄만)."""
        return live.view == "hidden"

    def live_compact():
        """축약형이면 게임 창 패널은 짧은 판 (4.20): 자리 옮기기에 필요한 것만, 값 칸은 대형이나 앱에서."""
        return live.view == "compact"

    def _live_send(obj):
        c = live.client
        if c is None:
            return False
        try:
            c.sendall((json.dumps(obj, ensure_ascii=False) + "\n").encode("utf-8"))
            return True
        except Exception:
            with live.lock:
                if live.client is c:
                    live.client = None
            _live_close(c)
            return False

    ## ── 지금 상태 ──

    def _js(v):
        """JSON으로 보낼 수 있는 값으로."""
        if v is None or isinstance(v, (bool, int, float, str)):
            return v
        if isinstance(v, store.Color):
            return v.hexcode
        if isinstance(v, (list, tuple, _plist)):
            return [ _js(i) for i in v ]
        if isinstance(v, (dict, _pdict)):
            return { str(k) : _js(i) for k, i in v.items() }
        return str(v)

    def _shown_screens():
        rv = [ ]
        try:
            sl = store.renpy.game.context().scene_lists
            for sle in sl.layers.get("screens", [ ]):
                name = getattr(sle.displayable, "screen_name", None)
                if name:
                    rv.append(name[0])
        except Exception:
            pass
        return rv

    def _title_items(tm, menu):
        """타이틀·ESC 메뉴 항목과 제목·부제 (앱에 보낼 꼴). 메뉴 사본(editor_menus.rpy)도 씀."""
        items = tm.all_items(menu)
        edits = tm.edits_for(menu)
        ## 제목, 부제: 항목 다음 번호로, kind="label"
        has_labels = hasattr(tm, "label_items")
        labels = tm.label_items(menu) if has_labels else [ ]
        ledits = tm.state.label_edits.get(menu, { }) if has_labels else { }
        out = [ ]
        for it in list(items) + list(labels):
            x, y = tm.abs_pos(it)
            b = it.base_props
            h = it.hover_props
            lab = bool(getattr(it, "is_label", False))
            out.append(dict(
                id=it.id, text=str(it.text), x=round(float(x), 1), y=round(float(y), 1), anchor=_js(it.anchor),
                rotate=it.rotate, skew=it.skew, zoom=it.zoom,
                size=_js(b.get("size")), font=_js(b.get("font")), color=_js(b.get("color")),
                effect=_js(getattr(it, "effect", None)),
                hover=dict(offset=_js(it.h_offset), rotate=it.h_rotate, skew=it.h_skew, zoom=it.h_zoom,
                           size=_js(h.get("size")), font=_js(h.get("font")), color=_js(h.get("color"))),
                edited=(it.id in (ledits if lab else edits)),
                kind=("label" if lab else "item"),
                name=str(getattr(it, "name", it.id)),
                hidden=bool(getattr(it, "hidden", False)),
                ))
        return out

    def _title_state():
        tm = getattr(store, "tmenu", None)
        if tm is None or not tm.cfg("enabled"):
            return None
        menu = tm.current_menu()
        try:
            out = _title_items(tm, menu)
        except Exception:
            return None
        has_labels = hasattr(tm, "label_items")
        t = get_tab("title")
        s = tm.state
        common = tm.common_values()
        rv = dict(
            ok=bool(t is not None and tab_available(t)[0]),
            menu=menu, sel=s.ed_sel, mode=s.ed_mode, scope=s.ed_scope, items=out,
            common={ k : _js(common[k]) for k in tm.EDIT_KEYS if k in common },
            common_edited=bool(s.default_edits),
            )
        if has_labels:
            rv["background"] = _js(tm.screen_value("pause_background" if menu == "pause" else "background"))
            ## 끈 효과(effects_off.txt)는 빼고, 이미 어느 항목이 쓰는 효과는 남김 (4.4)
            used = set(o["effect"] for o in out if o.get("effect"))
            on = set(n for n, _l in tm.effect_names())
            rv["effects"] = [ [ _js(n), str(l) ] for n, l in tm.effect_names(all=True) if n in on or n in used ]
        return rv

    def _custom_ui_state():
        """커서/대사 소리 탭 (3.15). 값은 편집 중인 값 → 저장한 값 → 설정 파일 순서로 지금 쓰는 값."""
        t = get_tab("custom_ui")
        cu = getattr(store, "custom_ui", None)
        if t is None or cu is None:
            return None
        ok, why = tab_available(t)
        if not ok:
            return dict(ok=False, why=str(why or ""))
        return dict(
            ok=True, why="",
            values={ k : _js(t.val(k)) for k in cu.EDIT_KEYS },
            edited=sorted(str(k) for k in t.edits),
            cps=_js(t.cps()),
            reload_keys=list(t.RELOAD_KEYS),
            fps=getattr(cu, "FPS", 24), max_frames=t.max_frames(),
            screen=[ int(store.config.screen_width), int(store.config.screen_height) ],
            playing=live.listen_until is not None,
            cursor_lines=_cursor_lines(),
            )

    def _splash_state():
        """스플래시 페이지 목록. 없거나 예전 판이면 None."""
        t = get_tab("splash")
        f = getattr(t, "live_pages", None)
        if f is None:
            return None
        try:
            return _js(f())
        except Exception:
            return None

    def _cursor_lines():
        """커서와 셰이더 '여기에서부터' (3.21)."""
        fx = get_tab("screen_fx")
        f = getattr(fx, "cursor_state", None)
        if f is None:
            return None
        try:
            return _js(f())
        except Exception:
            return None

    def _files():
        uk = store.ui_kit
        return dict(type="files", audio=list(uk.audio_files()),
                    images=list(uk.game_files((".png", ".webp", ".jpg", ".jpeg", ".avif"))),
                    movies=list(uk.game_files((".webm", ".ogv", ".mp4", ".mkv"))))

    ## ── 패널 통째로 (3.16) ──
    ## 앱이 붙어 있으면 게임 안 패널(ui_editor_panel_body)과 고르기 창을 화면 밖에 그려 두고
    ## (ui_editor_live_mirror), 그 위젯을 읽어 앱으로 보냅니다. 앱은 그 모양대로 그리고, 누르면
    ## 자리 번호(id)를 돌려보냅니다(panel.do). 탭마다 앱 화면을 따로 만들지 않아도 됩니다.

    def _plain(s):
        try:
            return store.renpy.filter_text_tags(s, allow=[ ])
        except Exception:
            return s

    def _kids(d):
        try:
            return d.visit() or [ ]
        except Exception:
            return [ ]

    def _texts_in(d, out, depth=0):
        import renpy as _r
        if d is None or depth > 30:
            return
        if isinstance(d, _r.text.text.Text) and not isinstance(d, _r.display.behavior.Input):
            t = _plain(d.get_all_text()).strip()
            if t:
                out.append(t)
            return
        for k in _kids(d):
            _texts_in(k, out, depth + 1)

    def _media_in(d, out, depth=0):
        """버튼 안의 그림과 색 견본 (그림 고르기, 색 고르기 칸)."""
        import renpy as _r
        if d is None or depth > 30:
            return
        if isinstance(d, _r.display.im.Image):
            out.append(dict(k="img", p=str(d.filename)))
            return
        if isinstance(d, _r.display.imagelike.Solid):
            if _visible_color(d):
                out.append(dict(k="col", v=d.color.hexcode))
            return
        for k in _kids(d):
            _media_in(k, out, depth + 1)

    def _visible_color(d):
        """거의 투명한 바탕(#ffffff18 같은)은 색 견본이 아님"""
        try:
            return d.color is not None and d.color.alpha >= 0.4
        except Exception:
            return False

    def _input_in(d, out, depth=0):
        import renpy as _r
        if d is None or depth > 10:
            return
        if isinstance(d, _r.display.behavior.Input):
            out.append(d)
            return
        for k in _kids(d):
            _input_in(k, out, depth + 1)

    def _color_of(d):
        try:
            c = d.style.color
            if c is None:
                return None
            h = store.Color(c).hexcode
            return None if h in ("#ffffff", "#ffffffff") else h
        except Exception:
            return None

    def _button_label(d):
        label = [ ]
        _texts_in(d.child, label)
        return " ".join(label)

    def _in_node(inp, path):
        """입력칸 → 앱이 그릴 모양. 게임 쪽 칸이 넓으면(xmaximum ui_editor.W(300) 이상) 앱도 여러 줄 넓은 칸으로 (3.23)."""
        node = dict(k="in", id=path, t=str(inp.content or ""))
        try:
            m = inp.style.xmaximum
            if isinstance(m, (int, float)) and not isinstance(m, bool) and m >= 300:
                node["w"] = 1
        except Exception:
            pass
        return node

    def _fixed_w(d, prop):
        """스타일의 고정 폭(게임 픽셀 정수). 없거나 비율(0~1 float)이면 0."""
        try:
            v = getattr(d.style, prop)
        except Exception:
            return 0
        if isinstance(v, bool) or not isinstance(v, (int, float)):
            return 0
        if isinstance(v, float) and v <= 1.0:
            return 0
        return int(v) if v >= 8 else 0

    def _mirror(d, path, reg, depth=0):
        """위젯 하나를 앱이 그릴 모양으로. 누를 수 있는 것은 reg[자리 번호]에 적어 둡니다."""
        import renpy as _r
        disp = _r.display
        if d is None or depth > 60:
            return None

        if isinstance(d, disp.behavior.Button):
            ## 입력칸을 감싼 버튼(누르면 입력 시작)은 입력칸으로
            found = [ ]
            _input_in(d.child, found)
            if found:
                reg[path] = found[0]
                return _in_node(found[0], path)
            label = _button_label(d)
            extra = [ ]
            _media_in(d.child, extra)
            if not label and not extra:
                return None     # 고르기 창 바깥을 덮는 버튼 같은 것
            reg[path] = d
            try:
                ok = bool(d.is_sensitive()) and d.action is not None
            except Exception:
                ok = False
            try:
                on = bool(d.is_selected())
            except Exception:
                on = False
            node = dict(k="b", id=path, t=label, on=on, ok=ok)
            pick = getattr(d.action, "app_pick", None)
            if pick:
                node["pick"] = pick
            if extra:
                node["c"] = extra
            return node

        if isinstance(d, disp.behavior.Input):
            reg[path] = d
            return _in_node(d, path)

        if isinstance(d, _r.text.text.Text):
            t = _plain(d.get_all_text())
            if not t.strip():
                return None
            node = dict(k="t", t=t)
            if not _FIELD_OF:
                _FIELD_OF.update((v, k) for k, v in FIELDS.items())
            f = _FIELD_OF.get(t.strip())
            if f:
                node["f"] = f
            c = _color_of(d)
            if c:
                node["c"] = c
            ## 줄 이름 칸의 고정 폭(min_width): 앱에서도 같은 폭이라야 막대·버튼이 줄마다 같은 자리에서 시작 (v2.0-beta2)
            mw = _fixed_w(d, "min_width") or _fixed_w(d, "xsize") or _fixed_w(d, "xminimum")
            if mw:
                node["mw"] = mw
            return node

        if isinstance(d, disp.behavior.Bar):
            adj = d.adjustment
            ## 세로 막대는 목록 스크롤바라서 앱에서는 빼기 (앱 칸이 스스로 스크롤)
            if adj is None or getattr(d.style, "bar_vertical", False):
                return None
            reg[path] = d
            return dict(k="bar", id=path, r=_js(adj.range), v=_js(adj.value), s=_js(adj.step))

        if isinstance(d, disp.imagelike.Solid):
            if not _visible_color(d):
                return None
            return dict(k="col", v=d.color.hexcode)

        if isinstance(d, disp.im.Image):
            return dict(k="img", p=str(d.filename))

        if isinstance(d, disp.layout.Null):
            ## 가로 줄의 빈 칸(세모 없는 줄의 왼쪽 자리 등)은 너비만 보냄 (4.11)
            try:
                w = int(d.width or 0)
            except Exception:
                w = 0
            return dict(k="sp", w=w) if w >= 4 else None

        if isinstance(d, disp.layout.MultiBox):
            kind = "h" if d.default_layout == "horizontal" else "v"
            kids = d.children
        elif isinstance(d, (disp.layout.Grid, disp.viewport.VPGrid)):
            ## grid, vpgrid: 앱에서는 줄바꿈하는 가로 줄로 (격자처럼 보임)
            kind = "g"
            kids = d.children
        elif isinstance(d, disp.layout.Window):
            ## frame, window: 바탕 그림은 빼고 안쪽만. 왼쪽 여백(세부 속성 들여쓰기)은 i로 (4.11)
            kind = "v"
            kids = [ d.child ]
            try:
                indent = int((d.style.left_padding or 0) + (d.style.xoffset or 0))
            except Exception:
                indent = 0
        else:
            kind = "v"
            kids = _kids(d)

        out = [ ]
        for i, k in enumerate(kids):
            n = _mirror(k, path + "." + str(i), reg, depth + 1)
            if n is not None:
                out.append(n)
        ## 빈 칸만 남은 묶음은 그리지 않음. 세로 묶음의 빈 칸은 뜻이 없어서 뺌
        if kind == "v":
            out = [ n for n in out if n["k"] != "sp" ]
        if not out or all(n["k"] == "sp" for n in out):
            return None
        if isinstance(d, disp.layout.Window) and indent >= 4:
            node = out[0] if len(out) == 1 else dict(k=kind, c=out)
            node = dict(node)
            node["i"] = indent
            return node
        ## 색 띠(색상 막대 뒤의 무지개 같은 것)는 빼기
        if len(out) > 4 and all(n["k"] == "col" for n in out):
            return None
        if len(out) == 1:
            ## 폭을 정한 칸(fixed xsize 150) 안의 글 하나: 줄 이름 칸이라 그 폭을 글에 (v2.0-beta2)
            if out[0]["k"] == "t" and "mw" not in out[0] and isinstance(d, disp.layout.MultiBox):
                w = _fixed_w(d, "xsize") or _fixed_w(d, "xminimum")
                if w:
                    out[0] = dict(out[0], mw=w)
            return out[0]
        return dict(k=kind, c=out)

    def _panel_state():
        if not (state.open and live_connected()):
            live.widgets = { }
            return None
        reg = { }
        rv = dict(tab=state.tab, body=None, popup=None, popup_kind=state.popup)
        for wid, key, pre in (("live_panel", "body", "p"), ("live_popup", "popup", "q")):
            try:
                w = store.renpy.get_widget("ui_editor_live_mirror", wid, layer="ui_editor")
            except Exception:
                w = None
            if w is not None:
                rv[key] = _mirror(w, pre, reg)
        live.widgets = reg
        return rv

    def editor_key_label():
        """편집 화면 키 이름 (보통 F9)"""
        k = editor_key()
        if not isinstance(k, str):
            return "F9"
        parts = k.split("_")
        name = parts[-1].upper()
        mods = [ p.capitalize() for p in parts[:-1] if p not in ("K", "keydown", "keyup") ]
        return "+".join(mods + [ name ])

    def mode_hint():
        """pygaki editor 제목 옆에 붙는 한 줄: 지금 어떻게 쓰는 중인지"""
        nxt = VIEWS[(VIEWS.index(live.view) + 1) % len(VIEWS)] if live.view in VIEWS else "full"
        ## [[ = 렌파이 글에서 대괄호 하나
        rv = "[[{}] {} → {} | Esc 끄기".format(view_label(), editor_key_label(), view_label(nxt))
        if live.client is None:
            return rv + " | 앱 없음 (앱에서 이 프로젝트를 열면 이어짐)"
        return rv + " | 앱 이어짐"

    def live_badge():
        """숨김일 때 게임 창 구석의 한 줄"""
        t = current_tab()
        name = t.label if t is not None else ""
        if state.popup is not None:
            return "pygaki 앱에 고르기 창이 열려 있어요 | Esc 닫기"
        return "pygaki editor: {} | {}".format(name, mode_hint())

    def _panel_do(c):
        import renpy as _r
        wid = str(c.get("id"))
        w = live.widgets.get(wid)
        if w is not None and isinstance(w, _r.display.behavior.Button) and c.get("t") is not None:
            if _button_label(w) != c.get("t"):
                w = None
        if w is None:
            msg("화면이 바뀌어서 누른 것을 찾지 못했습니다. 다시 눌러 주세요.")
            return True
        if isinstance(w, _r.display.behavior.Button):
            if getattr(w.action, "app_pick", None):
                ## 앱 [📂]이 고른 파일 (value = game 기준 경로)
                if c.get("value") and w.is_sensitive():
                    w.action(str(c.get("value")))
            elif w.is_sensitive() and w.action is not None:
                store.renpy.run(w.action)
        elif isinstance(w, _r.display.behavior.Bar):
            adj = w.adjustment
            v = max(0, min(adj.range, float(c.get("value", 0))))
            if isinstance(adj.range, int):
                v = int(round(v))
            adj.change(v)
        elif isinstance(w, _r.display.behavior.Input):
            if w.value is None:
                return False
            w.value.set_text(str(c.get("value", "")))
            if c.get("enter"):
                w.value.enter()
        return True

    def _where_line():
        """게임 진행 위치 (원고 파일, 줄). ESC 메뉴 같은 메뉴 화면에 있어도 게임 쪽 위치."""
        try:
            ctx = store.renpy.game.contexts[0]
            n = store.renpy.game.script.namemap.get(ctx.current, None)
            if n is not None:
                return (n.filename, n.linenumber)
        except Exception:
            pass
        try:
            return store.renpy.get_filename_line()
        except Exception:
            return (None, 0)

    def live_state():
        fn, line = _where_line()

        tab = current_tab()
        info = [ ]
        if state.open and tab is not None and tab_available(tab)[0]:
            try:
                ## 게임 화면용으로 [[ {{ 로 바꾼 글을 앱에는 원래 글자로
                info = [ str(i).replace("[[", "[").replace("{{", "{") for i in tab.info_lines() ]
            except Exception:
                info = [ ]

        tabs = [ ]
        for t in TABS:
            ok, why = tab_available(t)
            tabs.append(dict(id=t.id, label=t.label, ok=bool(ok), why=str(why or "")))

        return dict(
            type="state",
            where=dict(file=fn, line=line, screens=_shown_screens(),
                       main_menu=bool(getattr(store, "main_menu", False)), menu=bool(getattr(store, "_menu", False))),
            editor=dict(open=state.open, tab=state.tab, hide_panel=(live.view == "hidden"), view=live.view, bands=bands_on(), message=str(state.message or ""),
                        pending=sum(t.pending() + t.pending_lines() for t in TABS), tabs=tabs, info=info),
            title=_title_state(),
            custom_ui=_custom_ui_state(),
            panel=_panel_state(),
            splash=_splash_state(),
            menus=_menus_live(),
            game_lang=_game_lang_state(),
            )

    def _game_lang_state():
        """게임 언어 (2026-12): cur = 지금 언어(None = 원본), known = game/tl에 있는 언어"""
        try:
            return dict(cur=store._preferences.language, known=sorted(store.renpy.known_languages()))
        except Exception:
            return None

    def _menus_live():
        try:
            return menus_snapshot()
        except Exception:
            return None

    ## ── 앱이 보낸 명령 ──

    def _title_set(tm, key, value):
        if isinstance(value, (list, _plist)):
            value = tuple(value)
        t = get_tab("title")
        if t is not None and hasattr(t, "set_key"):
            ## 제목, 부제까지 탭이 알아서
            t.set_key(key, value)
            return
        items = tm.all_items()
        if not items:
            return
        it = items[max(0, min(tm.state.ed_sel, len(items) - 1))]
        if key in ("x", "y"):
            x, y = tm.abs_pos(it)
            if key == "x":
                x = float(value)
            else:
                y = float(value)
            tm.edits_for().setdefault(it.id, { }).update(x=int(round(x)), y=int(round(y)), anchor=it.anchor)
        elif tm.state.ed_scope == "all":
            if value is None:
                tm.state.default_edits.pop(key, None)
            else:
                tm.state.default_edits[key] = value
        else:
            d = tm.edits_for().setdefault(it.id, { })
            if value is None:
                d.pop(key, None)
            else:
                d[key] = value
        tm.state.edit_serial += 1

    def _custom_ui_set(t, key, value):
        cu = t.cu()
        if key not in cu.EDIT_KEYS:
            raise ValueError("모르는 값 이름: {}".format(key))
        if key in ("ctc", "cursor", "quick_menu"):
            value = bool(value)
            ## 켤 때 그림이 하나도 없으면 첫 그림 폴더를 넣는 것까지 게임 안 패널과 같게
            if key != "quick_menu" and value != bool(t.val(key)):
                t.toggle(key)
                return
        elif key in ("ctc_frames", "cursor_frames"):
            value = list(str(i) for i in (value or [ ]))[:t.max_frames()]
        elif key in ("ctc_hold", "cursor_hold"):
            value = 1 if int(value) == 1 else 2
        elif key == "cursor_mode":
            value = "hardware" if value == "hardware" else "software"
        elif key == "cursor_hotspot":
            value = (int(value[0]), int(value[1]))
        elif key == "ctc_offset":
            t.set_ctc_offset(int(value[0]), int(value[1]))
            return
        elif key == "typing_volume":
            value = round(max(0.0, min(1.0, float(value))), 2)
        elif key == "typing_sound":
            value = str(value) if value else None
        elif key == "text_cps":
            value = None if value is None else max(0, int(value))
        t.put(key, value)

    def _custom_ui_cmd(cmd, c):
        t = get_tab("custom_ui")
        if t is None or not tab_available(t)[0]:
            return False
        if cmd == "custom_ui.set":
            _custom_ui_set(t, str(c.get("key")), c.get("value"))
        elif cmd == "custom_ui.reset":
            ## 이 값의 저장 안 한 변경 되돌리기
            t.edits.pop(str(c.get("key")), None)
        elif cmd == "custom_ui.listen":
            t.listen()
            live.listen_until = (time.time() + 1.5) if t.sound_until is not None else None
        elif cmd == "custom_ui.stop":
            t.stop_sound()
            live.listen_until = None
        elif cmd == "custom_ui.cursor":
            ## 커서와 셰이더 '여기에서부터' (3.21): do = mode / pick / step / here / apply / remove / leave
            fx = get_tab("screen_fx")
            if fx is None or not hasattr(fx, "cursor_state"):
                return False
            do = c.get("do")
            if do == "mode":
                fx.set_cursor_pick(c.get("mode"))
            elif do == "pick":
                fx.pick_line((_game_file(c.get("file")), int(c.get("line"))))
            elif do == "step":
                fx.step_line(int(c.get("n", 1)))
            elif do == "here":
                fx.follow = True
                fx._follow()
            elif do == "apply":
                fx.cursor_apply()
            elif do == "remove":
                fx.cursor_remove()
            elif do == "leave":
                fx.cursor_leave()
        return True

    ## ── 원고의 줄로 게임을 옮기기 (3.20) ──
    ## 이번에 지나온 줄이면 되감기(그때 변수와 화면 그대로), 아니면 렌파이 warp
    ## (게임을 다시 시작해서 그 줄까지 scene/show만 따라 하고 들어감. 개발 모드에서만)

    def _game_file(fn):
        fn = str(fn or "").replace("\\", "/")
        if fn and not fn.startswith("game/"):
            fn = "game/" + fn
        return fn

    def _src_line(fn, line):
        try:
            with open(os.path.join(store.config.basedir, fn), encoding="utf-8-sig") as f:
                for i, t in enumerate(f, 1):
                    if i == line:
                        return t
        except Exception:
            pass
        return None

    def _node_at(fn, line):
        """그 줄의 문장. 빈 줄이나 주석 줄이면 그 뒤 첫 문장, 아니면 그 줄이나 그 앞에서 가장 가까운 문장."""
        t = _src_line(fn, line)
        after = t is not None and (not t.strip() or t.strip().startswith("#"))
        best = None
        for n in store.renpy.game.script.namemap.values():
            if getattr(n, "filename", None) != fn:
                continue
            ln = getattr(n, "linenumber", 0)
            if after:
                if ln >= line and (best is None or ln < best.linenumber):
                    best = n
            elif ln <= line and (best is None or ln > best.linenumber):
                best = n
        if best is None and after:
            return _node_at_before(fn, line)
        return best

    def _node_at_before(fn, line):
        best = None
        for n in store.renpy.game.script.namemap.values():
            if getattr(n, "filename", None) == fn and n.linenumber <= line and (best is None or n.linenumber > best.linenumber):
                best = n
        return best

    def _rollback_steps(fn, line):
        """되감기로 갈 수 있으면 되감을 저장 지점 수, 아니면 None.
        되감기 기록 하나는 한 문장에서 시작해 다음 대사까지라, 그 줄이 든 가장 최근 기록을 찾아서
        그 뒤의 저장 지점을 셈 (되감으면 그 기록의 처음부터 다시 진행)."""
        if getattr(store, "main_menu", False):
            return None
        log = store.renpy.game.log
        entries = list(log.log)
        if len(entries) < 2:
            return None
        sm = store.renpy.game.script.namemap

        def node(rb):
            return sm.get(getattr(rb.context, "current", None), None)

        ## 지금 기록 안의 줄이면 (지금 보이는 대사까지) 이미 그 자리: 0
        cur = node(entries[-1])
        here = _where_line()
        if cur is not None and cur.filename == fn and here[0] == fn and cur.linenumber <= line <= here[1]:
            return 0

        ## 지금 기록이 저장 지점이 아니면(선택지에서 기다리는 중 등) 되감기 한 번이 바로 앞 저장 지점으로 감
        steps = 0 if getattr(entries[-1], "checkpoint", False) else 1
        for i in range(len(entries) - 2, -1, -1):
            if getattr(entries[i + 1], "checkpoint", False):
                steps += 1
            n = node(entries[i])
            if n is None or n.filename != fn or n.linenumber > line:
                continue
            nx = node(entries[i + 1])
            if nx is None or nx.filename != fn or nx.linenumber > line:
                return steps if steps > 0 else None
        return None

    def goto_line(fn, line):
        """게임을 원고 fn의 line번째 줄로 옮깁니다. 옮기면 렌파이 예외(되감기, 다시 시작)가 올라갑니다."""
        if not store.config.developer:
            msg("줄로 옮기기는 개발 모드에서만 됩니다.")
            return False
        fn = _game_file(fn)
        try:
            line = int(line)
        except Exception:
            return False
        n = _node_at(fn, line)
        if n is None:
            msg("{} {}번째 줄 앞에 옮겨 갈 문장이 없습니다.".format(fn[5:], line))
            return False
        steps = _rollback_steps(fn, n.linenumber)
        if steps == 0:
            msg("이미 {} {}번째 줄에 있습니다.".format(fn[5:], n.linenumber))
            return False
        if steps is not None and steps <= store.renpy.game.log.rollback_limit:
            msg("{} {}번째 줄로 되감았습니다.".format(fn[5:], n.linenumber))
            store.renpy.rollback(force=True, checkpoints=steps, defer=True, abnormal=True)
            return True
        ## 처음 가는 줄: warp. 편집기는 다시 시작한 뒤 같은 탭으로 다시 엶
        msg("{} {}번째 줄로 갔습니다 (게임을 다시 시작해서 그 줄까지 건너뜀).".format(fn[5:], n.linenumber))
        was_open = state.open
        remember_session()
        r = store.renpy.session.pop("ui_editor", None)
        if was_open and r is not None:
            state.open = False
            state.popup = None
            _set_editing(False)
            state.reopen = r
        ## 다시 시작한 뒤 셰이더, 커서 상태를 원고대로 맞춤 (live_tick에서)
        live.after_warp = (fn, n.linenumber)
        store.renpy.warp_to_line("{}:{}".format(fn, n.linenumber))
        return True

    def _live_cmd(c):
        """명령 하나를 처리합니다. 화면을 다시 그려야 하면 True."""
        cmd = c.get("cmd")
        tm = getattr(store, "tmenu", None)

        if cmd == "editor":
            ## line: 이미지/영상 탭에서 고를 원고 줄 (PyKaki [위치 옮기기], LINK.md 9장)
            st_tab = get_tab("stage") if (c.get("tab") == "stage" and c.get("line")) else None
            if st_tab is not None:
                try:
                    st_tab.want = (str(c.get("file") or "script_flow.rpy"), int(c["line"]))
                except Exception:
                    st_tab.want = None
            if c.get("open"):
                if not state.open:
                    open_editor(c.get("tab"))
                elif c.get("tab"):
                    switch_tab(c["tab"])
                if st_tab is not None and state.open and state.tab == "stage" and tab_available(st_tab)[0]:
                    st_tab.pick_default()
            elif state.open:
                close_editor()
            return True

        if cmd == "tab":
            if not state.open:
                open_editor(c.get("id"))
            else:
                switch_tab(c.get("id"))
            return True

        if cmd == "panel":
            ## mode: compact / full / hidden (pygaki v1.9). 예전 앱은 hide만 보냄: 숨김, 아니면(숨김이었을 때) 축약형
            m = c.get("mode")
            if m in VIEWS:
                set_view(m, tell_app=False)
            elif c.get("hide"):
                set_view("hidden", tell_app=False)
            elif live.view == "hidden":
                set_view("compact", tell_app=False)
            return True

        ## 경계선 (4.20, 이름은 bands): 앱 환경 설정의 [게임 화면 경계선]과 단축키
        ## 편집 화면 언어 (pygaki v1.9): 앱 언어를 따름. 붙을 때와 앱에서 언어를 바꿀 때 옴
        if cmd == "lang":
            set_lang(c.get("lang"))
            return True

        ## 게임 언어 (2026-12, 앱 [번역] 탭 [게임에서 이 언어로 보기]): code = game/tl 안 언어 이름, 없으면 원본 언어.
        ## 그 언어의 번역 파일이 게임이 읽은 뒤 바뀌었으면 보던 자리 그대로 다시 불러옴 (editor_preview.rpy tl_reload)
        if cmd == "game_lang":
            code = c.get("code") or None
            store.renpy.change_language(code)
            if code and tl_changed(code):
                tl_reload()
            return True

        if cmd == "bands":
            set_bands(bool(c.get("on")), tell_app=False)
            return True

        if cmd == "goto":
            where = c.get("where")
            if where == "pause":
                if getattr(store, "main_menu", False) or getattr(store, "_menu", False):
                    msg("ESC 메뉴는 게임 진행 중에 열 수 있습니다.")
                    return True
                store.renpy.run(store.ShowMenu())
            elif where == "title":
                store.renpy.run(store.MainMenu(confirm=False))
            elif where == "start":
                ## 타이틀에서 게임 시작 (3.16). 게임 중이면 아무것도 안 함
                if getattr(store, "main_menu", False):
                    store.renpy.run(store.Start())
                else:
                    msg("게임 시작은 타이틀 화면에서 할 수 있습니다.")
            elif where == "line":
                ## 원고의 그 줄로 (3.20): {"cmd": "goto", "where": "line", "file": "game/script.rpy", "line": 22}
                goto_line(c.get("file"), c.get("line"))
            return True

        if cmd == "menus.patch":
            ## ESC 메뉴·퀵메뉴 항목 켜고 끄기, 타이틀 값 (2026-12, editor_menus.rpy). 저장은 다른 값처럼 [저장]
            menus_apply(c.get("patch") or { })
            return True

        if cmd and cmd.startswith("title."):
            if tm is None:
                return False
            s = tm.state
            t = get_tab("title")
            if cmd == "title.select":
                n = len(tm.entries()) if hasattr(tm, "entries") else len(tm.all_items())
                if n:
                    s.ed_sel = max(0, min(int(c.get("index", 0)), n - 1))
                    s.edit_serial += 1
            elif cmd == "title.mode" and t is not None:
                t.set_mode("hover" if c.get("mode") == "hover" else "base")
            elif cmd == "title.scope":
                s.ed_scope = "all" if c.get("scope") == "all" else "item"
                s.edit_serial += 1
            elif cmd == "title.set":
                _title_set(tm, str(c.get("key")), c.get("value"))
            elif cmd == "title.reset" and t is not None:
                t.reset_item()
            elif cmd == "title.background" and t is not None and hasattr(t, "set_background"):
                if c.get("value"):
                    refresh_files(True)     # 앱 [📂]이 방금 game 폴더로 복사한 파일도 읽히게
                t.set_background(c.get("value") or None)
            return True

        if cmd == "panel.do":
            return _panel_do(c)

        if cmd == "splash.page":
            ## 스플래시 페이지 고르기: {"cmd": "splash.page", "id": "warning"}. 편집기도 스플래시 탭으로
            t = get_tab("splash")
            if t is None or not hasattr(t, "set_page"):
                return False
            pid = str(c.get("id") or "")
            if pid not in t.ids():
                return False
            t.set_page(pid)
            return True

        if cmd and cmd.startswith("custom_ui."):
            return _custom_ui_cmd(cmd, c)

        if cmd == "files":
            live.files_due = True
            return False

        if cmd == "save":
            save_all()
            return True

        if cmd == "discard":
            t = current_tab()
            if t is not None:
                t.discard()
                msg("저장 안 한 변경을 버렸습니다.")
            return True

        return False

    def _control_exceptions():
        return getattr(store.renpy.game, "CONTROL_EXCEPTIONS", ())

    def live_tick():
        """0.1초마다: 연결을 열고, 받은 명령을 처리하고, 바뀐 상태를 보냅니다."""
        if not store.config.developer:
            return
        if live.server is None:
            live_start()

        aw = getattr(live, "after_warp", None)
        if aw is not None and not getattr(store, "main_menu", False):
            live.after_warp = None
            fx = get_tab("screen_fx")
            if fx is not None and hasattr(fx, "warp_restore"):
                try:
                    fx.warp_restore(aw[0], aw[1])
                except Exception as e:
                    msg("셰이더 상태를 맞추지 못했습니다: {}".format(e))

        changed = False
        while True:
            with live.lock:
                if not live.inbox:
                    break
                c = live.inbox.pop(0)
            try:
                changed = _live_cmd(c) or changed
            except Exception as e:
                if isinstance(e, _control_exceptions()):
                    raise
                _live_send(dict(type="error", text="{}: {}".format(c.get("cmd"), e)))
            ## 되감기(RollbackException)는 BaseException이라 그대로 올라감. 남은 명령은 다음에
            ## (goto line 뒤에 온 명령은 되감은 뒤 처리되도록 inbox에 남아 있음)

        ## 앱에서 들어본 대사 소리는 1.5초 뒤에 멈춤 (게임 안 패널이 숨어 있어 그 타이머가 돌지 않음)
        menus_tick()

        if live.listen_until is not None and time.time() > live.listen_until:
            live.listen_until = None
            t = get_tab("custom_ui")
            if t is not None:
                t.stop_sound()

        if changed:
            store.renpy.restart_interaction()

        if live.client is None:
            return

        if live.files_due:
            live.files_due = False
            try:
                _live_send(_files())
            except Exception as e:
                _live_send(dict(type="error", text="파일 목록을 만들지 못했습니다: {}".format(e)))

        try:
            st = live_state()
            text = json.dumps(st, ensure_ascii=False, sort_keys=True)
        except Exception as e:
            st = dict(type="error", text="상태를 만들지 못했습니다: {}".format(e))
            text = json.dumps(st, ensure_ascii=False)

        if text != live.last:
            live.last = text
            _live_send(st)


init 991 python in ui_editor:
    if store.config.developer and "ui_editor_live" not in store.config.always_shown_screens:
        store.config.always_shown_screens.append("ui_editor_live")
    if store.config.developer and "ui_editor_live_mirror" not in store.config.always_shown_screens:
        store.config.always_shown_screens.append("ui_editor_live_mirror")
    if store.config.developer and live_cleanup not in store.config.quit_callbacks:
        store.config.quit_callbacks.append(live_cleanup)


init 990 python in ui_editor:
    ## 연결 파일은 배포판에 넣지 않습니다.
    store.build.classify("game/" + LIVE_FILE, None)


## 연결을 지켜보는 보이지 않는 화면 (개발 모드에서만 띄움)
screen ui_editor_live():
    timer 0.1 repeat True action Function(ui_editor.live_tick, _update_screens=False)


## 앱으로 보낼 패널과 고르기 창 (3.16). 화면 밖에 그려서 보이지도 눌리지도 않습니다.
screen ui_editor_live_mirror():
    layer "ui_editor"

    ## 4.20: 게임 창 패널을 보이게 해도(짧은 판, live_compact) 값 칸은 앱에서 고치므로 늘 보냅니다.
    ## 게임 창에 보이는 표시 (3.18): 편집기가 열려 있으면 클릭과 키가 게임으로 가지 않아서,
    ## 패널이 숨김일 때도 지금 편집 중인 것을 알 수 있게. 글자만 있어서 입력을 막지 않습니다.
    ## 4.6: 화면을 덜 가리게 오른쪽 위 구석에 작게. v1.9: 앱이 없어도 (F9 숨김)
    if config.developer and ui_editor.state.open and ui_editor.live_panel_hidden() and not ui_editor.state.peek:
        frame:
            style "empty"
            background "#00000080"
            padding (8, 2)
            xalign 1.0
            xoffset -6
            ypos 6
            text ui_editor.live_badge() style "ui_editor_small" color "#ffd23b" size ui_editor.T(12)

    if config.developer and ui_editor.state.open and ui_editor.live_connected():

        fixed:
            pos (-40000, 0)
            xysize (660, 20000)
            fixed:
                id "live_panel"
                fit_first True
                use ui_editor_panel_body

        if ui_editor.state.popup is not None:
            fixed:
                id "live_popup"
                pos (-80000, 0)
                xysize (config.screen_width, config.screen_height)
                use ui_editor_popup
