################################################################################
## pygaki — 편집기: 메뉴 사본과 앱이 고친 값 (2026-12)
##
## 게임을 켜지 않아도 pygaki 앱에서 타이틀 메뉴 값, ESC 메뉴·퀵메뉴 항목 켜고 끄기를
## 고칠 수 있게 합니다.
##   pykaki_menus.json          게임이 지금 저장된 메뉴 값을 적어 둔 사본 (앱이 읽음)
##   pykaki_menus_pending.json  앱이 게임 없이 고친 값. 게임이 개발 모드로 켜지면
##                              받아서 저장하고 지웁니다.
## 형식은 pygaki 저장소의 docs/LINK.md 15장에 있습니다. 둘 다 배포판에는 들어가지 않습니다.
################################################################################

init offset = 1

init -7 python in ui_editor:

    import os
    import json
    import time

    MENUS_FILE = "pykaki_menus.json"
    MENUS_PENDING = "pykaki_menus_pending.json"

    class _Menus(python_object):
        def __init__(self):
            self.next = 0.0        # 다음에 파일을 볼 때 (1초마다)
            self.last = None       # 마지막으로 쓴 사본 글

    menus = _Menus()

    def _menus_path(name):
        return os.path.join(store.config.gamedir, name)

    def _quick_on():
        t = get_tab("custom_ui")
        if t is not None and getattr(store, "custom_ui", None) is not None:
            try:
                return bool(t.val("quick_menu"))
            except Exception:
                pass
        return bool(getattr(store, "quick_menu", True))

    def menus_snapshot():
        """지금 쓰는 메뉴 값 (저장 안 한 편집 포함). 실시간 상태의 menus와 사본 파일이 같은 꼴."""
        rv = dict(version=1, showpy=str(getattr(store.ui_kit, "VERSION", "")),
                  screen=[ int(store.config.screen_width), int(store.config.screen_height) ])

        tm = getattr(store, "tmenu", None)
        if tm is not None and tm.cfg("enabled"):
            has_labels = hasattr(tm, "label_items")
            for menu in ("title", "pause"):
                if menu == "pause" and not tm.pause_on():
                    rv[menu] = None
                    continue
                m = dict(items=_title_items(tm, menu))
                if has_labels:
                    m["background"] = _js(tm.screen_value("pause_background" if menu == "pause" else "background"))
                rv[menu] = m
            common = tm.common_values()
            rv["common"] = { k : _js(common[k]) for k in tm.EDIT_KEYS if k in common }
            if has_labels:
                rv["effects"] = [ [ _js(n), str(l) ] for n, l in tm.effect_names() ]
        else:
            rv["title"] = None
            rv["pause"] = None

        qm = getattr(store, "qmenu", None)
        if qm is not None:
            try:
                items = [ dict(id=str(it.id), text=str(it.text), hidden=bool(it.hidden)) for it in qm.all_items() ]
            except Exception:
                items = [ ]
            rv["quick"] = dict(on=_quick_on(), items=items)
        else:
            rv["quick"] = None
        return rv

    def _val(v):
        return tuple(v) if isinstance(v, (list, _plist)) else v

    def _put(d, k, v, keep_none=False):
        if v is None and not keep_none:
            d.pop(k, None)
        else:
            d[k] = _val(v)

    def menus_apply(p):
        """앱이 고친 값을 저장 안 한 편집으로 넣습니다. 꼴은 LINK.md 15장의 patch.
        {"title": {"items": {id: {키: 값}}, "labels": {id: {키: 값}}, "background": 경로},
         "pause": {같은 꼴, 항목 "hidden"}, "common": {키: 값}, "quick": {"on": 참/거짓, "items": {id: {"hidden": 참/거짓}}}}"""
        tm = getattr(store, "tmenu", None)
        if tm is not None and tm.cfg("enabled"):
            for menu in ("title", "pause"):
                m = p.get(menu) or { }
                eds = tm.edits_for(menu)
                for iid, d in (m.get("items") or { }).items():
                    e = eds.setdefault(str(iid), { })
                    for k, v in d.items():
                        ## hidden은 False도 적어야 저장한 True를 덮음
                        _put(e, str(k), v, keep_none=(k == "hidden"))
                    if not e:
                        eds.pop(str(iid), None)
                if hasattr(tm, "label_items"):
                    led = tm.state.label_edits.setdefault(menu, { })
                    for lid, d in (m.get("labels") or { }).items():
                        e = led.setdefault(str(lid), { })
                        for k, v in d.items():
                            _put(e, str(k), v)
                        if not e:
                            led.pop(str(lid), None)
                    if "background" in m:
                        tm.state.screen_edits["pause_background" if menu == "pause" else "background"] = m["background"] or None
            for k, v in (p.get("common") or { }).items():
                _put(tm.state.default_edits, str(k), v)
            tm.state.edit_serial += 1

        q = p.get("quick") or { }
        qm = getattr(store, "qmenu", None)
        if qm is not None and q.get("items"):
            for iid, d in q["items"].items():
                if "hidden" in d:
                    qm.state.edits.setdefault(str(iid), { })["hidden"] = (True if d["hidden"] else None)
            qm.state.edit_serial += 1
        if "on" in q:
            t = get_tab("custom_ui")
            if t is not None and getattr(store, "custom_ui", None) is not None:
                t.put("quick_menu", bool(q["on"]))
            ## 지금 게임에도 바로
            if not getattr(store, "main_menu", False):
                store.quick_menu = bool(q["on"])

        store.renpy.restart_interaction()

    def _menu_tabs():
        return [ t for t in (get_tab("title"), get_tab("quick"), get_tab("custom_ui")) if t is not None ]

    def _menus_dirty():
        try:
            return any(t.pending() for t in _menu_tabs())
        except Exception:
            return True

    def _save_menu_tabs():
        """메뉴 탭(타이틀, 퀵메뉴, 커서/퀵메뉴 보이기)만 배치 파일로 저장. 다시 불러와야 하면 True."""
        saved = [ ]
        reload = False
        for t in _menu_tabs():
            if not t.pending():
                continue
            info = t.layout_file()
            if info is None:
                continue
            for fn, text in (info if isinstance(info, list) else [ info ]):
                store.ui_kit.write_text(t.file_path(fn), text)
                saved.append(fn)
            if t.after_save():
                reload = True
        return saved, reload

    def _write_snapshot(force=False):
        try:
            text = json.dumps(menus_snapshot(), ensure_ascii=False, indent=1, sort_keys=True)
        except Exception:
            return
        if not force and text == menus.last:
            return
        try:
            store.ui_kit.write_text(_menus_path(MENUS_FILE), text)
            menus.last = text
        except Exception:
            pass

    def menus_tick():
        """1초마다 (live_tick): 앱이 남긴 값이 있으면 받아서 저장하고, 저장된 메뉴 값이 바뀌었으면 사본을 새로 씀."""
        now = time.time()
        if now < menus.next:
            return
        menus.next = now + 1.0

        path = _menus_path(MENUS_PENDING)
        if os.path.exists(path):
            ## 읽는 사이에 앱이 다시 쓰지 않게 이름을 바꿔서 가져옴
            grab = path + ".applying"
            try:
                os.replace(path, grab)
                with open(grab, encoding="utf-8") as f:
                    p = json.load(f)
                os.remove(grab)
            except Exception as e:
                msg("pygaki 앱이 고친 메뉴 값을 읽지 못했습니다: {}".format(e))
                return
            ## 게임 안에서 고치던 값도 같이 저장되므로 먼저 있던 편집도 그대로 둠
            ## 렌파이 안의 dict는 RevertableDict라 json이 만든 보통 dict는 isinstance(p, dict)가 거짓
            menus_apply(p if hasattr(p, "get") else { })
            try:
                saved, reload = _save_menu_tabs()
            except Exception as e:
                msg("pygaki 앱이 고친 메뉴 값을 저장하지 못했습니다: {}".format(e))
                return
            _write_snapshot(force=True)
            if saved:
                msg("pygaki 앱에서 고친 메뉴 값을 저장했습니다: " + ", ".join(saved))
            if reload:
                store.renpy.reload_script()
            return

        if not _menus_dirty():
            _write_snapshot()


init 990 python in ui_editor:
    ## 개발용 파일은 배포판에 넣지 않습니다.
    store.build.classify("game/" + MENUS_FILE, None)
    store.build.classify("game/" + MENUS_PENDING, None)
