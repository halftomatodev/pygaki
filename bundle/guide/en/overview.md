<!-- 원본: bundle/guide/parts/overview.md @ 13d6d29bd7 -->
# At a glance: where docs and files are

What is where in the bundle you downloaded, in a game project you made, and in the repository. Look here when you wonder "can I delete this file?" or "where is my work saved?".

## Where your work is saved

| What | Where | Good to know |
| --- | --- |
| Script (the source) | `ProjectName.flow.json` at the top of the project folder | Saved automatically on every change. **This is the source**, so always include it in backups. It is not included in the game's release build |
| Exported script | `game/script_flow.rpy` | The result made from the script. Exporting again overwrites it, so don't edit this file directly |
| Snapshots (version list) | inside the pygaki app on this computer | Kept automatically every 5 minutes when something changed, on export, and before importing (the latest 30 automatic snapshots). They don't move to other computers |
| Image positions | `game/ui_kit/stage_layout.rpy` | Positions saved with a line's [Move position]. Snapshots don't restore them |
| Values saved in pygaki editor (the in-game editor) | `*_layout.rpy` in each plugin folder (e.g. `ui_kit/title_menu_layout.rpy`, `screen_fx/screen_fx_layout.rpy`) | Take priority over the same value in the settings file (`*_config.rpy`). Set them aside and put them back when updating |
| Settings you edited | `*_config.rpy` in each plugin folder | Don't edit the engine files (`engine/`, `editor/`) |
| Originals before script edits, plugins before updates | `ui_kit_backup/` in the project folder | Kept before the pygaki editor changes parentheses in the script, and before the launcher's [Update plugins] replaces files (`plugins/`). For development, so leave it out of releases |
| Files the game and app exchange | `game/showpy_inbox.json`, `game/showpy_live.json`, `game/pykaki_preview.json`, `game/pykaki_goto.json`, `game/pykaki_screens.json`, `game/pykaki_menus.json`, `game/pykaki_menus_pending.json` | Link files that only appear during development. Don't put them in the game's release (they come back if deleted) |

When you build the game for release, leave out `*.flow.json`, `ui_kit_backup/` and the link files above. Each plugin's `README.md` is left out automatically when building.

## Inside the bundle you downloaded

| Where | What |
| --- | --- |
| `renpy.exe`, `launcher/`, `renpy/`, `lib/` … | the Ren'Py SDK as is (not in the add-on zip) |
| `launcher/game/pygaki_launcher.rpy` | the [Edit with pygaki], [pygaki guide] and [Update plugins] buttons on the launcher's first screen, and the "Basic (Vanilla)" / "Pygaki" choice when creating a project. It doesn't change Ren'Py's own files; it only adds this one file |
| `pygaki/template/` | the plugin template laid over new Pygaki projects |
| `pygaki/app/pygaki.exe` | the pygaki desktop app. Started on its own, it asks you to choose a project folder |
| `pygaki/pygaki_안내서.html`, `pygaki_guide_ja.html`, `pygaki_guide_en.html` | this guide (Korean, Japanese, English) |
| `pygaki/읽어주세요.txt` | short instructions (Korean) |
| `pygaki/LICENSE-pygaki.txt` | the pygaki license (GPL v3 or later) |
| `pygaki/LICENSE-EXCEPTION.md` | the game exception (distribute and sell your games freely) |
| `pygaki_넣는법.txt` | (add-on only) how to add it to and remove it from the SDK folder (Korean) |

To remove the add-on, delete `launcher/game/pygaki_launcher.rpy` (and its `.rpyc`) and the `pygaki` folder.

## Inside a new game project

| Where | What |
| --- | --- |
| `ProjectName.flow.json` | the script (saved by the app) |
| `game/script.rpy` | Ren'Py's default script. You can leave it (starting the game goes to the first box of the script) |
| `game/script_flow.rpy` | the script exported by pygaki |
| `game/images/`, `game/movies/`, `game/audio/` | images, webm videos, sounds. They appear in the app's pickers. Name files with English letters, digits and `_` |
| `game/gui/cursor/`, `game/gui/ctc/` | cursor and click-to-continue images (samples included) |
| `game/ui_kit/` | the plugin for title, choices, dialogue, cursor, image placement and the pygaki editor. Text effect and image transition files (`.glsl`) in `effects/`, camera move files (`.cam`) in `camera/` |
| `game/screen_fx/` | the screen shader plugin. `<name>_config.rpy` for each shader; names to hide from lists go in `shaders_off.txt` |
| `game/hotkeys/`, `game/splash/` | hotkeys, splash |
| `game/tl/None/common.rpym` | Korean for Ren'Py's common text (quit confirmation and so on) |

