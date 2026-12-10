################################################################################
## pygaki — 대사 등장 효과 (텍스트 셰이더)
##
## 이 파일은 고칠 필요가 없습니다.
##
## 렌파이에 들어 있는 효과(dissolve, typewriter, wave...)에 더해, 글자마다
## 움직이는 등장 효과를 등록합니다. 대사 괄호의 effect에 이름을 적습니다.
##
##     e "흩어졌다가 모인다." (cps=30, effect="scatter")
##     e "쾅!" (cps=20, effect="slam")
##
##   scatter     흩어졌다 모이기: 여기저기 돌아간 채 흩어져 있다가 제자리로
##   drop        떨어지기: 위에서 떨어져 살짝 튕김
##   shuffle     무작위 순서: 순서 없이 하나씩 켜짐
##   flash       색 번쩍: 노란색으로 켜졌다가 원래 색으로
##   slam        크게 찍히기: 크게 나타나 줄어들며 쾅, 잠깐 흔들림
##   typecursor  커서 타자기: 하나씩 나오고 다음 글자 자리에 밑줄
##   echo        색 잔상: 파랑, 노랑 복사본이 한 박자 늦게 따라와 겹침
##   glitch      글리치: 가로로 잘려 어긋나고 색이 갈라졌다가 섬
##   blurin      흐렸다 또렷해지기
##   blockglitch 블록 글리치: 네모 칸마다 밀리거나 늘어나거나 색이 바뀌었다가 섬
##               (effect="blockglitch:u__hold=0.3"이면 다 나온 뒤에도 계속 깨짐)
##   liquid      일렁임: 물에 비친 것처럼 계속 출렁임 (한 번에 나와도 보임)
##   vhs         지직거리는 VHS: 주사선, 띠 찢김, 색 어긋남, 색조 바뀜, 노이즈가 계속 (한 번에 나와도 보임)
##   rise        떠오르기: 글자마다 다른 깊이에서 떠올라 제자리로
##   lean        기울며 들어오기: 크게 기운 채 옆에서 들어와 바로 섬
##   stretch     늘어나며 들어오기: 세로로 늘어났다가 원래 비율로 (u__x, u__y로 방향)
##   slidein     미끄러져 멈춤: 한쪽에서 빠르게 들어와 살짝 지나쳤다가 돌아와 멈춤
##               (u__dir 방향 도: 0 오른쪽, 90 위, 180 왼쪽, 270 아래. u__stagger=0이면 줄 통째로)
##   shake       살짝 흔들림: 다 나온 뒤에도 글자마다 조금씩 떨림. 다른 효과와 겹쳐 씀 (effect="slidein|shake")
##   glyphbox    글자마다 상자: 글자 뒤에 상자가 먼저 튀어나오고 글자가 찍힘 (띄어쓰기에도 상자)
##   stamp       도장: 크게, 기운 채 찍히며 줄어들고 잉크 결이 남음 (u__color 잉크 색, u__grain 결)
##   squash      찌그러졌다 튕김: 납작하게 눌렸다가 고무처럼 튕기며 원래 모양 (u__amount, u__bounce)
##   extrude     입체 글자: 비스듬히 여러 겹 깔아 두께, 나올 때 두께가 자람 (u__depth, u__angle, u__shade)
##
## 효과 두 개를 겹치려면 | 로 잇습니다: effect="slidein|shake"
##
## 값은 콜론으로 바꿀 수 있습니다. (렌파이 텍스트 셰이더 문법)
##     effect="scatter:u__distance=200"      더 멀리서 모임
##     effect="flash:u__color=#ff4081"        번쩍이는 색
##
## 글의 일부에만 걸려면 텍스트 태그로 씁니다. (줄에 effect가 없으면 나머지는 한 글자씩 나옵니다)
##     e "앞 글 {shader=shake}흔들리는 글{/shader} 뒤 글"
##   echo처럼 외곽선 겹을 쓰는 효과는 줄 전체(effect=)에만 됩니다.
##
## 글자가 하나씩 나올 때 움직입니다. 텍스트 속도가 "즉시"면 cps를 적으세요.
## cps=0이면 글이 한 번에 다 나오고, 효과는 모든 글자에 같이 걸립니다 (빠르기는 효과의 걸리는 시간으로).
##     e "한꺼번에 날아온다!" (cps=0, effect="slidein:u__dir=90")
##
## 셰이더 코드는 같은 폴더의 text_effects.glsl에 있습니다. 이 파일은 그것을 읽어 등록만 합니다.
## PyKaki의 미리보기도 같은 파일로 그려서, 새 효과는 text_effects.glsl에 한 번만 쓰면 됩니다.
## 적는 법은 text_effects.glsl 맨 위에 있습니다.
##
## 효과 폴더: ui_kit/effects/ 폴더에.glsl 파일을 넣으면 그 안의 효과도 같이 등록합니다.
## 효과 하나에 파일 하나. 파일을 넣거나 빼면 그 효과가 생기거나 없어집니다(게임을 껐다 켜기).
## 적는 법과 샘플은 ui_kit/effects/README.md에 있습니다. 파일을 읽다가 틀린 곳을 만나면
## 그 파일만 건너뛰고 say_style.TFX_ERRORS에 이유를 적습니다(개발 모드에서는 화면에도 알림).
################################################################################

