################################################################################
## pygaki — 개체 앞뒤 (대사·선택지·그림을 한 줄 차례로)
##
## 이 파일은 고칠 필요가 없습니다.
##
## 렌파이는 대사와 선택지를 늘 그림보다 앞(screens 층)에 그립니다. 대사나 선택지 괄호에
## layer_z를 적으면 그 화면을 그림과 같은 층(master)에 그 zorder로 그려서, 그림과 앞뒤를 바꿀 수 있습니다.
## 수는 그림의 zorder(show … zorder 3)와 같은 줄에서 셉니다. 클수록 앞.
##
##     e "뒤에 숨은 말." (layer_z=2)                          # zorder 3인 그림 뒤로
##     e "이름이 글 위에." (order=("media", "what", "name"))  # 대사 안의 앞뒤 (뒤 → 앞)
##     menu:
##         "가" (layer_z=5, z=2):    # 선택지 묶음의 앞뒤(모든 선택지에 같은 값), 선택지끼리 앞뒤(클수록 앞)
##
## order에 쓰는 이름: "name"(이름 칸), "what"(대사 글), "media"(그림 상자 box="media"의 그림).
## 안 적으면 렌파이 그대로: 이름 → 그림 → 대사 글 (뒤 → 앞).
## 글을 그림에 묶은 줄(media_link)은 그림과 글이 한 장이라 이름은 그 앞이나 뒤에만 옵니다.
################################################################################

