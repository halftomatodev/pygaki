################################################################################
## pygaki — 이미지·영상 배치 엔진 (stage)
##
## 이 파일은 고칠 필요가 없습니다. 설정은 stage_config.rpy에서 하세요.
##
##   - movies/ 폴더의 영상 자동 등록 (mask_ 로 시작하면 투명 영상)
##   - bg 태그는 항상 맨 뒤
##   - 원고에 적는 도우미:  at stage.pos(x, y)  /  stage.pos(x, y, zoom=1.2, angle=10)
##                          with stage.move("inleft", 0.8) / stage.ease(…) / stage.zoom("in", 0.8)
##   - 편집기 "이미지/영상" 탭이 고친 값을 미리 보여주기 (편집기가 열려 있을 때만)
################################################################################

init offset = 1

init -10 python in stage:

    import os
    import re

    import store
    from store import python_object

    DEFAULTS = dict(
        enabled=True,
        movies_dir="movies",
        movie_extensions=(".webm",),
        mask_prefix="mask_",
        movie_loop=True,
        movie_once=[ ],
        bg_tag="bg",
        bg_zorder=-1000,
        pause_hides_window=True,
        anchor=(0.5, 1.0),
        positions=[
            ("left", "왼쪽"),
            ("center", "가운데"),
            ("right", "오른쪽"),
            ("truecenter", "정중앙"),
            ("offscreenleft", "화면 밖 왼쪽"),
            ("offscreenright", "화면 밖 오른쪽"),
            ],
        )

    ## 편집기가 stage_layout.rpy에 저장하는 그림 자리 (3.2)
    ##   { "ghost": "stage.pos(900, 720)", ("n4", "ghost"): "stage.pos(420, 720)" }
    ## 정하는 순서: 원고의 at → (상자, 태그) → (태그) → 렌파이 기본
    placed = { }

    def placed_now():
        """지금 쓰는 그림 자리. 편집기가 저장한 뒤로는 rt.placed (되감기에 안 돌아가게, 다시 불러오면 파일 값)"""
        return rt.placed if rt.placed is not None else placed

    def placed_expr(box, tag):
        p = placed_now()
        e = p.get((box, tag))
        return p.get(tag) if e is None else e

    def _label_reached(name, abnormal=False):
        """지금 상자: PyKaki의 label 끝부분 (ward.n3 → n3).
        렌파이 안쪽 label(_after_warp 등, 줄로 가기·되감기 때 지나감)은 상자가 아니라서 건너뜀"""
        if name.startswith("_"):
            return
        store.stage.cur_box = name.rpartition(".")[2]

    def box_of_line(key):
        """그 줄이 든 pygaki 원고 상자 (원고의 # @node: 표시에서). pygaki 원고가 아니거나 모르면 None"""
        if key is None:
            return None
        if key in _box_cache:
            return _box_cache[key]
        se = getattr(store, "script_edit", None)
        rv = None
        if se is not None and hasattr(se, "box_of"):
            try:
                rv = se.box_of(key[0], key[1])
            except Exception:
                rv = None
        _box_cache[key] = rv
        return rv

    ## (파일, 줄) → 상자. 원고를 다시 불러오면 이 init 블록이 다시 돌아 비워짐 (되감기·세이브에 안 들어가는 파이썬 dict)
    import builtins as _bi
    _box_cache = _bi.dict()

    def cfg(name):
        g = globals()
        if name in g:
            return g[name]
        return DEFAULTS[name]

    def on():
        return bool(cfg("enabled"))

    def bg_tags():
        """배경으로 볼 태그들. stage.bg_tag에 글자 하나("bg")나 목록(["bg", "fx_bg"])을 적습니다."""
        v = cfg("bg_tag")
        if not v:
            return ()
        if isinstance(v, str):
            return (v, )
        return tuple(v)

    def is_bg(tag):
        """이 태그가 배경(bg)인지. 배경은 맨 뒤에 그리고, 편집기에서 위치를 옮기지 않습니다."""
        return bool(tag) and tag in bg_tags()

    ## ── 원고에 적는 도우미 ────────────────────────────────────────────────────

    def pos(x, y, anchor=None, zoom=None, angle=None, xzoom=None, yzoom=None):
        """at stage.pos(x, y): 그림의 기준점(기본: 아래 가운데)을 화면의 (x, y)에 놓습니다.
        정수는 픽셀, 소수는 화면 비율 (0.5 = 가운데).
        zoom: 크기 배율, angle: 시계 방향 회전(도). 둘 다 기준점을 축으로 (발이 땅에 붙은 채).
        xzoom, yzoom: 가로·세로만 늘이는 배율 (zoom에 곱함)."""
        a = anchor if anchor is not None else cfg("anchor")
        kw = { }
        if zoom is not None and zoom != 1:
            kw["zoom"] = zoom
        if xzoom is not None and xzoom != 1:
            kw["xzoom"] = xzoom
        if yzoom is not None and yzoom != 1:
            kw["yzoom"] = yzoom
        if angle:
            kw["rotate"] = angle
            kw["rotate_pad"] = False
        if kw:
            kw["transform_anchor"] = True
        return store.Transform(xpos=x, ypos=y, xanchor=a[0], yanchor=a[1], **kw)

    _SIDES = ("left", "right", "top", "bottom")

    def _move(direction, t, ease):
        """렌파이의 move…/ease… 전환과 같은 것을 시간만 바꿔서 만듭니다.
        direction: "" (제자리에서 이동), "inleft" … "inbottom", "outleft" … "outbottom"."""
        direction = direction or ""
        kw = dict(layers=[ "master" ])

        if ease:
            kw["time_warp"] = store._ease_time_warp
            in_warp = store._ease_in_time_warp
            out_warp = store._ease_out_time_warp
        else:
            in_warp = None
            out_warp = None

        if direction.startswith("in") and direction[2:] in _SIDES:
            kw["enter"] = getattr(store, "_move" + direction[2:])
            kw["enter_time_warp"] = in_warp
        elif direction.startswith("out") and direction[3:] in _SIDES:
            kw["leave"] = getattr(store, "_move" + direction[3:])
            kw["leave_time_warp"] = out_warp
        elif direction:
            raise Exception("stage.move: 모르는 방향 {!r}".format(direction))

        return store.MoveTransition(float(t), **kw)

    def move(direction="", t=0.5):
        """with stage.move("inleft", 0.8) = moveinleft를 0.8초로."""
        return _move(direction, t, False)

    def ease(direction="", t=0.5):
        """with stage.ease("outright", 1.0) = easeoutright를 1초로."""
        return _move(direction, t, True)

    def zoom(direction="in", t=0.5):
        """with stage.zoom("in", 0.8) = zoomin을 0.8초로. "out" = zoomout."""
        if direction == "out":
            return store.OldMoveTransition(float(t), leave_factory=store.ZoomInOut(1.0, 0.01))
        return store.OldMoveTransition(float(t), enter_factory=store.ZoomInOut(0.01, 1.0))

    ## ── 영상 자동 등록 ───────────────────────────────────────────────────────

    class _Runtime(python_object):
        """세이브·되감기에 들어가지 않는 실행 중 정보."""
        def __init__(self):
            self.movies = { }       # 이미지 이름 → (파일, 투명?)
            self.skipped = [ ]      # (파일, 이유)

            ## 편집기가 고친 값 (아직 원고에 안 쓴 것). (파일, 줄) → { "at": [식…], "with": 식 }
            ##   "at" 없음 = 그대로, [] = at 지우기 / "with" 없음 = 그대로, "" = 전환 지우기
            self.edits = { }

            ## 저장했지만 렌파이가 아직 다시 안 읽은 값. 편집기를 닫은 뒤에도 이 값으로 보여 줌 (2026-12-04)
            ##   saved: 원고에 쓴 줄 (파일, 줄) → edits와 같은 꼴 / placed: stage_layout.rpy에 쓴 자리 (None이면 파일 값)
            ##   rt는 세이브·되감기에 안 들어가서, 편집기를 닫을 때의 되감기에도 남음. 다시 불러오면 새로 만들어져 비워짐
            self.saved = { }
            self.placed = None

            self.shown = { }        # (층, 태그) → ((파일, 줄), 이름 튜플)  그 그림을 마지막으로 보여준 줄
            self.window = [ ]       # 지난 상호작용 뒤에 실행된 이미지 줄 [(파일, 줄)]  (R 다시 보기 범위)
            self.boundary = False
            self.injecting = False  # 미리 보기 전환을 넣는 중 (상호작용 경계로 치지 않음)
            self.injected = False   # 편집 중인 값으로 그린 장면이 보이고 있음
            self.errors = { }       # (파일, 줄) → 미리 보기 실패 이유

    rt = _Runtime()

    def movie_name(path):
        """movies/sub/mask_Ghost Idle.webm → ("ghost idle", True)"""
        base = os.path.splitext(os.path.basename(path))[0].lower()
        base = base.partition("@")[0]
        prefix = (cfg("mask_prefix") or "").lower()
        mask = bool(prefix) and base.startswith(prefix)
        if mask:
            base = base[len(prefix):]
        return image_safe(base), mask

    def image_safe(name):
        """렌파이 그림 이름에 못 쓰는 글자([ ] , 그림 문자 등)를 _로: "[bg]_2" → "bg_2".
        못 쓰는 글자가 없으면 그대로 (대본 편집기 gameFolder.ts movieNameOf와 같은 규칙, LINK.md 5장)"""
        import re
        bad = u"(?:[^-0-9a-zA-Z_ -� ]|[​-‏︀-️])"  # 뒤 것: 그림 문자에 붙는 안 보이는 글자
        name = name.strip()
        if not re.search(bad, name):
            return name
        name = re.sub(bad + "+", "_", name)
        words = (re.sub("_{2,}", "_", w).strip("_") for w in name.split())
        return " ".join(w for w in words if w)

    def register_movies():
        rt.movies = { }
        rt.skipped = [ ]
        if not on():
            return

        folder = (cfg("movies_dir") or "movies").strip("/") + "/"
        exts = tuple(e.lower() for e in cfg("movie_extensions"))
        once = set(n.lower() for n in cfg("movie_once"))

        files = sorted(fn for fn in store.renpy.list_files()
                       if fn.startswith(folder) and fn.lower().endswith(exts))

        for fn in files:
            name, mask = movie_name(fn)
            if not name:
                rt.skipped.append((fn, "이름이 비어 있음"))
                continue
            if name in rt.movies:
                rt.skipped.append((fn, "같은 이름의 영상이 이미 있음: " + rt.movies[name][0]))
                continue
            if store.renpy.has_image(name, exact=True):
                rt.skipped.append((fn, "같은 이름의 그림이 이미 있음"))
                continue
            store.renpy.image(name, store.Movie(play=fn, side_mask=mask, loop=store.ui_kit.movie_loop(fn, cfg("movie_loop") and name not in once)))
            rt.movies[name] = (fn, mask)

    def movie_for(name):
        """이미지 이름(튜플·글자) → (파일, 투명?) 또는 None"""
        if isinstance(name, (tuple, list)):
            name = " ".join(name)
        return rt.movies.get(name)

    ## ── 다 틀고 나서 다음 줄로 (대본 편집기의 "다음으로", FEATURE 42) ─────────

    def _base(fn):
        """<from 3>audio/Rain.ogg → rain.ogg"""
        fn = (fn or "").rpartition(">")[2].replace("\\", "/")
        return fn.rsplit("/", 1)[-1].lower()

    def _playing(want, channel=None):
        """그 파일이 나오는 채널 → 지금 초(모르면 -1). channel이 audio면 겹쳐 나오는 audio 0, audio 1 …도"""
        import renpy.audio.audio as A
        rv = { }
        for name, c in list(A.channels.items()):
            if not isinstance(name, str):  # 번호로도 들어 있음
                continue
            if channel and name != channel and not name.startswith(channel + " "):
                continue
            try:
                p = c.get_playing()
                if not p or (want and _base(p) != want):
                    continue
                rv[name] = c.get_pos()
            except Exception:
                continue
        return rv

    def wait_end(file=None, channel=None, movie=None, limit=3600):
        """소리·영상이 다 나올 때까지 기다린다. 클릭하면 바로 넘어간다.
        file: 소리 파일, channel: 그 채널 (music, sound, audio …),
        movie: 영상 그림 이름 (movies 폴더 영상이나 Movie로 정의한 그림).
        반복 재생이면 한 바퀴 돌아 처음으로 갈 때 넘어간다. 못 찾으면 바로 넘어간다."""
        import renpy as R
        if movie:
            m = movie_for(movie)
            if m:
                file = m[0]
            else:
                d = R.display.image.images.get(tuple(str(movie).split()))
                file = getattr(d, "_original_play", None) if isinstance(d, R.display.video.Movie) else None
                if isinstance(file, (list, tuple)):
                    file = file[0] if file else None
            channel = None
            if not file:
                return
        want = _base(file) if file else None
        if not want and not channel:
            return

        import time
        t0 = time.time()
        seen = False
        last = { }
        while True:
            if R.config.skipping or R.game.after_rollback:
                return
            now = _playing(want, channel)
            if now:
                seen = True
                # 반복 재생: 자리가 앞으로 돌아가면 한 바퀴
                for k, p in now.items():
                    if p is not None and p >= 0 and last.get(k, -1) >= 0 and p + 0.25 < last[k]:
                        return
                last.update((k, p) for k, p in now.items() if p is not None and p >= 0)
            elif seen or time.time() - t0 > 3.0:
                # 다 나왔음, 또는 3초가 지나도 안 나옴 (파일이 없거나 소리를 끈 채널)
                return
            if time.time() - t0 > limit:
                return
            if store.renpy.pause(0.1):
                return

    ## ── 지금 실행 중인 문장 ───────────────────────────────────────────────────

    def current():
        try:
            import renpy
            ctx = renpy.game.context()
            if ctx.current is None:
                return None
            return renpy.game.script.lookup(ctx.current)
        except Exception:
            return None

    def key_of(node):
        return (node.filename, node.linenumber)

    def imspec_parts(node):
        """Show/Scene/Hide 문장 → (이름 튜플, 식인지, 태그, at 목록, 층)"""
        im = node.imspec
        if im is None:
            return None
        if len(im) >= 6:
            return (tuple(im[0]), im[1] is not None, im[2], list(im[3]), im[4])
        return (tuple(im[0]), False, None, list(im[1]), im[2])

    def has_with(node):
        """그 줄에 with 절이 있는지 (렌파이는 with 절을 같은 줄의 With 문장 두 개로 바꿉니다)."""
        import renpy
        nxt = getattr(node, "next", None)
        return isinstance(nxt, renpy.ast.With) and key_of(nxt) == key_of(node)

    def editing():
        ed = getattr(store, "ui_editor", None)
        return bool(ed is not None and ed.state.open and on())

    def _eval(expr):
        return eval(expr, vars(store))

    def game_file(fn):
        """게임 원고 파일인지 (렌파이 안쪽 파일 renpy/common/… 은 아님)."""
        return bool(fn) and not str(fn).replace("\\", "/").startswith("renpy/")

    def _note_window(key):
        ## 렌파이가 안쪽에서 부르는 scene(다시 불러올 때의 그래픽 확인 등)은 목록에 넣지 않음
        if not game_file(key[0]):
            return
        if rt.boundary:
            rt.window = [ ]
            rt.boundary = False
        if key not in rt.window:
            rt.window.append(key)

    def _pending(key):
        e = rt.edits.get(key) if editing() else None
        return e if e else rt.saved.get(key)

    def _transition(e):
        expr = e.get("with")
        if not expr:
            return None
        return _eval(expr)

    def _inject_with(trans):
        rt.injecting = True
        try:
            store.renpy.with_statement(trans)
        finally:
            rt.injecting = False

    ## ── 렌파이에 거는 고리 ───────────────────────────────────────────────────

    _old = { }

    def _cam_keep(name, tag, layer, at_list):
        """그림 하나에 건 카메라(camera.rpy)를 다시 보일 때도 남김"""
        cam = getattr(store, "cam_fx", None)
        if cam is None:
            return at_list
        try:
            t = tag or (name[0] if isinstance(name, (tuple, list)) else str(name).split()[0])
            return cam.keep(t, store.renpy.default_layer(layer, t), at_list, name=name)
        except Exception:
            return at_list

    def _tidy_fx(tag, layer):
        """계속 거는 셰이더가 다시 보인 그림의 다른 겹에 남지 않게 (screen_fx.tidy_image, 2026-12-14)"""
        sfx = getattr(store, "screen_fx", None)
        if sfx is not None and hasattr(sfx, "tidy_image"):
            sfx.tidy_image(tag, layer)

    def _default_at(name, tag, layer, what, at_list):
        """처음 보이는 그림의 at이 계속 거는 셰이더뿐이면 렌파이 기본 자리(가운데 아래)를 앞에 붙임.
        렌파이는 at이 하나라도 있으면 기본 자리를 안 줘서 그림이 왼쪽 위로 갔음 (2026-12-23).
        이미 떠 있던 그림은 렌파이가 예전 자리를 물려주니 그대로 둠"""
        try:
            base = store.config.default_transform
            if base is None or isinstance(what, store.renpy.display.transform.Transform) or not fx_only(at_list):
                return at_list
            t = tag or (name[0] if isinstance(name, (tuple, list)) else str(name).split()[0])
            lay = store.renpy.default_layer(layer, t)
            if store.renpy.game.context().scene_lists.get_displayable_by_tag(lay, t) is not None:
                return at_list
            return [ base ] + list(at_list)
        except Exception:
            return at_list

    def _show(name, at_list=[ ], layer=None, what=None, zorder=None, tag=None, behind=[ ], atl=None, **kwargs):
        import renpy

        script_at = bool(at_list)

        if not on():
            at_list = _default_at(name, tag, layer, what, at_list)
            at_list = _cam_keep(name, tag, layer, at_list)
            rv = _old["show"](name, at_list=at_list, layer=layer, what=what, zorder=zorder, tag=tag, behind=behind, atl=atl, **kwargs)
            if script_at:
                _tidy_fx(tag or (name[0] if isinstance(name, (tuple, list)) else str(name).split()[0]), layer)
            return rv

        t = tag or (name[0] if isinstance(name, (tuple, list)) else str(name).split()[0])

        ## 편집기에서 바꾼 앞뒤 (이미지/영상 탭의 레이어 목록). behind는 지움
        node = current()
        if isinstance(node, renpy.ast.Show):
            e = _pending(key_of(node))
            if e and "zorder" in e:
                zorder = e["zorder"]
                behind = [ ]

        ## bg는 항상 맨 뒤
        bg = bg_tags()
        if is_bg(t):
            zorder = cfg("bg_zorder")
        elif bg and zorder is not None:
            try:
                if zorder <= cfg("bg_zorder"):
                    zorder = cfg("bg_zorder") + 1
            except Exception:
                pass

        node = current()
        stmt = isinstance(node, (renpy.ast.Show, renpy.ast.Scene)) and getattr(node, "imspec", None)
        if stmt:
            parts = imspec_parts(node)
            stmt = parts is not None and not parts[1] and parts[0] == tuple(name if isinstance(name, (tuple, list)) else str(name).split())

        add_with = None
        forced = False
        if stmt:
            key = key_of(node)
            _note_window(key)
            e = _pending(key)
            if e:
                if "at" in e:
                    forced = True
                    try:
                        at_list = [ _eval(i) for i in e["at"] ]
                        rt.errors.pop(key, None)
                    except Exception as ex:
                        rt.errors[key] = "위치 미리 보기 실패: {}".format(ex)
                if editing():
                    rt.injected = True
                if e.get("with") and not has_with(node):
                    add_with = e
                    if isinstance(node, renpy.ast.Show):
                        _inject_with(None)

        ## 원고에 at이 없으면 편집기가 저장한 자리로.
        ## at에 계속 거는 셰이더(screen_fx.image_fx)만 있어도 자리는 편집기 것을 앞에 붙임 (FEATURE 52)
        if placed_now() and (not at_list or fx_only(at_list)) and not atl and not forced and not is_bg(t):
            ## 상자는 그 줄이 든 상자로 (label을 지나지 않는 줄로 가기·불러오기에도 맞게), 모르면 마지막에 지난 label
            box = box_of_line(key_of(node)) if stmt else None
            if box is None:
                box = getattr(store.stage, "cur_box", None)
            expr = placed_expr(box, t)
            if expr:
                try:
                    at_list = [ _eval(expr) ] + list(at_list or [ ])
                except Exception:
                    pass

        at_list = _default_at(name, tag, layer, what, at_list)
        at_list = _cam_keep(name, tag, layer, at_list)
        rv = _old["show"](name, at_list=at_list, layer=layer, what=what, zorder=zorder, tag=tag, behind=behind, atl=atl, **kwargs)

        ## 셰이더 없는 at으로 다시 보이면 예전 계속 거는 셰이더를 끔. at이 없으면 렌파이 규칙대로 예전 것을 그대로 둠
        if script_at or forced:
            _tidy_fx(t, layer)

        if stmt:
            lay = store.renpy.default_layer(layer, t)
            rt.shown[(lay, t)] = (key_of(node), tuple(name if isinstance(name, (tuple, list)) else str(name).split()))

        if add_with is not None:
            try:
                _inject_with(_transition(add_with))
            except Exception as ex:
                rt.errors[key_of(node)] = "전환 미리 보기 실패: {}".format(ex)

        return rv

    def _scene(layer="master", *args, **kwargs):
        import renpy
        node = current()
        if on() and isinstance(node, renpy.ast.Scene) and node.imspec:
            e = _pending(key_of(node))
            if e and e.get("with") and not has_with(node):
                _inject_with(None)
        if on():
            for k in list(rt.shown):
                if k[0] == layer:
                    rt.shown.pop(k, None)
        return _old["scene"](layer, *args, **kwargs)

    def _hide(name, layer=None, *args, **kwargs):
        import renpy

        if not on():
            return _old["hide"](name, layer, *args, **kwargs)

        node = current()
        add_with = None
        if isinstance(node, renpy.ast.Hide):
            key = key_of(node)
            _note_window(key)
            e = _pending(key)
            if e and e.get("with") and not has_with(node):
                add_with = e
                if editing():
                    rt.injected = True
                _inject_with(None)

        rv = _old["hide"](name, layer, *args, **kwargs)

        t = name[0] if isinstance(name, (tuple, list)) else str(name).split()[0]
        rt.shown.pop((store.renpy.default_layer(layer, t), t), None)

        if add_with is not None:
            try:
                _inject_with(_transition(add_with))
            except Exception as ex:
                rt.errors[key_of(node)] = "전환 미리 보기 실패: {}".format(ex)

        return rv

    def _with_callback(trans, paired=None):
        import renpy
        if on() and paired is None and editing():
            node = current()
            if isinstance(node, renpy.ast.With):
                e = rt.edits.get(key_of(node))
                if e is not None and "with" in e:
                    try:
                        trans = _transition(e)
                        rt.injected = True
                    except Exception as ex:
                        rt.errors[key_of(node)] = "전환 미리 보기 실패: {}".format(ex)
        old = _old.get("with_callback")
        if old is not None:
            return old(trans, paired)
        return trans

    def _start_interact():
        """대사·선택지·pause 등으로 멈출 때마다: 다음 이미지 줄부터 새 '다시 보기 범위'."""
        import renpy
        if rt.injecting:
            return
        if isinstance(current(), renpy.ast.With):
            return
        rt.boundary = True

    def _pause_window(statement):
        """pause 줄에서 빈 대사창을 숨깁니다 (stage.pause_hides_window).
        렌파이 window auto는 대사 뒤 show + pause에서 대사창을 그대로 두어서, 그림 아래에 빈 상자가 남았습니다.
        다음 대사가 나오면 대사창은 렌파이가 다시 띄웁니다."""
        if statement != "pause" or not cfg("pause_hides_window"):
            return
        if getattr(store, "_window_auto", False) and getattr(store, "_window", False):
            store._window_hide(auto=True)

    def install():
        c = store.config
        if c.show is not _show:
            _old["show"] = c.show
            c.show = _show
        if c.hide is not _hide:
            _old["hide"] = c.hide
            c.hide = _hide
        if c.scene is not _scene:
            _old["scene"] = c.scene
            c.scene = _scene
        if c.with_callback is not _with_callback:
            _old["with_callback"] = c.with_callback
            c.with_callback = _with_callback
        if _start_interact not in c.start_interact_callbacks:
            c.start_interact_callbacks.append(_start_interact)
        if _label_reached not in c.label_callbacks:
            c.label_callbacks.append(_label_reached)
        if _pause_window not in c.statement_callbacks:
            c.statement_callbacks.append(_pause_window)

        if on():
            for bg in bg_tags():
                c.tag_zorder[bg] = cfg("bg_zorder")

    ## ── 편집기에서 쓰는 도구 ──────────────────────────────────────────────────
    ## 전환 효과: 원고의 with 식 ↔ (종류, 방향, 시간)

    ## (종류, 버튼 글자, 기본 시간, 방향 목록)
    ##   방향은 (값, 글자). show/scene과 hide에서 뜻이 다른 것은 아래 _short()에서 처리.
    DIR4 = (("left", "←"), ("right", "→"), ("up", "↑"), ("down", "↓"))
    DIRMOVE = (("", "제자리"), ("left", "←"), ("right", "→"), ("top", "↑"), ("bottom", "↓"))

    TRANSITIONS = (
        ("none", "없음", None, None),
        ("dissolve", "서서히", 0.5, None),
        ("fade", "검게 페이드", 1.0, None),
        ("pixellate", "픽셀", 1.0, None),
        ("move", "이동", 0.5, DIRMOVE),
        ("ease", "부드럽게 이동", 0.5, DIRMOVE),
        ("wipe", "닦아내기", 1.0, DIR4),
        ("slide", "미끄러지기", 1.0, DIR4),
        ("push", "밀어내기", 1.0, DIR4),
        ("zoom", "확대/축소", 0.5, None),
        ("punch", "흔들기", None, (("v", "세로"), ("h", "가로"))),
        )

    def trans_info(kind):
        for t in TRANSITIONS:
            if t[0] == kind:
                return t
        return None

    def _num(t):
        t = round(float(t), 2)
        if t == int(t):
            return "{:.1f}".format(t)
        return "{:g}".format(t)

    def format_with(spec, stmt="show"):
        """(종류, 방향, 시간) → 원고에 적을 with 식. "" = 전환 없음."""
        kind = spec.get("kind")
        if kind == "custom":
            return spec.get("raw", "")
        info = trans_info(kind)
        if info is None or kind == "none":
            return ""

        d = spec.get("dir") or ""
        t = spec.get("time")
        default = info[2]
        same = t is None or default is None or abs(float(t) - default) < 1e-6
        hide = (stmt == "hide")

        if kind == "dissolve":
            return "dissolve" if same else "Dissolve({})".format(_num(t))
        if kind == "fade":
            return "fade" if same else "Fade({0}, 0.0, {0})".format(_num(float(t) / 2.0))
        if kind == "pixellate":
            return "pixellate" if same else "Pixellate({}, 5)".format(_num(t))
        if kind in ("move", "ease"):
            if d:
                d = ("out" if hide else "in") + d
            if same:
                return kind + d
            return 'stage.{}("{}", {})'.format(kind, d, _num(t))
        if kind in ("wipe", "slide", "push"):
            d = d or "left"
            if kind == "slide" and hide:
                name = "slideaway" + d
            else:
                name = kind + d
            if same:
                return name
            cls = "PushMove" if kind == "push" else "CropMove"
            return '{}({}, "{}")'.format(cls, _num(t), name)
        if kind == "zoom":
            io = "out" if hide else "in"
            return ("zoom" + io) if same else 'stage.zoom("{}", {})'.format(io, _num(t))
        if kind == "punch":
            return (d if d in ("v", "h") else "v") + "punch"
        return ""

    _NUM = r"\s*([0-9]*\.?[0-9]+)\s*"
    _STR = r"\s*[\"']([a-z]*)[\"']\s*"

    def parse_with(expr):
        """원고의 with 식 → {"kind", "dir", "time"}. 모르는 식이면 kind="custom"."""
        if expr is None or not expr.strip() or expr.strip() == "None":
            return dict(kind="none", dir="", time=None)
        e = expr.strip()

        def spec(kind, d="", t=None):
            info = trans_info(kind)
            return dict(kind=kind, dir=d, time=(t if t is not None else info[2]))

        if e == "dissolve":
            return spec("dissolve")
        if e == "fade":
            return spec("fade")
        if e == "pixellate":
            return spec("pixellate")
        m = re.match(r"^Dissolve\(" + _NUM + r"\)$", e)
        if m:
            return spec("dissolve", t=float(m.group(1)))
        m = re.match(r"^Fade\(" + _NUM + r"," + _NUM + r"," + _NUM + r"\)$", e)
        if m and float(m.group(2)) == 0.0 and m.group(1) == m.group(3):
            return spec("fade", t=float(m.group(1)) * 2.0)
        m = re.match(r"^Pixellate\(" + _NUM + r",\s*5\s*\)$", e)
        if m:
            return spec("pixellate", t=float(m.group(1)))

        m = re.match(r"^(move|ease)(in|out)?(left|right|top|bottom)?$", e)
        if m and (bool(m.group(2)) == bool(m.group(3))):
            return spec(m.group(1), m.group(3) or "")
        m = re.match(r"^stage\.(move|ease)\(" + _STR + r"," + _NUM + r"\)$", e)
        if m:
            d = m.group(2)
            for p in ("in", "out"):
                if d.startswith(p) and d[len(p):] in _SIDES:
                    d = d[len(p):]
            if d in ("",) + _SIDES:
                return spec(m.group(1), d, float(m.group(3)))

        m = re.match(r"^(wipe|slideaway|slide|push)(left|right|up|down)$", e)
        if m:
            k = "slide" if m.group(1) == "slideaway" else m.group(1)
            return spec(k, m.group(2))
        m = re.match(r"^(CropMove|PushMove)\(" + _NUM + r"," + _STR + r"\)$", e)
        if m:
            m2 = re.match(r"^(wipe|slideaway|slide|push)(left|right|up|down)$", m.group(3))
            if m2:
                k = "slide" if m2.group(1) == "slideaway" else m2.group(1)
                if (k == "push") == (m.group(1) == "PushMove"):
                    return spec(k, m2.group(2), float(m.group(2)))

        if e in ("zoomin", "zoomout"):
            return spec("zoom")
        m = re.match(r"^stage\.zoom\(" + _STR + r"," + _NUM + r"\)$", e)
        if m:
            return spec("zoom", t=float(m.group(2)))
        if e in ("vpunch", "hpunch"):
            return spec("punch", e[0])

        return dict(kind="custom", dir="", time=None, raw=e)

    def with_label(expr, stmt="show"):
        s = parse_with(expr)
        if s["kind"] == "custom":
            return "직접 쓴 전환: " + s["raw"]
        info = trans_info(s["kind"])
        if s["kind"] == "none":
            return "없음"
        rv = info[1]
        if info[3] and s["dir"]:
            rv += " " + dict(info[3]).get(s["dir"], s["dir"])
        if s["time"] is not None and info[2] is not None:
            rv += " {}초".format(_num(s["time"]))
        return rv

    ## 위치: at 목록 중 위치를 정하는 식
    POSITION_NAMES = ("left", "right", "center", "truecenter", "top", "topleft", "topright",
                      "offscreenleft", "offscreenright", "default", "reset")

    def is_position(expr):
        e = expr.strip()
        return e in POSITION_NAMES or e.startswith("stage.pos(") or e.startswith("Position(")

    def fx_only(at_list):
        """at 목록(값)이 모두 계속 거는 셰이더(screen_fx.image_fx)뿐이면 True. 자리를 정하지 않는 at이라
        편집기가 저장한 자리를 그대로 씀 (FEATURE 52, 대본 편집기 보이기 줄의 [계속 걸기])"""
        sfx = getattr(store, "screen_fx", None)
        kind = getattr(sfx, "_ImageFX", None)
        if kind is None or not at_list:
            return False
        for a in at_list:
            if not isinstance(getattr(a, "function", None), kind):
                return False
        return True

    def split_at(at_exprs):
        """at 목록 → (위치 식 또는 None, 나머지 식 목록). 위치 식이 여럿이면 마지막 것이 이기므로 그것."""
        p = None
        rest = [ ]
        for e in at_exprs or [ ]:
            if is_position(e):
                p = e.strip()
            else:
                rest.append(e)
        return p, rest

    def join_at(p, rest):
        return ([ p ] if p else [ ]) + list(rest)

    def _g(v):
        """원고에 쓸 숫자 (12.0이 아니라 12)"""
        v = round(float(v), 2)
        return str(int(v)) if v == int(v) else repr(v)

    def format_pos(x, y, zoom=None, angle=None, xzoom=None, yzoom=None):
        s = "stage.pos({}, {}".format(int(round(x)), int(round(y)))
        if zoom is not None and round(zoom, 2) != 1:
            s += ", zoom={}".format(_g(zoom))
        if xzoom is not None and round(xzoom, 2) != 1:
            s += ", xzoom={}".format(_g(xzoom))
        if yzoom is not None and round(yzoom, 2) != 1:
            s += ", yzoom={}".format(_g(yzoom))
        if angle and round(angle, 1):
            s += ", angle={}".format(_g(round(angle, 1)))
        return s + ")"

    _POS_RE = re.compile(r"^stage\.pos\(\s*(-?[0-9.]+)\s*,\s*(-?[0-9.]+)\s*((?:,\s*(?:xzoom|yzoom|zoom|angle)\s*=\s*-?[0-9.]+\s*)*)\)$")

    def parse_pos_full(expr):
        """stage.pos(x, y[, zoom=…][, angle=…][, xzoom=…][, yzoom=…]) → (x, y, zoom, angle, xzoom, yzoom). 아니면 None"""
        if not expr:
            return None
        m = _POS_RE.match(expr.strip())
        if not m:
            return None
        kw = dict(re.findall(r"\b(xzoom|yzoom|zoom|angle)\s*=\s*(-?[0-9.]+)", m.group(3)))
        try:
            return (float(m.group(1)), float(m.group(2)), float(kw.get("zoom", 1)), float(kw.get("angle", 0)),
                    float(kw.get("xzoom", 1)), float(kw.get("yzoom", 1)))
        except ValueError:
            return None

    def parse_pos(expr):
        """stage.pos(x, y …) → (x, y). 아니면 None"""
        p = parse_pos_full(expr)
        return p[:2] if p is not None else None

    def pos_label(expr):
        if not expr:
            return "기본 (적지 않음)"
        p = parse_pos_full(expr)
        if p is not None:
            rv = "직접 x {:.0f}, y {:.0f}".format(p[0], p[1])
            if round(p[2], 2) != 1:
                rv += ", 크기 {:.0f}%".format(p[2] * 100)
            if round(p[4], 2) != 1 or round(p[5], 2) != 1:
                rv += ", 가로 {:.0f}% 세로 {:.0f}%".format(p[4] * 100, p[5] * 100)
            if round(p[3], 1):
                rv += ", 회전 {:g}°".format(round(p[3], 1))
            return rv
        for n, l in cfg("positions"):
            if n == expr:
                return l
        return expr


