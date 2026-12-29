<!-- 원본: pykaki/docs/GUIDE.md @ 26cbbd3d55 -->
# pygaki user guide

A tool for writing Ren'Py scripts with boxes and lines and exporting them as Ren'Py script files (`.rpy`).

**Where to open it**: in the Ren'Py launcher of the pygaki bundle, select a project and press **[Edit with pygaki]**.

Button names here are the names shown when the language button is set to English.

---

## 1. A tour of the screen

- **Top row, left**: the big tabs **[Script | GUI | Screen | Effects | Shaders | Font | Folders | Image tools | Voice-over | Translation]**, and next to them the **game connection button** (light blue "● Connected to game" when attached to the game, yellow "◐ Game reloading" while the game rereads a changed script (it reattaches by itself when done), gray otherwise. Click it to go to GUI).
- **Pink group** (tab row, right of the game connection button): the project title (click to edit), **[Run in Ren'Py]**, **[Run from here]** and **[Follow script]**. A button that is on has a light pink background. [Run in Ren'Py] is dimmed and can't be clicked while the game is running ("Running"). [Run from here] shows the game starting at the line you are writing (or the selected box). [Follow script] switches on/off each time you click it.
- **Second row menu** (from the left): undo and redo arrows, **[Focus]** (light purple button), settings, **Help**, Find, then file New/Open/Save/Save as, project folder (Reload, Other project), Save version/Versions, and .rpy export. Together with the tabs they float in the center as translucent groups, and a button gets a white background when the mouse is over it.
- **Left**: **Scenes and characters** (scenes (labels) with their boxes, and characters, in one tree), box and layout buttons, **Check** (errors and warnings that come up on export; click to go to that box), Ren'Py project info (project, script file, save state, number of images and sounds found), **Script** (the script to be exported; [Expand] to see it, [Copy], [Export.rpy]), Settings. Each group is a rounded card.
- **Right**: the same kind of cards as the left, without tabs. The flags and conditions cards are always at the top; click a box and you get the box, HUD, text effects, voice, and cursor and click-to-continue cards; click ◐ Shader and you get the shader and transition cards. Dialogue, staging and next flow are written **inside the box**, not in the right panel (chapter 3).
- **Panel size**: hover the border between the left or right panel and the canvas and the cursor becomes ↔. Drag to change that panel's width; double-click the border to reset only that panel. Panel borders in [GUI], [Effects] and [Shaders] drag the same way. **[Start size]** in the left "Settings" resets the panels of every screen at once, and **[Lock]** keeps them from changing when dragged. Sizes and the lock are remembered in this app.
- **Center canvas**: boxes and lines. Zoom with the mouse wheel and drag an empty spot to pan. The **＋ − ⛶** buttons next to "Canvas controls" at the top left also zoom in and out and fit all boxes in view, with the minimap below them. The small **‹ ›** button right next to [Fold all] at the top of each panel folds and unfolds the left and right panels separately. A folded panel leaves only an unfold button at the canvas edge (they stay folded next time).

The first time you open it, a sample script ("A rainy day") is loaded. Press [New] to start with an empty script.

### Help and ⓘ
- The screen keeps long explanations out of the way. Hover the small **ⓘ** next to a panel name for a one- or two-line note; click it to open that part of this help.
- Open this help any time with **[Help]** in the second row menu or **F1**. It has a table of contents on the left and a search field at the top. Close it with Esc or [Close].
- The help is the same text as the pygaki guide and follows the screen language.
- Hovering a button also shows a short note on what it does.

### Canvas controls at a glance
<!-- clip canvas-nav | Zoom with the mouse wheel, drag an empty spot to pan, and press ⛶ at the top left to fit all boxes. -->

The same list is under **Canvas controls ⓘ** at the top left of the canvas.
- **Double-click** a box to write right inside it. Double-click a dialogue line, title or choice to go to that field. Finish with Esc or a click on an empty spot.
- Click a box once to change settings like label, text effects, voice and cursor on the right.
- **Double-click** an empty spot on the canvas to make a new box.
- Drag the dot (●) under a box onto another box to connect them. Drop it on an empty spot to make a new connected box.
- **Double-click** a line to switch jump ↔ call.
- **Shift+drag** to select several boxes, **Shift+Delete** to delete them. Inside a box, plain **Delete** removes one empty line (they are separate so you don't delete a box by mistake).
- Boxes in the same label (scene) share a color. Labels are managed in the "Scenes and characters" tree on the left.
- Click **◐ Shader** at the top right of a box or label to set screen shaders on the right. Dialogue sound and speed are set per line in the font bubble inside the box; cursor and click-to-continue in the card on the right.
- Click a card's title to fold it down to its name.

## 2. Basic concepts

| Term | Meaning |
|---|---|
| **Box** | a group of dialogue. You can write several lines in it. |
| **Line** | one of: narration, character dialogue, show or hide image, music, sound, pause, shake, camera, change flag (⚑), flag input (✎), raw command (⚙), note (#), return (↩) |
| **Connection line** | where to go after a box |
| **label (scene)** | a unit that groups several boxes. It becomes one Ren'Py `label`. Boxes in the same label have the same background color. |

## 3. Writing the script

### Registering characters
<!-- clip char-add | Open the "Scenes and characters" card, press [+ Character], type the name, change the id below to English letters, then Enter. -->

Press **[+ Character]** on the "Characters" row of the **Scenes and characters** tree on the left. Edit a character with ✎ on its row (or double-click, F2) and delete it with ✕.
- **Color**: name color (exported as `Character(..., color=)`)
- **id**: the Ren'Py variable name. Use only English letters, digits and `_`. E.g. `a`, `alice`
- **Name**: the name shown on screen. E.g. Alice. To use a name the player typed, link it from the flag's input box look (see "Flag input" below).

Narration doesn't need to be registered.

### Making boxes
<!-- clip box-new | Double-click an empty spot on the canvas to make a new box, then type right away in the dialogue field on the right. -->

- **Double-click an empty spot** on the canvas to make a new box. Double-clicking inside a label's background puts it in that label.
- You can also use **[+ Box]** in "Boxes and layout" on the left.
- **Copying boxes**: select boxes (drag to select several), press **Ctrl+C**, then **Ctrl+V** to paste where the mouse is on the canvas. **Ctrl+D** duplicates the selected boxes right beside them. Lines between boxes copied together are reconnected between the new boxes; lines to other boxes still point to the original boxes. New boxes get new names (like n07), so they don't clash in the script. When the cursor is in a text field, Ctrl+C/V copies only text. You can paste between two script windows too (lines to boxes the other script doesn't have are cut). One Ctrl+Z removes everything pasted.

### Writing inside a box
<!-- clip box-write | Double-click a box → Ctrl+Enter at the end of a line for a new line → type → Esc to finish. -->

- **Double-click** a box and the view glides and zooms in on it, with the cursor on the line you double-clicked. The box looks the same as when viewing; just edit the text in place.
- A small set of buttons sits **outside to the left** of the line with the cursor.
  - **←** handle: drag to reorder lines
  - **Line type (dialogue bubble)**: press **Alt+←**, or tap the handle (←) at the left of the line without dragging it, and five groups flow out. Move with **↑↓** (going past the end of a group moves to the next one) and confirm with **Enter**. Jump between groups with **Tab** (Shift+Tab to go back) or **←→**. **Esc** or **Alt+←** again returns to your text without choosing. You can also click
    - **Dialogue**: narration, ↳ Extend previous line (on click, the text continues after the previous line), and your characters
    - **Audio & Visual**: 🖼 Show image, 🙈 Hide image, 🎵 Music, 🔊 Sound
    - **Staging**: ⏸ Pause, 💥 Shake, 🎥 Camera
    - **Flags**: ⚑ Change flag, ✎ Flag input
    - **Other**: ⚙ Raw command, # Note, ↩ return (ends this scene in the middle of a box)
  - **✕** delete the line. Add a new line with **Ctrl+Enter**. An empty line or a staging line can also be deleted with **Delete** (if there is text, only characters are deleted).
- On a choice or condition line, the set **⠿ ◆ Choice (◇ Condition) ＋ ✕** appears outside to the left too. Drag ⠿ to reorder (the lines stay attached), ＋ adds one right below, ✕ deletes it. Deleting the last one with ✕ removes the choices (conditions) entirely and returns to **→ Next box** (connected to the box it was connected to; undo with Ctrl+Z). When hovering, ⠿ shows to the left of lines while viewing too.
- Click a line such as an image, music or camera line and its fields appear **outside the box on the right**. Picking files, listening and choosing effects all happen there.
- **Outside the box on the right**, the **next flow** (flow bubble) is folded into one small green drop **→**. Click it or press **Alt+→** and the items flow out: **To next box**, **End (return)**, **Choices** (goes to the first choice field), **Condition** (goes to the first condition field), **Answer input** (goes to the question field), **Call a screen**, **Continue after call**, and **Keep writing in the next box** (goes to the connected box, or makes and connects a new one; with choices or conditions, the first branch that isn't connected yet). Hover a card or select it with the arrow keys to see a note, a moving sample and the exported script. Which box it leads to is set by dragging a line on the canvas.
  - **Alt+→**: unfold the next flow and enter it from the keyboard. Choose with the **arrow keys**, confirm with **Enter**. Press **Esc** or **Alt+→** again to fold it back into the drop and return to your text. Clicking a text field leaves it unfolded; press **Alt+→** then to go back into the flow bubble. Hover the title (Next flow) to see the shortcuts.
  - **＋ Continue in a new box**: makes and connects a new box where nothing is connected yet, moves to it and lets you write right away.
  - **Ctrl+Shift+Enter**: continue in the next box. Goes to the connected box, or makes a new one and moves there. Keep pressing it to write box after box.
- **Ctrl+Enter**: new line below with the same speaker
- **Esc** or a click on an empty spot: finish editing. The view returns to where you were looking.
- Outside the left of the line you're editing, a small drop with just the handle (←) and delete (✕) floats and slowly wobbles. Add new lines with Ctrl+Enter.
- At the height of a line you're typing in, two small light gray drops **✓ ✕** pop out outside the right of the box and slowly wobble (they don't cover the dialogue). **✓** (done) is the same as Ctrl+Enter (new line below with the same speaker) and **✕** (cancel) the same as Esc (finish editing), so you can click them too. Hover a drop to see its shortcut. Text is saved as you type, so cancelling keeps it.

<!-- clip line-kind | On a new line press Alt+←, pick the character with ↓ (in the sample "앨리스" = Alice) and press Enter: the line becomes her dialogue. -->

<!-- clip flow-choice | Press Alt+→ to open the next flow, pick "Choice" with ↓ and Enter, then type the first choice. -->

### Text styling and pacing (font bubble)
<!-- clip tag-style | Select the line (Home, Shift+End), open the font bubble with Alt+↑, then press **B** (bold) and a color. The selected text is wrapped in tags. -->

- When the cursor is in a dialogue or narration field, the **font bubble** (text style) is folded into one small purple drop **↑** **outside the box at the top right**. Click it or press **Alt+↑** to unfold it (Alt+↑ again or Esc folds it). The dialogue, font and flow bubbles can all be open at once (**Alt+↓** does all three), and all fold when you finish editing the box.
- Unfolded, it shows all rows: text, font, opacity, letter spacing and char width, outline, shadow, effect, progress, speed, special (ruby, vertical writing), voice-over, dialogue blip and text box. Each row has a bold gray name on its left.
- Hover a progress, speed, opacity or letter spacing button for a moment and a **tooltip** shows the tag, a note, and sample text appearing letter by letter with that tag (click waits show ▼ and move on by themselves). While you drag a slider, the sample plays with that value.
- Select text and press a button to wrap just that part in a Ren'Py text tag. With nothing selected, it inserts a pair of tags and puts the cursor between them.
  - **B I U S**: bold `{b}`, italic `{i}`, underline `{u}`, strikethrough `{s}`. Shortcuts **Ctrl+B / Ctrl+I / Ctrl+U**. If you're already inside that tag, press again to remove it (select only the middle to remove it from just that part).
  - **Size**: **가−** and **가+** make it 10 smaller or larger (`{size=-10}`, `{size=+10}`, changes each press). Type `30` (that size), `+10`, `-10` or `*1.5` (1.5×) in the middle field and press Enter.
  - **Color**: opens a palette. 32 basic colors, this project's colors (the dialogue window's default text color, character name colors), 8 recently used colors, a `#rrggbb` field and [Custom]. Move with ←↑→↓ and choose with Enter. If you're already inside a color tag, only the color value changes; remove it with [Remove color].
  - **Progress**: [Click-to-continue] `{w}`, [Brief] `{w=0.5}` (the number is selected when inserted, so you can type the seconds right away), [Wait with line break] `{p}`, [Auto] `{nw}` (goes at the end of the text), [Up to here at once] `{fast}`, [Clear and continue] `{clear}`, [Flag value ▾] (below)
    - **Clear and continue**: waits for a click here, then makes the earlier text **invisible while keeping its place**, and the same speaker goes on. Line breaks and spaces stay as written, so the next text appears in its own place (second line, third line …). E.g. `line 1{clear}`(break)`line 2{clear}`(break)`line 3`: line 1 appears; on click it disappears and line 2 appears in the second row; on the next click only line 3 appears in the third row. The export splits it there into several lines by the same speaker. Tags that span the split (bold, color, speed) are reopened in each part, and line settings like text effects and dialogue sound are repeated on each part. Moving the dialogue in pygaki editor (the in-game editing screen) and receiving it in pygaki works only on the first part.
    - **📌 Until box ends**: when on, this line stays on screen until the box ends, even after the next line appears. Give each line its own position and you can bring up several texts on one screen, one after another. Lines with it on show 📌 (in the script, `retain=True`).
    - **Flag value**: pick a flag in [Flag value ▾] and something like `[love]` goes in; in the game the value at that moment shows (e.g. `Affection is now [love]`, `[pname], hi`). On the canvas it is a green chip, and the preview shows the start value. It works in choice text too. A `[name]` that is not in the flag card is reported by [Check]. To write a literal `[`, use `[[`.
  - **Speed**: move the slider with nothing selected and the **whole line** appears at that many characters per second; select text first and it applies to the **selected text only** (`{cps=20}`). [Normal] removes it. With the whole line at 0 the text appears at once and the entrance effect plays on all letters together (its pace is the effect's duration).
  - The rows below are always visible too.
    - **Opacity**: drag the slider or type a number to make the selected text faint `{alpha=0.5}`. At 1 the tag is removed.
    - **Letter spacing**: drag the slider or type a number (pixels) to widen the space between characters (negative narrows it) `{k=2}`. At 0 the tag is removed.
    - **Char width**: makes the selected letters 0.5 to 2 times as wide `{hscale=0.8}`. At 1 the tag is removed. Works only in dialogue in games with the pygaki plugin.
    - **Outline, shadow**: set the outline thickness with the slider and its color next to it, and it applies to the **whole line**. [Game default] goes back to the game's text style. For the shadow, turn it on and set color, opacity, and horizontal and vertical distance. The **selected text** field changes only the outline color of the selected text `{outlinecolor=#rrggbb}` (visible only if there is an outline). You can't change these on a line whose text effect uses the outline layer, such as color trail or karaoke.
    - **Font**: with the game folder connected, pick a font file from `game` and `game/fonts` to change only the selected text `{font=file}`.
    - **Effects**: put a text effect on just the selected text `{shader=shake}text{/shader}`. The list shows the text effects that are turned on; open it again and choose [Remove effect tag] to remove it. The rest of the line appears with the line's text effect, or one character at a time if the line has none (on export `effect="typewriter"` is added to that line automatically; without it Ren'Py stops at that line). Effects that use outline layers, like color trails, can only apply to the whole line, so they aren't in the list. After choosing an effect, a **[Details]** button appears beside it; click it to open that effect's sliders. Move a slider and release it, and it is written into the tag like `{shader=wave:u__amplitude=8}`; press ↺ to reset just that value (with the cursor inside that tag). Can't be used in choice text (the [Check] card on the left tells you).
    - **Special**: [Ruby] and [Vertical writing]. With **Vertical writing** on, this line runs top to bottom in the game, with rows going right to left (the dialogue window stretches to the screen height and loses its background; inside the box it still looks horizontal). `{ }` typed in text shows as plain braces in the game too. Tags like `{space=30}` or an inline image `{image=name}` still work if you type them by hand.
    - **Ruby**: put small text above the selected text `{rb}text{/rb}{rt}reading{/rt}`. With nothing selected, it goes above the previous character. Put the cursor inside ruby text and a **[Ruby text]** row appears to set its size and color right there `{rt}{size=14}{color=#ffcc00}reading{/color}{/size}{/rt}` ([Default] removes both). The pygaki plugin places it right above the main text of each dialogue line, and adds the same effect to ruby so dialogue with text effects doesn't stop. If the game sets `yoffset` of `style ruby_text` itself, that value is used.
