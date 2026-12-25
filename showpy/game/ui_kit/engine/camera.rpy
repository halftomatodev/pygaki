################################################################################
## pygaki — 카메라 (화면 전체나 그림 하나를 옮기고, 키우고, 돌리고, 흔들기)
##
## 이 파일은 고칠 필요가 없습니다.
##
## ui_kit/camera/ 폴더의 .cam 파일 하나가 움직임 하나입니다(팬, 줌인, 회전, 흔들기...).
## 파일에는 아래 값들의 기본값만 적고, 움직임은 이 파일 하나가 계산합니다.
## 대본 편집기도 같은 계산으로 미리 보여 줍니다(pykaki src/camera.ts).
##
##     $ cam_fx.move("zoomin")                         화면 전체 줌인 (파일의 시간·값으로)
##     $ cam_fx.move("zoomin", 3.0, zoom=40)           3초 동안 40% 더 가까이
##     $ cam_fx.move("rotate", 2.0, tag="mina", px=0.5, py=0.2, angle=30)   그림 하나를 머리 근처 축으로 30도
##     $ cam_fx.move("pan", 2.0, wait=False)           기다리지 않고 바로 다음 줄로 (움직이면서 대사)
##     $ cam_fx.reset(1.0)                             원래대로
##
## 끝난 모습이 그대로 남습니다. 다음 움직임은 거기서 이어집니다.
## 화면 전체 카메라는 scene으로 그림이 바뀌어도 남고(렌파이 camera), 그림 하나의 카메라는
## 그 그림을 숨기면(hide, scene) 없어집니다. 표정을 바꿔 다시 보여도(show mina happy) 남습니다.
##
## wait (다음 줄로 가는 때)
##   없음/"end"  움직임이 끝나면 (누르면 끝난 모습으로 건너뜀)
##   False       바로 (움직이는 동안 다음 대사가 나옴)
##   True        클릭할 때까지
##   숫자        그 초 뒤 (누르면 건너뜀)
##
## 값 (x, y, zoom, angle은 지금 모습에서 더하는 양)
##   x, y      카메라를 옮김 (화면·그림 폭/높이의 %). x 양수 = 카메라가 오른쪽으로(그림은 왼쪽으로)
##   zoom      더 가까이 (%). 음수면 멀리
##   angle     그림이 시계 방향으로 도는 도
##   px, py    줌과 회전의 축 (0~1, 화면 전체면 화면, 그림 하나면 줄이거나 기울이기 전 그 그림의 자리. 0.5, 0.5 가운데)
##   shake     흔들림 폭(픽셀), count 횟수, decay 잦아듦, sdir 0 모두·1 가로·2 세로
##   hand      손떨림 폭(픽셀, 끝나도 계속 흔들림. 0이면 멈춤), hspeed 빠르기
##   ease      0 일정하게, 1 천천히 시작·멈춤, 2 천천히 시작, 3 천천히 멈춤
##   cover     1이면 화면 전체 카메라에서 빈 곳이 안 보이게 알아서 키움 (그림 하나에는 안 씀)
##   reset     1이면 원래 모습(옮김·배율·회전 없음, 손떨림 없음)에 위 값을 더한 모습으로, 지금 모습에서 서서히 감
##   enter     1이면 등장: 그 움직임을 그대로 하고 원래 모습에서 멈춤 (방금 보인 그림에 씀. 어느 움직임 파일에나)
##             줌인(zoom=30)이면 작게 시작해 제 크기로, 팬(x=15)이면 옆에서 미끄러져 들어옴, 회전이면 돌면서 자리에 섬
##   fade      등장할 때 처음 투명한 정도 (0 그대로 ~ 1 안 보임에서 서서히 나타남)
##   boil      울렁거림 폭(픽셀). 그림이 노이즈 방향으로 조금씩 밀리며 뚝뚝 바뀜(손으로 한 장씩 그린 느낌).
##             끝나도 계속 울렁임. 없으면 앞 모습 그대로, 0이면 멈춤. bfps 1초에 바뀌는 수, bsize 무늬 크기(픽셀)
##   bob       둥둥 폭(픽셀). 물 위에 뜬 것처럼 위아래로 천천히 오르내림. 끝나도 계속 떠 있음.
##             없으면 앞 모습 그대로, 0이면 멈춤. bobsec 한 번 오르내리는 초
##   scroll    스크롤 거리(화면 픽셀). 지금 자리에서 way 쪽으로 그만큼 흘러가 그 자리에 멈춤.
##             cover가 스크롤한 만큼은 키우지 않음(화면보다 큰 그림을 훑는 데 씀). 등장(enter)에서도 제자리로
##             돌아오지 않고, 제자리에서 시작해 간 자리에 멈춤
##   way       스크롤로 그림이 가는 방향: 0 위로, 1 아래로, 2 왼쪽으로, 3 오른쪽으로
##
## 이 플러그인이 만드는 이름:
##   store.cam_fx                 함수가 들어 있는 이름공간
##   cam_fx.screen                화면 전체 카메라의 지금 모습 (저장·되감기 됨)
################################################################################

