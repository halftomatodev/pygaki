################################################################################
## pygaki — 편집기: PyKaki 원고 지켜보기
##
## 개발 모드에서 게임을 켜 두면, PyKaki가 내보낸 원고(script_flow.rpy)가 바뀔 때
## 다시 불러오고, PyKaki가 적어 둔 줄(pykaki_goto.json)로 옮겨 갑니다.
## 화면 원고(pykaki_screens.rpy)만 바뀌어도 다시 불러옵니다(2.0). 지금 언어의 번역 파일(game/tl)이 바뀌어도(2026-12).
## 파일 형식은 pygaki 저장소의 docs/LINK.md 7장에 있습니다. 배포판에는 들어가지 않습니다.
##
## 예전의 실시간 미리보기([렌파이에서 보기], pykaki_preview.json)는 없앴습니다.
## 예전 프로젝트에 남은 그 파일은 읽지 않고, 배포판에서만 뺍니다.
################################################################################

init offset = 1

init -8 python in ui_editor:

    import os
    import json
    import time

    ## 예전 실시간 미리보기 파일. 이제 읽지 않고, 배포판에서 빼려고 이름만 둡니다.
    PREVIEW_FILE = "pykaki_preview.json"

    ## ── PyKaki가 내보낸 원고가 바뀌면 다시 불러오기  ──
    ## 게임을 켠 채 PyKaki에서 Ctrl+E로 내보내면 game 폴더의 원고가 바뀝니다.
    ## 렌파이는 저절로 다시 읽지 않아서, 바뀐 것(새로 생긴 것 포함)을 보면 Shift+R처럼 다시 불러옵니다.
    ## 편집기에 저장 안 한 값이 있으면 그 값이 사라지지 않게 다시 불러오지 않고 알리기만 합니다.

    PK_SCRIPT = "script_flow.rpy"
    PK_MARK = ("pygaki가 만든 파일이에요", "PyKaki가 만든 파일이에요")    # 새 문구, 예전 문구

    class _ScriptWatch(store.NoRollback):
        def __init__(self):
            self.seen = None        # 게임을 켤 때(다시 불러온 뒤 포함) 본 (mtime, 크기)
            self.last = None        # 바로 전에 본 (mtime, 크기)
            self.told = None        # 알린 (mtime, 크기)
            self.text = None        # seen 때의 원고 글
            self.keep = None        # 타이틀로 가면 되돌아갈 (파일, 줄)
            self.keep_until = 0.0

    script_watch = _ScriptWatch()

    def _pk_script_stamp():
        p = os.path.join(store.config.gamedir, PK_SCRIPT)
        try:
            st = os.stat(p)
        except Exception:
            return None
        return (st.st_mtime, st.st_size)

    STALE_SESSION = "_pykaki_stale"

    def _pk_rpyc_mtime():
        """게임이 읽은 원고 판(.rpyc)을 쓴 때. 모르면 아주 나중으로 (그러면 옛 판으로 보지 않음)"""
        try:
            return os.path.getmtime(os.path.join(store.config.gamedir, PK_SCRIPT + "c"))
        except Exception:
            return float("inf")

    def _pk_script_newer_than_loaded(cur):
        """원고가 게임이 읽은 판(.rpyc)과 다른 내용인지.
        날짜만 보면 안 됨: 대본 편집기가 같은 내용을 다시 쓰면 렌파이는 .rpyc를 새로 쓰지 않아서
        원고 날짜만 늦어짐(켤 때마다 괜히 다시 불러와 처음으로 감). 그래서 렌파이가 .rpyc 끝에 적어 둔
        원고 지문(md5(원고 + RPYC_MAGIC))과 지금 원고를 비교. 지문을 못 읽으면 바뀌지 않은 것으로 봄."""
        if cur is None or cur[0] <= _pk_rpyc_mtime() + 0.5:
            return False
        import hashlib, sys
        magic = getattr(sys.modules.get("renpy.script"), "RPYC_MAGIC", None)
        if magic is None:
            return False
        try:
            p = os.path.join(store.config.gamedir, PK_SCRIPT)
            n = hashlib.md5().digest_size
            with open(p + "c", "rb") as f:
                f.seek(-n, 2)
                old = f.read(n)
            with open(p, "rb") as f:
                now = hashlib.md5(f.read() + magic).digest()
        except Exception:
            return False
        return now != old

    def _pk_script_is_pykaki():
        try:
            with open(os.path.join(store.config.gamedir, PK_SCRIPT), "rb") as f:
                head = f.read(400).decode("utf-8", "ignore")
        except Exception:
            return False
        return any(m in head for m in PK_MARK)

    ## 저장 안 한 값을 다시 불러온 뒤에도 그대로 되살릴 수 있는 탭.
    ## 줄과 상관없는 값(edits 사전)만 있어서, 원고가 바뀌어도 가리키는 곳이 그대로입니다.
    ## 대본 편집기 [GUI 편집]에서 고친 값도 이 탭들에 저장 안 한 값으로 들어옵니다.
    CARRY_TABS = ("custom_ui", "ui_text")
    CARRY_SESSION = "_pykaki_carry"

    def _editor_pending():
        """다시 불러오면 사라지는 저장 안 한 값의 수 (CARRY_TABS 값은 넘겨 주므로 세지 않음)."""
        try:
            return sum((0 if t.id in CARRY_TABS else t.pending()) + t.pending_lines() for t in TABS)
        except Exception:
            return 0

    def _carry_edits():
        """다시 불러오기 바로 전: CARRY_TABS의 저장 안 한 값을 renpy.session에 맡김."""
        d = { }
        for tid in CARRY_TABS:
            t = get_tab(tid)
            e = getattr(t, "edits", None)
            if e:
                d[tid] = dict(e)
        if d:
            store.renpy.session[CARRY_SESSION] = d

    def _restore_carry():
        """다시 불러온 뒤: 맡긴 값을 되살림."""
        d = store.renpy.session.pop(CARRY_SESSION, None)
        if not d:
            return
        for tid, e in d.items():
            t = get_tab(tid)
            if t is None or not hasattr(t, "edits"):
                continue
            t.edits.update(e)
            ## 클릭 대기 표시 자리는 저장 전에도 대사창에 보이도록 연결까지 (set_ctc_offset과 같게)
            if tid == "custom_ui" and "ctc_offset" in e:
                try:
                    t.set_ctc_offset(*e["ctc_offset"])
                except Exception:
                    pass

    def _pk_script_text():
        try:
            with open(os.path.join(store.config.gamedir, PK_SCRIPT), "rb") as f:
                return f.read().decode("utf-8", "ignore")
        except Exception:
            return None

    def script_poll():
        """PyKaki 원고가 바뀌었으면 다시 불러옵니다. 0.25초마다 불립니다."""
        cur = _pk_script_stamp()
        w = script_watch
        if w.seen is None:
            w.seen = cur or (0, 0)
            w.text = _pk_script_text()
            ## 다시 불러오는 도중(원고를 읽은 뒤)에 대본 편집기가 또 내보내면, 게임은 옛 원고로 켜졌는데
            ## 지금 파일을 이미 본 것으로 적어서 바뀐 것을 놓침 → 옛 줄 번호로 저장하려다 "표시가 없음"으로 막힘.
            ## 원고가 읽은 판(.rpyc)보다 나중에 바뀌었으면 바뀐 것으로 보고 한 번 더 불러옴 (같은 원고로는 한 번만)
            if store.renpy.session.get(STALE_SESSION) != cur and _pk_script_newer_than_loaded(cur):
                store.renpy.session[STALE_SESSION] = cur
                w.seen = (0, 0)
                w.text = None
            _restore_carry()
            _goto_after_reload()
            return
        _keep_poll()
        if cur is None or cur == w.seen:
            return
        ## 쓰는 도중일 수 있으니, 같은 값을 두 번 본 뒤에 넘어감
        if w.last != cur:
            w.last = cur
            return
        text = _pk_script_text()
        if text is None or not any(m in text[:400] for m in PK_MARK):
            w.seen = cur
            w.text = text
            return
        if _editor_pending():
            if w.told != cur:
                w.told = cur
                store.renpy.notify("대본 편집기에서 원고를 내보냈어요. pygaki editor에 저장 안 한 값이 있어서 다시 불러오지 않았어요. 저장하거나 버린 뒤 Shift+R")
            return
        old = getattr(w, "text", None)
        w.seen = cur
        w.text = text
        ## 다시 불러온 뒤에 쓸 것은 renpy.session에 (다시 불러와도 남음)
        ##   GOTO: PyKaki가 적은 '옮겨 갈 줄' (게임 줄 따라가기)
        ##   KEEP: 지금 보던 줄. 렌파이는 줄로 건너뛰어(warp) 들어간 게임을 다시 불러오면 타이틀로 가 버려서, 그때 이 줄로 되돌림
        g = _read_goto(cur[0])
        if g is not None:
            store.renpy.session[GOTO_SESSION] = g
        else:
            k = _keep_place(old, text)
            if k is not None:
                store.renpy.session[KEEP_SESSION] = k
        _carry_edits()
        store.renpy.reload_script()

    ## ── 대본 편집기가 화면 원고(pykaki_screens.rpy)만 다시 쓸 때도 다시 불러오기 (2.0) ──
    ## [화면] 탭에서 고친 것을 대본 편집기가 받아 적고 다시 내보내면(플래그 꼴 모양 등) 화면 원고만 바뀝니다.
    PK_SCREENS = "pykaki_screens.rpy"
    PK_SCREENS_MARK = "pygaki가 만든 화면이에요"

    class _ScreensWatch(store.NoRollback):
        def __init__(self):
            self.seen = None
            self.last = None
            self.told = None

    screens_watch = _ScreensWatch()

    def screens_poll():
        """화면 원고가 바뀌었으면 다시 불러옵니다. 0.25초마다 불립니다."""
        p = os.path.join(store.config.gamedir, PK_SCREENS)
        try:
            st = os.stat(p)
            cur = (st.st_mtime, st.st_size)
        except Exception:
            cur = None
        w = screens_watch
        if w.seen is None:
            w.seen = cur or (0, 0)
            return
        if cur is None or cur == w.seen:
            return
        if w.last != cur:
            w.last = cur
            return
        try:
            with open(p, "rb") as f:
                head = f.read(300).decode("utf-8", "ignore")
        except Exception:
            return
        if PK_SCREENS_MARK not in head:
            w.seen = cur
            return
        if _editor_pending():
            if w.told != cur:
                w.told = cur
                store.renpy.notify("대본 편집기에서 화면 원고를 내보냈어요. pygaki editor에 저장 안 한 값이 있어서 다시 불러오지 않았어요. 저장하거나 버린 뒤 Shift+R")
            return
        w.seen = cur
        ## 보던 줄로 되돌아오게 (원고는 그대로라 같은 글에서 찾음)
        k = _keep_place(script_watch.text, script_watch.text)
        if k is not None:
            store.renpy.session[KEEP_SESSION] = k
        _carry_edits()
        store.renpy.reload_script()

    ## ── 번역 파일(game/tl/<언어>)이 바뀌어도 다시 불러오기 (2026-12) ──
    ## 렌파이는 번역 파일도 켤 때만 읽습니다. 대본 편집기 [번역] 탭에서 번역을 넣으면 tl 파일만 바뀌므로,
    ## 지금 언어의 tl 파일이 게임이 읽은 뒤에 바뀌었으면 보던 자리 그대로 다시 불러옵니다.
    ## 다른 언어의 파일만 바뀌었으면 그 언어로 바꿀 때(앱의 game_lang 명령 등) 다시 불러옵니다.

    class _TlWatch(store.NoRollback):
        def __init__(self):
            self.seen = None        # 게임이 읽을 때의 { 경로: (mtime, 크기) }
            self.last = None        # 바로 전에 본 바뀐 것
            self.told = None
            self.next = 0.0

    tl_watch = _TlWatch()

    def _tl_stamps():
        rv = { }
        base = os.path.join(store.config.gamedir, "tl")
        for root, dirs, files in os.walk(base):
            for n in files:
                if n.endswith(".rpy"):
                    p = os.path.join(root, n)
                    try:
                        st = os.stat(p)
                    except Exception:
                        continue
                    rv[os.path.relpath(p, base).replace("\\", "/")] = (st.st_mtime, st.st_size)
        return rv

    def tl_changed(lang=None):
        """게임이 읽은 뒤 바뀐(새로 생긴 것 포함) 그 언어의 번역 파일 목록. lang이 None이면 지금 언어."""
        w = tl_watch
        if w.seen is None:
            return [ ]
        if lang is None:
            lang = store._preferences.language
        if not lang:
            return [ ]
        head = lang + "/"
        now = _tl_stamps()
        return sorted(k for k, v in now.items() if k.startswith(head) and w.seen.get(k) != v)

    def tl_reload():
        """보던 자리 그대로 다시 불러옴. 저장 안 한 편집기 값이 있으면 알리기만 하고 False."""
        if _editor_pending():
            store.renpy.notify("번역 파일이 바뀌었어요. pygaki editor에 저장 안 한 값이 있어서 다시 불러오지 않았어요. 저장하거나 버린 뒤 Shift+R")
            return False
        k = _keep_place(script_watch.text, script_watch.text)
        if k is not None:
            store.renpy.session[KEEP_SESSION] = k
        _carry_edits()
        store.renpy.reload_script()
        return True

    def tl_poll():
        """지금 언어의 번역 파일이 바뀌었으면 다시 불러옵니다. 1초마다 봅니다."""
        w = tl_watch
        if w.seen is None:
            w.seen = _tl_stamps()
            return
        now = time.time()
        if now < w.next:
            return
        w.next = now + 1.0
        ch = tl_changed()
        if not ch:
            w.last = None
            return
        ## 쓰는 도중일 수 있으니, 같은 것을 두 번 본 뒤에
        key = tuple((k, _tl_stamps().get(k)) for k in ch)
        if w.last != key:
            w.last = key
            return
        if w.told == key:
            return
        w.told = key
        tl_reload()

    GOTO_FILE = "pykaki_goto.json"
    GOTO_SESSION = "_pykaki_goto"
    KEEP_SESSION = "_pykaki_keep"

    def _read_goto(script_mtime):
        """pykaki_goto.json → (파일, 줄) 또는 None. PyKaki가 '게임 줄 따라가기'를 끄면 line이 null.
        원고보다 한참 전에 쓴 파일은 지난번 것이라 쓰지 않음."""
        p = os.path.join(store.config.gamedir, GOTO_FILE)
        try:
            if os.path.getmtime(p) < script_mtime - 5.0:
                return None
            with open(p, "rb") as f:
                d = json.loads(f.read().decode("utf-8"))
            line = d.get("line")
            if not line:
                return None
            return (str(d.get("file") or ("game/" + PK_SCRIPT)), int(line))
        except Exception:
            return None

    def _row_mark(row):
        """그 줄의 PyKaki 표시 ("@l:id" 또는 "@node:id")와, 줄 끝에 붙은 것인지. 없으면 (None, False).
        표시는 줄 전체이거나(예전 형식) 문장 끝에 붙습니다."""
        t = row.strip()
        if t.startswith("# @l:") or t.startswith("# @node:"):
            w = t.split()
            return (w[1] if len(w) > 1 else None), False
        for head in ("# @l:", "# @node:"):
            i = t.rfind(head)
            if i > 0 and t[i - 1] in (" ", chr(9)):
                w = t[i + 2:].split()
                ## 메모 줄(# …) 끝에 붙은 표시는 다음 문장을 가리킴
                return (w[0] if w else None), not t.startswith("#")
        return None, False

    def _keep_place(old, new):
        """지금 보던 줄이 PyKaki 원고면, 그 줄의 표시(# @l:)를 새 원고에서 찾아 (파일, 줄). 아니면 None."""
        if not old or not new:
            return None
        try:
            fn, ln = store.renpy.get_filename_line()
        except Exception:
            return None
        if not fn or fn.replace("\\", "/").split("/")[-1] != PK_SCRIPT or store.main_menu:
            return None
        rows = old.splitlines()
        mark = None
        for i in range(min(ln, len(rows)) - 1, -1, -1):
            mark = _row_mark(rows[i])[0]
            if mark is not None:
                break
        if mark is None:
            return None
        rows = new.splitlines()
        for i, r in enumerate(rows):
            m, here = _row_mark(r)
            if m != mark:
                continue
            if here:
                return ("game/" + PK_SCRIPT, i + 1)
            for j in range(i + 1, len(rows)):
                u = rows[j].strip()
                if u and not u.startswith("#"):
                    return ("game/" + PK_SCRIPT, j + 1)
        return None

    def _goto_after_reload():
        g = store.renpy.session.pop(GOTO_SESSION, None)
        k = store.renpy.session.pop(KEEP_SESSION, None)
        go = globals().get("goto_line")
        if go is None:
            return
        if g is not None:
            go(g[0], g[1])
        elif k is not None:
            ## 다시 불러온 직후에는 스플래시일 수 있어서, 타이틀에 닿을 때까지 (10초) 기다림
            script_watch.keep = k
            script_watch.keep_until = time.time() + 10.0

    def _keep_poll():
        """자리를 못 되살려 타이틀로 갔으면 보던 줄로. 게임 원고 안에 있으면 그대로 둠."""
        w = script_watch
        k = w.keep
        if k is None:
            return
        if store.main_menu:
            w.keep = None
            go = globals().get("goto_line")
            if go is not None:
                go(k[0], k[1])
            return
        try:
            fn = store.renpy.get_filename_line()[0] or ""
        except Exception:
            fn = ""
        if fn.replace("\\", "/").split("/")[-1] == PK_SCRIPT or time.time() > w.keep_until:
            w.keep = None


init 991 python in ui_editor:
    if store.config.developer and "ui_editor_pk_watch" not in store.config.always_shown_screens:
        store.config.always_shown_screens.append("ui_editor_pk_watch")


init 990 python in ui_editor:
    ## PyKaki가 쓰는 개발용 파일은 배포판에 넣지 않습니다. (미리보기 파일은 예전 프로젝트에 남은 것)
    store.build.classify("game/" + PREVIEW_FILE, None)
    store.build.classify("game/" + GOTO_FILE, None)


## 원고가 바뀌는지 지켜보는 보이지 않는 화면 (개발 모드에서만 띄움)
screen ui_editor_pk_watch():
    timer 0.25 repeat True action [ Function(ui_editor.script_poll, _update_screens=False), Function(ui_editor.screens_poll, _update_screens=False), Function(ui_editor.tl_poll, _update_screens=False) ]