- Tag text stays visible in the text field. See the result in the text effect field's preview and in the game (the preview draws effects on selected text with the same shaders as the game; ruby is shown as small text rather than placed above, inline images aren't shown, spacing is approximate). In boxes you're not editing, tags look faint and the text inside gets bold, italic, underline, color and opacity (size stays the same so the box shape doesn't change).
- Size, color, font and entrance effect in the text effects card apply to the **whole line**; the text, font and effect rows of the font bubble apply to the **selected part only**.
- If your selection would cross another tag (e.g. spanning the inside and outside of `{b}`), it doesn't insert and tells you.
- If text tags are turned off in the left settings, the font bubble shows only [Turn on].

### Staging (images, music, sound, pause, shake, camera)
<!-- clip stage-bg | On a new line press Alt+←, choose "🖼 Show image", then type the image name (`bg room`) in the field on the right. -->

You don't need to know Ren'Py commands. On a new line (Ctrl+Enter) press **Alt+←**, choose a line type, and fill in the fields that appear to the right of the box. The Ren'Py command that will be exported is shown in green below them.

| Line type | Fields | Exported command |
|---|---|---|
| 🖼 **Show image** | image, effect, keep on, next | `scene bg room with fade` · `show a smile with dissolve` |
| 🙈 **Hide image** | image to hide, effect | `hide a with dissolve` |
| 🎵 **Music** | play/play next/stop/seek, file, start second, fade-in seconds, repeat, next | `play music "audio/rain.ogg" fadein 2.0 noloop` · `queue music "audio/b.ogg"` · `stop music fadeout 1.0` |
| 🔊 **Sound** | play/stop, one at a time/overlapping, file, next | `play sound "audio/door.ogg"` · `play audio "audio/door.ogg"` · `stop sound fadeout 1.0` |
| ⏸ **Pause** | seconds (empty waits for a click) | `pause 1.5` · `pause` |
| 💥 **Shake** | shake vertically / shake horizontally / white flash | `with vpunch` · `with hpunch` · `with Fade(0.1, 0.0, 0.5, color="#fff")` |
| 🎥 **Camera** | move, target (whole screen/one image), seconds, values, next | `$ cam_fx.move(…)` (pygaki plugin) |

**Choosing an image** (Show image line)

1. Press **[❤️ Choose image]** and a window shows the images and videos in the game folder. Type a name in the search field, pick a character to see only their expressions, or press **[Background]** to see only backgrounds. You can switch between a list and large pictures.
2. Double-click an image or press Enter to put it in the line. For a file outside the game folder use **[📂 Pick file]** (it asks before copying it to `game/images`, or `game/movies` for videos).
3. An image whose name starts with `bg` is a background. With **[Clear other images]** on, everything on screen is cleared and the background is laid down (`scene`); with it off, only the background changes and other images stay.

- **Renaming an image**: ✎ or F2 in the window. The file is renamed and the script lines that used the name are updated too. If you pick a file whose name doesn't suit Ren'Py (capital letters, non-English letters and so on), the name field opens first.
- **Effect**: the button opens a window where cards move when you hover them. Set the duration and values right there in the **[Details]** card on the right.
  - **[Image effects]**, entrance: instant, dissolve, fade to black, and the image effects in the game's effects folder. Effects hidden in the [Effects] tab don't appear.
  - **[Keep on]**: keeps a screen shader (glitch, hologram, liquid pattern and so on) on **this one image only**.
  - **[🎥 Camera effect]**: the image appears with a zoom, pan, rotation or other move and settles in place. It can be combined with an image effect.