init -10 python in say_style:

    ## 셰이더 파일. ui_kit을 다른 폴더에 넣었으면 이름으로 찾습니다
    TFX_FILE = "ui_kit/engine/text_effects.glsl"

    def _tfx_find():
        if store.renpy.loadable(TFX_FILE):
            return TFX_FILE
        for fn in store.renpy.list_files():
            if fn.endswith("/text_effects.glsl"):
                return fn
        raise Exception("[say_style] text_effects.glsl을 찾지 못했습니다. ui_kit/engine 폴더에 같이 넣어 주세요.")

    def tfx_parse(text, parts=None):
        """text_effects.glsl → 효과 목록. PyKaki src/fx/textShaders.ts의 parseShaders와 같은 규칙입니다.
        parts를 주면 거기 든 조각(@part)을 @use로 쓸 수 있고, 이 글의 조각도 거기에 더합니다.
        목록에는 글자 효과(kind "effect")와 그림 전환(kind "transition")이 같이 들어 있습니다."""
        if parts is None:
            parts = { }
        effects = [ ]
        cur = None
        eff = None
        for raw in text.splitlines():
            s = raw.strip()
            ## 맨 앞에서 시작하는 // 줄은 설명이라 뺍니다 (코드는 들여 씀)
            if raw.startswith("//"):
                continue
            if not s.startswith("@"):
                if cur is not None:
                    cur.append(raw)
                continue
            word, _, rest = s[1:].partition(" ")
            rest = rest.strip()
            if word == "part":
                cur = parts[rest] = [ ]
                eff = None
            elif word == "effect" or word == "transition":
                name, _, label = rest.partition(" ")
                eff = { "kind": word, "name": name, "label": label.strip(), "cps": False, "slow": None, "slowtime": None, "redraw": None,
                        "outlines": [ ], "uniforms": [ ], "params": [ ], "time": 1.0, "code": [ ] }
                effects.append(eff)
                cur = None
            elif eff is None:
                raise Exception("[say_style] text_effects.glsl: @effect 밖의 줄 " + s)
            elif word == "use":
                if cur is None or rest not in parts:
                    raise Exception("[say_style] text_effects.glsl: " + s)
                cur.extend(parts[rest])
            elif word == "cps":
                eff["cps"] = True
            elif word == "slow":
                eff["slow"] = rest
            elif word == "slowtime":
                eff["slowtime"] = rest
            elif word == "redraw":
                eff["redraw"] = rest
            elif word == "outline":
                size, color, x, y = rest.split()
                eff["outlines"].append((int(size), color, int(x), int(y)))
            elif word == "set":
                k, _, v = rest.partition(" ")
                v = v.strip()
                try:
                    v = float(v)
                except ValueError:
                    pass
                eff["uniforms"].append((k, v))
            elif word == "param":
                ## @param u__이름 최소 최대 한글 이름  (효과 관리, 편집기의 막대)
                w = rest.split(None, 3)
                if len(w) < 3:
                    raise Exception("[say_style] text_effects.glsl: " + s)
                eff["params"].append((w[0], float(w[1]), float(w[2]), w[3].strip() if len(w) > 3 else w[0]))
            elif word == "time":
                eff["time"] = float(rest)
            elif word == "variables" or word == "fragment" or word.startswith("vertex_") or word.startswith("fragment_"):
                cur = [ ]
                eff["code"].append((word, cur))
            else:
                raise Exception("[say_style] text_effects.glsl: 모르는 표시 " + s)
        for e in effects:
            e["code"] = [ (k, _tfx_rand("\n".join(v) + "\n")) for k, v in e["code"] ]
        return effects

    ## RAND(1.0) → 글자마다 다른 값(0~1). 글자 번호로 정해져서 볼 때마다 같다
    def _tfx_rand(code):
        import re
        return re.sub(r"RAND\(([^()]*)\)", r"fract(sin(a_text_index * 12.9898 + \1) * 43758.5453)", code)

    ## @slow 식: "u__duration", "u__spread + u__fade", "u__duration + u__lag * 2"
    def _tfx_eval(expr, kw):
        total = 0.0
        for term in expr.split("+"):
            v = 1.0
            for f in term.split("*"):
                f = f.strip()
                v *= float(kw[f]) if f in kw else float(f)
            total += v
        return total

    ## slowtime: @slowtime 식, 초로 더 기다림 (렌파이 extra_slow_time)
    def _tfx_adjuster(slow, redraw, slowtime=None):
        if not slow and not slowtime and (not redraw or redraw == "always"):
            return None
        def adjust(ts, **kw):
            if slow:
                ts.extra_slow_duration = _tfx_eval(slow, kw)
            if slowtime:
                ts.extra_slow_time = _tfx_eval(slowtime, kw)
            if redraw and redraw != "always" and float(kw.get(redraw, 0.0)) > 0.0:
                ts.redraw = 0.0
        return adjust

    ## 효과마다 글자 뒤에 깔 외곽선 겹. 대사에 외곽선을 따로 적지 않았을 때 say_style이 넣습니다
    TFX_OUTLINES = { }

    ## 등록한 효과 목록 (편집기 대사 탭의 효과 버튼이 씀)
    TFX_EFFECTS = [ ]

    ## 효과 폴더에서 읽은 그림 전환 (image_effects.rpy가 등록)
    TFX_TRANSITIONS = [ ]

    ## 효과 폴더의 파일을 읽다가 만난 문제: (파일, 이유)
    TFX_ERRORS = [ ]

    def _tfx_folder(main):
        """효과 폴더(text_effects.glsl이 있는 engine 폴더 옆의 effects)의 .glsl 파일들."""
        base = main.rsplit("/", 2)[0] + "/effects/" if main.count("/") >= 2 else "effects/"
        return sorted(fn for fn in store.renpy.list_files() if fn.startswith(base) and fn.endswith(".glsl"))

    ## ── 끈 효과  ──
    ## ui_kit/effects/effects_off.txt에 이름을 적은 효과는 "고르는 목록"에서만 빠집니다.
    ## 셰이더는 그대로 등록하므로, 이미 그 효과를 쓴 대사와 원고는 전과 똑같이 돕니다.
    ## 한 줄에 이름 하나, #으로 시작하는 줄은 설명, 파일이 없으면 다 켠 것입니다.
    ## 글자 효과(기본 효과, 렌파이 효과 포함)와 그림 효과 이름을 같이 적습니다.
    TFX_OFF_FILE = "effects_off.txt"
    TFX_OFF = set()

    def _tfx_read_off(main):
        TFX_OFF.clear()
        fn = (main.rsplit("/", 2)[0] + "/effects/" if main.count("/") >= 2 else "effects/") + TFX_OFF_FILE
        if not store.renpy.loadable(fn):
            return
        try:
            with store.renpy.open_file(fn, encoding="utf-8") as f:
                text = f.read()
        except Exception as ex:
            TFX_ERRORS.append((fn, "읽지 못했습니다: " + str(ex)))
            return
        for row in text.replace("﻿", "").splitlines():
            row = row.split("#", 1)[0].strip()
            if row:
                TFX_OFF.add(row)

    def tfx_off(effect):
        """끈 효과인지. "maskup", "maskup:u__duration=8" 모두 이름만 봅니다."""
        if not effect or not isinstance(effect, str):
            return False
        return effect.split("|")[0].split(":")[0].strip() in TFX_OFF

    def tfx_listed(pairs, keep=None):
        """[(이름, 표시), ...]에서 끈 효과를 뺀 목록. keep(지금 쓰는 효과)은 꺼져 있어도 남깁니다."""
        return [ (n, l) for n, l in pairs if n == keep or not tfx_off(n) ]

    def _tfx_name_ok(name):
        import re
        return re.match(r"^[a-z][a-z0-9_]*$", name) is not None

    ## 렌파이 8.6 이후에 필요한 문법 버전 (screen_fx.register_shader와 같음). 효과 코드는 예전 문법(GLSL ES 1.00)으로 씁니다
    _TFX_GLSL = { "glsl": 100 } if hasattr(store.renpy.config, "glsl_version") else { }

    ## 렌파이 8.6의 글자 효과 값 u_text_time(글이 보인 뒤 초). 8.5 이하에는 없어서 u_time(게임 시계)으로 바꿔 등록합니다
    def _tfx_text_time(code):
        if store.ui_kit.RENPY_86 or "u_text_time" not in code:
            return code
        import re
        code = re.sub(r"\bu_text_time\b", "u_time", code)
        out = [ ]
        for l in code.split("\n"):
            if l.strip() == "uniform float u_time;" and any(o.strip() == l.strip() for o in out):
                continue
            out.append(l)
        return "\n".join(out)

    def _tfx_register():
        main = _tfx_find()
        parts = { }
        with store.renpy.open_file(main, encoding="utf-8") as f:
            effects = [ e for e in tfx_parse(f.read(), parts) if e["kind"] == "effect" ]
        have = set(e["name"] for e in effects)
        del TFX_ERRORS[:]
        del TFX_TRANSITIONS[:]
        for fn in _tfx_folder(main):
            try:
                with store.renpy.open_file(fn, encoding="utf-8") as f:
                    more = tfx_parse(f.read(), dict(parts))
                for e in more:
                    if not _tfx_name_ok(e["name"]):
                        raise Exception("이름은 영어 소문자, 숫자, _만 씁니다: " + e["name"])
                    if e["name"] in have:
                        raise Exception("이미 있는 이름입니다: " + e["name"])
                    if not e["code"]:
                        raise Exception("셰이더 코드가 없습니다: " + e["name"])
                for e in more:
                    have.add(e["name"])
                    e["file"] = fn
                    (effects if e["kind"] == "effect" else TFX_TRANSITIONS).append(e)
            except Exception as ex:
                TFX_ERRORS.append((fn, str(ex)))
        _tfx_read_off(main)
        TFX_EFFECTS[:] = effects
        for e in effects:
            kw = dict((k, _tfx_text_time(v)) for k, v in e["code"])
            kw.update(e["uniforms"])
            if e["redraw"] == "always":
                kw["redraw"] = 0.0
            kw.update(_TFX_GLSL)
            store.renpy.register_textshader(e["name"], include_default=False,
                adjust_function=_tfx_adjuster(e["slow"], e["redraw"], e["slowtime"]), **kw)
            if e["outlines"]:
                TFX_OUTLINES[e["name"]] = e["outlines"]
            _tfx_register_once(e, have)

    ## ── 한 번에 (cps=0) ──
    ## 대사 괄호에 cps=0이면 글이 한 번에 다 나옵니다. 렌파이는 이때 "글자 하나 시간"(u_text_slow_duration)을 0으로 줘서
    ## 글자가 하나씩 나올 때 움직이는 효과가 바로 끝 모습이 됩니다. 그래서 그런 효과마다 "한 번에" 판을 하나 더 등록해 두고,
    ## cps=0인 줄은 그 판으로 바꿉니다(say_style.rpy). 그 판은 글자 하나 시간을 ONCE_CPS(1초에 몇 글자)로 셈해서
    ## 모든 글자가 같이 효과대로 움직입니다. 효과의 걸리는 시간(u__duration)으로 빠르기를 정합니다.
    ## 대본 편집기 미리보기도 같은 규칙입니다 (pykaki src/fx/textShaders.ts onceName).
    ONCE_CPS = 30.0
    ONCE_SUFFIX = "_atonce"

    ## 효과 이름 → 한 번에 판 이름
    TFX_ONCE = { }

    def _tfx_once_code(code):
        import re
        out = [ ]
        for k, v in code:
            if k == "variables":
                v = "\n".join(l for l in v.split("\n") if l.strip() != "uniform float u_text_slow_duration;")
                v = v.rstrip("\n") + "\n    uniform float u__oncecps;\n"
            else:
                v = re.sub(r"\bu_text_slow_duration\b", "(1.0 / max(u__oncecps, 0.001))", v)
            out.append((k, v))
        return out

    def _tfx_once_adjuster(slow, redraw, slowtime):
        def adjust(ts, **kw):
            cps = max(float(kw.get("u__oncecps", ONCE_CPS)), 0.001)
            t = _tfx_eval(slow, kw) / cps if slow else 0.0
            if slowtime:
                t += _tfx_eval(slowtime, kw)
            ts.extra_slow_time = t
            if redraw and redraw != "always" and float(kw.get(redraw, 0.0)) > 0.0:
                ts.redraw = 0.0
        return adjust

    def _tfx_register_once(e, have):
        """글자 하나 시간을 쓰는 효과(@cps)에 한 번에 판을 등록합니다."""
        if not e["cps"] or not any("u_text_slow_duration" in v for k, v in e["code"] if k != "variables"):
            return
        name = e["name"] + ONCE_SUFFIX
        if name in have or name in store.renpy.config.textshaders:
            return
        kw = dict((k, _tfx_text_time(v)) for k, v in _tfx_once_code(e["code"]))
        kw.update(e["uniforms"])
        kw["u__oncecps"] = ONCE_CPS
        if e["redraw"] == "always":
            kw["redraw"] = 0.0
        kw.update(_TFX_GLSL)
        store.renpy.register_textshader(name, include_default=False,
            adjust_function=_tfx_once_adjuster(e["slow"], e["redraw"], e["slowtime"]), **kw)
        TFX_ONCE[e["name"]] = name
        if e["outlines"]:
            TFX_OUTLINES[name] = e["outlines"]

    def tfx_at_once(ts):
        """cps=0인 줄의 효과 값을 한 번에 판으로: "slidein:u__dir=90|shake" → "slidein_atonce:u__dir=90|shake".
        한 번에 판이 없는 효과(계속 움직이는 효과, 렌파이 효과)는 그대로 둡니다."""
        if not isinstance(ts, str):
            return ts
        out = [ ]
        for one in ts.split("|"):
            name, sep, rest = one.partition(":")
            n = name.strip()
            out.append(TFX_ONCE[n] + sep + rest if n in TFX_ONCE else one)
        return "|".join(out)

    _tfx_register()

    ## 지운 효과 (4.9, 효과 폴더의 drip). 예전 원고의 effect="melt", "led:u__cell=6" 같은 줄이 오류 없이 돌게
    ## 한 글자씩 나오기(렌파이 typewriter와 같음)로 등록합니다. 예전 값 이름도 받기만 합니다
    REMOVED_EFFECTS = {
        "melt": (("u__duration", 14.0), ("u__length", 28.0), ("u__width", 3.0), ("u__hold", 0.0)),
        "mosh": (("u__duration", 14.0), ("u__block", 16.0), ("u__length", 24.0), ("u__rate", 5.0), ("u__hold", 0.0)),
        "flipin": (("u__duration", 6.0), ("u__axis", 0.0)),
        "led": (("u__duration", 2.0), ("u__cell", 5.0), ("u__dot", 0.8), ("u__off", 0.35), ("u__offcolor", "#3a1408"), ("u__glow", 1.3)),
        "split": (("u__duration", 6.0), ("u__distance", 24.0), ("u__gap", 0.0)),
        ## pygaki 플러그인에서 지움
        "spin": (("u__duration", 8.0), ("u__angle", -90.0)),
        "glow": (("u__duration", 10.0), ("u__radius", 8.0), ("u__strength", 1.6), ("u__color", "#ffffff")),
        "wipe": (("u__duration", 8.0), ("u__span", 40.0)),
        "inkfill": (("u__duration", 6.0), ("u__mode", 1.0), ("u__line", 2.0)),
        "punch": (("u__duration", 5.0), ("u__zoom", 1.3), ("u__trail", 0.6)),
        "popin": (("u__duration", 6.0), ("u__overshoot", 0.35), ("u__from", 0.0)),
        ## 효과 폴더 샘플에서 뺌 (과 같은 판)
        "drip": (("u__fade", 3.0), ("u__melt", 40.0), ("u__length", 1.0), ("u__width", 8.0), ("u__keep", 0.35), ("u__color", "#c00018"), ("u__tint", 0.0), ("u__flow", 0.0)),
        }

    def _tfx_register_removed():
        have = set(e["name"] for e in TFX_EFFECTS)
        for name, values in REMOVED_EFFECTS.items():
            if name in have:
                continue
            decl = "".join("uniform %s %s;\n" % ("vec4" if isinstance(v, str) else "float", k) for k, v in values)
            kw = dict(values)
            kw.update(_TFX_GLSL)
            store.renpy.register_textshader(name, include_default=False,
                variables=decl + "uniform float u_text_slow_time;\nattribute float a_text_min_time;\nvarying float v__min_time;\n",
                vertex_200="v__min_time = a_text_min_time;\n",
                fragment_350="gl_FragColor = gl_FragColor * (v__min_time <= u_text_slow_time ? 1.0 : 0.0);\n",
                **kw)

    _tfx_register_removed()

    ## 없는 글자 효과 (효과 파일을 지운 것, 5.7과 같은 판): 대사 괄호 effect=, {shader=…} 태그, Text(textshader=)
    ## 어디서든 멈추지 않고 한 글자씩 나오기(typewriter)로. 렌파이의 이름 풀이(renpy.text.shader.parse_textshader)를
    ## 감싸서 모르는 이름만 바꿉니다. 개발 모드에서는 이름마다 한 번 알림
    TFX_MISSING = set()

    ## 렌파이 8.6에 더해진 jitter 값 (u__ 앞붙이 있게도 없게도 씀)
    _JITTER_86 = ("u__duration", "u__individual", "_duration", "_individual")

    def _tfx_safe_parse():
        import renpy.text.shader as _ts
        orig = getattr(_ts, "_pygaki_orig_parse", None) or _ts.parse_textshader
        _ts._pygaki_orig_parse = orig

        def parse(o):
            if isinstance(o, str) and "|" not in o:
                name = o.partition(":")[0].strip()
                ## 렌파이 8.6의 jitter 값(흔드는 시간, 글자마다 따로)은 8.5 이하에서 "Unknown uniform"으로 멈춰서 뺍니다
                if name == "jitter" and not store.ui_kit.RENPY_86 and ":" in o:
                    keep = [ a for a in o.split(":")[1:] if a.partition("=")[0].strip() not in _JITTER_86 ]
                    o = ":".join([ name ] + keep)
                if name and name not in store.renpy.config.textshaders and "typewriter" in store.renpy.config.textshaders:
                    if store.config.developer and name not in TFX_MISSING:
                        TFX_MISSING.add(name)
                        try:
                            store.renpy.notify("글자 효과 {!r}가 효과 폴더에 없어서 한 글자씩 나오기로 했어요".format(name))
                        except Exception:
                            pass
                    return orig("typewriter")
            return orig(o)

        _ts.parse_textshader = parse

    _tfx_safe_parse()

    ## 장평 {hscale=}의 세로 늘이기 (say_style.rpy _hscale_tag): 글자 꼭짓점을 그 글자의 기준선(a_text_center.y)에서 u__h배.
    ## 효과 목록에는 안 나오고, 태그가 줄의 효과와 "pygaki_hscale:u__h=…|효과"로 합쳐 씁니다
    store.renpy.register_textshader("pygaki_hscale", include_default=False,
        variables="uniform float u__h;\nattribute vec2 a_text_center;\n",
        vertex_15="gl_Position.y = a_text_center.y + (gl_Position.y - a_text_center.y) * u__h;\n",
        u__h=1.0, **_TFX_GLSL)

    ## 색 잔상의 복사본 (외곽선 굵기 0, 색, 가로, 세로). 예전 이름이라 남겨 둡니다
    ECHO_OUTLINES = TFX_OUTLINES.get("echo", [ ])

    ## 효과 폴더의 파일에 틀린 곳이 있으면 개발 모드에서 한 번 알립니다
    def _tfx_report():
        if TFX_ERRORS and store.config.developer:
            store.renpy.notify("효과 폴더: " + " / ".join("%s (%s)" % (fn.rsplit("/", 1)[-1], why) for fn, why in TFX_ERRORS)[:300])

    store.config.start_callbacks.append(_tfx_report)