init -9 python in cam_fx:

    import math
    import re

    import store

    ## 등록한 움직임: 이름 → { "name", "label", "time", "values", "params", "file" }
    MOVES = { }

    ## (이름, 한글 이름) 목록. 파일 이름 순서
    ORDER = [ ]

    ## 움직임 파일을 읽다가 만난 문제: (파일, 이유)
    ERRORS = [ ]

    ## 없는 움직임을 알린 이름 (한 번씩만)
    MISSING = set()

    ## 값 이름과 기본값. 파일의 @set, move()의 값은 이 이름만 씁니다 (pykaki src/camera.ts CAM_DEFAULTS와 같음)
    DEFAULTS = dict(
        x=0.0, y=0.0, zoom=0.0, angle=0.0, px=0.5, py=0.5,
        shake=0.0, count=6.0, decay=1.0, sdir=0.0,
        hand=None, hspeed=1.0,
        ease=1.0, cover=1.0, reset=0.0,
        enter=0.0, fade=0.0,
        boil=None, bfps=10.0, bsize=40.0,
        bob=None, bobsec=2.0,
        scroll=0.0, way=0.0,
        )

    ## ── 움직임 파일 읽기 ──────────────────────────────────────────────────────

    def parse(text):
        """.cam 파일 → 움직임 목록. pykaki src/camera.ts의 parseCam과 같은 규칙입니다.
        @camera 이름 한글이름 / @time 초 / @set 이름 값 / @param 이름 최소 최대 한글이름. // 줄은 설명."""
        out = [ ]
        cur = None
        for raw in text.replace("﻿", "").splitlines():
            line = raw.strip()
            if not line or line.startswith("//") or line.startswith("#"):
                continue
            if not line.startswith("@"):
                raise Exception("@로 시작하지 않는 줄: " + line)
            word = line.split(None, 1)
            head = word[0]
            rest = word[1].strip() if len(word) > 1 else ""
            if head == "@camera":
                bits = rest.split(None, 1)
                if not bits:
                    raise Exception("@camera 뒤에 이름이 없습니다")
                if not re.match(r"^[a-z][a-z0-9_]*$", bits[0]):
                    raise Exception("이름은 영어 소문자, 숫자, _만 씁니다: " + bits[0])
                cur = dict(name=bits[0], label=bits[1].strip() if len(bits) > 1 else bits[0], time=1.0, values={ }, params=[ ])
                out.append(cur)
                continue
            if cur is None:
                raise Exception("@camera 줄보다 먼저 나온 줄: " + line)
            if head == "@time":
                cur["time"] = float(rest)
            elif head == "@set":
                bits = rest.split()
                if len(bits) != 2:
                    raise Exception("@set 이름 값: " + line)
                if bits[0] not in DEFAULTS:
                    raise Exception("모르는 값 이름: {} (쓸 수 있는 이름: {})".format(bits[0], ", ".join(sorted(DEFAULTS))))
                cur["values"][bits[0]] = float(bits[1])
            elif head == "@param":
                bits = rest.split(None, 3)
                if len(bits) < 3 or bits[0] not in DEFAULTS:
                    raise Exception("@param 이름 최소 최대 한글이름: " + line)
                cur["params"].append((bits[0], float(bits[1]), float(bits[2]), bits[3].strip() if len(bits) > 3 else bits[0]))
            else:
                raise Exception("모르는 표시: " + head)
        return out

    def _folder():
        """ui_kit/camera/ 폴더 (text_effects.glsl이 있는 engine 폴더 옆)의 .cam 파일들."""
        try:
            main = store.say_style._tfx_find()
        except Exception:
            main = "ui_kit/engine/text_effects.glsl"
        base = main.rsplit("/", 2)[0] + "/camera/" if main.count("/") >= 2 else "camera/"
        return sorted(fn for fn in store.renpy.list_files() if fn.startswith(base) and fn.endswith(".cam"))

    def _load():
        MOVES.clear()
        del ORDER[:]
        del ERRORS[:]
        for fn in _folder():
            try:
                with store.renpy.open_file(fn, encoding="utf-8") as f:
                    found = parse(f.read())
                for m in found:
                    if m["name"] in MOVES or m["name"] == "reset_all":
                        raise Exception("이미 있는 이름입니다: " + m["name"])
                for m in found:
                    m["file"] = fn
                    MOVES[m["name"]] = m
                    ORDER.append((m["name"], m["label"]))
            except Exception as ex:
                ERRORS.append((fn, str(ex)))

    _load()

    def listed(keep=None):
        """고르는 목록에 내놓을 움직임 [(이름, 한글 이름)]. effects_off.txt에 적은 이름은 빠집니다."""
        try:
            return store.say_style.tfx_listed(ORDER, keep)
        except Exception:
            return list(ORDER)

    ## ── 계산 (pykaki src/camera.ts와 같음) ───────────────────────────────────

    def _ease(kind, e):
        e = min(1.0, max(0.0, e))
        k = int(round(kind))
        if k == 1:
            return e * e * (3.0 - 2.0 * e)
        if k == 2:
            return e * e
        if k == 3:
            return 1.0 - (1.0 - e) * (1.0 - e)
        return e

    def _rot(a, x, y):
        r = math.radians(a)
        c, s = math.cos(r), math.sin(r)
        return (c * x - s * y, s * x + c * y)

    class Look(object):
        """카메라의 한 모습: 그림 칸(가로 w, 세로 h)의 점 q가 c + (tx, ty) + zoom·회전(q - c)로 갑니다. c는 칸 가운데.
        alpha 투명도(등장), hand 손떨림, boil 울렁거림, bob 둥둥은 끝나도 남는 값.
        sx, sy는 스크롤로 옮긴 화면 픽셀 (tx, ty와 따로 두어 cover가 세지 않게)."""

        def __init__(self, zoom=1.0, angle=0.0, tx=0.0, ty=0.0, hand=0.0, hspeed=1.0, alpha=1.0, boil=0.0, bfps=10.0, bsize=40.0, bob=0.0, bobsec=2.0, sx=0.0, sy=0.0):
            self.zoom = zoom
            self.angle = angle
            self.tx = tx
            self.ty = ty
            self.hand = hand
            self.hspeed = hspeed
            self.alpha = alpha
            self.boil = boil
            self.bfps = bfps
            self.bsize = bsize
            self.bob = bob
            self.bobsec = bobsec
            self.sx = sx
            self.sy = sy

        def __setstate__(self, d):
            ## 예전 판에서 저장한 모습 (alpha, boil, bob, sx·sy 없음)
            self.__dict__.update(dict(alpha=1.0, boil=0.0, bfps=10.0, bsize=40.0, bob=0.0, bobsec=2.0, sx=0.0, sy=0.0))
            self.__dict__.update(d)

    def _undo(v):
        """등장에 쓰는 거꾸로 값: 옮김·각도는 반대로, 배율은 역수로 (축은 그대로). pykaki src/camera.ts camUndo와 같음."""
        w = dict(v)
        w["x"], w["y"], w["angle"] = -v["x"], -v["y"], -v["angle"]
        w["zoom"] = (1.0 / max(0.01, 1.0 + v["zoom"] / 100.0) - 1.0) * 100.0
        w["scroll"] = 0.0   # 스크롤은 거꾸로 하지 않음: 제자리에서 시작
        return w

    def _scroll(v):
        """스크롤로 옮길 화면 픽셀 (가로, 세로). pykaki src/camera.ts camScroll과 같음."""
        n = v.get("scroll", 0.0)
        k = int(round(v.get("way", 0.0)))
        if k == 1:
            return (0.0, n)
        if k == 2:
            return (-n, 0.0)
        if k == 3:
            return (n, 0.0)
        return (0.0, -n)

    def _toward(s, end, p):
        """모습 s에서 end로 이징 뒤 진행 p만큼 (배율은 비율로, 각도·옮김·투명도는 고르게). 끝나도 남는 값은 end 것."""
        mix = lambda a, b: a + (b - a) * p
        return Look(s.zoom * math.pow(end.zoom / s.zoom, p), mix(s.angle, end.angle), mix(s.tx, end.tx), mix(s.ty, end.ty),
            end.hand, end.hspeed, mix(s.alpha, end.alpha), end.boil, end.bfps, end.bsize, end.bob, end.bobsec,
            mix(s.sx, end.sx), mix(s.sy, end.sy))

    class Move(object):
        """움직임 하나. 시작 모습(start)에서 값만큼 시간(time) 동안. 화면 전체면 screen이 참."""

        def __init__(self, start, values, time, w, h, screen):
            self.start = start
            self.v = values
            self.time = max(0.0, float(time))
            self.w = float(w)
            self.h = float(h)
            self.screen = screen
            self.done = self.time <= 0
            self.final = self.look(1.0)

        def __setstate__(self, d):
            self.__dict__.update(d)
            for k in ("enter", "fade", "boil", "bfps", "bsize", "bob", "bobsec", "scroll", "way"):
                self.v.setdefault(k, DEFAULTS[k])

        def look(self, e):
            """진행 e(0~1, 이징 전)의 모습."""
            v = self.v
            s = self.start
            p = _ease(v["ease"], e)
            if v.get("enter"):
                ## 등장: 그 움직임을 그대로 하고 원래 모습에서 멈춤. 그래서 값을 거꾸로 한 모습(투명도 1 - fade)에서 시작해
                ## 원래 모습으로 감 (팬 오른쪽이면 그림이 왼쪽으로 미끄러져 들어옴, 줌인이면 작게 시작). 손떨림·울렁거림·둥둥은 값대로 남음.
                ## 스크롤만은 제자리에서 시작해 간 자리에서 멈춤
                frm = self._apply(Look(), _undo(v), 1.0)
                frm.alpha = 1.0 - min(1.0, max(0.0, v.get("fade", 0.0)))
                sx, sy = _scroll(v)
                end = Look(sx=sx, sy=sy, hand=frm.hand, hspeed=frm.hspeed, boil=frm.boil, bfps=frm.bfps, bsize=frm.bsize, bob=frm.bob, bobsec=frm.bobsec)
                return _toward(frm, end, p)
            if v.get("reset"):
                ## 원래대로: 처음 모습에서 값을 더한 끝 모습으로, 지금 모습에서 서서히 감 (한 번에 튀지 않게)
                return _toward(s, self._apply(Look(), v, 1.0), p)
            return self._apply(s, v, p)

        def _apply(self, s, v, p):
            """시작 모습 s에 값 v를 이징 뒤 진행 p만큼 붙인 모습."""
            z1 = max(0.01, s.zoom + v["zoom"] / 100.0)
            k = 1.0 + (z1 / s.zoom - 1.0) * p
            phi = v["angle"] * p
            cx, cy = self.w / 2.0, self.h / 2.0
            px, py = v["px"] * self.w, v["py"] * self.h
            ## g(x) = p + k·R(φ)(x - p) 를 지금 모습 뒤에 붙임
            rx, ry = _rot(phi, cx + s.tx - px, cy + s.ty - py)
            tx = px - cx + k * rx - v["x"] / 100.0 * self.w * p
            ty = py - cy + k * ry - v["y"] / 100.0 * self.h * p
            ## 스크롤로 옮겨 둔 만큼도 같이 키우고 돌린 뒤, 이번 스크롤을 더함
            sx, sy = _rot(phi, s.sx, s.sy)
            dx, dy = _scroll(v)
            sx = k * sx + dx * p
            sy = k * sy + dy * p
            hand = v["hand"] if v.get("hand") is not None else s.hand
            hs = v["hspeed"] if v.get("hand") is not None else s.hspeed
            if v.get("boil") is not None:
                boil, bfps, bsize = v["boil"], v.get("bfps", 10.0), v.get("bsize", 40.0)
            else:
                boil, bfps, bsize = s.boil, s.bfps, s.bsize
            if v.get("bob") is not None:
                bob, bobsec = v["bob"], v.get("bobsec", 2.0)
            else:
                bob, bobsec = s.bob, s.bobsec
            return Look(s.zoom * k, s.angle + phi, tx, ty, hand, hs, s.alpha, boil, bfps, bsize, bob, bobsec, sx, sy)

        def shake(self, e):
            v = self.v
            a = v["shake"]
            if a <= 0 or e >= 1.0:
                return (0.0, 0.0)
            f = a * math.pow(1.0 - e, max(0.0, v["decay"]))
            w = 2.0 * math.pi * v["count"] * e
            d = int(round(v["sdir"]))
            dx = f * math.sin(w) if d != 2 else 0.0
            dy = f * math.sin(w * 1.37 + 1.0) if d != 1 else 0.0
            return (dx, dy)

        def state(self, st):
            """st초의 (모습, 흔들림 dx, dy, 다시 그릴 때까지 초 또는 None)."""
            if self.done or self.time <= 0 or st >= self.time:
                self.done = True
                lk = self.final
                dx = dy = 0.0
                more = None
            else:
                e = st / self.time
                lk = self.look(e)
                dx, dy = self.shake(e)
                more = 0
            if lk.hand > 0:
                t = st * lk.hspeed
                dx += lk.hand * (0.6 * math.sin(1.3 * t) + 0.4 * math.sin(2.9 * t + 1.7))
                dy += lk.hand * (0.6 * math.sin(1.7 * t + 0.6) + 0.4 * math.sin(3.3 * t + 2.3))
                more = 0
            if lk.bob > 0:
                ## 둥둥: 위아래로 천천히 (한 바퀴마다 시간을 다시 돌려 sin에 큰 수가 안 들어가게)
                sec = max(0.05, lk.bobsec)
                dy -= lk.bob * math.sin((st % sec) / sec * 2.0 * math.pi)
                more = 0
            if lk.boil > 0 and more is None:
                ## 울렁거림만 남았으면 다음 장으로 바뀔 때 다시 그림
                f = max(0.1, lk.bfps)
                more = max(0.0, (math.floor(st * f) + 1.0) / f - st)
            return lk, dx, dy, more

        def __call__(self, trans, st, at):
            lk, dx, dy, more = self.state(st)
            z = lk.zoom
            tx, ty = lk.tx + dx, lk.ty + dy
            trans.transform_anchor = True
            trans.rotate_pad = False
            trans.subpixel = True
            if self.screen:
                if self.v.get("cover", 1.0) >= 0.5:
                    z = cover_zoom(z, lk.angle, tx, ty, self.w, self.h)
                trans.xpos = 0.5
                trans.ypos = 0.5
                trans.xanchor = 0.5
                trans.yanchor = 0.5
                ## 스크롤은 cover가 세지 않고, cover로 더 키운 만큼만 같이 늘림 (보이는 가운데가 그대로)
                f = z / lk.zoom
                trans.xoffset = tx + lk.sx * f
                trans.yoffset = ty + lk.sy * f
            else:
                ## 그림 하나: 모습은 원래 그림 크기(self.w, self.h) 기준. 그림의 자리·기준점·배율·회전
                ## (stage.pos, at left, 게임 안 편집으로 줄이고 기울인 것)은 안쪽 변형에서 읽어서,
                ## 카메라를 그 위에 겹침. 그림 가운데가 갈 화면 자리를 직접 정하고 가운데를 축으로 키우고 돌림
                cx, cy = _inner_center(trans.child, self.w, self.h, lk.tx, lk.ty)
                trans.xpos = _abs(cx + dx + lk.sx)
                trans.ypos = _abs(cy + dy + lk.sy)
                trans.xanchor = 0.5
                trans.yanchor = 0.5
                trans.xoffset = 0
                trans.yoffset = 0
            trans.zoom = z
            trans.rotate = lk.angle if abs(lk.angle) > 1e-6 else None
            trans.alpha = min(1.0, max(0.0, lk.alpha))
            _boil(trans, lk, st)
            return more

    ## ── 울렁거림 셰이더 ──────────────────────────────────────────────────────
    ## 자리마다 노이즈로 정한 방향으로 boil 픽셀만큼 밀어서 그림. 노이즈 무늬는 1초에 bfps번 뚝뚝 바뀜.
    ## 그림 하나면 둘레에 boil만큼 여백을 줘서 테두리도 밖으로 울렁임 (pykaki src/camera.ts boilFilter가 미리보기)

    BOIL_SHADER = "pygaki.cam_boil"

    _glsl = dict(glsl=100) if hasattr(store.renpy.config, "glsl_version") else { }
    store.renpy.register_shader(BOIL_SHADER, **dict(_glsl,
        variables="""
            uniform sampler2D tex0;
            uniform float u_lod_bias;
            uniform vec2 u_model_size;
            uniform float u_cam_boil;
            uniform float u_cam_bsize;
            uniform float u_cam_bframe;
            attribute vec2 a_tex_coord;
            varying vec2 v_tex_coord;
        """,
        fragment_functions="""
            float cb_hash(vec2 p) {
                p = fract(p * vec2(127.913, 311.719));
                p += dot(p, p.yx + 23.17);
                return fract((p.x + p.y) * p.y);
            }
            float cb_noise(vec2 p) {
                vec2 i = floor(p);
                vec2 f = fract(p);
                f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
                return mix(mix(cb_hash(i), cb_hash(i + vec2(1.0, 0.0)), f.x),
                           mix(cb_hash(i + vec2(0.0, 1.0)), cb_hash(i + vec2(1.0, 1.0)), f.x), f.y);
            }
        """,
        vertex_200="""
            v_tex_coord = a_tex_coord;
        """,
        fragment_300="""
            vec2 cb_size = max(u_model_size, vec2(1.0));
            vec2 cb_p = v_tex_coord * cb_size;
            vec2 cb_o = vec2(fract(u_cam_bframe * 0.7548777) * 173.0, fract(u_cam_bframe * 0.5698403) * 151.0);
            float cb_a = cb_noise(cb_p / max(u_cam_bsize, 1.0) + cb_o) * 12.566371;
            vec2 cb_q = (cb_p + vec2(cos(cb_a), sin(cb_a)) * u_cam_boil) / cb_size;
            gl_FragColor = (cb_q == clamp(cb_q, 0.0, 1.0)) ? texture2D(tex0, cb_q, u_lod_bias) : vec4(0.0);
        """))

    def _boil(trans, lk, st):
        if lk.boil <= 0:
            if trans.shader == BOIL_SHADER:
                trans.shader = None
                trans.mesh = None
                trans.mesh_pad = None
            return
        trans.mesh = True
        trans.shader = BOIL_SHADER
        ## 8.4 전 방식의 여백(오른쪽·아래로 밀림)이면 여백을 주지 않음 (테두리는 그림 안에서만 울렁임)
        pad = int(math.ceil(lk.boil)) + 1
        trans.mesh_pad = (pad, pad, pad, pad) if not getattr(store.config, "mesh_pad_compat", False) else None
        trans.u_cam_boil = float(lk.boil)
        trans.u_cam_bsize = float(max(1.0, lk.bsize))
        trans.u_cam_bframe = float(math.floor(st * max(0.1, lk.bfps)) % 1000)

    def _abs(n):
        """픽셀 자리 (렌파이 absolute. 소수를 화면 비율로 읽지 않게)."""
        a = getattr(store, "absolute", None)
        return a(n) if a is not None else int(round(n))

    def _pixels(v, size, default):
        """자리·기준점 값 → 픽셀. 정수·absolute는 픽셀, 소수는 size의 비율, position은 둘을 더함."""
        if v is None:
            v = default
        a = getattr(store, "absolute", None)
        if a is not None and isinstance(v, a):
            return float(v)
        if hasattr(v, "absolute") and hasattr(v, "relative"):
            return float(v.absolute) + float(v.relative) * size
        if isinstance(v, float):
            return v * size
        try:
            return float(v)
        except Exception:
            return default * size

    def _inner_center(child, w, h, tx, ty):
        """안쪽 변형(stage.pos 등)으로 놓인 그림(원래 크기 w×h)에서, 카메라로 옮긴(tx, ty) 그림 가운데가 갈 화면 자리.
        안쪽 변형은 기준점 A를 자리 P에 두고 A를 축으로 배율 Z·회전 R: 점 q → P + R·Z(q - A)."""
        z = xz = yz = 1.0
        ang = 0.0
        c = child
        while isinstance(c, store.Transform):
            try:
                z *= c.zoom if c.zoom is not None else 1.0
                xz *= c.xzoom if c.xzoom is not None else 1.0
                yz *= c.yzoom if c.yzoom is not None else 1.0
                ang += c.rotate or 0.0
            except Exception:
                pass
            c = c.child
        try:
            pl = list(child.get_placement())
        except Exception:
            pl = [ None ] * 7
        ## transform_anchor를 켠 변형의 get_placement는 기준점을 돌린 뒤 상자의 픽셀로 돌려주므로(그리기 전엔 0)
        ## 자리·기준점은 변형에 적은 값을 먼저 씀
        if isinstance(child, store.Transform):
            for i, k in enumerate(("xpos", "ypos", "xanchor", "yanchor", "xoffset", "yoffset")):
                try:
                    mine = getattr(child, k)
                except Exception:
                    mine = None
                if mine is not None:
                    pl[i] = mine
        sw, sh = float(store.config.screen_width), float(store.config.screen_height)
        px = _pixels(pl[0], sw, 0.5) + (pl[4] or 0)
        py = _pixels(pl[1], sh, 1.0) + (pl[5] or 0)
        ax = _pixels(pl[2], w, 0.5)
        ay = _pixels(pl[3], h, 1.0)
        rx, ry = _rot(ang, (w / 2.0 + tx - ax) * z * xz, (h / 2.0 + ty - ay) * z * yz)
        return px + rx, py + ry

    def _raw_size(tag, layer):
        """그림의 원래 크기 (변형 전). 못 재면 화면에 보이는 크기."""
        try:
            attrs = store.renpy.get_attributes(tag, layer) or ()
            d = store.renpy.displayable(" ".join((tag,) + tuple(attrs)))
            rv = store.renpy.render(d, store.config.screen_width, store.config.screen_height, 0, 0)
            w, h = rv.get_size()
            if w > 0 and h > 0:
                return float(w), float(h)
        except Exception:
            pass
        b = store.renpy.get_image_bounds(tag, layer=layer)
        return (b[2], b[3]) if b else (store.config.screen_width, store.config.screen_height)

    def cover_zoom(z, angle, tx, ty, w, h):
        """화면 네 모서리가 그림 밖으로 안 나가는 가장 작은 배율 (가운데를 축으로 키움)."""
        need = z
        for sx in (0.0, w):
            for sy in (0.0, h):
                ux, uy = _rot(-angle, sx - w / 2.0 - tx, sy - h / 2.0 - ty)
                need = max(need, abs(ux) / (w / 2.0), abs(uy) / (h / 2.0))
        return need

    ## ── 원고에 적는 함수 ──────────────────────────────────────────────────────

    def _find(tag, layer):
        """그림 tag에 걸린 카메라 움직임 (없으면 None)."""
        al = store.renpy.get_at_list(tag, layer)
        for t in al or [ ]:
            if isinstance(getattr(t, "function", None), Move):
                return t.function
        return None

    def keep(tag, layer, at_list, name=None):
        """stage가 show 때 부름: 새 at 목록에도 그 그림의 카메라를 이어 붙임 (표정을 바꿔 다시 보여도 남게).
        그림 효과로 건 등장 카메라(enter)는 다른 그림으로 바뀌면(같은 캐릭터의 다른 표정도) 원래대로 돌아감.
        name은 새로 보일 그림 이름 (같은 그림을 다시 보이면 남김)."""
        try:
            if any(isinstance(getattr(t, "function", None), Move) for t in at_list or [ ]):
                return at_list
            old = store.renpy.get_at_list(tag, layer)
            m = _find(tag, layer)
        except Exception:
            return at_list
        if m is None:
            return at_list
        if m.v.get("enter") and not _same_image(tag, layer, name):
            if at_list:
                return at_list
            return [ t for t in old or [ ] if not isinstance(getattr(t, "function", None), Move) ]
        ## at 없이 다시 보이면(show mina happy) 렌파이는 at 목록을 비워 버리므로 예전 목록을 그대로 넘김
        if not at_list:
            return list(old)
        return list(at_list) + [ store.Transform(function=m) ]

    def _same_image(tag, layer, name):
        """새로 보일 그림(name)이 지금 그 tag의 그림과 같은지. 모르면 다른 그림으로 봄."""
        if name is None:
            return False
        try:
            parts = tuple(name) if isinstance(name, (tuple, list)) else tuple(str(name).split())
            now = store.renpy.get_attributes(tag, layer) or ()
        except Exception:
            return False
        return bool(parts) and parts[0] == tag and set(parts[1:]) == set(now)

    def _values(name, values):
        e = MOVES.get(name)
        v = dict(DEFAULTS)
        if e is not None:
            v.update(e["values"])
        for k in values:
            if k not in DEFAULTS:
                raise Exception("cam_fx.move({!r}): {!r}라는 값이 없습니다. 쓸 수 있는 이름: {}".format(
                    name, k, ", ".join(sorted(DEFAULTS))))
        v.update(values)
        return e, v

    def move(name, time=None, tag=None, layer=None, wait="end", **values):
        """카메라 움직임. 원고에서는 $ 줄로 적습니다.
            $ cam_fx.move("zoomin")
            $ cam_fx.move("rotate", 2.0, tag="mina", angle=30)"""
        e, v = _values(name, values)
        if e is None and name != "reset_all":
            if store.config.developer and name not in MISSING:
                MISSING.add(name)
                store.renpy.notify("카메라 움직임 {!r}이 camera 폴더에 없어서 값만으로 움직였어요".format(name))
        t = float(time if time is not None else (e["time"] if e else 1.0))
        if tag:
            tag = str(tag).split()[0]
            lay = store.renpy.default_layer(layer, tag)
            if store.renpy.get_at_list(tag, lay) is None:
                if store.config.developer:
                    store.renpy.notify("카메라: {!r} 그림이 화면에 없어요".format(tag))
                return
            old = _find(tag, lay)
            if old is not None:
                start, w, h = old.final, old.w, old.h
            else:
                start = Look()
                w, h = _raw_size(tag, lay)
            m = Move(start, v, t, w, h, False)
            al = [ x for x in (store.renpy.get_at_list(tag, lay) or [ ]) if not isinstance(getattr(x, "function", None), Move) ]
            ## 지금 보이는 그림을 그대로 다시 보여 주며 카메라만 바꿈
            attrs = store.renpy.get_attributes(tag, lay) or ()
            store.renpy.show((tag,) + tuple(attrs), at_list=al + [ store.Transform(function=m) ], layer=lay)
            ## 카메라 겹이 덧붙으면 렌파이가 그 겹에 계속 거는 셰이더 값을 물려줘서 셰이더가 두 번 걸림 → 끔
            sfx = getattr(store, "screen_fx", None)
            if sfx is not None and hasattr(sfx, "tidy_image"):
                sfx.tidy_image(tag, lay)
        else:
            old = store.cam_fx.screen
            start = old.final if old is not None else Look()
            m = Move(start, v, t, store.config.screen_width, store.config.screen_height, True)
            store.cam_fx.screen = m
            store.renpy.show_layer_at([ store.Transform(function=m) ], layer=layer or "master", camera=True)
        _wait(m, wait)

    def reset(time=1.0, tag=None, layer=None, wait="end"):
        """원래대로 (옮김·배율·회전·손떨림·울렁거림·둥둥 없음)."""
        e = MOVES.get("reset")
        if e is not None:
            return move("reset", time, tag=tag, layer=layer, wait=wait)
        return move("reset_all", time, tag=tag, layer=layer, wait=wait, reset=1.0, hand=0.0, boil=0.0, bob=0.0)

    def _wait(m, wait):
        if wait is False or wait is None:
            return
        if wait is True:
            store.renpy.pause()
            return
        t = m.time if wait == "end" else float(wait)
        if t <= 0:
            return
        store.renpy.pause(t)
        ## 눌러서 건너뛰었거나(건너뛰기 포함) 시간이 다 됐으면 끝난 모습으로
        if wait == "end":
            m.done = True
            store.renpy.restart_interaction()

default cam_fx.screen = None