## Inside the repository (for people who want to change it)

| Where | What |
| --- | --- |
| `README.md` | about the repository |
| `pykaki/` | the pygaki screens (React + TypeScript). Code in `src/` |
| `pykaki/app/` | the desktop app (Electron). It uses the build of `pykaki/` as its screens |
| `pykaki/docs/GUIDE.md` | the app's [Help] (F1). Source of this guide's "Writing scripts with pygaki" chapter |
| `pykaki/docs/SPEC.md` | how pygaki is built (for people changing it) |
| `pykaki/public/effects/` | sample videos of text effects (used in this guide's "Effect samples" chapter) |
| `pykaki/i18n/` | the dictionary for the screen language button (`strings.tsv`) |
| `showpy/i18n/` | finds text missing from the pygaki editor dictionary (`extract_editor.py`). The dictionary is `showpy/game/ui_kit/editor/editor_lang.tsv` |
| `pykaki/licenses/` | licenses of fonts and libraries bundled in the app |
| `showpy/game/` | the four pygaki plugin folders (exactly as they go into a game's `game/`) |
| `showpy/docs/CUSTOM_GUIDE.md` | settings reference. Source of this guide's "Plugin customization guide" chapter |
| `showpy/docs/READ_ME_FIRST.md` | changes per version, install and removal, cautions |
| `showpy/docs/SPEC.md`, `DEV_RULES.md` | plugin structure and working rules (for people changing it) |
| `showpy/CHANGELOG.md` | what changed in each version |
| `showpy/game/*/README.md` | full description of each plugin's settings |
| `showpy/samples/`, `showpy/examples/` | sample cursor and click-to-continue images, sample pygaki scripts |
| `docs/LINK.md` | the formats the two programs agree on (script file, marks in the exported script, live link, effect files) |
| `bundle/` | making the bundle (`make_bundle.py`), launcher buttons (`launcher/`), this guide (`guide/`) |
| `bundle/guide/clips/` | the how-to videos in this guide (Korean screens; Japanese and English screens in `ja/`, `en/`). `pykaki/tools/record_guide_clips.cjs` opens the app and records them |
| `.github/workflows/` | app checks and Windows build; pushing a tag makes a Releases draft |

The repository's documents are in Korean. The Japanese and English versions of this guide are in `bundle/guide/ja/` and `bundle/guide/en/`.

## What to read first

| I | Read |
| --- | --- |
| just downloaded it | this guide's "Getting started" → "Writing scripts with pygaki" |
| wrote the script and want to adjust the game screens | "Using it with pygaki" in the "Plugin customization guide" |
| want to change the look with settings files | "Find at a glance" in the "Plugin customization guide" → each plugin's `README.md` |
| want to choose effects | "Effect samples" |
| want to add effects or code | "Changing it yourself" → `showpy/docs/DEV_RULES.md`, `ui_kit/effects/README.md` |
| am moving from an older version | `showpy/docs/READ_ME_FIRST.md`, `showpy/CHANGELOG.md` |

## Versions so far

| Version | Highlights |
| --- | --- |
| v1.0 | first bundle: Ren'Py SDK + plugins + launcher [pygaki로 편집] + pygaki app |
| v1.1 | app renamed to pygaki, app [Script]·[GUI], two shader slots (1 + 2) and [Apply from here], lines that change shaders and per-line transitions, cursor and click-to-continue image folders, title and ESC menu decoration, splash editing |
| v1.2 | edit the splash on screen (drag, edit text in place, add pages), effects on a single image, tag box (bold, color, pause, speed), development files left out of the bundle |
| v1.3 | seven new screen shaders (glitch, jitter, halftone, hologram, night vision, etc.), eleven text effects, text boxes (speech bubble, rounded frame), the pygaki editor's "UI text" tab, Korean common text |
| v1.4 | conditions and flags in scripts, copy, paste and duplicate boxes, handles on choice and condition branches (drag to reorder, delete), the effects folder and twelve image transitions, shader transitions (pixel sort, datamosh, TV static, etc.), nine more screen shaders (ripple, old film, fisheye, old camcorder, etc.), more text effects (speech bubble, karaoke, box behind, droplets, etc.), missing effects fall back to defaults instead of stopping, tag box (cards, sliders, sample tooltips), ruby, `{clear}`, speed as "characters per second", app [Effects]·[Shaders] galleries and hiding (hidden ones go to the bottom), pygaki as a desktop app only, this HTML guide |
| v1.5 | language button (Japanese, English), [Screen] tab and calling screens, voice card, find and replace, following flags, music and sound details, pause and shake lines, front/behind for shown images, choice questions, image name checks, [⇔ Beside game], shader block corruption, VHS worn tape |
| v1.6 | Edit shortcuts (change each function's key by pressing it in the game window, a warning on overlaps, added to the controls help list automatically), the splash controls guide follows the shortcut table, Japanese and English guides, removed the [⇔ Beside game] button (the automatic move in settings stays) |
| v1.7 | Ren'Py 8.6.1 support, flag looks (checkbox, radio, input box, part customization), flag input and answer input (free answer), flag values in dialogue, flags kept after endings, linked text boxes and corner warp, image effects vibrate and spring in, per-label HUDs, the scenes and characters tree, the condition panel, transparent video maker, [Fonts] screen |
| v1.8 | three bubbles around the box being edited (dialogue, font, flow) and done/cancel drops, HUD voice glow, retries and hints for answer input, icons (window, Windows exe), the bend wave image effect |
| v2.0-beta1 | First beta. One pygaki version number, the in-game editor is now called pygaki editor (three F9 modes, full window, border line, lists via [Choose in the pygaki app]), retro resolutions (PC-98, Y2K, Millennial, integer scaling) and Galmuri fonts, quick menu styling, About and Help in the ESC menu, continue the previous line, messenger bubble effect, Ren'Py 8.6 features (new jitter values, play-once + loop movies, music start position), sound and trimming for transparent movies, font management, adding and deleting items in the pygaki editor [Screen] tab |
| v2.0-beta2 | [Folders] and [Image tools] tabs in the app (file preview and sound playback, transparent movie, webm maker, pixel maker, icons), a 🖼 mark on canvas boxes for images behind text, row label widths in the [GUI] panel now match the game |
| v2.0-beta3 | the same size and rotate handles for every object in the pygaki editor (separate width and height), a layers window (drag or ▲▼ to reorder, hide), undo and text size in the [Dialogue] tab, staging moved into bubbles inside the box in the app, [🖼 Choose image], voice and effect picker windows, a [Voice-over] tab, [Next] for image and sound lines |
| v2.0-beta4 | camera lines in staging (whole screen or one image, a motion picker, a camera section in the [Effects] tab), renaming images, [Run from here], Delete removes a line and Shift+Delete a box, [Next] lists with descriptions |
| v2.0-beta5 | a [Camera effect] tab in image effects (appear with any camera motion such as zoom in, pan, tilt, rotate; wobble), text effects boiling and shaking, [❤️ Choose image], Ken Burns removed |
| v2.0-beta6 | image effects popup, rollin, boil, bob and sustained versions (pixel sort, datamosh, tape stretch), eight text effects (ransom note, floating and more), character width, keep until the box ends, cursor and click-to-continue for [All boxes], in-game menu card, title and splash background fitting, text box speech bubbles removed |
| v2.0-beta7 | [Image tools] gets Pattern maker and Video trim tabs, transparent video (`mask_`) detection and transparent video for title and splash backgrounds |
| v2.0-beta8 | Vertical writing for dialogue (font bubble [Special]), `{}` always shown as braces, vertical view in the text effect preview |
| v2.0-beta9 | Keep screen shaders on images and videos, sample grid for effects, click-to-continue offset, [Entrance]/[Lasting] sections for text effects, picking kept dialogue |
| v2.0 | Stable release (includes everything from beta1 to beta9). [Translate] tab and translation table (CSV, switch the language in the running game), language picker at the start of the splash, wide text fields in [GUI edit], [Screen size] in the WebM maker |
| v2.1-beta1 | Two blink text effects, per-line outline and shadow in the font bubble |
| v2.1-beta2 | Sticker maker, document maker, liquid pattern shader, camera scroll, script source files left out of game builds, license changed to GPL v3 or later with a game exception |
| v2.1-beta3 | Order ticket and receipt back in the document maker, three safety stickers, search fix in the picker windows, guide and videos brought up to date |

Details for each version are in `showpy/CHANGELOG.md`.