init -10 python in layer_order:

    import store
    import functools

    SAY_PARTS = ("name", "media", "what")
    DEFAULT_ORDER = ("name", "media", "what")

    class _State(store.NoRollback):
        def __init__(self):
            self.say_z = None       # 지금 대사의 layer_z (None이면 렌파이 기본 층)
            self.say_order = None   # 지금 대사의 order (뒤 → 앞), None이면 기본

    state = _State()

    def clean_order(v):
        """order 값 → ("name", "media", "what")의 차례 (빠진 것은 기본 차례로 채움). 기본과 같거나 못 읽으면 None"""
        if v is None:
            return None
        if isinstance(v, str):
            v = [ i.strip() for i in v.split(",") ]
        try:
            seq = [ str(i) for i in v ]
        except Exception:
            raise Exception("[layer_order] order는 (\"name\", \"media\", \"what\") 같은 차례입니다: {!r}".format(v))
        out = [ ]
        for i in seq:
            if i not in SAY_PARTS:
                raise Exception("[layer_order] order에 모르는 이름 {!r}. name, media, what 중에서 씁니다.".format(i))
            if i not in out:
                out.append(i)
        for i in DEFAULT_ORDER:
            if i not in out:
                ## 빠진 것은 기본 차례에서 앞에 오는 것 바로 뒤에
                j = DEFAULT_ORDER.index(i)
                pos = 0
                for k in DEFAULT_ORDER[:j]:
                    if k in out:
                        pos = out.index(k) + 1
                out.insert(pos, i)
        t = tuple(out)
        return None if t == DEFAULT_ORDER else t

    def clean_z(v, name="layer_z"):
        if v is None:
            return None
        try:
            return int(v)
        except Exception:
            raise Exception("[layer_order] {}는 정수입니다: {!r}".format(name, v))

    ## ── 대사·선택지 화면을 그림 층에 ──

    def _choice_z(items):
        cm = getattr(store, "cmenu", None)
        if cm is not None and hasattr(cm, "layer_z_of"):
            return cm.layer_z_of(items)
        z = None
        for i in items or ( ):
            v = (getattr(i, "kwargs", None) or { }).get("layer_z")
            if v is not None:
                v = clean_z(v)
                z = v if z is None else max(z, v)
        return z

    def _plain_layers(kind):
        """대사·선택지 화면이 원래 뜨는 층들 (렌파이 기본 screens, config.say_layer·choice_layer, screen_fx가 나눈 층)"""
        c = store.config
        rv = [ None, "screens", getattr(c, kind + "_layer", None) ]
        sfx = getattr(store, "screen_fx", None)
        if sfx is not None:
            rv.append(getattr(sfx, "SAY_LAYER" if kind == "say" else "CHOICE_LAYER", None))
        return rv

    def _install_show_screen():
        import renpy
        S = renpy.display.screen
        orig = S.show_screen
        if getattr(orig, "_ui_kit_layer", False):
            return

        @functools.wraps(orig)
        def show_screen(_screen_name, *args, **kwargs):
            try:
                tag = kwargs.get("_tag") or _screen_name
                z = None
                kind = None
                if _screen_name == "say" and tag == "say":
                    z = state.say_z
                    kind = "say"
                elif _screen_name == "choice":
                    z = _choice_z(kwargs.get("items"))
                    kind = "choice"
                if z is not None and kwargs.get("_layer") in _plain_layers(kind):
                    kwargs["_layer"] = "master"
                    kwargs["_zorder"] = z
            except Exception:
                pass
            return orig(_screen_name, *args, **kwargs)

        show_screen._ui_kit_layer = True
        S.show_screen = show_screen
        if getattr(renpy.exports, "show_screen", None) is orig:
            renpy.exports.show_screen = show_screen

        ## 그림 층으로 옮긴 대사·선택지도 찾히게: 원래 층에 없으면 master에서도 찾음
        ## (렌파이는 대사 글을 원래 층에서 찾고, 편집기·get_displayable도 화면의 원래 층을 봄)
        gorig = S.get_screen

        @functools.wraps(gorig)
        def get_screen(name, layer=None, tag_only=False):
            ## 상자 끝까지 남기는 대사(retain=True)는 "say"가 아니라 "_retain_번호" 태그로 뜸:
            ## 그 줄을 보여 주는 동안은 그 화면을 "say"로 찾음 (안 그러면 이름으로 찾아 앞서 남긴 줄이 걸림, say_style.keep_tag)
            ## 남긴 화면도 이름은 "say"라서, 태그로 먼저 찾고 이름으로 찾을 때는 남긴 화면을 빼야 함 (그림 층으로 옮긴 대사가 남긴 화면에 걸려 멈췄음)
            if name == "say" and not tag_only:
                kt = _keep_tag()
                rv = gorig(name, layer, True)
                if rv is None and layer != "master":
                    rv = gorig(name, "master", True)
                if rv is None and kt is not None:
                    rv = gorig(kt, layer if layer is not None else store.config.say_layer, True)
                if rv is None:
                    for l in (layer, "master"):
                        r = gorig(name, l, False)
                        if r is not None and not str(getattr(r, "tag", "")).startswith("_retain_"):
                            return r
                return rv
            rv = gorig(name, layer, tag_only)
            if rv is None and layer != "master" and _movable_name(name):
                rv = gorig(name, "master", tag_only)
            return rv

        get_screen._ui_kit_layer = True
        S.get_screen = get_screen
        if getattr(renpy.exports, "get_screen", None) is gorig:
            renpy.exports.get_screen = get_screen

    def _keep_tag():
        ss = getattr(store, "say_style", None)
        return getattr(getattr(ss, "state", None), "keep_tag", None)

    def _movable_name(name):
        if isinstance(name, str):
            return name in ("say", "choice")
        try:
            return any(n in ("say", "choice") for n in name)
        except Exception:
            return False

    _install_show_screen()

    ## ── 대사 안의 앞뒤 (이름·그림·글) ──
    ## 렌파이는 say 화면의 window 안에 이름 칸(namebox)과 대사 글(what)을 차례대로 그립니다.
    ## window를 다 그린 판에서 둘이 같이 들어 있는 판을 찾아 그리는 차례(children)를 바꿉니다.
    ## 그림 상자의 그림은 대사 글 판 안에 있어서, 글과 그림 사이에 이름이 와야 하면 text_box.rpy가
    ## 앞쪽 것을 따로 그려 FRONT에 둡니다. 판이 어느 개체 것인지는 렌파이 Render.render_of로 압니다.

    def split_media():
        """그림 상자를 그릴 때: 그림과 글을 나눠 그려야 하면 ("media"나 "what" 중 앞에 올 것). 아니면 None.
        글이 그림 앞이면 "what", 그림이 글 앞이면 "media". 이름이 둘 사이에 오면 앞쪽을 따로"""
        o = state.say_order
        if o is None:
            return None
        i_n, i_m, i_w = o.index("name"), o.index("media"), o.index("what")
        if min(i_m, i_w) < i_n < max(i_m, i_w):
            return "what" if i_w > i_m else "media"
        return None

    def media_front():
        """그림 상자 안에서 그림이 글 앞인지"""
        o = state.say_order
        return o is not None and o.index("media") > o.index("what")

    ## 그림 상자에서 앞쪽을 따로 그린 판: id(대사 글 Text) → Render (text_box.rpy가 둠)
    import builtins as _bi
    FRONT = _bi.dict()

    def _of(r, d):
        try:
            return d in r.render_of
        except Exception:
            return False

    def _find_parent(r, ds, depth=0):
        """ds의 개체들을 그린 판이 모두 바로 아래에 있는 판"""
        try:
            kids = r.children
        except Exception:
            return None
        n = 0
        for d in ds:
            if any(_of(c[0], d) for c in kids):
                n += 1
        if n == len(ds):
            return r
        if depth >= 6:
            return None
        for c in kids:
            p = _find_parent(c[0], ds, depth + 1)
            if p is not None:
                return p
        return None

    def reorder_window(rv):
        """say 화면 window 판 rv의 이름·글 차례를 state.say_order대로"""
        o = state.say_order
        try:
            name_d = store.renpy.get_displayable("say", "namebox")
            what_d = store.renpy.get_displayable("say", "what")
        except Exception:
            return rv
        if o is None or name_d is None or what_d is None:
            return rv
        p = _find_parent(rv, (name_d, what_d))
        if p is None:
            return rv
        kids = list(p.children)
        ni = wi = None
        for i, c in enumerate(kids):
            if ni is None and _of(c[0], name_d):
                ni = i
            elif wi is None and _of(c[0], what_d):
                wi = i
        if ni is None or wi is None:
            return rv
        name_c = kids[ni]
        what_c = kids[wi]
        front_r = FRONT.get(id(what_d))
        if front_r is not None and any(c[0] is front_r for c in kids):
            ## 이미 차례를 바꾼 판 (렌파이가 같은 판을 다시 씀)
            return rv
        if front_r is not None:
            ## 그림 상자를 둘로 나눠 그렸으면 이름은 둘 사이.
            ## blit으로 붙여야 렌파이가 이 판을 살아 있는 판으로 봄 (목록에만 넣으면 치워져서 안 보였음)
            p.blit(front_r, (what_c[1], what_c[2]), False, False)
            front_c = p.children[-1]
            kids = list(p.children[:-1])
            seq = [ what_c, name_c, front_c ]
        else:
            ## 그림+글을 한 덩어리로 보고 이름이 그 앞인지 뒤인지. 나눠 그리지 않았으면 이름은 둘 사이가 아니거나
            ## 글을 그림에 묶은 것(그림은 글을 따라감)이라 글 기준으로 봄
            name_front = o.index("name") > o.index("what")
            seq = [ what_c, name_c ] if name_front else [ name_c, what_c ]
        first = min(ni, wi)
        rest = [ c for i, c in enumerate(kids) if i not in (ni, wi) ]
        p.children[:] = rest[:first] + seq + rest[first:]
        return rv

    def _install_say_render():
        import renpy
        W = renpy.display.layout.Window
        if getattr(W.render, "_ui_kit_order", False):
            return
        worig = W.render

        @functools.wraps(worig)
        def wrender(self, width, height, st, at):
            rv = worig(self, width, height, st, at)
            if state.say_order is None:
                return rv
            try:
                is_win = store.renpy.get_displayable("say", "window") is self
            except Exception:
                is_win = False
            return reorder_window(rv) if is_win else rv

        wrender._ui_kit_order = True
        W.render = wrender

    _install_say_render()
