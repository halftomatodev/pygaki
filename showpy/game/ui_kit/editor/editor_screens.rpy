################################################################################
## pygaki editor — "화면" 탭 (4.13, 더하기·지우기·크기 2.0)
##
## 대본 편집기의 [화면] 탭에서 만든 화면과 HUD(game/pykaki_screens.rpy)를 게임 화면 위에서 고칩니다.
## 고치는 것: 항목 자리(끌기, 화살표), HUD 붙일 곳·옮기기·크기, 글(글, 글 버튼, 놓는 곳),
## 막대·놓는 곳·음성 빛·플래그 꼴의 크기, 항목 더하기(글, 글 버튼, 그림, 플래그 꼴)와 지우기(Delete).
## 버튼이 할 일, 보이는 조건, 꾸미기는 대본 편집기에서 고칩니다.
##
## 대본 편집기가 같이 쓰는 game/pykaki_screens.json(개발용)에서 화면 자리를 읽고,
## Ctrl+S로 저장하면 pykaki_screens.rpy의 그 줄(# @s:, # @i: 표시)을 고치고
## showpy_inbox.json에도 적어서 대본 편집기가 받아 적습니다. 형식은 docs/LINK.md 3장, 12장.
## 플래그 꼴의 모양은 대본 편집기만 만들 수 있어서, 새 꼴은 원고에 자리(null)만 두고
## 꼴 크기는 원고를 안 고칩니다. 대본 편집기가 받아 적고 다시 내보내면 게임이 다시 불러옵니다(editor_preview.rpy).
################################################################################