init -10 python in stage:
    ## 그림 파일 이름의 @ (2.0-beta9)
    ## 렌파이는 images/ 파일 이름의 @ 뒤를 배율(이름@2.png)로 읽어서, 숫자가 아니면
    ## ("testx@._V1_.jpg" 같은 받은 그림) 게임을 켜자마자 멈춥니다.
    ## 렌파이의 자동 등록(_scan_images_directory, init 0)을 감싸서, 그런 파일만 배율 없이
    ## @ 앞 이름("testx")으로 먼저 등록해 둡니다. 렌파이는 이미 있는 이름을 건너뜁니다.
    ## 진짜 배율 파일(이름@2.png)은 렌파이가 하던 그대로입니다. (대본 편집기 gameFolder.ts imageNameOf와 같은 이름)

    import renpy.display.im as _im

    class PlainImage(_im.Image):
        """파일 이름의 @를 배율로 읽지 않는 Image"""

        def __init__(self, filename, dpi=96, **properties):
            _im.ImageBase.__init__(self, filename, **properties)
            self.filename = filename
            self.dpi = dpi
            self.is_svg = filename.lower().endswith(".svg")
            self.pixel_perfect = self.is_svg
            self.const_size = not self.is_svg

    def bad_at_name(fn):
        """@ 뒤가 렌파이 배율(쉼표로 이은 숫자)이 아니면 True"""
        base = os.path.splitext(os.path.basename(fn))[0]
        if "@" not in base:
            return False
        for part in base.partition("@")[2].split(","):
            try:
                float(part)
            except Exception:
                return True
        return False

    def register_bad_at_images():
        dirs = list(getattr(renpy.config, "image_directories", None) or [ ])
        d = getattr(renpy.config, "images_directory", None)
        if d and d not in dirs:
            dirs.append(d)
        exts = [ e.lower() for e in (getattr(renpy.config, "image_extensions", None) or (".jpg", ".jpeg", ".png", ".webp", ".avif")) ]
        for prefix in dirs:
            prefix = prefix.strip("/") + "/"
            for fn in renpy.list_files():
                if not fn.startswith(prefix) or os.path.splitext(fn)[1].lower() not in exts:
                    continue
                if not bad_at_name(fn):
                    continue
                name = os.path.splitext(os.path.basename(fn))[0].lower().partition("@")[0].strip()
                if name and not renpy.has_image(name, exact=True):
                    renpy.image(name, PlainImage(fn))

    _renpy_scan = getattr(store, "_scan_images_directory", None)

    if _renpy_scan is not None and not getattr(_renpy_scan, "_pygaki", False):
        def _safe_scan():
            register_bad_at_images()
            _renpy_scan()
        _safe_scan._pygaki = True
        store._scan_images_directory = _safe_scan

default stage.cur_box = None

init 998 python in stage:
    ## 그림 폴더(images/) 자동 등록이 끝난 뒤에 영상을 등록합니다. (같은 이름은 그림이 우선)
    register_movies()
    install()