- **Next**: when to go on after this line: **Instant**, **Until click**, **After seconds**, and for videos, music and sounds also **When it finishes**.
- **Position, size and front/back order** are set on the game screen (see "Move position" below). A line whose order you changed shows "Order N ✕"; press ✕ to go back to the default (the image shown last is in front).
- **Music**: **play** cuts the current track and starts right away; **play next** starts when the current track ends. **Fade-in** is the seconds the volume takes to rise (empty is immediate); **repeat** is the game default (music repeats), on or off. **Start** is the second to play from (empty is the beginning; on repeat it starts from that second again). For **stop**, an empty fade-out is 1 second and 0 stops at once. **Seek** moves the current track to that second without cutting it (from Ren'Py 8.6; does nothing in 8.5 games).
- **Sound**: **one at a time** (sound) cuts the previous sound; **overlapping** (audio) lets several play together. Stop stops the kind you chose. Listen with ▶ in the sound list and click a name to use it.

### Camera
<!-- clip camera-move | On a new line, press Alt+← → "🎥 Camera" → [▾] next to the move name → find zoomin in the window and double-click it. -->
A 🎥 **Camera** line moves the whole screen or one image as if filmed by a camera. It works in games with the pygaki plugin.

1. On a new line press Alt+←, then Staging → **🎥 Camera**.
2. Press **[▾]** next to the move's name to open the picker. Each card plays the move on the background that comes before this line.
3. Under the **target**, choose the whole screen or one image, then set the seconds and sliders. The preview below moves right away. For one image, click the preview to set the pivot.
4. **Next** starts as **When the move ends**. Choose **Instant** and the next dialogue appears while the camera is still moving.

| Move | What it does |
|---|---|
| Zoom in / Zoom out | move closer / back away |
| Pan (sideways) / Tilt (up and down) | move the view sideways / up and down |
| Scroll (vertical/horizontal) | slides the image in one direction by a set number of pixels. Good for sweeping over a long background |
| Rotate / Dutch angle | turn / leave at a slant |
| Shake | shakes for the set seconds, then stops |
| Handheld / Boil / Float | keep going after the move ends. Stop them with Reset |
| Reset | puts all moving, scaling and shaking back to the start |

The final look stays until the next camera line. **[Hide empty edges]** enlarges the picture slightly so no empty edge shows. You can also browse the moves under **[Camera]** in the [Effects] tab.

- Put **image files** in the game's `game/images/` folder with matching names.
  - Backgrounds: `bg name.png` (e.g. `bg room.png`)
  - Characters: `characterid expression.png` (e.g. with character id `a`, `a smile.png`)
  - Image names are safest in lowercase English letters, digits and `_`.
- Put **sound files** in the `game/audio/` folder and write only the file name. (e.g. `rain.ogg`)
- **Attributes** (expressions) on character dialogue use the same images. `a smile "line"` switches to `a smile.png`.

### Voice
Link a voice file to each line of dialogue or narration. Click a box and press **[Turn on voice]** in the **[Voice]** card on the right (it turns on for the whole script).

- Once on, every line gets a **number** within its label. A number never changes, even if you add or move lines; a new line gets the next number after the largest in that label.
- **File name rule**: `characterid_label_number` (e.g. character `mina`, label `ward`, number 12 → `mina_ward_012.ogg`; narration is `narrator_ward_013.ogg`). Put a file with this name in `game/audio/voice` and it is linked automatically (upper or lower case doesn't matter).
- **Picking a file yourself**: while writing a line inside a box, press Alt+↑ and click 🎙 on the **[Voice-over]** row to open the voice picker. Choose a file on the left, listen while watching the waveform on the right, and press Enter to use it. **[By name]** drops the chosen file and goes back to the name rule.
- To see and play all the voices in the script, use the **[Voice-over]** tab at the top (chapter 7-4).
- **[Renumber]** (Voice-over tab): numbers the lines of each label from 1 again. Files linked by name are renamed to the new numbers too (it shows the list first).
- In the script, `voice "audio/voice/mina_ward_012.ogg"` goes right before the line. Dialogue split with `{clear}` plays the sound on its first part.

### Shaders (on boxes and labels)
Shaders that cover the whole game screen (ASCII, VHS, Game Boy …) are set per box or label. Only works in projects with the pygaki plugins (the "pygaki plugin link" in the left [Settings]).

- Click **◐ Shader** at the top right of a box or label frame and the right panel turns into the shader picker. Click again or use [← Back to box] to return.
- **[Set on this box]**: choose slot 1 and slot 2. The two slots are shown stacked. If both are "None", shaders are off in that box.
- **Set on a label** and it applies to all boxes in that label. Anything set on a box itself comes first. If neither the box nor the label sets one, it looks as the game settings say.
- The button color tells you: filled color is set here; a dotted border is a box following its label.
- **Transitions**: transitions when a box starts and ends. Going from box to box, the next box's "on start" is used first; if that is **None**, the previous box's "on end" is used. The chosen transition plays even if the shader is the same. Only when both are **None** does it continue without a transition. When you first set a shader on a box, both start as **None**. Like shaders, transitions are chosen from a list: **TV off/on**, **Pixel sort**, **Datamosh**, **TV static**, **Test pattern**, **Tape stretch**, **Blink**, **Bend wave**, **None** (instant change). TV static (noise covers and clears), test pattern (a broadcast test screen shows briefly), tape stretch (the screen waves and stretches) and blink (flashes a few times) play while going from the previous box's last screen to this box's first screen, and the shader changes when the noise is thickest, when the test pattern ends, at the greatest stretch, and at the middle blink. Bend wave spreads a colored wave that bends the previous screen, and this box's first screen appears where it has passed; the shader changes about halfway through. These five also need effect files with the same names in the game's effects folder. When you choose an image transition, that effect's details appear below it. For blink, choose **Color**, **Count**, **On ratio**, **Fade out** and **Coverage**; combined with **Image transition time** below (from 0.1 s) it shows like "one blink 0.20 s". Pixel sort and datamosh are **crashes**. The previous box's last screen (drawn through all lines of that box, including images only shown after dialogue) breaks, freezes broken for a moment, then cuts abruptly to this box's first screen (drawn through the opening background and show lines). The two screens aren't blended, and the shader changes at the cut. The time is set with the **Image transition time** slider below (the first 40–45% is breaking, the rest frozen; at 1.4 s, about 0.6 s breaking and 0.8 s frozen). Pick the direction it breaks in **Direction** right below the chosen transition: datamosh (the previous screen melts as blocks get dragged, like a video that lost its keyframes, with the outline of this box's first screen showing through) has **Rotate** (blocks swirl) and **Spread** (dragged outward from the center); pixel sort has **Horizontal**, **Vertical**, **Rotate** (bands around a circle) and **Spread** (bands outward from the center). The transition plays after the opening background, show and hide lines of the box are drawn, and their "how it appears" is not used. These two need the effect files `pixelsort` and `datamosh` in the game's effects folder (included in new projects; otherwise add them from the [Effects] screen). When you choose TV, **[Details]** below it changes the off time, black screen, on time, scanline thickness, glow, static and volume for this box (label) only. Going to a box with no shader set, the previous box's "on end" still plays. Places set to "dissolve" or "as game settings" in older versions keep playing that way and show "old value" in the field. Choosing either option changes it.
- The picker lists the shaders in the connected game folder (the default shaders if not connected). If you added a new shader to the game, start the game once and press [Reload] to see it in the list.
- The shader panel has three cards: **Shader** (slots 1 and 2), **Transition**, and **Lines that go into script_flow.rpy** (code written at the first line of that box on export).
- Boxes with no shader set show what currently applies below the card: "Now: label's …" or "Now: as game settings".
- If the game uses older plugins, the panel tells you in orange: details need screen effects (screen_fx) 5.5, pixel sort and datamosh need 5.6. Anything unsupported is exported as TV off/on.
- **Details**: after choosing a shader in slot 1 or 2, unfold **[Details]** right below it and change values with sliders. Changed values are used only in this box (label); ↺ resets just that value. Unchanged values follow the game settings (edit those starting values in [GUI] → shader defaults while watching the game screen). Changing to another shader clears that slot's values. Works from pygaki plugin screen effects (screen_fx) 5.5.
- In the **[Shaders]** screen at the top, browse each shader's sample and sliders (not saved) and turn shaders on or off. [Transitions] plays an approximation of TV off/on, and plays pixel sort and datamosh on sample images.
- **[⚠ Apply to all boxes]** at the bottom of the shader card puts the current shader on every label (settings made on individual boxes are cleared). **[⚠ Delete all]** removes shaders from the whole script. Both ask first and can be undone with ↶.

### Dialogue sound and speed (per line)
This is the sound made as letters appear (such as typing) and how fast the text appears. While writing a line inside a box, press **Alt+↑** to open the font bubble and set them.
- **[Speed]**: move the slider with nothing selected and the whole line appears at that many characters per second. 0 is all at once, and **[Normal]** follows the game setting. Works without the plugin.
- **[Dialogue blip]**: **[All dialogue]** follows the sound all lines share (the character's sound → the game default); **[This line only]** picks a sound from the audio folder, or off, for this line. Listen with ▶. It is exported only with the pygaki plugin link on.
- You can apply this line's speed and sound to the other lines in the same box at once (undo with ↶).

### Cursor and click-to-continue
Choose them in the **Cursor and click-to-continue (CTC)** card of the box editor. Works in projects with the pygaki plugin. Both start as None.
- For each, choose **[All boxes]** / **[This box only]**, then click an image set in the pictures below. **None** at the far left turns it off.
- A value chosen under **[All boxes]** applies to the whole script, starting from the logo screen when the game opens. Choosing None here goes back to the default (none).
- **[This box only]** changes just that box. None turns it off in this box even if there is an [All boxes] value. The next box doesn't inherit from the previous one; it goes back to the [All boxes] value.
- **Image sets**: each folder in game/gui/ctc and game/gui/cursor is one set (its images play in name order). The set in a new project is the **sample** (a twinkling star, a rainbow arrow). The cursor changes only when it is a software cursor.
- **[⚠ Delete all]** at the bottom of the card clears the per-box values from the whole script (back to the [All boxes] value). It asks first, and ↶ undoes it.
- Dialogue sound and speed set on boxes or labels in older versions are moved to that box's dialogue lines when the script is opened, and cursor and click-to-continue set on a label are moved to that label's boxes.

### Adding image and sound files
The app copies the files your game uses into the game folder.
- **Images and videos**: **[📂 Pick file]** in the [❤️ Choose image] window of a Show image line. Images go to `game/images`, webm videos to `game/movies`.
- **Sounds**: **[📂 Pick file]** on a music or sound line. They go to `game/audio`.
- If the name is taken, `_2` is added. Give images used as backgrounds a name starting with `bg` (e.g. `bg room.png`).

**Dialogue lines hold only text.** To change an expression, put a Show image line before the dialogue and choose that character's image (e.g. `a smile.png`). Expressions added to dialogue lines in older versions appear next to the line as "expression smile ✕" and are still exported (click to remove).

### Run from here, Move position (app)
- **[Run from here]** at the top moves the game to the line you are writing (or the first line of the selected box). If the game isn't running, it starts it first.
- **[Move position]**: while connected to the game, dialogue (below the text effects card on the right), Show image lines and choices have this button.
  1. Press it and the game goes to that line and opens pygaki editor.
  2. Drag the dialogue or image in the game window. Drag a yellow dot to resize, or the pink handle at the top to rotate.
  3. Press **[Save]**, which appears below the button, and the change is written into your script (the number in parentheses is how many changes will be saved). **[Finish]** closes it.
- For choices the game goes to the last line of the box, so advance once to see them. When the game isn't connected, [Move position] is hidden.

### Folding cards
Cards in the left, right and GUI panels fold to a single line with their name (sky blue, only as wide as the name) when you **click the title row**. Click again and the rows pop out one by one as it opens. Left panel cards all start folded each time; right panel cards remember which you folded. **[Fold all]** with the folded-paper icon at the top of a panel ([Expand all] when all are folded) folds or unfolds all its cards at once. The **‹ ›** right next to it folds the panel itself. The left panel's scrollbar is on the left.
- Old "✨ Screen effect" lines still work, but if you use box shaders at all, each box re-sets shaders on its first line, so it's best to use only one of the two.

### Reordering lines
**Drag** the handle at the left of a line and drop it above or below another line to change the order. Even when you aren't editing text, hovering a line in a box shows ⠿ on its left.

The side panels float over the canvas. Gaps between cards and space left by folded cards are see-through, showing the script behind, and clicking there moves the canvas too. Scroll inside a panel with the wheel over the cards.

### Direct commands and memos
- **⚙ Direct command**: write a Ren'Py command that the staging above can't do, as is. E.g. `show eileen at truecenter`, `$ renpy.pause(1.0, hard=True)`
- **# Memo**: a note for the writer. It goes into the script as a comment (`#`) and isn't visible in the game.
- **⚑ Change flag**: changes a flag at this point (e.g. turn on `met_alice`, `love` +1). Choose it from the Flags group of the line types (Alt+←). See "Flags" below.
- **✎ Flag input**: the player types text in the game and it goes into a text or number flag (the hero's name, a password and so on). Add it from the "Flags" group of the line types (Alt+←), and set the **flag to fill**, the **prompt** (e.g. "What's your name?") and a one-line hint. [+ New name flag] creates `pname` (start value "Hero"). For a text flag, finishing with nothing typed gives the start value. A number flag accepts only digits and is kept between its min and max (anything else leaves the value as is). Set the maximum length in that flag's input box look ([Look ▾]). The script is `$ pname = renpy.input("What's your name?", default=pname, length=12).strip() or "Hero"`.

## 4. Connecting the flow

Double-click a box and, while writing, press **Alt+→** to choose the next flow. Click it afterwards and its details appear to the right of the box (the question line, ⚑ flags and 🖼 back image of a choice, answer settings, the screen to call).

| Kind | Meaning |
|---|---|
| **→ Next box** | Continues to the next box. |
| **◆ Choice** | Each choice goes to a different box. When writing inside a box, delete one with **✕** in the set outside to the left, or with **BackSpace** on an empty choice. Write a **question line** (speaker and text, e.g. "Shall I lend you my umbrella?") in the top row and it stays in the dialogue window while the choices are shown (a dialogue line right under `menu:`). Leave it empty for choices without a question. |
| **◇ Condition** | Goes to different boxes depending on conditions. On the **If** row, choose a flag with [Pick flag]; for on/off flags choose **is on / is off**, for number flags a number and **at least / at most / greater than / less than / equals / not equal**, for text flags text and **equals / not equal**. Add clauses with [+ Add clause] and they are joined with **and** (all must match) or **or** (any one matches). Press `{ }` to write a Ren'Py condition directly (e.g. `love >= 5 and (met_alice or rich)`; expressions the pickers can't show appear as a text field). Add **Else if** rows with [+ Condition]; if none of the conditions above match, it goes to the **Else** box. |
| **▣ Call screen** | Shows a screen made in the [Screen] tab and goes to a different box for each **return value** of the button pressed. Branches are made automatically from the screen's button values (buttons with the same value share a branch); if no value matches, it goes to **Else**. See "Making screens" below. |
| **✎ Answer input** | A free-answer question. It shows a prompt and goes to the branch the player's answer matches. See "Answer input" below. |
| **⤷ Call and continue** | Calls another scene and, when it ends, comes back and continues to the "After return" box. Handy for scenes used many times. |
| **■ End (return)** | Ends here. In a scene called with call, it goes back to where it was called. |

### Answer input (free answer)
Use it where the player must type the answer, like the culprit's name or a password. Pick **✎ Answer input** in the next flow (Alt+→).

- Write the **prompt** (e.g. "Who is the culprit?") and the **answers**, and connect a box to each answer with a line. Answers are checked from the top; if none matches it goes to **Wrong**. Connect Wrong back to this box and it keeps asking until the answer is right (to count wrong tries, put a ⚑ change in the Wrong box).
- Turn on **[Ask again if wrong]** to ask again right there without connecting a line back. With **Tries** set to 3 it goes to the Wrong box after three wrong answers; 0 keeps asking until the answer is right (the Wrong branch goes away). **Hints** are lines shown after each wrong answer: the first hint after the first miss, the second after the second, and the last hint repeats when they run out. Missing the last try goes to Wrong without a hint. You can pick the character who says the hints (narration by default). The Wrong line on the canvas shows the tries, like "Wrong (3)".
- Separate several answers for one branch with `/` (e.g. `Kim / Chulsoo`). Pick a flag in **Flag value is also an answer** to accept that flag's current value too (for a culprit that changes each game).
- By default spaces and letter case don't matter (`Kim` = `kim`, `Kim Chulsoo` = `KimChulsoo`). Turn on **[Spaces and case must match exactly]** to require the same text apart from leading and trailing spaces.
- Pick a text or number flag in **[Typed value]** to keep what was typed and show it in dialogue like `[guess]`. You can also set the **maximum length**.
- While writing inside the box you can edit the prompt and answers right there. Lines on the canvas show the answers and "Wrong". Follow-along shows a button for each answer and [Wrong].
- The script uses Ren'Py's `renpy.input`, so it works without the pygaki plugin.

### Connecting with lines
<!-- clip link-drag | Drag the dot (●) under a box and drop it on an empty spot: a new box appears, already connected. -->

- **Drag the dot (●)** under a box (for choices and conditions, on the right of each row) and drop it on another box to connect them.
- **Drop it on an empty spot** to make a new connected box. The fastest way to keep writing.
- Click a line and press **Shift+Delete** to disconnect.
- **Double-click** a "next" line to change it to call; double-click a call line to change it back to "next".
- Drag the end of a connected line onto another box to change where it goes.

### Flags (values the story remembers)
Values the story remembers and uses later to branch, like "did we meet Alice" or "affection". The same as Ren'Py variables.
- **Flag card**: always at the top of the right panel. Make one with [+ Add] (see "Flag recipes" below) and write its name (English letters, digits, _), type (**on/off**, **number**, **text**), starting value and a memo. Below it, **Used in** lists where it's used (✎ changes it, ? reads it); click to go to that box. Renaming a flag renames it everywhere it's used.
- **Change**: press **⚑** on a choice row and use [+ Change flag] under **On pick**. Choose a flag and set on, off or toggle (on/off), add, subtract or set (number), or text (text). To change one anywhere in a box, add a **⚑ Flag change** line. Press `{ }` to write an expression directly (e.g. `love += 2`).
- **Read**: write a condition in a choice's **Show if** and the choice is shown only when it holds (always shown if empty). You can also branch automatically with the next flow **◇ Condition**. Conditions are built by picking flags, the same as for conditions.
- On export, starting values like `default love = 0` go at the top of the script, `$ love += 1` where it changes, and `"Text" if love >= 5:` on choices. If a condition uses a name not in the flag card, [Check] tells you (a variable made in another file of the game is fine to use as is).
- **Kept after endings**: turn it on next to the memo and the value stays even after an ending and a new game (ending collections, playthrough counts, endings seen). In the script editor you use the plain name; only the exported script uses `persistent.name`. Writing just that name in a ⚙ direct command line stops Ren'Py, so [Check] tells you (write `persistent.name`).
- **Look**: each flag shows its value as a control. Numbers use a **level indicator** (continuous bar, segmented bar, cell style such as stars or hearts), on/off uses a **switch** or a **checkbox**, text uses **radio buttons** (default) or a **pull-down**, and text or numbers can use an **input box** the player types in. Pick it with [Look ▾] on the right; for numbers set the min and max, for text set the options (text found in the script shows up as + chips). Older scripts' sliders open as continuous bars, and combo boxes as pull-downs.
- **Customize**: give each part (fill, background, border, thumb, ring, check mark and so on) a color or an image or video. Pick images in Explorer with 📂 (files outside the game folder are copied); videos (webm) loop without sound. Ren'Py can't animate GIFs, so convert an animated GIF to a transparent video with [Transparent video] in the [Image tools] tab. **Corners** can be rounded (default), square or pill (rounded by half the height); the cell style has no corners. The look taken into an in-game HUD is drawn the same way.
  - **Level indicator**: set **warning and danger** thresholds and a direction (lower is danger / higher is danger) and the fill switches to that stage's fill (leave a stage fill empty to only shift the hue of the normal fill image). A bar takes a frame (stretched as 9-slice when it is an image), inner padding, fill fitting (clip / stretch / tile), an end cap and gloss. The cell style sets the number of cells and the gap, and draws values between cells as half cells.
  - **Switch** takes a separate thumb image for "on" (in Ren'Py the thumb changes at once instead of sliding).
  - **Input box**: set the maximum length and **characters that use this as their name**. Characters picked with [+ Character] get the display name `[pname]`, so they show the name the player typed. Remove one with ✕ and it gets its original name back. Players type into it in a ✎ flag input line in the script, or in an input box on a HUD in the [Screen] tab.
- **Test value**: drag the look with the mouse (arrow keys work too), type a number in the box next to a level indicator (kept between the min and max), or click a switch, checkbox or radio button to change the value, and **At this value** below shows what the script does: choices shown or hidden, which ◇ branch runs and what line comes next, and the value after each change. Test values aren't saved; [Back to start value] resets it.
- **Condition marks**: when a condition compares a number flag (a choice's show condition, a ◇ branch), numbered circles sit on top of the look. When the test value passes the threshold the circle turns into ✓, and the list below shows the choice as **Open**/**Locked** and the branch as **This branch**. Drag a circle sideways to change that condition's threshold (the 3 in `courage >= 3`). One undo puts it back.
- **Judgments**: at the bottom of the flag card, each ◇ branch box that splits on number flags gets a group. It has the looks of the flags it uses (drag for test values), each branch's condition (if, elif) and target box; the branch the current values take is shaded green with that box's first line. At the bottom, pick a judgment kind (**If all are enough**, **If any is enough**, **If the sum is enough**, **If it's the largest**), the flags and a threshold, then [+ Add judgment] adds it as the last branch (link its box with a line on the canvas). ↑ reorders branches (they're checked from the top). Open a ◇ box that doesn't use flags yet with [+ Open a ◇ box].

- **Condition panel**: the [Condition] card below the flag card shows ◇ conditional branches as a tree: flag (yellow) → box (purple) → branch condition (blue) → target box (green). With the test values, the branch taken gets a ✓ and the others are dimmed. Filter by scene, and turn on choices with conditions (◆) too. Click a box name to move the canvas there. When you pick a target for a next box, choice or branch, conditional-branch boxes are gathered at the top of the list with a condition summary.

### Flag recipes
Press **[+ Add]** on the flag card to open the flag menu. Pick a common pattern (a recipe) such as affection or a scene seen once, and it makes the flags for you.

- Type a word in the search box at the top (for example affection, key) to filter the recipes. Choose with **↑ ↓** and make it with **Enter**. **Esc** or a click outside closes the menu.
- Hover a row or move to it with the arrows and an **explanation card** appears beside it: what the recipe does, a moving sample (the flag's look changes with the value, with the expression that made it and the line or choice below), where the flag is changed (✎) and read (?), and a few lines of the exported script.
- Choosing a recipe makes its flags with the starting value and memo filled in and moves to the name field. If the name is taken, a number is added, like `love_2`. One undo removes them.
- The menu only makes flags. Add the choice's "when chosen", the show condition and the ◇ condition branch yourself, following the explanation card.
- Use **Blank flag** to set the name, type and starting value yourself.

<!-- flag-recipes -->

### Tracing flags
Press **[▶ Trace]** in the flag card (from the start of the script) or **[▶ Trace]** in the box card (from that box, with flags at their starting values) and a window opens below the canvas. The script isn't changed.

- It shows the current box and the flags changed there (`kindness 0 → 1`), the path taken so far, and the current values of all flags. The canvas moves to that box too.
- **Choices**: choices whose Show if is false are dimmed and blocked; picking one applies its "On pick" changes and goes to that box.
- **Conditions**: the branch that matches the current values gets a green border. You can click other branches to go there too.
- **Answer input**: type an answer in [Try an answer] and press Enter or [Check]; it is compared the way the game does (same spacing and case rules) and goes to the matching branch. There are also a button for each answer and [Wrong]. With ask-again on, a wrong answer stays in that box and shows the miss count and hint; when the tries run out it goes to the Wrong box.
- **Flag input lines**: if the box has ✎ flag input lines, each gets an input field. Type a value and press Enter or [Insert] to set it the way the game does (empty text gives the initial value, numbers are kept between min and max). If you don't type, the value passes unchanged.
- After a call, when the called scene ends (return), it comes back to the "After return" box. **↶** steps back once, **[From start]** starts over.
- Expressions it can compute are numbers, text and on/off values, arithmetic like addition and subtraction, comparisons and and/or/not. Expressions with functions or the game's other variables show as "unknown"; then you choose yourself. `$ name += value` in direct command lines is computed too.

### Flag design
Press **[Design]** in the flag card and a table docks at the bottom of the canvas. It shows at a glance which boxes change and check each flag, and you can fix them right there. The canvas above stays usable.

- Rows are flags (name, type, and the values it can take somewhere in the script); columns are boxes in flow order. At first only boxes that use a flag are shown; turn on **[All boxes]** to see every box. Boxes not reachable from the start of the script are dim italics.
- Cells show where the flag changes **✎** (`+1`, `on`) and where it is checked **?** (`≥ 2`, `on`). Click a box name to move the canvas to that box.
- Click a cell to open a popover. Edit the change line, the choice's "On pick", Show if and condition branches with the pickers, and use **Add** below to put this flag into a change line at the end of the box, a choice's "On pick", Show if, or a condition branch. Empty cells can be clicked to add too. One undo takes it back.
- **Yellow marks**: flags not used yet, flags changed but never checked, flags checked but never changed (always the starting value), choices always shown or never shown, and conditions always true or always false. Values are counted as if every branch and choice is taken, so it only marks what is certain. When there are too many values (a loop, for example) it shows "many values" and does not mark.
- **[Build from template]**: a wizard opens to the right of the table. Go through **Template → Flag → Where it changes → Where it's checked → Review**.
  - The templates are the six flag recipes (affection, scene seen once, get and use an item, locked choice, choose a route, multiple endings). You can rename the flag, and if a flag with the same name and type exists, it is used.
  - **Where it changes**: pick the choices that raise (or turn on) the flag. For a scene seen once, pick the boxes that turn it on and a change line goes at the end of each box. For choose a route, write the text each choice remembers. For multiple endings, pick which flag each choice raises. The box selected on the canvas is highlighted.
  - **Where it's checked**: pick the box that branches with a condition branch, the threshold, and the box each branch goes to (a box that goes to the next box or ends, or one that already branches). For get and use an item and locked choice, pick the choices to put the condition on.
  - **Review** shows everything that will be added and warns ahead if it would get a yellow mark such as always true or always false. **[Create]** adds it all at once, and one undo takes it all back.
- **Esc** closes the popover, and once more closes the table. The save format is unchanged, so the script file and the exported.rpy are not affected.

### Start box
The game starts at the box with the green **Start** mark. To start from another box, click that box and press **[Set as start]**.

### Find and replace
**[Find]** at the top or **Ctrl+F**. Finds text in dialogue and narration, choices, choice questions and box titles (choose with the checkboxes; turn on **Aa** to match case). Enter for next, Shift+Enter for previous; click the list to go to that box. **[Replace]** replaces the current match, **[Replace all]** replaces every match and is undone with one Ctrl+Z. Close with Esc.

## 4-1. Making screens ([Screen] tab)

In the **[Screen]** tab at the top, drag and drop buttons to make a Ren'Py screen. Use it to let players click pictures instead of choices, like choosing a room, a map or an item.

- Make one with **[+ New screen]** on the left and add items with **[+ Text button] [+ Image button] [+ Text] [+ Image]** at the top center. The center shows it at the game's screen size (scaled down). Drag to move; move the selected item 1px at a time with the arrow keys (10px with Shift).
- The **Screen** card on the right: title, name (the Ren'Py screen name, in English), **background** (with none, the game screen underneath shows through; you can pick a color or an image name).
- The selected item's card: text, image name (the name in the `images` folder, e.g. `door`), for image buttons the **On hover** image (e.g. `door hover`), text size and color, position. Always write a **Return value** for buttons (e.g. `door`).
- In a script box's next flow, choose **▣ Call screen** and pick the screen; a branch dot appears for each button value. Connect them with lines.
- On export, the screen goes into `game/pykaki_screens.rpy`, and the script gets `call screen name` followed by `if _return == "door":` branches. Even if you only change a screen, auto export rewrites the screen script.
- Preview the exported text in the bottom card. If you delete a screen, boxes that called it become "No screen" and [Check] tells you.

### HUD (show screen)
The screen card has two **Kinds**. A **full screen** (`call screen`) covers the dialogue and waits until a button is pressed. A **HUD** (`show screen`, an info panel on top of the game screen) stays in a corner while the dialogue keeps going. Affection bars, bags, minimaps and clocks are made this way. The videos below are samples recorded in Ren'Py (choices and buttons were clicked automatically; the text in the videos is Korean).

#### Making a HUD in the [Screen] tab
- **[+ HUD from template]** on the left: pick **Inventory** (shows only items whose on/off flag such as `has_key` is on), **Affection bar** (number flag `love`), or **Minimap** (place buttons; the current place is the text flag `place`, and that button is selected). The affection bar uses the look of the `love` flag as is. Hover a menu row to see a video recorded in Ren'Py and the script in the card next to it (↑↓ to pick, Enter to create, Esc to close). It also creates the flags it needs, reusing flags with the same name. You can also switch an existing screen's **Kind** to **HUD**.
- Screen card: **Size** (px), **Anchor** (nine cells: top left, top center … bottom right), **Offset** (px from the anchor), **Order** (`zorder`, higher is in front), **Background** and **Opacity**. You can also drag an empty part of the HUD on the stage. Item positions are measured from the HUD's top-left corner.
- **Scroll**: turn it on in the screen card and make the **Inner size** larger than the HUD, and in the game you scroll it by dragging or with the mouse wheel (for a wide minimap and so on). Items are measured from the inner top-left corner, and the stage scrolls too. Clicking an empty spot or turning the wheel does not advance the dialogue.
- **Edit in game**: in the **[Screens]** tab of the pygaki editor (F9; "Screens and HUD layout" in the app's [GUI]), pick a screen and its items are drawn over the game. Drag items to move them, drag an empty part of the HUD to move the HUD, and change the anchor, size and text. Ctrl+S updates `pykaki_screens.rpy` and the script picks up the change. Adding or removing items, button actions, and look or bar sizes are done here in the [Screen] tab.
- **[+ Import a flag ▾]**: pick the flag name first (the card shows its look as a moving sample). It brings in the look made in the flag card (level indicator, switch, checkbox, radio, pull-down, input box) with its customization (colors, images, videos) as is. Here you only set place and size; change the look with [· Style ▾] on the item or in the flag card and the HUD updates right away. In the game it only shows the value (bars move smoothly when the value changes, stars use the DejaVuSans font, text flags show the value as text). Turn on **[Changeable in game]** and the player changes the value with the look: drag a continuous bar, click a cell of a segmented bar or a star (clicking the first one again sets the minimum), click a switch or checkbox, click an option of a radio, open a pull-down and pick, or click an input box, type and press Enter (Enter with nothing typed gives the start value, numbers accept only digits and stay in range, clicking another field moves there). Clicking during dialogue does not advance it, and rollback undoes the change too. It works with the keyboard too: pick a look with the arrow keys (the picked look gets brighter) and press Enter. For bars, press Enter to grab, change with ←→, then Enter again. The look on the stage gets a ✋. Corners follow **Corners** in the flag card's [Look ▾] and are drawn round without images (parts with an image keep the image).
- **Images and buttons**: pick images, image buttons and the HUD background image with 📂. Text buttons take background images for normal, hover and selected (leave them empty for text color only); put a condition on **Selected** and the button uses that image and text color when it is true (the current place on a minimap, say). [Kind] switches text ↔ image. **Appear / disappear** picks a motion (fade, slide from the side, rise from below, grow) and a sound effect. They move only when the Show if changes, not when the screen first appears. The HUD background image fits the HUD size.
- **[+ Voice glow]**: a light that moves with the loudness of the voice while voiced (dubbed) dialogue plays. **Shape**: **Bottom band** (placed under the dialogue box, colored light rises while speaking), **Border** (the edge of a rounded rectangle thickens and the color runs around it) or **Orb** (the light in the middle grows and ripples). Choose the **color** (rainbow, ocean, sunset, candy, forest, white light), **Opacity**, **Boost** (makes quiet voices big too) and **Idle glow** (light left when no voice plays; 0 shows it only while a voice plays). The stage preview moves with a fake talking sound. When exporting to Ren'Py, the loudness of each voice file is measured and written to `game/pykaki_voice_levels.json` (files of the same size aren't measured again), and the game reads the value at the current playback position of the voice. This file is included in game distributions. Voice files added after exporting move with a talking-like wobble until you export again. The plugins aren't needed (the code goes into `pykaki_screens.rpy`)
- Put `[flag name]` in a **Text** to show its value in game (e.g. `Affection [love]`). Insert it with **[Flag ▾]** next to it. The stage draws with the flags' starting values.
- **Show if** for each item: the same field as a choice condition (e.g. if `has_key` is on). On the stage, items hidden right now are faded, and items with a condition get a green **?**.
- A button's **On click**: **Change flag** (any number of changes; dialogue keeps going), **Jump to box** (jumps to that box) or **Open/close HUD** (shows or hides another HUD). Full screens can also **Return a value** (branching as before).
- **Drag and drop**: draggable items and drop zones made in older scripts still open and export as before. The [+ Drop zone] button and the Use an item template were removed.
- Turn on **Always show** to keep the HUD up without HUD lines (`config.overlay_screens`).
- In the script, press **[♡ HUD]** at the top right of a box (below ◐ Shader), then in the **HUD** card on the right pick **Keep / Show** (`show screen name`) **/ Hide** (`hide screen name`) for each HUD. It is shown or hidden when the box starts. Once shown, it stays up across boxes until you hide it (Keep carries over the previous box). It does not appear in the dialogue line list.
- **Per label**: press **[♡ HUD]** at the top right of a label frame to pick that label's HUDs in the right panel. Each box in the label shows or hides them when it starts. If a box picks the same HUD itself, the box wins. A box that follows the label shows a dashed [♡ HUD] border, and its HUD card says something like "label: Show".
- **▶ Trace** shows the HUDs that are up, small, with the current flag values. The Flags card lists the screens that use a flag as **?** (shows it) and **✎** (a button changes it), and the Flag design table's yellow notes count HUD uses too.

#### HUD template samples
These videos run screens made with [+ HUD from template] in Ren'Py, unchanged (clicks and drags were automated for recording; the text in the videos is Korean). The template menu's card shows the same videos.

**Inventory**: each item appears when its flag turns on (Show if `has_key`, `has_map`).
<!-- clip hud-inventory -->

**Affection bar**: when `love` goes up, the bar and the number follow smoothly.
<!-- clip hud-love -->

**Minimap**: a place button goes to its box (`Jump`), and when the box changes `place` the "Now:" text changes too.
<!-- clip hud-map -->

Below is how HUDs behave in Ren'Py and what the script looks like.

| | call screen ([Screen] tab) | show screen (HUD) |
|---|---|---|
| Dialogue | Waits until the screen closes | Keeps going while the screen stays up |
| Size | Usually the whole screen (`modal True`) | Small, in a corner. You set position and size |
| Closing | A button returns a value and closes it (`Return`) | `hide screen`, or a button that opens and closes it (`ToggleScreen`) |
| Result | Branch on the returned value `_return` | Buttons change flags (`SetVariable`) or go somewhere else (`Jump`) |
| Used for | Location maps, big menus | Status panels, minimaps, bags, clocks |

#### call screen vs. show screen
<!-- clip screen-compare -->
The first half is what the [Screen] tab makes: the screen covers the dialogue and you must pick something to move on. The second half is a HUD: once shown, it stays while you advance several lines, and `hide screen` closes it.

```
call screen big_map          # waits until you pick
if _return == "cafe":
    jump cafe

show screen mini_map         # stays up, dialogue goes on
e "The map stays in the top right."
e "It doesn't go away when you advance."
hide screen mini_map
```

#### Affection bar (a HUD that shows a flag)
<!-- clip screen-hud -->
A HUD reads flags directly. When `love` goes up with each choice, the bar and the number follow on their own. Nothing else in the script needs to change.

```
screen love_hud():
    frame:
        xpos 16 ypos 70
        vbox:
            text "Mina's affection"
            bar value AnimatedValue(love, 5, 0.6)
            text "[love] / 5"

label cafe:
    show screen love_hud
```

#### Bag (inventory)
<!-- clip screen-bag -->
An always-visible [Bag] button opens and closes the bag window. The bag shows only what you have, using on/off flags, and item buttons change flags. The script reads those flags to continue.

```
screen bag_button():
    textbutton "Bag":
        action ToggleScreen("bag_panel")

screen bag_panel():
    frame:
        vbox:
            if has_key:
                textbutton "Key (use)":
                    action SetVariable("door_open", True)
            text "Note"

if door_open:
    "You use the key and the door opens."
```

#### Minimap
<!-- clip screen-map -->
A place button jumps straight to that scene (`Jump`). The current place is remembered in the text flag `place`, and the map uses it to highlight where you are.

```
default place = "home"

screen mini_map():
    frame:
        xalign 1.0 ypos 70
        vbox:
            for key, nm in (("home", "Home"), ("cafe", "Cafe")):
                textbutton nm:
                    action Jump("map_" + key)
                    selected place == key

label map_cafe:
    $ place = "cafe"
    scene bg cafe
```

#### Words used with HUDs
| Ren'Py | Meaning |
|---|---|
| `show screen name` / `hide screen name` | Show or close it from the script (the box's **[♡ HUD]**) |
| `config.overlay_screens` | Keep it up for the whole game (screen card "Always show") |
| `zorder` | Which is on top when screens overlap |
| `text "[love]"`, `bar value …` | Show a flag's value as text or a bar |
| `if has_key:` / `showif` | Show only when a condition holds |
| `SetVariable`, `ToggleVariable` | A button changes a flag |
| `Jump("label")` | A button goes to that scene |
| `ToggleScreen("name")` | Open or close another HUD |
| `Return("value")` | Close a call screen and return a value (the [Screen] tab's "Return value") |
| `draggroup`, `drag` | Drag and drop ("Draggable", "Drop zone" in older scripts) |

- Use the flags you made in pygaki's flag card as they are (`default love = 0` is added on export).
- HUDs made in the [Screen] tab go into `pykaki_screens.rpy` (hand edits are overwritten on the next export). For things the tab can't make (`for` loops, `selected`), write a new `.rpy` file in the `game` folder (e.g. `my_screens.rpy`).

## 5. Managing labels (scenes)

- In the **Scenes and characters** tree on the left, each label sits under the "Scenes" row with its boxes below it (click ▸ to expand or fold; arrow keys and Enter work too). **[+ Scene]** makes a new label. ✎ on a label row (or double-click, F2) edits the name, display title and color, and ✕ deletes it (not while it still has boxes).
  - The **name** is the Ren'Py label name, so use only English letters, digits and `_`. E.g. `chapter1_rain`
  - The **display title** can be anything. The tree shows the display title first; in a narrow panel the label name next to it shrinks. Hover to see both.
- The number button at the end of the row moves the view to that label's boxes and selects them all. Click a box row to go to that box.
- To move a box to another label, choose it under **label** in the right panel. There's also **[+ Split into new label]**.
- Select several boxes with **Shift+drag** and you can **group them into one label** on the right.
- **[Make first box of label]**: sets the box where that label starts.

## 6. Tidying up (auto layout)

In the "Boxes and layout" panel on the left.

- **[Arrange all]**: arranges top→bottom in flow order from the start. Boxes of the same label are gathered in one cluster.
- **[Arrange label]**: arranges only the label the selected box belongs to.
- **[Arrange selection]**: arranges only the boxes selected with Shift+drag.
- You can change the direction (top→bottom / left→right).
- If you don't like it, undo with **Ctrl+Z**.

## 7. Checking in the game, text effects

The play screen inside pygaki was removed. You view the script by running it as a Ren'Py game.

- **[Run in Ren'Py]**: exports the current script and starts the game in Ren'Py. If the game is already running, it only exports the script (the game reloads by itself). To start another game with each press, turn off "Ignore if the game is already running" in [Settings]. If Ren'Py can't be found it tells you, so start it with [Launch Project] in the launcher.
- **Beside the game window**: turn on "Move this window beside the game window when connected" in [Settings], and every time the game connects this window moves to the free space beside the game window (right, or left if there's no room). The game window stays as it is. If the side is too narrow, it overlaps at the screen edge (Windows only).
- **[Run from here]**: watch the game from the line you are writing or the selected box (chapter 3 "Run from here, Move position").
- **Text effects card**: in the right panel, following the dialogue line you're writing. Choose size, color, font, characters/second and entrance effect per line. Left empty, they follow the game settings. These are the same values as in the font bubble inside the box (Alt+↑). Hidden together with the panels in focus mode.
  - **Effect 1 and 2**: effects come in two rows, "1" and "2". **[▦ Pick]** opens a window of moving cards split into [Entrance] and [Lasting]. Those marked "Loop" keep moving after the text is out; "Stays" means the look remains. Remove one with ✕. Choose both and the two effects run together (e.g. slide and stop + slight shake).
  - **Details**: press [Details] beside an effect to adjust its values (duration, distance, strength, color, etc.) with sliders. Shown in the preview right away; ↺ resets to the default. If values were changed, the button shows how many.
  - **Text box**: lays an image or video behind the dialogue. Change [No box] to **[Image/video]** and pick a file with **[📂]** (a file outside game is copied into `images` or `movies` after asking). The default dialogue window background goes away and the image takes its place.
    - [Fit to text] stretches it to the text; [Keep image size] lays it at its own size. [Opacity] fades it.
    - **Position, size and rotation are set in the game**: press [Move position], then under [Edit: Image] in pygaki editor drag the image, enlarge it with the wheel, and save. ✕ next to the field resets it.
    - For a video a [Transparent video] checkbox appears (on automatically if the name starts with `mask_`). Convert a transparent webm or green-screen video first with [Transparent video] in the [Image tools] tab (chapter 7-3).
    - **🔗 Link text**: from then on the text also takes the image's size, rotation and move (relative to the image when you linked). The canvas row gets a chain mark. You can also press [Link with text] under [Edit: Image] in the pygaki editor's dialogue tab.
    - **Corner warp**: under [Edit: Image] in the pygaki editor, drag the four corners of the image (pink dots) and the text (sky-blue dots) separately to tilt them with perspective. [Reset four corners] undoes it, and Ctrl+S saves it into the script. The field shows "Corner warp" with ✕, and the preview tilts it too.
    - **On appear**: applies an image effect from the effects folder (e.g. vibrate `vibrate`, spring in `springin`) when the text box appears. Change the time and values with [Details]. Linked text moves along.
    - If the game's pygaki plugin is an older version, linking, corner warp and on-appear are not exported and [Check] tells you.
  - **Images/video behind choices**: click a choice and press [🖼] in the fields to the right of the box to set an image or video for [Normal], [On hover] (mouse over or keyboard focus) and [On select] (shown briefly after the click, then the game moves on; seconds in the next box, default 0.5). Like dialogue, position, size and rotation are set in the pygaki editor choice tab under [Edit: Image behind], shared by all three images (linking and corner warp work as for dialogue). Choices with an image lose the default button background and shrink to the text. Exported only with the pygaki plugin link on; if the game's plugins are too old, the Check tab tells you to [Update plugins].
  - **Effects folder**: the effect files (`.glsl`) in the game's `game/ui_kit/effects` folder appear in the picker. Hide effects you don't use, from the lists only, with [Hidden] in the **[Effects] tab** (chapter 7-1). How to make a new effect is in that folder's `README.md`.
  - **Preview**: the top field shows this line's text with its effects. You don't need to start Ren'Py. Text effects are drawn with the same shader code as Ren'Py. Changing a value plays it again; click the field or ↺ to see it again. Text is fitted to fill the field, so the size field's value doesn't show here.
  - **Entrance effects**: Ren'Py's built-in effects (dissolve, flip, grow, jitter, wave) and pygaki plugin effects. Besides basics such as scatter and gather, cursor typewriter, glitch and stamp, the effects folder adds boiling, shaking, rolling, ink bleed, spray, crack, from the smoke, refraction, ransom note, floating, flicker, messenger bubble and more. The cards in the window move, so just look and choose. Plugin effects are exported only for games with the pygaki plugin. If an old script still has an effect removed from the list, its name stays in the field and the text appears letter by letter in the game.
  - **Default characters/second**: effects that only show when characters appear one at a time (all except jitter, wave, shimmer and VHS static) appear at 30 when the field is empty, and are exported that way. Write another value to use it.
  - **Ren'Py sample**: choose an effect and a short video of it recorded in Ren'Py appears. The sentence is an example.
  - Typing one character at a time: no effect, only characters/second (e.g. 30)
  - Shaking after appearing all at once: characters/second empty, effect `jitter`
  - Shaking for a moment only: in `jitter`'s [Details], set [Shake time] in seconds (0 = forever); turn on [Each letter on its own] to shake each character separately. Values marked "8.6" work from Ren'Py 8.6; in 8.5 games the pygaki plugin drops them

## 7-1. Managing effects ([Effects] screen)

Press **[Effects]** in the top tabs to see text effects (how dialogue letters appear), image effects (how backgrounds and characters appear) and camera moves in one place. Press **[Script]** to go back.

- **[Shaders] section**: press Shaders in [Text effects | Image effects | Shaders] at the top to list the shaders that cover the whole screen (the ones chosen in the ◐ Shader of boxes and labels). **[Hide]** removes one only from the picker (boxes already using it keep working); **[Unhide]** brings it back. On the right you see a **sample** (a sample image with the shader applied using the same shader code as the game; [Choose] lets you use your own image), **detail sliders** and where it's used. Values set with the sliders are only for viewing and aren't saved. [View] takes you to that box's shader panel. The ASCII shader needs the game to generate character images, so the app can't show its sample.
- **Gallery / list**: **[▦ Gallery]** at the top left (the default) shows a grid of cards with a preview image for each effect, so you can scroll and compare many effects at once. Text effects show the moment when text is half shown, image effects mid-change, shaders over the sample image. Hover a card to animate just that card; click it to adjust details in the right panel. **[▶ Animate]** keeps up to 6 cards on screen animating (newly visible cards take over as you scroll). It makes the computer work a bit more; [❚❚ Stop] returns to still images. Card images are made one at a time; while they're being made, **"Making images 12/35"** and a progress bar show beside it and disappear when done. **[☰ List]** shows just the names, one per line. The [Shaders] screen works the same.
- **Left list**: switch with [Text effects | Image effects] at the top and filter by typing a name in the search field. Each row shows the display name, the English name, how many lines use it in the script, and where it comes from (Ren'Py / default / project).
- **Hide / Unhide**: press **[Hide]** on a card and that effect is removed only from the pickers in [Script] and the pygaki editor (the card is marked "Hidden"). Dialogue already using it keeps working. Press **[Unhide]** to bring it back. The effect file isn't deleted. Use it to hide effects you don't use when the list is long.
- **Hidden to bottom**: while **[Hidden to bottom]** at the top is on (on at first), hidden effects gather at the bottom of the list and gallery. Pressing Hide moves that card down right away. Turn it off to see them mixed in their original order. The number on the button is how many are hidden. The [Shaders] section has the same button.
- **Effect files**: only effects in the game's `game/ui_kit/effects` folder are shown. Updating the pygaki plugins brings new effects along. The app doesn't add or remove effect files. Even in a game where effect files were deleted by hand, lines using those effects don't stop; they run with the default look (text one character at a time, images dissolve, no shader).
- **Sample on the right**: the chosen text effect plays on sample text. You can change the sample text; click the field or [Replay] to see it again. Moving the **Details** sliders replays it right away. Values set here aren't saved (values are set per dialogue line in [Script]).
- **Image effect sample**: the chosen image effect plays, changing from "previous image" to "new image" (drawn with the same shader code as the game). With [Choose] you can try your own image file as the new image (not saved). The sliders include duration. To use it in the script, choose it under **[Effect]** on a Show image line and set [Details] (applies to that line only). For a raw command line, [Copy] the **how to write it** line.
- **[Camera]**: camera moves play on a sample image. Try the duration and details with the sliders, then add a move to the script with a 🎥 Camera line (chapter 3 "Camera").
- **Used in**: lists the lines using that effect; [View] takes you to that box in [Script].
- Without a connected Ren'Py folder (a game with the pygaki plugins), you can only browse. Hiding works after connecting.

## 7-2. Managing fonts ([Fonts] screen, app)

Press **[Fonts]** in the toolbar to see the fonts in your game, add new ones, and set the default fonts for the whole game.

- **Add fonts**: Use **[+ Add font]** to pick a font file (.ttf,.otf,.ttc), or drop files onto this screen. They're copied into `game/fonts`. Added fonts also appear in a dialogue line's font field, the font bubble's `{font=}`, and the font picker in the pygaki editor.
- **Default fonts**: The top left shows which font dialogue, names, menus & buttons, and choices use now (values like `gui.text_font` in `game/gui.rpy`). Pick a font and press a place under **[Use as default]** on the right; only that line changes. The first change keeps the old `gui.rpy` in `ui_kit_backup/gui/` in the project folder. Press Shift+R in a running game to reload. To change just one line, use the line's font field or a `{font=}` tag.
- **Sample**: Draws your sample text (editable) plus Korean, Japanese and English lines in the chosen font. Characters missing from the font show as **□**, just like in the game.
- **Characters included**: Shows how many Latin/digit, Hangul, kana and kanji characters the font has, and **which characters used in your script are missing from this font**. Ren'Py draws missing characters as boxes, so use another font or change those characters.
- **Info and license**: Shows the file size and the license text inside the font. It tells you that SIL Open Font License (OFL) fonts may ship with your game and that fonts that come with Windows may not. Always check the license before you release.
- **Latin & digits font**: For dialogue, names, menus and choices you can draw Hangul with the default font and Latin letters, digits and symbols with another font. Pick a font for each place in the **[Latin & digits font]** card. One Ren'Py font group (FontGroup) line goes into `gui.rpy`, and that place's font setting becomes a group name like `pygaki_text`. You can pick the group name in a dialogue line's font field too.
- **Bold font**: Sets the file used to draw text in `{b}` tags or set to bold. Without it, Ren'Py artificially thickens the glyphs. If a file looks like the bold pair by name (like `Galmuri11-Bold.ttf`), **[Pair them]** appears. You're warned if the bold file has no Hangul (bold Hangul would show as boxes).
- **Shrink font**: **[Keep only used characters]** keeps only the characters used in the script and game code (plus Latin letters and digits) to make the font file smaller. A Hangul font goes from several MB to a few hundred KB. Leave **Also keep the 2,350 common Hangul syllables** on to stay safe when the player types a name. The original stays in `ui_kit_backup/fonts/` (it isn't included in the release build) and **[Restore original]** brings it back. New characters written after shrinking show as boxes in the game, so use this **right before release** (shrinking again rebuilds from the original). Only TrueType (.ttf) fonts can be shrunk.
- **Used in, and removing**: Lists the default-font places, script lines ([Show] takes you to the box) and game code files that use the font. Only fonts in `game/fonts` that aren't used anywhere can be removed with **[Remove font]**; the file is kept in `ui_kit_backup/fonts/`.

## 7-3. Image tools ([Image tools] tab, app)

Make and touch up images and videos for your game inside the app. No other program is needed. Choose a tool on the left; the preview in the center changes as you change values.

| Tool | What it does |
|---|---|
| **Transparent video** | turns a transparent webm, GIF or green-screen video into one Ren'Py can play |
| **WebM maker** | joins several images into a moving video |
| **Pixel maker** | makes photos and pictures look like an old handheld console |
| **Pattern maker** | turns 1–4 images into an endless moving pattern |
| **Sticker maker** | 43 kinds of worn stickers: price tags, seals, stamps |
| **Document maker** | props such as receipts, card slips, order tickets and medication guides |
| **Video trim** | keeps only the part of a video you need |
| **Icons** | icons for the game window and the executable |

### Transparent video
Ren'Py can't play a webm with transparent areas as is (they come out black). This tool converts it to a video holding **color on the left and transparency on the right**.

1. Drop a file in: a transparent webm, an animated GIF, WebP or PNG, a PNG sequence (several files), or a green-screen video.
2. Set **what becomes transparent**: [Source transparency] if the source is already transparent, [Remove color] for a green screen. Raise the **strength** if background remains, lower it if clothes disappear too. **Edge** softens the outline.
3. To cut the start or end, move the slider and press **[⇤ From here]** or **[To here ⇥]**.
4. Press **[Create]** and it is saved as `game/movies/mask_name.webm`.

- The pygaki plugin recognizes videos whose names start with `mask_` as transparent. In the script, just choose the video on a Show image line.
- **Sound**: if the source has sound, include it with [Include sound].
- **Size**: reducing a big video to a height of 1080 or 720 makes the game lighter. **[Compare size samples…]** shows how blurry each size looks and how big the file gets.
- **Once + loop**: put `name_loop.webm` in the same folder (e.g. `door.webm` and `door_loop.webm`) and the first video plays once, then the second repeats. The image picker marks it "once → loop" (from Ren'Py 8.6).

### WebM maker
1. Drop in several images at once. Change how long each one stays and their order.
2. Set the **screen size** with [Fit to images] or [Set size], and drag each image to place and scale it. **[Apply to all frames]** uses that placement for every image.
3. Under **Playback** choose [Loop] or [Play n times, then stop].
4. Press **[Save…]**.

### Pixel maker
1. Add an image or video and choose Game Boy or Game Boy Color.
2. Try different resolutions, palettes and dithering. Draw colors with **[Random colors]** and keep ones you like with **[Save current colors]**.
3. **[Save PNG…]** or **[Save WebM…]**. With [Transparent background] on, the result is a transparent video.

### Pattern maker
1. Add 1–4 images.
2. Choose the layout, mixing, transform and motion. The pattern joins without seams.
3. Save a moving background with **[Save WebM…]**, a still pattern with **[Pattern PNG…]**, or one repeatable tile with **[Tile PNG…]**.

### Sticker maker
<!-- clip sticker | Choose a sticker and press [A few years] under wear. [🎲 Shuffle wear] moves the worn spots. -->
1. Choose one of the 43 kinds and change its text and colors.
2. Add scratches, tears and dirt with the **Wear** sliders. **[🎲 Shuffle wear]** changes where the wear appears.
3. **[Save PNG…]** saves to `game/images/stickers`, ready to use in the script. To edit it again later, press **[Keep in project]**.

### Document maker
<!-- clip prop-doc | Choose [Order ticket] and change the order number; the picture updates right away. [🎲 Move the stains] below moves the stains. -->
Makes two kinds of receipt, a card slip, an order ticket, a receipt back and a medication guide.

1. Choose a document and fill in fields such as shop name, items and prices. Totals are worked out for you.
2. Add bleed, fading, creases and stains under **Print condition**. **[🎲 Move the stains]** changes only where the stains are.
3. **[Save PNG…]** saves to `game/images/docs`.

- Phone, business and card numbers always start with 0, so they never match a real number.
- Swap all the medicines in a medication guide at once with **Medicine sets and templates**. Keep your own list with [Save this document's medicines as a set].
- To start over, press **[Reset contents]**. Use these only as game props.

### Video trim
1. Add a video and, while it plays, press **[In [I]]** and **[Out [O]]**. P plays only that part.
2. Turn on **Crop** to use part of the frame, or **Resize** to make it smaller.
3. **[Fast]** finishes quickly but the start may be slightly off; **[Precise]** cuts exactly where you chose. Press **[Save…]**.

### Icons
**One square PNG of 256×256 or larger** is all you need.

1. Choose an image with **[Choose image…]**. If it isn't square, press [Pad to a square with transparency].
2. Check the small sizes that will actually be seen, then save.

- **Taskbar icon**: shown in the game window's title bar and the taskbar (`game/gui/window_icon.png`). It changes when you restart the game.
- **Executable icon**: the icon of the game's exe in Explorer (`icon.ico` in the project folder). [Build Distributions] in the Ren'Py launcher puts it into the exe.
- The previous files are kept in `ui_kit_backup/icons/` in the project folder.

## 7-4. Voice-over ([Voice-over] tab, app)

See, hear and link all the voices of the script in one table. The first time, press **[Turn on voice]**.

1. Choose a label or character on the left. The number beside each name is how many lines have a voice.
2. Turn on **[Missing only]** to see only the lines you haven't recorded yet.
3. Select a line and choose a sound file with **[📂 Add file]**. It is copied to `audio/voice` under the rule name.
4. **[▶ Play all]** plays from the selected line onward. Select lines with ↑↓ and play or stop with Space. Double-click to go to that line in the script.

- **[Rename to rule]**: renames a file you picked yourself to follow the rule.
- **Unused files**: files in the voice folder not linked to any line. Link one with **[Link an unused file…]** or send it away with **[🗑 Move to trash]**.
- **[Set to no voice]**: decides that the line has no voice. It also leaves [Missing only].
- The file name rule is in chapter 3 "Voice".

## 7-5. Translation ([Translation] tab, app)

For releasing your game in several languages. The script stays as it is, and you write only the translation for each language.

1. Turn on multilingual support in **[⚙ Multilingual settings]**.
2. Add a language with **[+ Add language…]** and choose its font (a must if the language uses characters the original font lacks).
3. Press **[Create translation files]**. After editing the script, **[Add new text]** keeps finished translations and adds only the new text.
4. In the table, write the translation next to the original. **Tab** or **Ctrl+Enter** goes to the next row, **Esc** cancels. The bar at the top shows your progress.
5. Check it with **[▶ Show this language in the game]**.

- **Giving it to a translator**: send a CSV table with **[⤓ Export table]** and bring the filled table back with **[⤒ Import table]**.
- **Language choice screen**: turn on the language choice at the start of the splash in [⚙ Multilingual settings] and the game asks for a language the first time it starts. Change its look with [Style in GUI].
- **[Remove language]** takes a language off the list.

## 7-6. Folders ([Folders] tab, app)

Browse the folders your game uses inside the app. Choose a folder on the left (images, video, music and sound, voice, fonts, UI images, cursors, click-to-continue, text effects, screen shaders, Ren'Py saves, app settings) to see its files. Images and videos have previews, and ▶ plays sounds. **[Open in Explorer]** opens the folder, and **[Show in Explorer]** shows the selected file in Windows Explorer.

## 7-7. Dragging things on the game screen (pygaki editor)

Set the positions of dialogue, images, choices, HUDs and the title menu while looking at the game screen. Press **[Move position]** in the app, or **F9** in the game window, to open pygaki editor.

1. Click what you want to change on the game screen. If something covers it, click its name in the **layer window**.
2. Drag to move it, and use the dots and handle to change size and angle.
3. Save with **Ctrl+S** and close with **Esc**. Saved values are written into your script automatically.

| To do this | Do this |
|---|---|
| Move | drag |
| Resize | drag a yellow dot (Ctrl: keep proportions, Shift: 5% steps) · A / D · mouse wheel for images |
| Rotate | drag the pink handle at the top (Shift: 15° steps) · Q / E |
| Text size | S / W · mouse wheel for dialogue |
| Tilt the four corners separately | drag the sky-blue dots |
| Change front/back order | ▲▼ in the layer window, or drag a row |
| Select the object above / below | Ctrl+] / Ctrl+[ |
| Undo | Ctrl+Z |
| Game screen border | F8 |
| Change the editor's layout | F9 (Compact → Full → Hidden) |

- Show/hide in the layer window only hides things while you edit. They still appear in the game.
- The game doesn't advance while you edit. Close with Esc to go on.

## 8. Checking and exporting
<!-- clip script-view | Click the [Script] card on the left to see the Ren'Py script that will be exported. -->

- **Check** card (left): shows things that would be problems in Ren'Py, like unconnected lines, empty dialogue and bad names. Click an item to go to that box.
- **Image name check**: tells you when the image on a Show image line isn't in the game folder. Image names are "tag attributes" (e.g. `mina smile`). It only warns and doesn't block exporting.
- **Script** card (left): preview and copy the `.rpy` that will be exported.
- **[Export.rpy]**: choose the game folder's **`game/` folder** as the location. `script_flow.rpy` is the recommended file name, so it doesn't clash with the existing `script.rpy`.
- After exporting once, **Ctrl+E** (or [Again to same place]) overwrites it right away.
- Press **Shift+R** with Ren'Py running to reload the changed script.
- **Auto export** (with a Ren'Py folder connected, pygaki plugin): edit the script and pause for a moment, and `script_flow.rpy` is written without pressing Ctrl+E; a game running in developer mode reloads by itself. If the [Check] card on the left has errors, it doesn't export until they're fixed.
- **[Follow script]** (pink group on the tab row, formerly Follow game line): when on, the reloaded game goes to the line you're writing (rolling back if it's a line already passed, otherwise skipping ahead to it). Turn it off if you want to look through from the start after editing many places. When off, the game stays where it was.

> **Caution**: if you edit the exported `.rpy` directly in VSCode, it will be overwritten on the next export. Always edit the script in this tool.

### Special characters in dialogue
- `[` is converted automatically so it shows as is (`[[`).
- Ren'Py text tags like `{b}bold{/b}` can be used as is (or inserted with the font bubble). To turn this off, change it in **Settings** on the left.
- Mismatched tag pairs show up in the [Check] card on the left. `{/b}` without an opening tag stops Ren'Py, so it's an error; unclosed tags and tags Ren'Py doesn't know are warnings.
- A bare `%` stops Ren'Py. New scripts convert it to `%%` automatically. If an old script shows a `%` error in the [Check] card on the left, turn on **Settings → % as literal text**.

## 9. Saving and backups (important)

| Method | What it does |
|---|---|
| **Auto save** | Every change is saved to `ProjectName.flow.json` in the project folder. You don't need to press Save. |
| **[Save version]** | Keeps that moment with a memo. Restore from **[Versions]**. Automatic backups are made before Open, New and Restore. |
| **Automatic snapshots** | Kept in [Versions] every 5 minutes when something changed. Only the latest 30 are kept. |
| **[Save as]** (Ctrl+Shift+S) | Keeps another copy of the script file under a different name. |

- The `.flow.json` file is **the source of your script**. The `.rpy` is made from it.
- Keep **the whole project folder** in a synced folder like Dropbox, or copy it often. The script, images and sounds are all in it.
- [Versions] lives only in the app on this computer. It doesn't follow you to another computer.
- To continue on another computer, move the project folder and open it with the app there.
- See the save state and time under "Ren'Py project" on the left.

## 9-1. Using it with the pygaki plugins

The [pygaki plugin](https://github.com/halftomatodev/pygaki/tree/main/showpy) is a Ren'Py plugin for adjusting the screen with the mouse while the game runs. **Write text and staging here; set positions and the look of game screens in pygaki editor inside the game.**

Projects made with pygaki include the plugin, and opening one in the app connects it automatically.

- The **position, size and rotation** of dialogue and images are set by dragging in pygaki editor (F9) (chapter 7-7). Saving writes them into the script, and they stay when you export again.
- Image and sound lines added in pygaki editor also appear in the script.
- Exporting creates `game/script_flow.rpy`. You can leave `script.rpy` as it is.
- **It doesn't overwrite another script's export**: on the first export, if the folder's `script_flow.rpy` has many boxes that aren't in the current script, auto export stops and tells you at the bottom. To overwrite with this script, press Ctrl+E and choose [OK]. The script before overwriting is kept as `script_flow.rpy.bak`.
- Using `e` as a character id clashes with `define e` in `script.rpy`. Use another id.
- You can write and export for games without the plugin too. Only plugin effects, the camera and Move position don't work.

For detailed steps and troubleshooting, see the [pygaki plugin customization guide](https://github.com/halftomatodev/pygaki/blob/main/showpy/docs/CUSTOM_GUIDE.md) (this guide's "Plugin customization guide" chapter).

## 9-2. Desktop app (Ren'Py bundle)

In the Ren'Py launcher of the pygaki bundle, select a project and press **[Edit with pygaki]** to open the pygaki app.

- That project's script opens right away. No folder linking or permission windows.
- The script is **saved automatically on every change** to `ProjectName.flow.json` at the top of the project folder. This file is the source of the script.
- Exporting with Ctrl+E writes straight to `game/script_flow.rpy`.
- Image and sound lines added in the pygaki editor are written into the script as soon as they're saved.
- In the second row at the top, [Other project] opens another project in a new window. [Reload] rereads the folder's images and sounds and the lines pygaki editor added. Browse the game folders in the **[Folders]** tab (chapter 7-6).
- Choosing another `.flow.json` with [Open] shows both scripts (number of boxes, lines, save time); [OK] brings its content into this project's script. [New] empties this project's script (the current script is backed up in the version list).
- If the project folder has several `.flow.json` files, you choose which one to open the first time. After that it opens the chosen file; choose again with [Choose another script file] in "Ren'Py project info" on the left.

### Scripts written in the old web version
The web version was removed. If you have a `.flow.json` saved with Ctrl+S on the web, bring it in with the app's [Open]. Script files record which version saved them; a script written by a newer version than the app shows a "newer version" warning in the left panel.

### The [GUI] screen (side by side with the game)

Press **[GUI]** in the top tabs to style game screens such as the logo screen, title and menus. Put the game window and the app side by side. Start the game with **[Run in Ren'Py]** and it connects by itself; the game connection button turns light blue. The title menu and cursor can be edited even when the game isn't running.

1. Click what you want to change in the list on the left. The game goes to that screen (if not, [Go to title] or [Open ESC menu] appears).
2. Change values in the right panel. You can also drag on the game screen.
3. Press **[Save]** (Ctrl+S).

| Group | What you can change |
|---|---|
| **Splash** | one entry per page (logo, warning, controls), and Edit shortcuts |
| **Title menu** | title menu, title shader, shader defaults |
| **In-game menu** | ESC menu, quick menu (on/off) |
| **Confirm dialog, UI text** | quit message, button text |
| **Other** | cursor, click-to-continue |

- **Title menu, ESC menu**: choose an image or webm video with 📂 under **Background** at the top, and fill by width, fill by height or keep the original size. Click an item or text to change its position, rotation, size, color, font and text effect. [Normal/Selected] and [This item only/All items] are here too.
- **Title shader**: a shader for the title screen only. It is off at first.
- **Shader defaults**: adjust the look of shaders while watching the game screen. **Which scenes get them is set in [Script]**, with ◐ Shader at the top right of a box or label (chapter 3 "Shader").
- **Quick menu**: turns the row of save and skip buttons at the bottom of the game screen on or off. Change the buttons' position and look in the quick menu tab of pygaki editor (F9) in the game.
- **Splash**: change each page's background, logo image, title and body text, position and timing. [View this page] shows it in the game window right away. [Show]/[Don't show] adds or removes a page. The controls table can be edited all at once as text, one `key | description` per line.
- **Edit shortcuts**: click a key button, then press the new key in the game window. If another function uses that key, it tells you first. You can also have the table on the controls page follow these settings.
- **Text fields**: clicking one opens a wide field. **Enter** makes a new line, **Ctrl+Enter** finishes and **Esc** cancels. The font bubble adds bold, color and size.
- **Cursor, click-to-continue**: preview the real speed and size with [▶ Play]. Put images in `game/gui/cursor/` and `game/gui/ctc/` starting from number 1 (64×64 recommended). Move the click-to-continue mark with [Nudge position]. To apply them to the whole script or per box, use the cursor and click-to-continue card in [Script].
- **Positions of dialogue, choices and images** are changed not here but with [Move position] in [Script] (chapter 3).

**The game doesn't advance while editing**: choosing an item opens pygaki editor inside the game, and clicks and keys on the game screen are used for editing. To go on with the game, press Esc in the game window or [Close editor] in the app. Each press of **F9** changes pygaki editor's layout: **Compact → Full → Hidden**.

## 10. Focus mode and preferences

### Focus mode
Press **Ctrl+\\** (**Ctrl+₩** on a Korean keyboard, or **[Focus]** in the toolbar) to hide the toolbar, left and right panels and minimap, leaving only the canvas. Press again to bring them back.

- While writing in a double-clicked box, an **underline cursor** blinks. Even with an empty screen, you can tell that you're writing and where.
- In focus mode, while writing inside a box, **only the line with the cursor is sharp**; other lines in the same box are faint and other boxes and lines fainter still. Hover a faint box to make it sharp for a moment. Choose how faint in [Settings].
- Shortcuts (save, new line, etc.) still work in focus mode.

### Language
At first it follows your PC's (Windows) language (Japanese, English, otherwise Korean). **한국어 / 日本語 / English** in the top row changes it, and that choice is remembered on this computer. This help (F1) switches to that language too (the same text as the Japanese and English pygaki guide). The script (dialogue, box titles) and the exported script don't change. Text without a translation yet shows in Korean.

Languages elsewhere:
- **pygaki editor** (the in-game editor, F9): follows the app's language. When the game connects the app sends its language, and changing it in the app changes the game right away. The game remembers the last language it received, so it stays the same without the app (if it has never connected, it follows your PC's language). Only the editor's text changes; the game screen (dialogue, menus, the text you're editing) stays as it is
- **The pygaki buttons in the Ren'Py launcher** ([Edit with pygaki], [pygaki guide], [Update plugins]) and their messages follow the launcher's language setting (Preferences → Language): Korean for Korean, Japanese for Japanese, English otherwise. [pygaki guide] opens the guide in that language too

### Preferences
Change them in **[Settings]** at the right of the toolbar. These settings are saved only in the app on this computer and don't go into the script file.

- **Screen theme**: just **Apple style** (a translucent toolbar on a pastel background). The old dark theme, custom colors and text color option were removed.
- **Card transparency** (0–85%, default 80%): changes all the cards in the left, right and GUI panels together. Higher shows more of the canvas behind and a stronger edge glow (less blur and shadow).
- **Label border** (0–6px, default 3px): thickness of the line grouping boxes of the same label. At 0 the line is hidden.
- **Box color (saved in this script)**: paints the selected box. Click a color swatch or type a hex code (#RRGGBB or #RGB). Clear it with [Back to label color]. The color is saved in the script file and can be undone with Ctrl+Z. This is the only screen setting that goes into the script file.
- **Font**: just Pretendard 500. It's included in the app, so it shows without the internet.
- **Run in Ren'Py** (app): with "Ignore if the game is already running" on, pressing [▶ Run in Ren'Py] while the game is running only exports the script and leaves the game as is. Off, each press starts another game. Whether it's running is known from the connection to a game with the pygaki plugins and from games started by this app.
  - **Red border at the game screen edge** (on at first): a game scaled up by a whole number, like the retro resolutions, leaves the rest of the window as black bands. While the pygaki editor (F9) is open it uses the whole window (the game screen stays in the middle and panels can use the empty space), and a thin red line is drawn around the game screen so you can see where it ends. The shortcut **F8** (in the app or the game window) also turns it on/off.
  - Below **Shortcuts** there is also a table of the pygaki editor (F9) keys (view only). The help on the game-window panel starts folded; F1 shows it.
  - On the game-window panel, text effects, shaders, image effects, and image transitions show only the current value and [Choose in the pygaki app]. Pressing it opens that section in this app's [GUI Edit], scrolls to the row you pressed (text effect, image effect, image transition) and lights it up for a moment (or starts the app if it is closed).
- **Focus mode dimming**: off, light, normal, strong
- **Shortcuts**: click the key field of the action to change and press the new key. Esc cancels. Esc (finish editing) and F1 (help) can't be changed.
  - To avoid clashing with typing, Ctrl or Alt must be held too. F2–F12 can be used alone (F1 is help).
  - Choosing a key used by another action clears that action's shortcut.
  - **[Reset to default]** returns to the original keys.
- **[Reset all settings]** (bottom of the settings window): resets settings such as card transparency, label borders, focus mode dimming and shortcuts to defaults. The script and box colors stay.

## 11. Shortcuts (defaults)

| Key | Action |
|---|---|
| Double-click a box | edit inside the box |
| Double-click an empty spot | new box |
| Ctrl+\\ | focus mode on/off |
| Ctrl+Enter | (while editing) new line with the same speaker |
| Ctrl+Shift+Enter | (while editing) continue in the next box (new box if none) |
| Alt+← | (while editing) open/close the dialogue bubble (line type picker) (↑↓ to move, past a column's end to the next column, Tab to jump columns, Enter to confirm, Esc to close) |
| Alt+↑ | (in the dialogue field inside a box) unfold/fold the font bubble (text style) |
| Alt+→ | (while editing) unfold/fold the flow bubble (next flow), pick with the keyboard (arrows to choose, Enter to confirm, Esc to fold) |
| Alt+↓ | (inside a box) unfold/fold all three bubbles (dialogue, font, flow) at once |
| F8 | (app, while connected to the game) turn the game screen border on/off |
| Ctrl+B / Ctrl+I / Ctrl+U | (in a dialogue text field) bold / italic / underline tag on selected text |
| Esc | finish editing the box |
| Shift+Delete | delete the selected boxes/lines |
| Delete | (inside a box) delete one empty or staging line (if there is text, only characters) |
| Shift+drag | select several boxes |
| Ctrl+S / Ctrl+Shift+S | save / save as |
| Ctrl+E | export `.rpy` again to the same place |
| Ctrl+Z / Ctrl+Y | undo / redo (inside text fields too; in the settings window and flag name fields, only that field's text) |
| Alt+N | new box |
| Ctrl+C / Ctrl+V | (outside text fields) copy selected boxes / paste at the mouse position |
| Ctrl+D | duplicate selected boxes |
| Ctrl+F | find and replace (if open, to the search field) |
| F1 | help |

Everything except Esc, F1 and double-click can be changed in [Settings].

## 12. FAQ

- **I can't edit in a box** → close the app and open it again. Your script is saved on every change.
- **Ren'Py shows an error** → first check the ⛔ items in the **Check** card on the left. Non-English characters or spaces in label names or character ids cause errors.
- **Delete doesn't remove a box** → boxes and lines are deleted with **Shift+Delete**. Delete removes one line inside a box.
- **Can I share it with others?** → to exchange scripts, send the `.flow.json` file. The recipient brings it in with the app's [Open].
- **I can't see explanations** → hover the ⓘ next to a section name, or open [Help] (F1) and type a word in the search field.