init -8 python in ui_editor:

    import json as _sc_json
    import os as _sc_os
    import re as _sc_re

    SCREENS_META = "pykaki_screens.json"
    SCREENS_RPY = "pykaki_screens.rpy"

    ## 붙일 곳: (이름, 가로 0~1, 세로 0~1). 3x3 차례
    SC_ANCHORS = (
        ("tl", 0.0, 0.0), ("t", 0.5, 0.0), ("tr", 1.0, 0.0),
        ("l", 0.0, 0.5), ("c", 0.5, 0.5), ("r", 1.0, 0.5),
        ("bl", 0.0, 1.0), ("b", 0.5, 1.0), ("br", 1.0, 1.0),
        )
    SC_ANCHOR = { _k: (_x, _y) for _k, _x, _y in SC_ANCHORS }
    SC_ANCHOR_NAME = {
        "tl": "왼쪽 위", "t": "위 가운데", "tr": "오른쪽 위",
        "l": "왼쪽 가운데", "c": "가운데", "r": "오른쪽 가운데",
        "bl": "왼쪽 아래", "b": "아래 가운데", "br": "오른쪽 아래",
        }
    SC_KIND = {
        "text": "글", "textbutton": "글 버튼", "image": "그림", "imagebutton": "그림 버튼",
        "bar": "막대", "drop": "놓는 곳", "look": "플래그 꼴", "voice": "음성 빛",
        }
    SC_TEXT_KINDS = ("text", "textbutton", "drop")
    ## 크기(w, h)를 고칠 수 있는 항목
    SC_SIZE_KINDS = ("bar", "drop", "look", "voice")
    ## 더할 수 있는 항목: (종류, 단추 글). 꼴은 플래그를 고름.
    ## 막대·놓는 곳·끌 수 있는 것은 대본 편집기에서도 새로 못 만듦(세션 84 결정, 예전 것은 그대로 고침·지움)
    SC_ADD_KINDS = (("text", "글"), ("textbutton", "글 버튼"), ("image", "그림"), ("look", "플래그 꼴"))
    SC_BAR_W = 300
    SC_BAR_H = 24
    SC_LOOK_W = 240
    SC_LOOK_H = 22
    SC_HUD_W = 420
    SC_HUD_H = 160
    SC_NOTE_SESSION = "_pygaki_screens_note"
    SC_MOVIE = (".webm", ".ogv", ".mp4", ".mkv", ".avi", ".mpg", ".mpeg")

    ## JSON 글자 (대본 편집기의 원고와 같은 꼴: 큰따옴표, 한글 그대로)
    def _sc_lit(s):
        return _sc_json.dumps(s, ensure_ascii=False)

    _SC_STR = _sc_re.compile(r'"(?:[^"\\]|\\.)*"')

    def _sc_disp(v):
        """그림 이름·경로를 원고 글로 (대본 편집기 screens.ts dispRef와 같게: 영상이면 Movie)."""
        t = v.strip().replace("\\", "/")
        if t.lower().endswith(SC_MOVIE):
            mask = ", side_mask=True" if t.split("/")[-1].lower().startswith("mask_") else ""
            return "Movie(play={}, loop=True{})".format(_sc_lit(t), mask)
        return _sc_lit(t)

    def sc_item_code(hud, it, flags):
        """새 항목의 원고 줄 (들여쓰기 없이). 대본 편집기 screens.ts itemCode의 처음 꼴과 같게.
        플래그 꼴은 모양을 대본 편집기만 만들 수 있어서 자리(null)만 둠."""
        I = "    "
        k = it["kind"]
        pos = "{}pos ({}, {})".format(I, int(it["x"]), int(it["y"]))
        size = "{}xysize ({}, {})".format(I, int(it.get("w") or 0), int(it.get("h") or 0))
        if k == "text":
            out = [ "text {}:".format(_sc_lit(it.get("text", ""))), pos ]
        elif k == "textbutton":
            out = [ "textbutton {}:".format(_sc_lit(it.get("text", ""))), pos, I + ("action NullAction()" if hud else 'action Return("")') ]
        elif k == "image":
            out = [ "add {}:".format(_sc_disp(it.get("image", ""))), pos ]
        else:
            out = [ "null:", pos, size ]
        out[0] += "  # @i:" + it["id"]
        return out

    def _sc_find(lines, sid):
        """화면 sid 블록 (시작 줄, 끝 줄 다음). 없으면 (None, None)."""
        start = None
        for i in range(len(lines)):
            if lines[i].rstrip("\r\n").rstrip().endswith("# @s:" + sid):
                start = i
                break
        if start is None:
            return None, None
        end = len(lines)
        for i in range(start + 1, len(lines)):
            b = lines[i].rstrip("\r\n")
            if b.strip() and not b.startswith(" "):
                end = i
                break
        return start, end

    def sc_patch(text, sid, hud, items, dels=(), adds=(), inner=0, flags=None):
        """pykaki_screens.rpy 글에서 화면 sid를 고칩니다.
            hud   : dict(w, h, anchor, dx, dy) 또는 None (HUD를 안 고침)
            items : { 항목 id: dict(x, y, text, w, h 중 고친 것) }
            dels  : 지울 항목 id들
            adds  : 더할 항목 dict들 (id, kind, x, y, text, image, flag, w, h)
            inner : 항목 들여쓰기 (전체 화면 4, HUD 8, 스크롤 HUD 16)
        돌려줌: (고친 글, 못 고친 것 목록)"""

        lines = text.splitlines(True)
        missing = [ ]

        def body(i):
            return lines[i].rstrip("\r\n")

        def eol(i):
            return lines[i][len(body(i)):]

        def ind(i):
            b = body(i)
            return len(b) - len(b.lstrip(" "))

        def put(i, new):
            lines[i] = new + eol(i)

        start = None
        for i in range(len(lines)):
            if body(i).rstrip().endswith("# @s:" + sid):
                start = i
                break
        if start is None:
            return text, [ "화면 표시(# @s:{})".format(sid) ]

        end = len(lines)
        for i in range(start + 1, len(lines)):
            if body(i).strip() and ind(i) == 0:
                end = i
                break

        if hud is not None:
            fx = None
            for i in range(start + 1, end):
                if ind(i) == 4 and body(i).strip() == "fixed:":
                    fx = i
                    break
            if fx is None:
                missing.append("HUD 칸")
            else:
                ax, ay = SC_ANCHOR.get(hud["anchor"], (0.0, 0.0))
                at = { }
                for i in range(fx + 1, end):
                    if ind(i) < 8 and body(i).strip():
                        break
                    if ind(i) != 8:
                        continue
                    for k in ("xysize", "align", "offset", "viewport:"):
                        if body(i).strip().startswith(k) and k not in at:
                            at[k] = i
                sp = " " * 8
                if "xysize" in at:
                    put(at["xysize"], "{}xysize ({}, {})".format(sp, int(hud["w"]), int(hud["h"])))
                if "align" in at:
                    put(at["align"], "{}align ({:.1f}, {:.1f})".format(sp, ax, ay))
                dx, dy = int(hud["dx"]), int(hud["dy"])
                if "offset" in at:
                    if dx or dy:
                        put(at["offset"], "{}offset ({}, {})".format(sp, dx, dy))
                    else:
                        lines[at["offset"]] = ""
                elif (dx or dy) and "align" in at:
                    i = at["align"]
                    lines[i] = lines[i] + "{}offset ({}, {}){}".format(sp, dx, dy, eol(i) or "\n")
                ## 스크롤: viewport 크기도 HUD 크기
                if "viewport:" in at:
                    i = at["viewport:"] + 1
                    if i < end and body(i).strip().startswith("xysize"):
                        put(i, "{}xysize ({}, {})".format(" " * 12, int(hud["w"]), int(hud["h"])))

        for iid, ch in items.items():
            m = None
            for i in range(start + 1, end):
                if body(i).rstrip().endswith("# @i:" + iid):
                    m = i
                    break
            if m is None:
                missing.append("항목 표시(# @i:{})".format(iid))
                continue
            k = ind(m)
            stop = end
            for i in range(m + 1, end):
                if body(i).strip() and ind(i) <= k:
                    stop = i
                    break
            if "x" in ch or "y" in ch:
                x, y = int(ch["x"]), int(ch["y"])
                done = False
                for i in range(m + 1, stop):
                    s = body(i).strip()
                    if ind(i) == k + 4 and s.startswith("pos (") and not done:
                        put(i, "{}pos ({}, {})".format(" " * (k + 4), x, y))
                        done = True
                    elif "_PkBack(" in s:
                        put(i, _sc_re.sub(r"_PkBack\([^)]*\)", "_PkBack({}, {})".format(x, y), body(i)))
                if not done:
                    missing.append("항목 자리(# @i:{})".format(iid))
            if "text" in ch:
                cand = [ m ] + list(range(m + 1, stop))
                done = False
                for i in cand:
                    s = body(i).strip()
                    if s.startswith('text "') or s.startswith('textbutton "'):
                        b = body(i)
                        mm = _SC_STR.search(b)
                        if mm:
                            put(i, b[:mm.start()] + _sc_lit(ch["text"]) + b[mm.end():])
                            done = True
                            break
                if not done:
                    missing.append("항목 글(# @i:{}): 글이 비어 있던 놓는 곳은 대본 편집기에서".format(iid))
            if "w" in ch or "h" in ch:
                w, h = int(ch["w"]), int(ch["h"])
                first = body(m)
                if "_PkVoiceGlow(" in first:
                    put(m, _sc_re.sub(r"_PkVoiceGlow\(\s*\d+\s*,\s*\d+", "_PkVoiceGlow({}, {}".format(w, h), first, count=1))
                elif first.strip().startswith("bar:") or first.strip().startswith("null:") or first.strip().startswith("drag:"):
                    ## 막대, 새 꼴 자리, 놓는 곳: 블록의 첫 xysize
                    done = False
                    for i in range(m + 1, stop):
                        s = body(i).strip()
                        if s.startswith("xysize ("):
                            put(i, "{}xysize ({}, {})".format(" " * ind(i), w, h))
                            done = True
                            break
                    if not done:
                        missing.append("항목 크기(# @i:{})".format(iid))
                ## 플래그 꼴: 모양이 크기로 계산돼 있어 원고는 안 고침 (대본 편집기가 받아 다시 내보냄)

        ## 지우기: 항목 블록, 그 블록만 들어 있던 보이는 조건(if, showif)·끌어 놓기 묶음(draggroup)
        for iid in dels:
            start, end = _sc_find(lines, sid)
            if start is None:
                break
            m = None
            for i in range(start + 1, end):
                if body(i).rstrip().endswith("# @i:" + iid):
                    m = i
                    break
            if m is None:
                missing.append("항목 표시(# @i:{})".format(iid))
                continue
            k = ind(m)
            stop = end
            for i in range(m + 1, end):
                if body(i).strip() and ind(i) <= k:
                    stop = i
                    break
            del lines[m:stop]
            while True:
                start, end = _sc_find(lines, sid)
                par = None
                for i in range(m - 1, start, -1):
                    if body(i).strip() and ind(i) < k:
                        par = i
                        break
                if par is None:
                    break
                s = body(par).strip()
                if not (s == "draggroup:" or ((s.startswith("if ") or s.startswith("showif ")) and s.endswith(":"))):
                    break
                nxt = None
                for i in range(par + 1, end):
                    if body(i).strip():
                        nxt = i
                        break
                if nxt is not None and ind(nxt) > ind(par):
                    break
                k = ind(par)
                m = par
                del lines[par]
            ## 지운 것을 받던 놓는 곳은 아무거나 받게 (대본 편집기도 그렇게 내보냄)
            start, end = _sc_find(lines, sid)
            for i in range(start + 1, end):
                if '_PkDrop("{}",'.format(iid) in lines[i]:
                    lines[i] = lines[i].replace('_PkDrop("{}",'.format(iid), "_PkDrop(None,")

        ## 더하기: 화면 블록 맨 끝에
        if adds:
            start, end = _sc_find(lines, sid)
            if start is None:
                missing.append("화면 표시(# @s:{})".format(sid))
            else:
                last = start
                for i in range(start + 1, end):
                    if body(i).strip():
                        last = i
                nl = eol(last) or "\n"
                if not lines[last].endswith(("\n", "\r")):
                    lines[last] += nl
                new = [ ]
                for it in adds:
                    for x in sc_item_code(inner > 4, it, flags or { }):
                        new.append(" " * inner + x + nl)
                lines[last + 1:last + 1] = new

        return "".join(lines), missing

    class ScreensTab(Tab):

        id = "screens"
        label = "화면"
        panel_screen = "ui_editor_screens_panel"
        overlay_screen = "ui_editor_screens_overlay"

        def __init__(self):
            self.meta = None            # pykaki_screens.json의 screens
            self.cur = None             # 고른 화면 id
            self.sel = None             # 고른 항목 id (None이면 HUD 자체)
            self.hud_edits = { }        # 화면 id -> dict(anchor, dx, dy, w, h 중 고친 것)
            self.item_edits = { }       # (화면 id, 항목 id) -> dict(x, y, text, w, h 중 고친 것)
            self.dels = set()           # 지울 (화면 id, 항목 id)
            self.adds = { }             # 화면 id -> 더할 항목 dict 목록 (저장 전에는 이 dict를 바로 고침)
            self.adding = None          # 플래그를 고르는 중인 새 항목 종류 ("look")
            self.flags = [ ]            # pykaki_screens.json의 flags: [dict(name, kind, ref, look)]
            self.fail = ""
            self.note = ""              # 저장한 뒤 알릴 것 (대본 편집기가 해야 하는 일)
            self._rects = [ ]           # 그린 항목 자리 [(항목 id, (x, y, w, h))]
            self._ops = None
            self._inputs = { }

        ## ── 읽기 ──

        def load(self):
            if not self.note:
                self.note = store.renpy.session.pop(SC_NOTE_SESSION, "")
            p = _sc_os.path.join(store.config.gamedir, SCREENS_META)
            try:
                with open(p, "rb") as f:
                    d = _sc_json.loads(f.read().decode("utf-8"))
                ok = d.get("format") == "pygaki-screens"
                self.meta = d.get("screens", [ ]) if ok else [ ]
                self.flags = [ x for x in (d.get("flags", [ ]) if ok else [ ]) if hasattr(x, "get") and x.get("name") ]
            except Exception:
                self.meta = [ ]
                self.flags = [ ]
            if self.meta and self.screen() is None:
                self.cur = self.meta[0]["id"]
                self.sel = None
            self.touch()

        def reload(self):
            self.load()
            msg("화면 자리를 다시 읽었습니다.")

        def available(self):
            if not store.script_edit.enabled():
                return (False, "개발 모드에서만 고칠 수 있습니다.")
            if self.meta is None:
                self.load()
            if not self.meta:
                return (False, "고칠 화면이 없습니다. 대본 편집기의 [[화면] 탭에서 화면이나 HUD를 만들고 내보내면 생깁니다.")
            return (True, "")

        def on_open(self):
            if not self.pending():
                self.load()

        def touch(self):
            store.renpy.redraw(screens_view, 0)
            store.renpy.restart_interaction()

        def screens(self):
            return self.meta or [ ]

        def screen(self, sid=None):
            sid = sid or self.cur
            for s in self.screens():
                if s["id"] == sid:
                    return s
            return None

        def is_hud(self, s=None):
            s = s or self.screen()
            return s is not None and s.get("kind") == "hud"

        def hud(self, s=None):
            """HUD의 지금 값 (고친 것 반영)."""
            s = s or self.screen()
            d = dict(w=s.get("w", SC_HUD_W), h=s.get("h", SC_HUD_H), anchor=s.get("anchor", "tl"), dx=s.get("dx", 0), dy=s.get("dy", 0))
            d.update(self.hud_edits.get(s["id"], { }))
            return d

        def all_items(self, sid=None):
            """원래 항목(지울 것 포함) + 더할 항목."""
            sid = sid or self.cur
            s = self.screen(sid)
            return (list(s["items"]) if s else [ ]) + list(self.adds.get(sid, [ ]))

        def items(self):
            """게임에 그릴 항목 (지울 것 빼고)."""
            return [ it for it in self.all_items() if not self.is_del(it) ]

        def item(self, iid):
            for it in self.all_items():
                if it["id"] == iid:
                    return it
            return None

        def sel_item(self):
            return self.item(self.sel) if self.sel else None

        def is_new(self, it):
            return any(x is it for x in self.adds.get(self.cur, [ ]))

        def is_del(self, it):
            return (self.cur, it["id"]) in self.dels

        def ival(self, it):
            d = dict(x=it["x"], y=it["y"], text=it.get("text", ""), image=it.get("image", ""), w=it.get("w"), h=it.get("h"))
            if not self.is_new(it):
                d.update(self.item_edits.get((self.cur, it["id"]), { }))
            return d

        def field(self, it):
            """글 칸이 고치는 값: 글 종류는 text, 새 그림은 image. 없으면 None."""
            if it is None:
                return None
            if it["kind"] in SC_TEXT_KINDS:
                return "text"
            if it["kind"] == "image" and self.is_new(it):
                return "image"
            return None

        def has_text(self, it):
            return self.field(it) is not None and not self.is_del(it)

        def can_size(self, it):
            return it is not None and it["kind"] in SC_SIZE_KINDS and not self.is_del(it)

        def item_label(self, it):
            v = self.ival(it)
            what = v["text"] if it["kind"] in SC_TEXT_KINDS else (v["image"] or it.get("flag") or "")
            what = (what or "").replace("\n", " ")
            if len(what) > 12:
                what = what[:12] + "..."
            return SC_KIND.get(it["kind"], it["kind"]) + (" " + what if what else "")

        def item_state(self, it):
            if self.is_del(it):
                return " (지움)"
            if self.is_new(it):
                return " (새것)"
            if (self.cur, it["id"]) in self.item_edits:
                return " (바꿈)"
            return ""

        def changed_item(self, it):
            return (self.cur, it["id"]) in self.item_edits

        def flag_info(self):
            return { f["name"]: f for f in self.flags }

        def flag_choices(self, kind):
            """새 꼴에 고를 플래그 (모든 플래그)."""
            return list(self.flags)

        def box(self):
            """화면 칸 (x, y, w, h). 전체 화면이면 게임 화면 전체."""
            SW, SH = store.config.screen_width, store.config.screen_height
            s = self.screen()
            if not self.is_hud(s):
                return (0, 0, SW, SH)
            h = self.hud(s)
            ax, ay = SC_ANCHOR.get(h["anchor"], (0.0, 0.0))
            return (int(round((SW - h["w"]) * ax)) + int(h["dx"]), int(round((SH - h["h"]) * ay)) + int(h["dy"]), int(h["w"]), int(h["h"]))

        ## ── 고르기 ──

        def pick_screen(self, sid):
            self.cur = sid
            self.sel = None
            self.adding = None
            self.touch()

        def pick_item(self, iid):
            self.sel = iid
            self.touch()

        def select(self, step):
            order = ([ None ] if self.is_hud() else [ ]) + [ it["id"] for it in self.items() ]
            if not order:
                return
            i = order.index(self.sel) if self.sel in order else -1
            self.sel = order[(i + step) % len(order)]
            self.touch()

        ## ── 고치기 ──

        def put_item(self, iid, **kw):
            it = self.item(iid)
            if it is None or self.is_del(it):
                return
            for k in ("w", "h"):
                if k in kw:
                    kw[k] = max(8, int(kw[k]))
            if self.is_new(it):
                ## 새 항목은 저장 전이라 그 dict를 바로 고침
                it.update(kw)
                self.touch()
                return
            key = (self.cur, iid)
            e = dict(self.item_edits.get(key, { }))
            e.update(kw)
            ## 크기는 둘을 같이 (원고의 xysize가 둘 다 씀)
            if "w" in e or "h" in e:
                e.setdefault("w", it.get("w"))
                e.setdefault("h", it.get("h"))
                if e["w"] == it.get("w") and e["h"] == it.get("h"):
                    del e["w"], e["h"]
            for k in list(e):
                if k not in ("w", "h") and e[k] == it.get(k, "" if k == "text" else None):
                    del e[k]
            if e:
                self.item_edits[key] = e
            else:
                self.item_edits.pop(key, None)
            self.touch()

        def put_hud(self, **kw):
            s = self.screen()
            if not self.is_hud(s):
                return
            base = dict(w=s.get("w", SC_HUD_W), h=s.get("h", SC_HUD_H), anchor=s.get("anchor", "tl"), dx=s.get("dx", 0), dy=s.get("dy", 0))
            e = dict(self.hud_edits.get(s["id"], { }))
            e.update(kw)
            if "w" in e:
                e["w"] = max(20, int(e["w"]))
            if "h" in e:
                e["h"] = max(20, int(e["h"]))
            for k in list(e):
                if e[k] == base[k]:
                    del e[k]
            if e:
                self.hud_edits[s["id"]] = e
            else:
                self.hud_edits.pop(s["id"], None)
            self.touch()

        def set_anchor(self, k):
            ## 붙일 곳을 바꾸면 옮긴 만큼은 0으로 (그 칸에 딱 붙음)
            self.put_hud(anchor=k, dx=0, dy=0)

        def grow(self, k, amount):
            self.put_hud(**{ k: self.hud()[k] + amount })

        def zero_offset(self):
            self.put_hud(dx=0, dy=0)

        def grow_item(self, k, amount):
            it = self.sel_item()
            if not self.can_size(it):
                return
            v = self.ival(it)
            self.put_item(it["id"], **{ k: int(v[k] or 0) + amount })

        def reset_item(self):
            it = self.sel_item()
            if it is not None and self.is_del(it):
                self.dels.discard((self.cur, it["id"]))
            elif it is not None and self.is_new(it):
                msg("새 항목은 원래 값이 없습니다. 빼려면 Delete를 누르세요.")
            elif self.sel:
                self.item_edits.pop((self.cur, self.sel), None)
            elif self.is_hud():
                self.hud_edits.pop(self.cur, None)
            self.touch()

        ## ── 더하기·지우기 ──

        def start_add(self, kind):
            """새 항목. 꼴은 먼저 플래그를 고름 (pick_flag)."""
            if kind == "look":
                self.adding = None if self.adding == kind else kind
                self.touch()
                return
            self.add_item(kind)

        def pick_flag(self, name):
            kind = self.adding
            self.adding = None
            if kind:
                self.add_item(kind, name)

        def add_item(self, kind, flag=None):
            s = self.screen()
            if s is None:
                return
            bx, by, bw, bh = self.box()
            lst = self.adds.setdefault(self.cur, [ ])
            ## 처음 자리: 화면 칸 가운데쯤, 더할 때마다 조금씩 비켜서
            n = len(lst)
            it = dict(id="i" + _sc_os.urandom(4).hex()[:6], kind=kind, x=max(0, bw // 2 - 60) + n * 16, y=max(0, bh // 2 - 20) + n * 16)
            if kind == "text":
                it["text"] = "새 글"
            elif kind == "textbutton":
                it["text"] = "새 버튼"
            elif kind == "image":
                it["image"] = ""
            elif kind == "look":
                lw, lh = (self.flag_info().get(flag) or { }).get("look") or (SC_LOOK_W, SC_LOOK_H)
                it.update(flag=flag, w=int(lw), h=int(lh))
            ## 크기를 아는 것은 화면 칸 안에 들게
            if it.get("w"):
                it["x"] = max(0, min(it["x"], bw - it["w"]))
                it["y"] = max(0, min(it["y"], bh - it["h"]))
            lst.append(it)
            self.sel = it["id"]
            self.touch()
            if kind == "image":
                msg("그림 이름(예: bg room)이나 game 폴더 기준 파일 경로(images/x.png)를 적으세요.")

        def toggle_delete(self):
            it = self.sel_item()
            if it is None:
                return
            if self.is_new(it):
                self.adds[self.cur] = [ x for x in self.adds.get(self.cur, [ ]) if x is not it ]
                if not self.adds[self.cur]:
                    del self.adds[self.cur]
                self.sel = None
                self.touch()
                return
            key = (self.cur, it["id"])
            if key in self.dels:
                self.dels.discard(key)
            else:
                self.dels.add(key)
                self.item_edits.pop(key, None)
            self.touch()

        def key(self, k, shift):
            if k == pygame.K_DELETE:
                self.toggle_delete()
                return True
            return False

        def move(self, dx, dy):
            it = self.sel_item()
            if it is not None:
                v = self.ival(it)
                self.put_item(it["id"], x=int(v["x"] + dx), y=int(v["y"] + dy))
            elif self.is_hud():
                h = self.hud()
                self.put_hud(dx=int(h["dx"] + dx), dy=int(h["dy"] + dy))

        def drag_begin(self, x, y):
            for iid, (rx, ry, rw, rh) in reversed(self._rects):
                if rx <= x < rx + rw and ry <= y < ry + rh:
                    self.sel = iid
                    v = self.ival(self.item(iid))
                    self.touch()
                    return ("item", iid, v["x"], v["y"])
            bx, by, bw, bh = self.box()
            if self.is_hud() and bx <= x < bx + bw and by <= y < by + bh:
                self.sel = None
                h = self.hud()
                self.touch()
                return ("hud", None, h["dx"], h["dy"])
            return None

        def drag_move(self, token, dx, dy):
            kind, iid, ox, oy = token
            if kind == "item":
                self.put_item(iid, x=int(ox + dx), y=int(oy + dy))
            else:
                self.put_hud(dx=int(ox + dx), dy=int(oy + dy))

        def focus_rect(self):
            for iid, r in self._rects:
                if iid == self.sel:
                    return r
            return self.box() if self.is_hud() else None

        def text_input(self, iid):
            key = (self.cur, iid)
            if key not in self._inputs:
                self._inputs[key] = ScreenTextInput(self.cur, iid)
            return self._inputs[key]

        ## ── 저장 ──

        def pending(self):
            return len(self.hud_edits) + len(self.item_edits) + len(self.dels) + sum(len(v) for v in self.adds.values())

        def discard(self):
            self.hud_edits = { }
            self.item_edits = { }
            self.dels = set()
            self.adds = { }
            self.adding = None
            self._inputs = { }
            self.touch()

        def file_path(self, filename):
            return _sc_os.path.join(store.config.gamedir, filename)

        def new_meta(self):
            """고친 것을 넣은 pykaki_screens.json 내용."""
            out = [ ]
            for s in self.screens():
                s = dict(s)
                if s["id"] in self.hud_edits:
                    s.update(self.hud_edits[s["id"]])
                items = [ ]
                for it in s["items"]:
                    if (s["id"], it["id"]) in self.dels:
                        continue
                    it = dict(it)
                    it.update(self.item_edits.get((s["id"], it["id"]), { }))
                    items.append(it)
                for it in self.adds.get(s["id"], [ ]):
                    items.append(self.add_fields(it))
                s["items"] = items
                out.append(s)
            return out

        def add_fields(self, it):
            """새 항목에서 저장할 값 (빈 값은 뺌)."""
            d = dict(id=it["id"], kind=it["kind"], x=int(it["x"]), y=int(it["y"]))
            for k in ("text", "image", "flag"):
                if k in it:
                    d[k] = it[k]
            for k in ("w", "h"):
                if it.get(k):
                    d[k] = int(it[k])
            return d

        def inner_indent(self, s):
            """원고에서 항목 들여쓰기: 전체 화면 4, HUD 8, 스크롤 HUD 16."""
            if s.get("kind") != "hud":
                return 4
            return 16 if (s.get("cw") or s.get("ch")) else 8

        def layout_file(self):
            self.fail = ""
            self.note = ""
            self._ops = None
            path = self.file_path(SCREENS_RPY)
            try:
                with open(path, "rb") as f:
                    raw = f.read()
            except Exception:
                self.fail = "{}을 읽지 못했습니다. 대본 편집기에서 다시 내보내 주세요.".format(SCREENS_RPY)
                return None
            bom = raw.startswith(b"\xef\xbb\xbf")
            text = raw[3:].decode("utf-8") if bom else raw.decode("utf-8")

            for sid, lst in self.adds.items():
                for it in lst:
                    if it["kind"] == "image" and not (it.get("image") or "").strip():
                        self.fail = "새 그림의 그림 이름이 비어 있어 저장하지 않았습니다. 그림 이름을 적거나 Delete로 빼 주세요."
                        return None

            se = store.script_edit
            ops = [ ]
            missing = [ ]
            app = False         # 대본 편집기가 다시 내보내야 보이는 것 (플래그 꼴)
            sids = set(self.hud_edits) | set(s for s, i in self.item_edits) | set(s for s, i in self.dels) | set(self.adds)
            for sid in sids:
                s = self.screen(sid)
                if s is None:
                    continue
                hud = None
                if sid in self.hud_edits:
                    hud = self.hud(s)
                    ops.append(dict(id=se._pk_id(), op="screen", screen=sid, set=dict(self.hud_edits[sid])))
                items = { }
                for (s2, iid), ch in self.item_edits.items():
                    if s2 != sid or (sid, iid) in self.dels:
                        continue
                    it = None
                    for x in s["items"]:
                        if x["id"] == iid:
                            it = x
                    if it is None:
                        continue
                    full = dict(ch)
                    if "x" in ch or "y" in ch:
                        full.setdefault("x", it["x"])
                        full.setdefault("y", it["y"])
                    if it["kind"] == "look" and "w" in ch:
                        app = True
                    items[iid] = full
                    ops.append(dict(id=se._pk_id(), op="screen_item", screen=sid, item=iid, set=dict(ch)))
                dels = [ iid for (s2, iid) in self.dels if s2 == sid ]
                for iid in dels:
                    ops.append(dict(id=se._pk_id(), op="screen_item_del", screen=sid, item=iid))
                adds = [ self.add_fields(it) for it in self.adds.get(sid, [ ]) ]
                for it in adds:
                    if it["kind"] == "look":
                        app = True
                    ops.append(dict(id=se._pk_id(), op="screen_item_add", screen=sid, item=it["id"], set=dict((k, v) for k, v in it.items() if k != "id")))
                text, miss = sc_patch(text, sid, hud, items, dels, adds, self.inner_indent(s), self.flag_info())
                missing += miss

            if missing:
                ## 표시가 없는 예전 원고: 대본 편집기에서 한 번 다시 내보내면 표시가 붙음
                self.fail = "원고에서 고칠 줄을 찾지 못해 저장하지 않았습니다 ({}). 대본 편집기를 새 판으로 올리고 다시 내보내 주세요.".format(", ".join(missing[:3]))
                return None

            try:
                se._backup(path, raw)
            except Exception:
                pass
            self._ops = ops
            if app:
                self.note = "플래그 꼴의 모양은 대본 편집기가 받아 적고 다시 내보내면 게임에 보입니다(대본 편집기를 켜 두세요)."
            meta = _sc_json.dumps(dict(format="pygaki-screens", version=1, screens=self.new_meta(), flags=self.flags), ensure_ascii=False, indent=1) + "\n"
            data = (u"﻿" if bom else u"") + text
            return [ (SCREENS_RPY, data), (SCREENS_META, meta) ]

        def after_save(self):
            if self._ops:
                try:
                    store.script_edit._inbox_add(self.file_path(SCREENS_RPY), self._ops)
                except Exception as e:
                    self.fail = "대본 편집기에 보낼 기록을 쓰지 못했습니다: {}".format(e)
            self._ops = None
            self.hud_edits = { }
            self.item_edits = { }
            self.dels = set()
            self.adds = { }
            self.adding = None
            self._inputs = { }
            self.load()
            ## 다시 불러오면 탭이 새로 생기니, 알릴 것은 renpy.session에 (다음 load에서 꺼냄)
            if self.note:
                store.renpy.session[SC_NOTE_SESSION] = self.note
                store.renpy.notify(self.note)
            ## 화면 원고가 바뀌었으니 다시 불러와 게임에 보이게
            return True

        def info_lines(self):
            n = self.pending()
            rv = [
                "항목을 끌어 옮기고, HUD 안 빈 곳을 끌면 HUD가 옮겨집니다. 화살표로 1px(Shift 10px), Tab으로 항목 고르기, Delete로 지우기(다시 누르면 되살림), Backspace로 원래대로.",
                "저장 안 한 변경: {}개".format(n) if n else "저장 안 한 변경 없음",
                ]
            if self.fail:
                rv.append(self.fail)
            if self.note and not n:
                rv.append(self.note)
            return rv

        def help_lines(self):
            return [
                "대본 편집기의 [[화면] 탭에서 만든 화면입니다. Ctrl+S로 저장하면 pykaki_screens.rpy를 고치고 대본 편집기에도 받아 적힙니다.",
                "[[더하기]로 글, 글 버튼, 그림, 플래그 꼴을 더하고 Delete로 지웁니다. 버튼이 할 일, 보이는 조건, 꾸미기는 대본 편집기에서 고칩니다.",
                "플래그 꼴의 모양은 대본 편집기가 만듭니다. 새 꼴과 꼴 크기는 대본 편집기가 받아 적고 다시 내보내면 게임에 보입니다.",
                ]

        def session(self):
            return dict(cur=self.cur, sel=self.sel)

        def restore(self, d):
            self.cur = d.get("cur", self.cur)
            self.sel = d.get("sel", self.sel)

    register(ScreensTab())

    class ScreenTextInput(store.InputValue, DictEquality):
        """화면 탭의 글 칸 (고른 항목의 글)."""
        default = False
        editable = True
        returnable = False

        def __init__(self, sid, iid):
            self.sid = sid
            self.iid = iid
            self.text = None

        def tab(self):
            return get_tab("screens")

        def get_text(self):
            if self.text is None:
                t = self.tab()
                it = t.item(self.iid) if t.cur == self.sid else None
                f = t.field(it) if it else None
                return (t.ival(it)[f] if f else "").replace("\n", "\\n")
            return self.text

        def set_text(self, s):
            self.text = s
            store.renpy.restart_interaction()

        def enter(self):
            s = (self.text if self.text is not None else self.get_text()).replace("\\n", "\n")
            t = self.tab()
            it = t.item(self.iid) if t.cur == self.sid else None
            f = t.field(it)
            if f:
                t.put_item(self.iid, **{ f: s })
            self.text = None
            store.renpy.run(self.Disable())
            raise store.renpy.IgnoreEvent()

        def cancel(self):
            self.text = None
            store.renpy.run(self.Disable())

    class ScreensView(store.renpy.Displayable):
        """고르는 화면의 항목들을 고친 자리에 그립니다 (게임 화면은 어둡게)."""

        def __init__(self, **properties):
            super(ScreensView, self).__init__(**properties)

        def proxy(self, tab, it):
            k = it["kind"]
            v = tab.ival(it)
            size = it.get("size") or getattr(store.gui, "text_size", 22)
            tcol = it.get("color") or ("#cccccc" if k == "textbutton" else getattr(store.gui, "text_color", "#ffffff"))
            w, h = v["w"], v["h"]
            if k in ("text", "textbutton"):
                return store.Text(esc(v["text"] or " "), size=size, color=tcol)
            if k in ("image", "imagebutton"):
                if not (v["image"] or "").strip():
                    return store.Fixed(store.Solid("#ffffff22"), store.Text("그림 이름을 적으세요", size=14, color="#ff8080", align=(0.5, 0.5)), xysize=(160, 60))
                try:
                    return store.renpy.easy.displayable(v["image"].strip().replace("\\", "/"))
                except Exception:
                    return store.Text(esc(v["image"]), size=14, color="#ff8080")
            if k == "bar":
                return store.Solid("#e0607a99", xysize=(w or SC_BAR_W, h or SC_BAR_H))
            if k == "drop":
                return store.Fixed(store.Solid("#ffffff26"), store.Text(esc(v["text"] or ""), size=size, color=tcol, align=(0.5, 0.5)), xysize=(w, h))
            if k == "look":
                return store.Fixed(store.Solid("#ffffff22"), store.Text(esc(it.get("flag") or ""), size=13, color="#ffffff", align=(0.5, 0.5)), xysize=(w, h))
            if k == "voice":
                # 음성 빛 (대본 편집기 FEATURE 34): 편집 중에는 자리만 보임
                return store.Fixed(store.Solid("#7b6cff33"), store.Text("음성 빛", size=13, color="#ffffff", align=(0.5, 0.5)), xysize=(w or 200, h or 60))
            return store.Solid("#ffffff22", xysize=(w or 40, h or 20))

        def render(self, width, height, st, at):
            tab = get_tab("screens")
            r = store.renpy.Render(width, height)
            s = tab.screen() if tab is not None else None
            if s is None:
                return r
            rend = store.renpy.render
            r.blit(rend(store.Solid("#00000099"), width, height, st, at), (0, 0))
            bx, by, bw, bh = tab.box()
            hud = tab.is_hud(s)

            bg = s.get("bg")
            if bg:
                a = (s.get("bgAlpha", 100) or 0) / 100.0
                try:
                    d = store.Solid(bg) if bg.startswith("#") else store.renpy.easy.displayable(bg)
                    d = store.Transform(d, alpha=a)
                    r.blit(rend(d, bw, bh, st, at), (bx, by))
                except Exception:
                    pass

            if hud:
                cw, ch = s.get("cw"), s.get("ch")
                if cw or ch:
                    r.blit(rend(store.ui_kit.Outline("#ffffff40", 1), int(max(bw, cw or bw)), int(max(bh, ch or bh)), st, at), (bx, by))
                on = tab.sel is None
                r.blit(rend(store.ui_kit.Outline("#ff3b8d" if on else "#ffffffaa", 3 if on else 1), bw, bh, st, at), (bx, by))
                lab = rend(store.Text(esc("HUD " + s.get("title", "")), style="ui_editor_small", color="#ff3b8d" if on else "#ffffff"), width, height, st, at)
                r.blit(lab, (max(0, bx), max(0, by - 22)))

            rects = [ ]
            for it in tab.items():
                v = tab.ival(it)
                d = self.proxy(tab, it)
                w, h = v["w"], v["h"]
                cr = rend(d, w or width, h or height, st, at)
                iw, ih = (w, h) if (w and h) else cr.get_size()
                x, y = bx + int(v["x"]), by + int(v["y"])
                r.blit(cr, (x, y))
                rects.append((it["id"], (x, y, int(max(iw, 8)), int(max(ih, 8)))))
            for iid, (x, y, w, h) in rects:
                on = iid == tab.sel
                r.blit(rend(store.ui_kit.Outline("#ff3b8d" if on else "#ffffff88", 2 if on else 1), w, h, st, at), (x, y))
            tab._rects = rects
            return r

    screens_view = ScreensView()


screen ui_editor_screens_overlay():
    add ui_editor.screens_view


screen ui_editor_screens_panel(tab):

    vbox:
        spacing 6

        ## 화면 고르기
        hbox:
            spacing 4
            box_wrap True
            box_wrap_spacing 4
            xmaximum ui_editor.W(632)
            for _s in tab.screens():
                textbutton ui_editor.esc(_s.get("title", _s["name"]) + (" (HUD)" if _s.get("kind") == "hud" else "")):
                    style "ui_editor_button"
                    text_size ui_editor.T(13)
                    selected (_s["id"] == tab.cur)
                    action Function(tab.pick_screen, _s["id"])
            textbutton "다시 읽기" style "ui_editor_button" text_size ui_editor.T(13) action Function(tab.reload)

        if tab.is_hud():
            $ _h = tab.hud()
            hbox:
                spacing 10
                text "붙일 곳" style "ui_editor_small" yalign 0.5 min_width 72
                grid 3 3:
                    spacing 2
                    for _k, _ax, _ay in ui_editor.SC_ANCHORS:
                        button:
                            style "ui_editor_button"
                            xysize (24, 16)
                            selected (_h["anchor"] == _k)
                            action Function(tab.set_anchor, _k)
                text ui_editor.SC_ANCHOR_NAME.get(_h["anchor"], "") style "ui_editor_small" yalign 0.5
            hbox:
                spacing 4
                text "크기" style "ui_editor_small" yalign 0.5 min_width 72
                textbutton "-10" style "ui_editor_button" text_size ui_editor.T(12) action Function(tab.grow, "w", -10)
                text "가로 {}".format(_h["w"]) style "ui_editor_text" yalign 0.5 min_width 80
                textbutton "+10" style "ui_editor_button" text_size ui_editor.T(12) action Function(tab.grow, "w", 10)
                null width 8
                textbutton "-10" style "ui_editor_button" text_size ui_editor.T(12) action Function(tab.grow, "h", -10)
                text "세로 {}".format(_h["h"]) style "ui_editor_text" yalign 0.5 min_width 80
                textbutton "+10" style "ui_editor_button" text_size ui_editor.T(12) action Function(tab.grow, "h", 10)
            hbox:
                spacing 6
                text "옮기기" style "ui_editor_small" yalign 0.5 min_width 72
                text "가로 {}, 세로 {}".format(_h["dx"], _h["dy"]) style "ui_editor_text" yalign 0.5
                textbutton "0으로" style "ui_editor_button" text_size ui_editor.T(12) action Function(tab.zero_offset)
                textbutton ("HUD 고름" if tab.sel is None else "HUD 고르기") style "ui_editor_button" text_size ui_editor.T(12) selected (tab.sel is None) action Function(tab.pick_item, None)

        text "항목" style "ui_editor_title" size ui_editor.T(16)
        hbox:
            spacing 4
            box_wrap True
            box_wrap_spacing 4
            xmaximum ui_editor.W(632)
            for _it in tab.all_items():
                textbutton ui_editor.esc(tab.item_label(_it) + tab.item_state(_it)):
                    style "ui_editor_button"
                    text_size ui_editor.T(12)
                    selected (_it["id"] == tab.sel)
                    action Function(tab.pick_item, _it["id"])

        ## 더하기: 꼴은 플래그를 고름
        hbox:
            spacing 4
            box_wrap True
            box_wrap_spacing 4
            xmaximum ui_editor.W(632)
            text "더하기" style "ui_editor_small" yalign 0.5 min_width 72
            for _k, _lab in ui_editor.SC_ADD_KINDS:
                textbutton _lab:
                    style "ui_editor_button"
                    text_size ui_editor.T(12)
                    selected (tab.adding == _k)
                    sensitive (_k != "look" or bool(tab.flag_choices(_k)))
                    action Function(tab.start_add, _k)
        if tab.adding:
            hbox:
                spacing 4
                box_wrap True
                box_wrap_spacing 4
                xmaximum ui_editor.W(632)
                text "꼴의 플래그" style "ui_editor_small" yalign 0.5 min_width 72
                for _f in tab.flag_choices(tab.adding):
                    textbutton ui_editor.esc(_f["name"]):
                        style "ui_editor_button"
                        text_size ui_editor.T(12)
                        action Function(tab.pick_flag, _f["name"])
        elif not tab.flags:
            text "플래그 꼴은 플래그가 있어야 더합니다. 대본 편집기를 새 판으로 올리고 다시 내보내면 플래그 목록이 생깁니다." style "ui_editor_small" xmaximum ui_editor.W(632)

        $ _it = tab.sel_item()
        if _it is not None and tab.is_del(_it):
            hbox:
                spacing 6
                text "지울 항목" style "ui_editor_small" yalign 0.5 min_width 72
                textbutton "되살리기" style "ui_editor_button" text_size ui_editor.T(12) action Function(tab.toggle_delete)
        elif _it is not None:
            $ _v = tab.ival(_it)
            hbox:
                spacing 6
                text "자리" style "ui_editor_small" yalign 0.5 min_width 72
                text "x {}, y {}".format(_v["x"], _v["y"]) style "ui_editor_text" yalign 0.5
                if tab.changed_item(_it):
                    textbutton "원래대로" style "ui_editor_button" text_size ui_editor.T(12) action Function(tab.reset_item)
                textbutton ("빼기" if tab.is_new(_it) else "지우기") style "ui_editor_button" text_size ui_editor.T(12) action Function(tab.toggle_delete)
            if tab.can_size(_it):
                hbox:
                    spacing 4
                    text "크기" style "ui_editor_small" yalign 0.5 min_width 72
                    textbutton "-10" style "ui_editor_button" text_size ui_editor.T(12) action Function(tab.grow_item, "w", -10)
                    text "가로 {}".format(_v["w"] or 0) style "ui_editor_text" yalign 0.5 min_width 80
                    textbutton "+10" style "ui_editor_button" text_size ui_editor.T(12) action Function(tab.grow_item, "w", 10)
                    null width 8
                    textbutton "-2" style "ui_editor_button" text_size ui_editor.T(12) action Function(tab.grow_item, "h", -2)
                    text "세로 {}".format(_v["h"] or 0) style "ui_editor_text" yalign 0.5 min_width 80
                    textbutton "+2" style "ui_editor_button" text_size ui_editor.T(12) action Function(tab.grow_item, "h", 2)
            if tab.has_text(_it):
                hbox:
                    spacing 6
                    text ("그림" if tab.field(_it) == "image" else "글") style "ui_editor_small" yalign 0.5 min_width 72
                    button:
                        style "ui_editor_button"
                        xsize 540
                        yminimum 32
                        action tab.text_input(_it["id"]).Toggle()
                        input value tab.text_input(_it["id"]) style "ui_editor_text" size ui_editor.T(15) length 200 xmaximum ui_editor.W(516)


init 990 python in ui_editor:
    ## 화면 자리 파일은 개발용이라 배포판에 넣지 않습니다.
    store.build.classify("game/" + SCREENS_META, None)
