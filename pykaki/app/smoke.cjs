// PyKaki 데스크톱 앱 확인 (GitHub Actions에서 xvfb로 돌림). 진짜 Electron으로 앱을 켜서
// 대본 자동 저장, 내보내기, showpy 받아 적기, 프로젝트 밖 쓰기 막기를 본다.
//   npx playwright@1.48.2 이 있어야 함:  node smoke.cjs
const { _electron: electron } = require('playwright');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// 상자 복사 시험은 진짜 시스템 클립보드를 쓴다. 그 사이에 실패해도 사용자가 복사해 둔 것을 되돌리고 끝낸다
let restoreClip = null;
let failed = false;
const fail = (msg) => {
  if (!failed) console.error('실패: ' + msg);
  failed = true;
  if (!restoreClip) process.exit(1);
  const back = restoreClip;
  restoreClip = null;
  const done = () => process.exit(1);
  back().then(done, done);
  setTimeout(done, 3000);
  throw new Error('__fail__'); // 되돌리는 동안 시험이 더 나아가지 않게
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(what, fn, ms = 10000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (fn()) return;
    await wait(200);
  }
  fail(what);
}
// until과 같되 fn이 async (화면을 읽어 봐야 할 때)
async function untilAsync(what, fn, ms = 10000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn()) return;
    await wait(200);
  }
  fail(what);
}

(async () => {
  const proj = fs.mkdtempSync(path.join(os.tmpdir(), 'pykaki-smoke-'));
  const name = path.basename(proj);
  fs.mkdirSync(path.join(proj, 'game', 'ui_kit'), { recursive: true });
  fs.writeFileSync(path.join(proj, 'game', 'gui.rpy'), 'init python:\n    gui.init(1280, 720)\n');
  fs.writeFileSync(path.join(proj, 'game', 'options.rpy'), '');
  fs.cpSync(path.join(__dirname, '..', '..', 'showpy', 'samples', 'gui'), path.join(proj, 'game', 'gui'), { recursive: true });
  // 줄 끝 표시를 읽는 플러그인인 것처럼: 이 이름이 있으면 표시를 줄 끝에 붙여 내보낸다 (LINK.md 2장)
  fs.mkdirSync(path.join(proj, 'game', 'ui_kit', 'engine'), { recursive: true });
  fs.writeFileSync(path.join(proj, 'game', 'ui_kit', 'engine', 'script_edit.rpy'), 'init -19 python in script_edit:\n    PK_END_MARKS = True\n');
  // 게임 안 pygaki editor가 쓴 그림 자리 (repr라 작은따옴표, LINK.md 4장)
  const layoutFile = path.join(proj, 'game', 'ui_kit', 'stage_layout.rpy');
  fs.writeFileSync(layoutFile, "define stage.placed = {\n    ('n01', 'emma'): 'stage.pos(1319, 823, zoom=0.46, angle=15)',\n    \"ghost\": \"stage.pos(0.5, 1.0, xzoom=-1)\",\n}\n");

  process.env.RENPY_SDK = ''; // 시험하다가 이 컴퓨터의 렌파이로 진짜 게임을 켜지 않게
  // 화면 글로 단추를 찾으니 PC 언어(리눅스 CI는 영어)와 상관없이 한국어로 켬 (i18n.ts는 고른 적 없으면 PC 언어)
  const app = await electron.launch({ args: ['--no-sandbox', '--lang=' + (process.env.ZZ_LANG || 'ko'), __dirname, '--project', proj] });
  const page = await app.firstWindow();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // 확인 창: 기본은 [취소]. acceptNext를 켜면 다음 하나만 [확인]
  const dialogs = [];
  let acceptNext = false;
  page.on('dialog', (d) => {
    dialogs.push(d.message());
    if (acceptNext) {
      acceptNext = false;
      void d.accept();
    } else void d.dismiss();
  });
  // 왼쪽 칸 카드는 켤 때마다 접혀서 시작한다 → [모두 펼치기]
  await page.waitForSelector('.sidebar .fold-all button', { timeout: 20000 });
  if ((await page.locator('.sidebar .sec.folded').count()) !== (await page.locator('.sidebar .sec.card').count())) fail('왼쪽 칸 카드가 접혀서 시작하지 않음');
  await page.locator('.sidebar .fold-all button', { hasText: '모두 펼치기' }).click();
  await page.waitForSelector('.link-panel', { timeout: 20000 });
  const panel = await page.locator('.link-panel').innerText();
  if (!panel.includes(name)) fail('왼쪽 칸에 프로젝트 이름이 없음: ' + panel);
  console.log('켜짐:', panel.split('\n')[0]);

  const flow = path.join(proj, name + '.flow.json');
  await until('대본 파일이 자동 저장되지 않음', () => fs.existsSync(flow));
  const p = JSON.parse(fs.readFileSync(flow, 'utf8'));
  if (p.format !== 'renpy-flow') fail('대본 형식이 다름');
  if (!p.settings.renpyLink) fail('showpy가 있는 프로젝트인데 연결 설정이 꺼짐');
  console.log('자동 저장:', path.basename(flow));

  await page.keyboard.press('Control+e');
  const rpy = path.join(proj, 'game', 'script_flow.rpy');
  await until('내보내기 파일이 없음', () => fs.existsSync(rpy));
  console.log('내보내기:', fs.readFileSync(rpy, 'utf8').split('\n')[0]);
  {
    const code = fs.readFileSync(rpy, 'utf8');
    if (!/\S {2}# @l:\S+$/m.test(code) || !/^label \S+: {2}# @node:\S+/m.test(code)) fail('표시가 줄 끝에 안 붙음:\n' + code);
    if (/^\s*# @(l|node):/m.test(code)) fail('줄 끝 표시 원고에 윗줄 표시가 남음:\n' + code);
    console.log('줄 끝 표시: 됨');
  }

  const box = p.nodes[0].id;
  fs.writeFileSync(path.join(proj, 'game', 'showpy_inbox.json'), JSON.stringify({ format: 'showpy-inbox', version: 1, ops: [{ id: 'spsmoke1', op: 'insert', code: 'show ghost', box, end: box }] }));
  await until('showpy 기록을 받아 적지 않음', () => fs.readFileSync(flow, 'utf8').includes('spsmoke1'));
  console.log('받아 적기: 됨');

  // 쓴 판 표시 (SPEC 9-3)
  const stamped = JSON.parse(fs.readFileSync(flow, 'utf8'));
  if (stamped.app?.by !== 'pygaki 앱' || !(stamped.app.needs >= 1) || !stamped.app.build) fail('쓴 판 표시가 없음: ' + JSON.stringify(stamped.app));
  console.log('쓴 판:', JSON.stringify(stamped.app));
  if (dialogs.some((m) => m.includes('다른 곳'))) fail('앱이 쓴 파일을 밖에서 바뀐 것으로 봄');

  // 밖(예전 웹 판, 다른 프로그램)에서 대본 파일을 고치면 다시 읽을지 묻고, [확인]이면 다시 읽음
  await wait(1500);
  const web = { ...stamped, project: { ...stamped.project, title: '웹에서 고친 제목' }, app: { by: 'PyKaki 웹', build: 'smoke', needs: 1 } };
  acceptNext = true;
  fs.writeFileSync(flow, JSON.stringify(web, null, 2));
  await until('밖에서 바뀐 대본을 다시 읽지 않음', () => dialogs.some((m) => m.includes('다른 곳')));
  await page.waitForFunction(() => document.querySelector('.ptitle')?.value === '웹에서 고친 제목', null, { timeout: 10000 });
  console.log('밖에서 바뀐 대본 다시 읽기: 됨');

  // 더 새 판에서 쓴 대본이면 경고
  const n0 = dialogs.length;
  acceptNext = true;
  fs.writeFileSync(flow, JSON.stringify({ ...web, app: { by: 'PyKaki 웹', build: 'future', needs: 99 } }, null, 2));
  await until('더 새 판 대본을 다시 읽지 않음', () => dialogs.length > n0);
  await page.waitForSelector('.link-panel .warn-text:has-text("더 새 판")', { timeout: 10000 });
  console.log('더 새 판 경고: 됨');

  const outside = await page.evaluate(() => window.pygaki.write('../pykaki-smoke-outside.txt', 'x').then(() => 'written', (e) => 'blocked: ' + e.message));
  if (outside === 'written' || fs.existsSync(path.join(path.dirname(proj), 'pykaki-smoke-outside.txt'))) fail('프로젝트 밖에 쓸 수 있음');
  console.log('밖에 쓰기:', outside.slice(0, 40));

  // 그림 자리 읽기: 작은따옴표·큰따옴표 둘 다, 창으로 돌아오면 다시 읽음 (카메라 미리보기, LINK.md 4장)
  let placed = await page.evaluate(() => window.pykakiPlaced());
  if (placed['n01|emma']?.angle !== 15 || placed['n01|emma']?.zoom !== 0.46 || placed['n01|emma']?.x !== 1319) fail('작은따옴표 그림 자리를 못 읽음: ' + JSON.stringify(placed));
  if (placed.ghost?.x !== 640 || placed.ghost?.y !== 720 || placed.ghost?.xzoom !== -1) fail('큰따옴표 그림 자리를 못 읽음: ' + JSON.stringify(placed));
  fs.writeFileSync(layoutFile, "define stage.placed = {\n    ('n01', 'emma'): 'stage.pos(100, 200, angle=-7.5)',\n}\n");
  // 창이 뒤에 있으면 진짜 focus가 안 와서 (2026-12-11) 창으로 돌아온 것을 흉내 냄
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await untilAsync('창으로 돌아와도 그림 자리를 다시 안 읽음', async () => (await page.evaluate(() => window.pykakiPlaced()))['n01|emma']?.angle === -7.5);
  placed = await page.evaluate(() => window.pykakiPlaced());
  if (placed.ghost) fail('지운 그림 자리가 남음');
  console.log('그림 자리 읽기: 됨');

  // [현재 위치에서 실행]: 처음에는 쓰는 줄도 고른 상자도 없어서 꺼짐
  const hereBtn = page.locator('button.ctx-item', { hasText: '현재 위치에서 실행' });
  await hereBtn.waitFor({ timeout: 10000 });
  if (!(await hereBtn.isDisabled())) fail('줄도 상자도 안 골랐는데 [현재 위치에서 실행]이 켜져 있음');
  console.log('현재 위치에서 실행 (고른 것 없음): 꺼짐');

  // 효과 관리 (효과 탭 2단계, src/effectsLib.ts): 모음에서 넣기 → 틀린 파일 막기 → 끄기/켜기 → 쓰인 줄 세기 → 바꾸고 빼기
  const fx = (fn, ...args) => page.evaluate(([f, a]) => window.pykakiEffects[f](...a), [fn, args]);
  const cardOf = async (name) => (await fx('catalog')).find((c) => c.name === name);
  const fxDir = path.join(proj, 'game', 'ui_kit', 'effects');
  let c = await cardOf('maskup');
  if (!c || c.source !== 'library' || c.ready) fail('넣지 않은 샘플이 모음으로 안 보임: ' + JSON.stringify(c));
  if ((await cardOf('dissolve'))?.source !== 'renpy' || (await cardOf('shake'))?.source !== 'base') fail('기본 효과의 자리가 다름');
  let r = await fx('addFromLibrary', 'maskup.glsl');
  if (!r.ok || !fs.existsSync(path.join(fxDir, 'maskup.glsl'))) fail('모음에서 넣지 못함: ' + JSON.stringify(r));
  c = await cardOf('maskup');
  if (c.source !== 'project' || !c.ready || !c.on) fail('넣은 효과가 프로젝트 효과로 안 보임: ' + JSON.stringify(c));
  r = await fx('addFromLibrary', 'maskup.glsl');
  if (r.ok || !r.exists) fail('같은 파일을 묻지 않고 다시 넣음');
  for (const [file, text] of [['bad.glsl', '@effect Bad Name\n@fragment_300\n    gl_FragColor.a *= 1.0;\n'], ['dup.glsl', '@effect dissolve 겹침\n@fragment_300\n    gl_FragColor.a *= 1.0;\n'], ['empty.glsl', '// 아무것도 없음\n'], ['../up.glsl', '']]) {
    r = await fx('addFile', file, text);
    if (r.ok) fail('틀린 효과 파일을 넣음: ' + file);
  }
  if (fs.readdirSync(fxDir).join() !== 'maskup.glsl') fail('틀린 파일을 넣다가 효과 폴더가 바뀜: ' + fs.readdirSync(fxDir));
  console.log('효과 넣기와 검사: 됨 (' + r.why.slice(0, 30) + ')');

  const offFile = path.join(fxDir, 'effects_off.txt');
  r = await fx('setOn', 'maskup', false);
  if (!r.ok || !/^maskup$/m.test(fs.readFileSync(offFile, 'utf8')) || (await cardOf('maskup')).on) fail('효과를 끄지 못함');
  fs.appendFileSync(offFile, 'someday  # 나중에 넣을 것\n');
  r = await fx('setOn', 'maskup', true);
  const offText = fs.readFileSync(offFile, 'utf8');
  if (!r.ok || /^maskup$/m.test(offText) || !offText.includes('someday  # 나중에') || !(await cardOf('maskup')).on) fail('효과를 다시 켜지 못함: ' + offText);
  console.log('효과 끄기/켜기: 됨');

  // 대본에 그 효과를 쓴 줄을 넣고(밖에서 고친 것으로), 다른 효과로 바꾸고 뺀다
  const nd = dialogs.length;
  const used = JSON.parse(JSON.stringify(web));
  used.nodes[0].lines.push({ id: 'fxsmoke1', type: 'narration', text: '효과 시험', say: { effect: 'maskup:u__duration=8|shake' } });
  acceptNext = true;
  fs.writeFileSync(flow, JSON.stringify(used, null, 2));
  await until('효과를 쓴 대본을 다시 읽지 않음', () => dialogs.length > nd);
  await page.waitForFunction(() => window.pykakiEffects.uses('effect', 'maskup').length === 1, null, { timeout: 10000 });
  if ((await cardOf('maskup')).uses !== 1) fail('쓰인 줄 수가 다름');
  r = await fx('remove', 'maskup.glsl', { maskup: 'dissolve' });
  if (!r.ok || r.changed !== 1) fail('바꾸고 빼지 못함: ' + JSON.stringify(r));
  if (fs.existsSync(path.join(fxDir, 'maskup.glsl'))) fail('뺀 효과 파일이 남아 있음');
  if (!fs.existsSync(path.join(proj, r.backup))) fail('뺀 효과 파일의 백업이 없음: ' + r.backup);
  if ((await cardOf('maskup')).source !== 'library') fail('뺀 효과가 모음으로 돌아가지 않음');
  await until('대본에 예전 효과 이름이 남음', () => {
    const t = fs.readFileSync(flow, 'utf8');
    return t.includes('"dissolve|shake"') && !t.includes('maskup');
  });
  await until('내보낸 원고에 예전 효과 이름이 남음', () => {
    const t = fs.readFileSync(rpy, 'utf8');
    return t.includes('dissolve|shake') && !t.includes('maskup');
  });
  const kept = await page.evaluate(() => window.pygaki.remove('game/gui.rpy').then(() => 'removed', (e) => 'blocked: ' + e.message));
  if (kept === 'removed' || !fs.existsSync(path.join(proj, 'game', 'gui.rpy'))) fail('효과 파일이 아닌 것을 지울 수 있음');
  console.log('효과 바꾸고 빼기: 됨, 백업', r.backup);

  // [효과] 화면 (src/EffectsView.tsx): 샘플 → 숨김/숨김 해제. 배포판 사용자는 숨김만 써서 [넣기]·[빼기]·[파일 넣기]가 없어야 함
  // (효과 파일 넣기·빼기는 effectsLib에 남아 있어 위에서 함수로 시험함. 화면에는 효과 폴더에 있는 것만 보임)
  for (const f of ['maskup.glsl', 'irisin.glsl', 'bands.glsl', 'slide.glsl', 'mosaic.glsl', 'blinds.glsl']) {
    r = await fx('addFromLibrary', f);
    if (!r.ok) fail('샘플을 효과 폴더에 넣지 못함: ' + f + ' ' + JSON.stringify(r));
  }
  const fxCard = (n) => page.locator(`.fxv-card:has(.fxv-name:text-is("${n}"))`);
  await page.click('.view-tabs [role=tab]:has-text("효과")');
  // 갤러리 보기: 카드가 나오는지만 보고, 아래 시험은 목록 보기로 (고른 보기는 기억돼서 [셰이더]도 목록, 다음 시험 때도 목록으로 열림)
  await page.click('.gal-switch button:has-text("갤러리")');
  await page.waitForSelector('.gal-card:has(.fxv-name:text-is("maskup"))', { timeout: 10000 });
  await page.click('.gal-switch button:has-text("목록")');
  if (await page.locator('.fxv button:has-text("빼기"), .fxv button:has-text("파일 넣기"), .fxv-card button:text-is("넣기")').count()) fail('[효과] 화면에 넣기·빼기 단추가 남아 있음');
  await fxCard('maskup').click();
  await page.waitForSelector('.fxv-side h3:has-text("maskup")', { timeout: 10000 });
  await page.waitForSelector('.fxv-stage canvas', { timeout: 10000 });
  await wait(800); // 샘플이 한 번 도는 동안 셰이더 오류가 없는지
  if (await page.locator('.fxv-bad').count()) fail('효과 샘플을 못 그림: ' + (await page.locator('.fxv-bad').innerText()));
  await fxCard('maskup').locator('button.fxv-hide').click();
  await until('[숨김]을 눌러도 숨긴 효과 목록에 안 적힘', () => /^maskup$/m.test(fs.readFileSync(offFile, 'utf8')));
  await page.waitForSelector('.fxv-card.off:has(.fxv-name:text-is("maskup"))', { timeout: 10000 });
  await fxCard('maskup').locator('button.fxv-hide:has-text("숨김 해제")').click();
  await until('[숨김 해제]를 눌러도 숨긴 효과 목록에 남음', () => !/^maskup$/m.test(fs.readFileSync(offFile, 'utf8')));
  console.log('효과 숨김/숨김 해제: 됨');
  // 그림 효과 샘플 (효과 탭 4단계, src/fx/TransitionCanvas.tsx): 두 샘플이 셰이더 오류 없이 한 번 도는지
  await page.click('.fxv-kind button:has-text("그림 효과")');
  for (const name of ['irisin', 'bands', 'slide', 'mosaic', 'blinds']) { // 뒤의 셋은 예전 효과 모음에서 옮긴 것
    await fxCard(name).click();
    await page.waitForSelector(`.fxv-side h3:has-text("${name}")`, { timeout: 10000 });
    await page.waitForSelector('.fxv-pic canvas', { timeout: 10000 });
    await wait(1300);
    if (await page.locator('.fxv-bad').count()) fail('그림 효과 샘플을 못 그림: ' + name + ' ' + (await page.locator('.fxv-bad').innerText()));
    if (!(await page.locator('.fxv-code').innerText()).includes(`img_fx.use("${name}")`)) fail('그림 효과의 적는 법이 다름: ' + name);
  }
  console.log('그림 효과 샘플: 됨');
  await page.click('.fxv-kind button:has-text("글자 효과")');
  await fxCard('dissolve').click();
  await page.click('.fxv-use button:has-text("보기")');
  await page.waitForSelector('.view-tabs [role=tab][aria-selected=true]:has-text("대본 편집")', { timeout: 10000 });
  if (await page.locator('.fxv').count()) fail('쓰인 곳 [보기]를 눌러도 대본 화면으로 안 감');
  console.log('[효과] 화면: 됨');


  // 태그 상자 [더 보기]: 자간, 루비, 띄우기를 눌러 글에 태그가 들어가는지 (끝나면 글을 되돌림)
  {
    const ta = page.locator('textarea[data-tags]').first();
    await ta.waitFor({ timeout: 10000 });
    const before = await ta.inputValue();
    const taIs = async (what, want) => {
      for (let i = 0; i < 50; i++) {
        if ((await ta.inputValue()) === want) return;
        await wait(200);
      }
      fail(what + ': ' + (await ta.inputValue()));
    };
    await ta.fill('가나다라');
    await ta.focus();
    await ta.evaluate((el) => el.setSelectionRange(0, 2));
    const bar = page.locator('.tagbar');
    await bar.waitFor({ timeout: 10000 });
    // 상자 안 글꼴 버블은 접힌 방울로 시작한다 → 펴고 글 칸으로 돌아온다
    const pill = page.locator('.tagbar.tb-folded button');
    if (await pill.count()) {
      await ta.focus();
      await page.keyboard.press('Alt+ArrowUp'); // 방울은 늘 꿈틀거려서 click이 안 됨 → 단축키(기본 Alt+↑)
      await page.locator('.tagbar:not(.tb-folded)').waitFor({ timeout: 10000 });
    }
    // 대사 소리·줄 속도 (예전 오른쪽 "대사 소리와 속도" 카드): 글을 고르지 않으면 막대가 줄 전체 속도
    await ta.evaluate((el) => el.setSelectionRange(1, 1));
    await bar.locator('input.tb-num[title^="이 대사 전체가 1초에"]').waitFor({ timeout: 10000 });
    if (!(await bar.locator('.tb-chip:text-is("대사 효과음")').count())) fail('글꼴 버블에 대사 효과음 줄이 없음');
    // 더빙 줄 (2026-12-03, 예전 오른쪽 [음성] 카드의 줄마다 고르기): 캐릭터 대사면 [🎙] 단추, 아니면 안내
    if (!(await bar.locator('.tb-chip:text-is("더빙")').count())) fail('글꼴 버블에 더빙 줄이 없음');
    await ta.evaluate((el) => el.setSelectionRange(0, 2));
    // 막대 옆 숫자 칸: 적고 Enter면 태그가 들어가고, 기본값(자간 0)이면 태그를 뺀다
    const num = (title) => bar.locator(`input.tb-num[title^="${title}"]`);
    const putNum = async (title, v) => {
      await num(title).click();
      await num(title).fill(v);
      await num(title).press('Enter');
    };
    // 속도는 1초에 몇 글자 {cps=N}, [보통]으로 뺀다
    await putNum('고른 글만 1초에', '8');
    await taIs('속도 태그', '{cps=8}가나{/cps}다라');
    await ta.evaluate((el) => el.setSelectionRange(7, 9));
    await bar.locator('button[title="속도 태그 빼기"]').click();
    await taIs('속도 태그 빼기', '가나다라');
    await ta.evaluate((el) => el.setSelectionRange(0, 2));
    if (!(await num('고른 글의 자간').count())) await bar.locator('.tb-more').click();
    await num('고른 글의 자간').waitFor({ timeout: 10000 });
    await putNum('고른 글의 자간', '1');
    await taIs('자간 태그', '{k=1}가나{/k}다라');
    await ta.evaluate((el) => el.setSelectionRange(5, 7));
    await putNum('고른 글의 자간', '0');
    await taIs('자간 태그 빼기', '가나다라');
    await bar.locator('button:text-is("루비")').click();
    await taIs('루비 태그', '{rb}가나{/rb}{rt}읽는 법{/rt}다라');
    // 루비 글에 커서가 있으면 [루비 글] 줄에서 크기를 그 자리에서
    await putNum('루비 글 크기', '18');
    await taIs('루비 글 크기', '{rb}가나{/rb}{rt}{size=18}읽는 법{/size}{/rt}다라');
    // [특수] 줄: 루비와 세로 쓰기만 (예전 넣기 줄의 띄우기·{ 글자·글 속 그림은 없앰)
    if (await bar.locator('button:text-is("가로 띄우기")').count()) fail('글꼴 버블에 예전 [가로 띄우기]가 남아 있음');
    const vert = bar.locator('button:text-is("세로 쓰기")');
    if (await vert.count()) {
      await vert.click();
      await untilAsync('세로 쓰기 켜짐', async () => (await vert.getAttribute('aria-pressed')) === 'true');
      await vert.click();
      await untilAsync('세로 쓰기 꺼짐', async () => (await vert.getAttribute('aria-pressed')) === 'false');
    } else fail('글꼴 버블 [특수]에 [세로 쓰기]가 없음');
    await ta.fill('가나다라');
    // 고른 글에만 효과 (태그 상자 3단계): {shader=} 태그가 들어가고, 그 줄을 셰이더 오류 없이 그리는지
    const glWarn = [];
    const onWarn = (m) => m.text().includes('WebGL 효과를 못 그려서') && glWarn.push(m.text());
    page.on('console', onWarn);
    await ta.fill('가나다라');
    await ta.evaluate((el) => el.setSelectionRange(0, 2));
    const fxSel = bar.locator('select[title^="고른 글에만"]');
    if (await fxSel.locator('option[value="echo"]').count()) fail('외곽선 겹을 쓰는 효과(echo)가 고른 글에만 효과 목록에 있음');
    await fxSel.selectOption('shake');
    await taIs('효과 태그', '{shader=shake}가나{/shader}다라');
    // 태그 효과의 [세부 값] 막대: 움직이면 태그 안에 값이 적히고, ↺로 지워지는지
    if (!(await bar.locator('.tb-knobs').count())) await bar.locator('.tb-knobs-btn').click();
    const knob = bar.locator('.tb-knobs input[type=range]').first();
    await knob.waitFor({ timeout: 10000 });
    await knob.focus();
    await knob.press('ArrowRight');
    for (let i = 0; ; i++) {
      if (/^\{shader=shake:u__\w+=-?[\d.]+\}가나\{\/shader\}다라$/.test(await ta.inputValue())) break;
      if (i > 50) fail('태그 효과 세부 값: ' + (await ta.inputValue()));
      await wait(200);
    }
    await bar.locator('.tb-knobs label.set .fx-x').first().click();
    await taIs('태그 효과 세부 값 되돌리기', '{shader=shake}가나{/shader}다라');
    await ta.fill('가{shader=shake}나{/shader}다{shader=wave}라마{/shader}');
    await page.locator('.preview canvas.fx-canvas').first().waitFor({ state: 'attached', timeout: 10000 });
    await wait(1200);
    if (glWarn.length) fail('글의 일부에만 건 효과를 못 그림: ' + glWarn[0]);
    if (!(await page.locator('.preview canvas.fx-canvas').count())) fail('글의 일부에만 건 효과의 미리보기가 사라짐');
    page.off('console', onWarn);
    await ta.fill(before);
    console.log('태그 상자 더 보기: 됨');
  }

  // 화면 셰이더 목록 (LINK.md 11장): 게임 폴더에 목록 파일이 없으면 앱에 든 목록,
  // 있으면 그 파일의 것. 끈 셰이더(shaders_off.txt)는 고르는 목록에서 빠지고, 지금 고른 것이면 남는지
  {
    const names = (keep) => page.evaluate((k) => window.pykakiShaders.names(k).map((x) => x[0]), keep ?? []);
    const first = await names();
    if (first[0] !== 'none' || !first.includes('ascii') || !first.includes('vhs_crt')) fail('앱에 든 셰이더 목록이 다름: ' + first);
    const sfx = path.join(proj, 'game', 'screen_fx');
    fs.mkdirSync(sfx, { recursive: true });
    const one = (id, label) => ({ id, label, name: label, order: 1, overlay_only: false, params: { strength: ['float', 1.0] }, groups: [] });
    fs.writeFileSync(path.join(sfx, 'shader_list.json'), JSON.stringify({ version: 1, screen_fx: '5.4', shaders: [one('mono', '흑백'), one('sepia', '세피아')] }));
    fs.writeFileSync(path.join(sfx, 'shaders_off.txt'), '# 끈 셰이더\nsepia  # 설명\n');
    await page.locator('.tb-right button', { hasText: '다시 읽기' }).click();
    await page.waitForFunction(() => window.pykakiShaders.names().map((x) => x[0]).join() === 'none,mono', null, { timeout: 10000 });
    if ((await names(['sepia', 'gone'])).join() !== 'none,mono,sepia,gone') fail('끈 셰이더와 없는 셰이더를 지금 고른 것으로 남기지 않음: ' + (await names(['sepia', 'gone'])));
    // 켜기/끄기 (shaderLib.ts): shaders_off.txt에 적고, 적혀 있던 다른 줄은 그대로 두는지
    const off = await page.evaluate(() => window.pykakiShaders.setOn('mono', false));
    if (!off.ok) fail('셰이더를 끄지 못함: ' + off.why);
    const offText = fs.readFileSync(path.join(sfx, 'shaders_off.txt'), 'utf8');
    if (!/^mono$/m.test(offText) || !/^sepia  # 설명$/m.test(offText) || !/^# 끈 셰이더$/m.test(offText)) fail('끈 셰이더 파일이 다름: ' + offText);
    if ((await names()).join() !== 'none') fail('끈 셰이더가 고르는 목록에 남음: ' + (await names()));
    const on = await page.evaluate(() => window.pykakiShaders.setOn('mono', true));
    if (!on.ok || /^mono$/m.test(fs.readFileSync(path.join(sfx, 'shaders_off.txt'), 'utf8'))) fail('셰이더를 다시 켜지 못함');
    // [효과] 화면의 [셰이더] 칸: 카드 둘, 끈 것은 끔 표시
    await page.locator('.toolbar .view-tabs [role=tab]', { hasText: '셰이더' }).click();
    await page.waitForSelector('.fxv-card:has-text("흑백")', { timeout: 10000 });
    if ((await page.locator('.fxv-card').count()) !== 2) fail('셰이더 카드 수가 다름');
    if (!(await page.locator('.fxv-card.off:has-text("세피아")').count())) fail('끈 셰이더 카드에 끔 표시가 없음');
    await page.locator('.fxv-card:has-text("세피아") button.fxv-hide:has-text("숨김 해제")').click();
    await page.waitForFunction(() => window.pykakiShaders.names().map((x) => x[0]).join() === 'none,mono,sepia', null, { timeout: 10000 });
    await page.locator('.toolbar .view-tabs [role=tab]', { hasText: '대본 편집' }).click();
    console.log('셰이더 숨김/숨김 해제와 [셰이더] 칸: 됨');
    fs.rmSync(sfx, { recursive: true, force: true });
    await page.locator('.tb-right button', { hasText: '다시 읽기' }).click();
    await page.waitForFunction(() => window.pykakiShaders.names().includes !== undefined && window.pykakiShaders.names().some((x) => x[0] === 'ascii'), null, { timeout: 10000 });
    console.log('셰이더 목록 읽기: 됨');
    // 셰이더 샘플 (fx/ScreenFxCanvas.tsx): 앱에 든 목록의 코드로 오류 없이 그리고, 파이썬이 그림을 넣는 ASCII는 안내만
    await page.locator('.toolbar .view-tabs [role=tab]', { hasText: '셰이더' }).click();
    for (const id of ['boil', 'vhs_crt', 'gameboy', 'retro_term', 'ripple']) {
      await page.locator('.fxv-card', { has: page.locator('.fxv-name', { hasText: new RegExp('^' + id + '$') }) }).click();
      await page.waitForSelector('.fxv-pic canvas', { timeout: 10000 });
      await wait(600); // 몇 장 그리는 동안 셰이더 오류가 없는지
      const bad = await page.locator('.fxv-pic .fxv-bad').count();
      if (bad) fail(`셰이더 샘플을 못 그림 (${id}): ` + (await page.locator('.fxv-pic .fxv-bad').innerText()));
      if (!(await page.locator('.sfx-group input').count())) fail('셰이더 세부 값 막대가 없음: ' + id);
    }
    await page.locator('.fxv-card', { has: page.locator('.fxv-name', { hasText: /^ascii$/ }) }).click();
    await page.waitForSelector('.fxv-pic .fxv-bad:has-text("글자 그림")', { timeout: 10000 });
    // 전환 칸: TV 샘플과 막대
    await page.locator('.fxv-kind button', { hasText: '전환' }).click();
    await page.waitForSelector('.tv-sample img', { timeout: 10000 });
    if ((await page.locator('.fxv-side .fx-knobs input[type=range]').count()) !== 7) fail('TV 전환 막대 수가 다름');
    await page.locator('.toolbar .view-tabs [role=tab]', { hasText: '대본 편집' }).click();
    console.log('셰이더 샘플: 됨');
  }

  // 위쪽 줄: 제목 칸과 [렌파이에서 실행] 단추가 있고, 상자·정렬 단추는 왼쪽 칸에 있는지
  if (!(await page.locator('.toolbar .ptitle').count())) fail('위쪽 줄에 프로젝트 제목 칸이 없음');
  if (!(await page.locator('.toolbar .ctx-item', { hasText: '렌파이에서 실행' }).count())) fail('위쪽 줄에 [렌파이에서 실행] 단추가 없음');
  if (!(await page.locator('.sidebar .sec-btns button', { hasText: '+ 상자' }).count())) fail('왼쪽 칸에 [+ 상자] 단추가 없음');
  // 렌파이를 못 찾는 자리(시험)에서는 켜지 않고 그렇다고 알림
  const run1 = await page.evaluate(() => window.pygaki.runGame(false));
  if (run1 !== 'no-sdk') fail('렌파이가 없는데 [렌파이에서 실행]의 답이 다름: ' + run1);
  console.log('렌파이에서 실행 (렌파이 없음):', run1);

  // showpy 실시간 연결 (docs/LINK.md 9장): 가짜 게임을 띄워 앱이 붙고, 상태를 보여주고, 명령을 보내는지
  // 메뉴 사본 (LINK.md 15장, 2026-12): 실시간 상태의 menus와 game/pykaki_menus.json이 같은 꼴
  const menusSnap = {
    version: 1, screen: [1280, 720],
    title: { items: [{ id: 'start', kind: 'item', text: '시작하기', x: 77, y: 302, anchor: [0.06, 0.42], rotate: 0, skew: 0, zoom: 1, size: 36, font: null, color: '#888888', effect: null, hover: { offset: [10, 0], rotate: 0, skew: 0, zoom: 1.15, size: 36, font: null, color: '#ffffff' }, edited: false, hidden: false }], background: null },
    pause: { items: ['return', 'save', 'about'].map((id) => ({ id, kind: 'item', text: { return: '돌아가기', save: '저장하기', about: '버전정보' }[id], x: 77, y: 302, anchor: [0.06, 0.42], rotate: 0, skew: 0, zoom: 1, size: 36, font: null, color: null, effect: null, hover: { offset: [0, 0], rotate: 0, skew: 0, zoom: 1, size: 36, font: null, color: null }, edited: false, hidden: false })), background: null },
    common: { size: 36 }, effects: [[null, '없음']],
    quick: { on: true, items: [{ id: 'back', text: '되감기', hidden: false }, { id: 'auto', text: '자동진행', hidden: false }] },
  };
  const net = require('node:net');
  const got = [];
  const state = {
    type: 'state',
    where: { file: 'game/script_flow.rpy', line: 3, screens: ['say'], main_menu: false, menu: false },
    editor: { open: false, tab: null, hide_panel: true, message: '', pending: 0, tabs: [{ id: 'screen_fx', label: '화면 효과', ok: true, why: '' }], info: [] },
    title: null,
    custom_ui: {
      ok: true, why: '', cps: 30, fps: 24, max_frames: 12, playing: false, edited: [], reload_keys: ['cursor', 'ctc'],
      screen: [1280, 720],
      values: { text_cps: null, typing_sound: null, typing_volume: 1, ctc: true, ctc_frames: ['gui/ctc/ctc1.png', 'gui/ctc/ctc2.png', 'gui/ctc/ctc3.png'], ctc_hold: 2,
                cursor: true, cursor_frames: ['gui/cursor/cursor1.png', 'gui/cursor/cursor2.png'], cursor_hold: 2, cursor_mode: 'software', cursor_hotspot: [0, 0], quick_menu: true },
    },
    menus: menusSnap,
    // 게임 안 패널을 통째로 
    panel: {
      tab: 'screen_fx', popup: null, popup_kind: null,
      body: { k: 'v', c: [{ k: 't', t: '시험 패널' }, { k: 'h', c: [{ k: 't', t: '효과:' }, { k: 'b', id: 'p.1', t: 'ASCII', on: false, ok: true }] }, { k: 'bar', id: 'p.2', r: 1, v: 0.5, s: 0.01 }, { k: 'in', id: 'p.3', t: 'long text', w: 1 }, { k: 'h', c: [{ k: 't', t: '로고 그림/영상' }, { k: 'b', id: 'p.4', t: '📂', on: false, ok: true, pick: 'media' }] }] },
    },
  };
  const srv = net.createServer((c) => {
    (srv._conns ??= []).push(c);
    c.setEncoding('utf8');
    let buf = '';
    c.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        got.push(JSON.parse(buf.slice(0, i)));
        buf = buf.slice(i + 1);
      }
    });
    c.write(JSON.stringify(state) + '\n');
    c.write(JSON.stringify({ type: 'files', audio: ['audio/type.ogg'], images: ['gui/ctc/ctc1.png', 'gui/ctc/ctc2.png'] }) + '\n');
  });
  // 게임 없이 메뉴 고치기 (2026-12): 사본을 보고, ESC 메뉴 토글이 기다리는 파일에 적히고, 타이틀 칸이 나오는지
  {
    const pend = path.join(proj, 'game', 'pykaki_menus_pending.json');
    fs.rmSync(pend, { force: true });
    fs.writeFileSync(path.join(proj, 'game', 'pykaki_menus.json'), JSON.stringify(menusSnap));
    await page.locator('.view-tabs [role=tab]').nth(1).click();
    if (await page.locator('.sp-nav-item', { hasText: '게임 내 메뉴 셰이더' }).count()) fail('게임 내 메뉴 셰이더가 목록에 남아 있음');
    await page.click('.sp-nav-item:has-text("ESC 메뉴")');
    const row = page.locator('.sp-tg-list li', { hasText: '버전정보' });
    await row.waitFor({ timeout: 10000 }).catch(() => fail('게임 없이 ESC 메뉴 항목이 안 나옴'));
    await row.locator('.sp-sw').click();
    await until('ESC 메뉴 토글이 기다리는 파일에 안 적힘', () => {
      try {
        return JSON.parse(fs.readFileSync(pend, 'utf8')).pause.items.about.hidden === true;
      } catch {
        return false;
      }
    });
    await page.waitForSelector('.sp-tg-list li.off', { timeout: 5000 });
    await page.waitForSelector('.sp-menus-bar >> text=/기다려요/', { timeout: 5000 });
    if (process.env.ZZ_MENU_SHOT) await page.locator('.sp-panel').screenshot({ path: process.env.ZZ_MENU_SHOT });
    await page.click('.sp-nav-item:has-text("타이틀 메뉴")');
    await page.waitForSelector('.sp-title .sp-items .sp-item', { timeout: 10000 }).catch(() => fail('게임 없이 타이틀 칸이 안 나옴'));
    await page.locator('.sp-title .sp-field', { hasText: '글자 크기' }).locator('input').fill('40');
    await until('타이틀 값이 기다리는 파일에 안 적힘', () => {
      try {
        return JSON.parse(fs.readFileSync(pend, 'utf8')).title.items.start.size === 40;
      } catch {
        return false;
      }
    });
    // 배경 [📂]: 탐색기 창을 흉내 내서 game 안 그림을 고르면 기다리는 파일의 배경이 됨
    fs.mkdirSync(path.join(proj, 'game', 'images'), { recursive: true });
    const bgFile = path.join(proj, 'game', 'images', 'zz_title_bg.png');
    fs.writeFileSync(bgFile, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
    await app.evaluate(({ dialog }, f) => {
      globalThis.__zzOpen = dialog.showOpenDialog;
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [f] });
    }, bgFile);
    await page.locator('.sp-title .sp-field', { hasText: '배경' }).locator('button', { hasText: '📂' }).click();
    await until('배경 [📂]으로 고른 그림이 기다리는 파일에 안 적힘', () => {
      try {
        return JSON.parse(fs.readFileSync(pend, 'utf8')).title.background === 'images/zz_title_bg.png';
      } catch {
        return false;
      }
    });
    await app.evaluate(({ dialog }) => void (dialog.showOpenDialog = globalThis.__zzOpen));
    // 타이틀 항목 켜고 끄기: 시작하기를 끄면 기다리는 파일에 hidden
    await page.locator('.sp-title .sp-tg-list li', { hasText: '시작하기' }).locator('.sp-sw').click();
    await until('타이틀 항목 끄기가 기다리는 파일에 안 적힘', () => {
      try {
        return JSON.parse(fs.readFileSync(pend, 'utf8')).title.items.start.hidden === true;
      } catch {
        return false;
      }
    });
    if (process.env.ZZ_MENU_SHOT) await page.locator('.sp-panel').screenshot({ path: process.env.ZZ_MENU_SHOT.replace(/\.png$/, '_title.png') });
    fs.rmSync(bgFile, { force: true });
    fs.rmSync(pend, { force: true });
    fs.rmSync(path.join(proj, 'game', 'pykaki_menus.json'), { force: true });
    await page.locator('.view-tabs [role=tab]').nth(0).click();
    console.log('게임 없이 메뉴 고치기: 됨');
  }
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  fs.writeFileSync(path.join(proj, 'game', 'showpy_live.json'), JSON.stringify({ version: 1, port: srv.address().port, token: 'smoketoken', showpy: '3.14' }));
  await until('게임에 붙지 않음 (hello 없음)', () => got.some((m) => m.hello === 'smoketoken'));
  // 게임이 켜져 있으면(붙어 있으면) [렌파이에서 실행]은 다시 켜지 않음
  const run2 = await page.evaluate(() => window.pygaki.runGame(false));
  if (run2 !== 'running') fail('게임이 켜져 있는데 [렌파이에서 실행]의 답이 다름: ' + run2);
  console.log('렌파이에서 실행 (이미 켜짐):', run2);
  await page.locator('.view-tabs [role=tab]').nth(1).click();
  await page.waitForSelector('.live-badge.on', { timeout: 10000 });
  // 가운데 스크립트 칸은 기본으로 접혀 있음 (세션 79): [>_ 스크립트]로 펴고 봄
  // (시험은 사용자 앱과 같은 설정 폴더를 써서, 본 뒤 기억을 지워 사용자의 접힘 상태를 남기지 않음)
  if (!(await page.locator('.sp-script-tg.on').count())) await page.click('.sp-script-tg');
  await page.waitForSelector('.sp-script .cur', { timeout: 10000 });
  await page.evaluate(() => localStorage.removeItem('pygaki-gui-script'));
  await page.click('.sp-nav-item >> text=/^셰이더/');
  await until('편집기 명령을 보내지 않음', () => got.some((m) => m.cmd === 'editor' && m.tab === 'screen_fx'));
  // 게임 안 패널을 통째로 그린 칸: 버튼을 누르면 그 자리 번호를 보내는지
  await page.waitForSelector('.sp-mirror .sp-m-b', { timeout: 10000 });
  await page.locator('.sp-mirror .sp-m-b', { hasText: 'ASCII' }).click();
  await until('패널 버튼 명령을 보내지 않음', () => got.some((m) => m.cmd === 'panel.do' && m.id === 'p.1' && m.t === 'ASCII'));
  // 넓은 글 칸: 다섯 줄 이상 칸으로 그리고, Enter는 줄바꿈, Ctrl+Enter로 끝내면 줄바꿈을 \n 두 글자로 보내는지.
  // 커서를 두면 글꼴 버블(글자 모양만)이 뜨고 효과·진행 칸은 없는지
  {
    const ta = page.locator('.sp-mirror textarea.sp-m-in.wide');
    const rows = await ta.getAttribute('rows', { timeout: 10000 });
    if (!(Number(rows) >= 5)) fail('넓은 글 칸이 다섯 줄 칸이 아님: ' + rows);
    await ta.click();
    await page.waitForSelector('.sp-mirror .tagbar', { timeout: 10000 });
    if (await page.locator('.sp-mirror .tagbar [data-arc=fx], .sp-mirror .tagbar [data-arc=prog]').count()) fail('[GUI 편집] 글 칸 글꼴 버블에 효과·진행 칸이 보임');
    // 외곽선 색·루비는 스플래시 탭에서만 뺀다 (이 가짜 패널은 셰이더 탭이라 보여야 함)
    if (!(await page.locator('.sp-mirror .tagbar [data-arc=insert]').count()) || !(await page.locator('.sp-mirror .tagbar .tb-chip', { hasText: '외곽선' }).count())) fail('스플래시가 아닌 탭 글꼴 버블에 외곽선·루비가 없음');
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('two');
    await page.keyboard.press('Control+Enter');
    await until('넓은 글 칸이 줄바꿈을 \\n으로 보내지 않음', () => got.some((m) => m.cmd === 'panel.do' && m.id === 'p.3' && m.enter === true && m.value === 'long text\\ntwo'));
    // 칸 밖을 눌러도 끝내기로 보내는지 (enter 없이 보내면 게임에 안 들어감)
    await ta.click();
    await page.keyboard.press('Control+End');
    await page.keyboard.type('3');
    await page.locator('.sp-mirror').click({ position: { x: 2, y: 2 } });
    await until('넓은 글 칸이 칸 밖을 누를 때 끝내기로 보내지 않음', () => got.some((m) => m.cmd === 'panel.do' && m.id === 'p.3' && m.enter === true && /3$/.test(m.value)));
    console.log('넓은 글 칸 (다섯 줄, Enter 줄바꿈, Ctrl+Enter 끝내기, 글꼴 버블): 됨');
  }
  // 앱 [📂] 버튼(pick, 스플래시 바탕·로고): 탐색기 창을 흉내 내서 game 안 그림을 고르면 panel.do value로 경로를 보내는지
  {
    fs.mkdirSync(path.join(proj, 'game', 'images'), { recursive: true });
    const logo = path.join(proj, 'game', 'images', 'zz_splash_logo.png');
    fs.writeFileSync(logo, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
    await app.evaluate(({ dialog }, f) => {
      globalThis.__zzOpen = dialog.showOpenDialog;
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [f] });
    }, logo);
    await page.locator('.sp-mirror button', { hasText: '📂' }).click();
    await until('패널 [📂]이 고른 파일을 보내지 않음', () => got.some((m) => m.cmd === 'panel.do' && m.id === 'p.4' && m.value === 'images/zz_splash_logo.png'));
    await app.evaluate(({ dialog }) => void (dialog.showOpenDialog = globalThis.__zzOpen));
    fs.rmSync(logo, { force: true });
  }
  console.log('패널 통째로: 됨');
  // 게임 창 pygaki editor 패널 (축약형 → 대형 → 숨김): 버튼과 F9가 panel 명령(mode)을 보내고, 게임 쪽 알림을 기억하는지
  const nPanel = () => got.filter((m) => m.cmd === 'panel' && typeof m.mode === 'string').length;
  const p0 = nPanel();
  await page.locator('.sp-bar button', { hasText: '게임 창 pygaki editor' }).click();
  await until('패널 버튼이 panel 명령(mode)을 보내지 않음', () => nPanel() > p0);
  const remembered = await page.evaluate(() => localStorage.getItem('pygaki-game-panel'));
  if (!['compact', 'full', 'hidden'].includes(String(remembered))) fail('패널 모양을 기억하지 않음: ' + remembered);
  const p1 = nPanel();
  await page.keyboard.press('F9');
  await until('F9가 panel 명령을 보내지 않음', () => nPanel() > p1);
  for (const c of srv._conns ?? []) c.write(JSON.stringify({ type: 'panel', mode: 'full', hide: false }) + '\n');
  if (srv._conns?.length) await page.waitForFunction(() => localStorage.getItem('pygaki-game-panel') === 'full', null, { timeout: 5000 });
  // 예전 플러그인은 hide만 보냄
  for (const c of srv._conns ?? []) c.write(JSON.stringify({ type: 'panel', hide: true }) + '\n');
  if (srv._conns?.length) await page.waitForFunction(() => localStorage.getItem('pygaki-game-panel') === 'hidden', null, { timeout: 5000 });
  await page.evaluate(() => localStorage.setItem('pygaki-game-panel', 'hidden'));
  console.log('게임 창 편집기 토글: 됨');
  // 커서, 클릭 대기 칸: 앱 칸이 나오고, 미리보기 [▶ 플레이]가 되고, 값을 보내는지 (대사 소리·속도·퀵메뉴는 2026-12-11에 뺌)
  await page.click('.sp-nav-item:has-text("커서, 클릭 대기")');
  await page.waitForSelector('.sp-cu .sp-stage', { timeout: 10000 });
  if (await page.locator('.sp-cu select').count()) throw new Error('커서, 클릭 대기 칸에 대사 소리가 남아 있음');
  await page.locator('.sp-cu button', { hasText: '▶ 플레이' }).click();
  await page.waitForSelector('.sp-cu button:has-text("■ 멈추기")', { timeout: 5000 });
  // 샘플 그림(showpy/samples/gui)이 판에 그려지는지: 글자가 다 나오면 클릭 대기, 마우스를 올리면 커서
  {
    const st = page.locator('.sp-cu .sp-stage');
    const bb = await st.boundingBox();
    await page.mouse.move(bb.x + bb.width * 0.5, bb.y + bb.height * 0.3);
    await page.waitForSelector('.sp-stage-box img', { state: 'visible', timeout: 8000 });
    await page.waitForFunction(() => [...document.querySelectorAll('.sp-stage > img')].some((i) => i.naturalWidth > 0 && i.style.visibility !== 'hidden'), null, { timeout: 5000 });
    if (process.env.ZZ_CU_SHOT) await page.locator('.sp-cu').screenshot({ path: process.env.ZZ_CU_SHOT });
  }
  await page.locator('.sp-cu .sp-slot').first().click();
  await page.waitForSelector('.sp-picker .sp-pick-grid button', { timeout: 10000 });
  await page.locator('.sp-picker .sp-pick-grid button').nth(1).click();
  await until('그림 칸 값을 보내지 않음', () => got.some((m) => m.cmd === 'custom_ui.set' && m.key === 'ctc_frames' && m.value?.[0] === 'gui/ctc/ctc2.png'));
  console.log('커서, 클릭 대기 칸: 됨');
  // ESC 메뉴·퀵메뉴 토글 (게임과 붙어 있으면 menus.patch)
  await page.click('.sp-nav-item:has-text("ESC 메뉴")');
  await page.locator('.sp-tg-list li', { hasText: '저장하기' }).locator('.sp-sw').click();
  await until('ESC 메뉴 토글이 menus.patch를 보내지 않음', () => got.some((m) => m.cmd === 'menus.patch' && m.patch?.pause?.items?.save?.hidden === true));
  await page.click('.sp-nav-item:has-text("퀵메뉴")');
  await page.locator('.sp-tg-list li', { hasText: '퀵메뉴 보이기' }).locator('.sp-sw').click();
  await until('퀵메뉴 토글이 menus.patch를 보내지 않음', () => got.some((m) => m.cmd === 'menus.patch' && m.patch?.quick?.on === false));
  console.log('ESC 메뉴·퀵메뉴 토글: 됨');
  // 툴바 [현재 위치에서 실행] (2026-12-04, 줄마다 있던 [여기로 이동]을 대신함): 게임이 켜져 있으면 원고를 다시 쓰고
  // pykaki_goto.json에 그 상자 첫 줄을 적음 (게임이 다시 불러온 뒤 옮겨 감. 2026-12-14부터 goto만 보내지 않음)
  await page.locator('.view-tabs [role=tab]').nth(0).click();
  await page.locator('.react-flow__node-box').first().click();
  if (await page.locator('.go-here').count()) fail('[여기로 이동] 단추가 남아 있음');
  const goBtn = page.locator('button.ctx-item', { hasText: '현재 위치에서 실행' });
  await goBtn.waitFor({ timeout: 10000 });
  if (await goBtn.isDisabled()) fail('상자를 골랐는데 [현재 위치에서 실행]을 못 누름');
  const gotoFile = path.join(proj, 'game', 'pykaki_goto.json');
  const t0 = Date.now();
  await goBtn.click();
  await until('[현재 위치에서 실행]이 pykaki_goto.json에 줄을 적지 않음', () => {
    try {
      const g = JSON.parse(fs.readFileSync(gotoFile, 'utf8'));
      return g.time >= t0 && g.file === 'game/script_flow.rpy' && g.line > 0;
    } catch {
      return false;
    }
  });
  if (await page.locator('.tb-ctx button', { hasText: /^▶ 플레이/ }).count()) fail('PyKaki 안 [▶ 플레이]가 남아 있음');
  console.log('현재 위치에서 실행 (켜져 있음): 됨');
  // 상자 칸 커서와 클릭 대기 (2026-12-11): [모든 상자]·[이 상자만] 둘 다 그림 칸, 맨 왼쪽 없음, gui/ctc는 "샘플", [모든 상자에 적용] 없음
  {
    const card = page.locator('.card', { has: page.locator('.card-title', { hasText: '커서와 클릭 대기' }) }).first();
    await card.waitFor({ timeout: 10000 });
    if (await card.evaluate((e) => e.classList.contains('folded'))) await card.locator('.card-head').click();
    const ctcRow = card.locator('.ui-row').first();
    await ctcRow.locator('.ui-frames button', { hasText: '없음' }).waitFor({ timeout: 10000 });
    if ((await ctcRow.locator('.ui-frames button').first().innerText()).trim() !== '없음') fail('커서 칸 맨 왼쪽이 없음이 아님');
    const sample = ctcRow.locator('.ui-frames button', { hasText: '샘플' });
    await sample.waitFor({ timeout: 10000 });
    await sample.click();
    await page.waitForFunction(() => document.querySelector('.ui-row .ui-frames button.on')?.textContent?.includes('샘플'), null, { timeout: 5000 });
    if (await card.locator('button', { hasText: '모든 상자에 적용' }).count()) fail('커서 칸에 [모든 상자에 적용]이 남아 있음');
    await ctcRow.locator('.ui-seg button', { hasText: '이 상자만' }).click();
    await ctcRow.locator('.ui-frames button', { hasText: '없음' }).click();
    await page.waitForFunction(() => document.querySelector('.ui-row .ui-frames button.on')?.textContent?.includes('없음'), null, { timeout: 5000 });
    if (process.env.ZZ_CU_SHOT) await card.screenshot({ path: process.env.ZZ_CU_SHOT.replace(/\.png$/, '_box.png') });
    await ctcRow.locator('.ui-seg button', { hasText: '모든 상자' }).click();
    console.log('상자 칸 커서와 클릭 대기: 됨');
  }
  // [📂 파일 고르기]: 창은 시험에서 못 띄우니 함수와 단추가 있는지, 고르지 않은 파일은 복사하지 못하는지만
  if ((await page.evaluate(() => typeof window.pygaki.pickFile)) !== 'function') fail('pickFile이 없음');
  const imp = await page.evaluate(() => window.pygaki.importFile('nope', 'images').then(() => 'copied', (e) => 'blocked: ' + e.message));
  if (imp === 'copied') fail('고르지 않은 파일을 복사함');
  // 그림·소리 카드는 없앴다(2026-12-03): 상자 안에서 줄을 [이미지 넣기]로 바꾸면 [🖼 그림 고르기] 창에 [📂 파일 고르기]. 끝나면 Ctrl+Z로 되돌림
  {
    const box = page.locator('.react-flow__node-box').first();
    await box.locator('.box-head').dblclick();
    await page.locator('.box.editing').waitFor({ timeout: 5000 }).catch(() => fail('상자 안 편집이 안 열림'));
    const ta = page.locator('.box.editing textarea.pl-text').first();
    if (!(await ta.count())) fail('고치는 상자에 글 줄이 없음');
    await ta.click();
    await page.waitForFunction(() => document.activeElement?.matches('textarea.pl-text'), null, { timeout: 5000 }).catch(() => fail('글 줄에 커서가 안 감'));
    await page.keyboard.press('Alt+ArrowLeft');
    const bg = page.locator('.lt-opt', { hasText: /이미지 넣기$/ }).first();
    await bg.waitFor({ timeout: 5000 });
    await bg.click();
    // 그림 고르기 창(ImagePicker, 2026-12-03): 줄의 [🖼 그림 고르기] → 큰 창 안에 [📂 파일 고르기]. Esc로 닫음
    await box.locator('.ip-open').first().click();
    await page.locator('.ip-modal .ip-file').waitFor({ timeout: 5000 }).catch(() => fail('그림 고르기 창에 [📂 파일 고르기]가 없음'));
    await page.keyboard.press('Escape');
    await page.locator('.ip-modal').waitFor({ state: 'detached', timeout: 5000 }).catch(() => fail('그림 고르기 창이 Esc로 안 닫힘'));
    if (await page.locator('.insp .sc-pickfile').count()) fail('오른쪽 칸에 예전 그림·소리 카드가 남아 있음');
    await page.locator('.react-flow__pane').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Control+z');
  }
  // 글자 효과 카드의 효과 고르기 창(FxPicker, 2026-12-03): [▦ 고르기] → 샘플 카드 격자. Esc로 닫음
  {
    await page.locator('.react-flow__node-box').first().click();
    const open = page.locator('.insp .fx-pick').first();
    await open.waitFor({ timeout: 5000 }).catch(() => fail('글자 효과 카드에 [▦ 고르기]가 없음'));
    await open.click();
    await page.locator('.fp-modal .fp-card').nth(5).waitFor({ timeout: 5000 }).catch(() => fail('효과 고르기 창에 샘플 카드가 없음'));
    await page.keyboard.press('Escape');
    await page.locator('.fp-modal').waitFor({ state: 'detached', timeout: 5000 }).catch(() => fail('효과 고르기 창이 Esc로 안 닫힘'));
    console.log('효과 고르기 창: 됨');
  }
  console.log('파일 고르기 단추: 됨,', imp.slice(0, 30));
  console.log('showpy 연결: 됨, 받은 명령', got.length);
  srv.close();

  // 상자 복사·붙여넣기·복제 (Ctrl+C, Ctrl+V, Ctrl+D): 진짜 Electron 메뉴가 copy/paste 이벤트를 주는지. 끝나면 Ctrl+Z로 되돌림
  {
    const boxes = () => page.locator('.react-flow__node-box').count();
    const countIs = async (what, want) => {
      for (let i = 0; i < 50; i++) {
        if ((await boxes()) === want) return;
        await wait(200);
      }
      fail(what + ': 상자 ' + (await boxes()) + '개');
    };
    await page.locator('.view-tabs [role=tab]', { hasText: '대본 편집' }).click();
    await page.waitForSelector('.react-flow__node-box', { timeout: 10000 });
    const n0 = await boxes();
    await page.locator('.react-flow__pane').click({ position: { x: 5, y: 5 } });
    await page.locator('.react-flow__node-box .box-head').first().click();
    // 사용자 클립보드(글·HTML·RTF·그림)를 메인 프로세스에 맡겨 두고, 시험이 끝나면 되돌린다
    await app.evaluate(({ clipboard }) => {
      globalThis.__zzClip = { text: clipboard.readText(), html: clipboard.readHTML(), rtf: clipboard.readRTF(), image: clipboard.readImage() };
    });
    restoreClip = () =>
      app.evaluate(({ clipboard }) => {
        const c = globalThis.__zzClip;
        const d = {};
        if (c.text) d.text = c.text;
        if (c.html) d.html = c.html;
        if (c.rtf) d.rtf = c.rtf;
        if (!c.image.isEmpty()) d.image = c.image;
        clipboard.clear();
        if (Object.keys(d).length) clipboard.write(d);
      });
    await page.keyboard.press('Control+c');
    const r = await page.locator('.canvas').boundingBox();
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await page.keyboard.press('Control+v');
    await countIs('Ctrl+V로 상자가 안 붙음', n0 + 1);
    await page.keyboard.press('Control+d');
    await countIs('Ctrl+D로 상자가 복제 안 됨', n0 + 2);
    await page.keyboard.press('Control+z');
    await page.keyboard.press('Control+z');
    await countIs('Ctrl+Z로 붙인 상자가 안 없어짐', n0);
    const back = restoreClip;
    restoreClip = null;
    await back();
    console.log('상자 복사, 붙여넣기, 복제: 됨 (클립보드 되돌림)');
  }

  // [폴더 관리]·[이미지 편집] 탭 (FolderView.tsx, ImageToolsView.tsx): 그림 미리보기, 네 도구가 켜지는지, webm 제작기가 굽는지
  {
    const png = (w, h, rgba) => {
      const crcT = Array.from({ length: 256 }, (_, n) => {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        return c >>> 0;
      });
      const crc = (b) => {
        let c = 0xffffffff;
        for (const x of b) c = crcT[(c ^ x) & 0xff] ^ (c >>> 8);
        return (c ^ 0xffffffff) >>> 0;
      };
      const chunk = (type, data) => {
        const len = Buffer.alloc(4);
        len.writeUInt32BE(data.length);
        const td = Buffer.concat([Buffer.from(type), data]);
        const c = Buffer.alloc(4);
        c.writeUInt32BE(crc(td));
        return Buffer.concat([len, td, c]);
      };
      const ihdr = Buffer.alloc(13);
      ihdr.writeUInt32BE(w, 0);
      ihdr.writeUInt32BE(h, 4);
      ihdr.set([8, 6, 0, 0, 0], 8);
      const raw = Buffer.alloc((w * 4 + 1) * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set(rgba, y * (w * 4 + 1) + 1 + x * 4);
      return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', require('node:zlib').deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
    };
    const imgDir = path.join(proj, 'game', 'images');
    fs.mkdirSync(imgDir, { recursive: true });
    fs.writeFileSync(path.join(imgDir, 'zz_red.png'), png(64, 48, [220, 40, 40, 255]));
    const blue = path.join(os.tmpdir(), 'pykaki-smoke-blue.png');
    fs.writeFileSync(blue, png(64, 48, [40, 40, 220, 128]));
    await page.locator('.view-tabs [role=tab]', { hasText: '폴더 관리' }).click();
    await page.locator('.fdv-item', { hasText: '그림' }).first().click();
    await page.waitForSelector('.fdv-tile:has-text("zz_red.png") img', { timeout: 10000 });
    await page.locator('.fdv-tile', { hasText: 'zz_red.png' }).click();
    await page.waitForSelector('.fdv-detail-view img', { timeout: 10000 });
    await untilAsync('[폴더 관리]에 그림 크기가 안 보임', async () => (await page.locator('.fdv-facts').innerText().catch(() => '')).includes('64×48'));
    if (await page.locator('.tb-right button', { hasText: /폴더 관리|아이콘/ }).count()) fail('툴바에 예전 [폴더 관리 ▾]·[아이콘] 단추가 남아 있음');
    console.log('폴더 관리 탭: 됨');
    // mask_ 없는 투명 영상 꼴 알아보기 (2026-12-12): 캔버스로 왼쪽 색 + 오른쪽 흑백 영상과 온통 색인 영상을 구워서
    // [폴더] 보기에서 앞엣것만 "투명 영상 같아요" + [mask_ 붙이기] → 붙이면 이름이 mask_로
    {
      const bake = (side) =>
        page.evaluate(async (side) => {
          const c = document.createElement('canvas');
          c.width = 320;
          c.height = 160;
          const g = c.getContext('2d');
          const draw = (t) => {
            for (let x = 0; x < 320; x += 20)
              for (let y = 0; y < 160; y += 20) {
                // 오른쪽 반은 왼쪽 반과 같은 무늬를 흑백으로 (흰 곳 = 보이는 곳)
                const on = ((x % 160) / 20 + y / 20 + t) % 2 < 1;
                if (!side) g.fillStyle = on ? '#e04040' : '#40a0e0';
                else if (x >= 160) g.fillStyle = on ? '#fff' : '#000';
                else g.fillStyle = on ? '#e04040' : '#000';
                g.fillRect(x, y, 20, 20);
              }
          };
          draw(0);
          const rec = new MediaRecorder(c.captureStream(24), { mimeType: 'video/webm;codecs=vp8', videoBitsPerSecond: 2e6 });
          const parts = [];
          rec.ondataavailable = (e) => parts.push(e.data);
          const done = new Promise((r) => (rec.onstop = r));
          rec.start();
          for (let t = 1; t <= 30; t++) {
            await new Promise((r) => setTimeout(r, 50));
            draw(t);
          }
          rec.stop();
          await done;
          return Array.from(new Uint8Array(await new Blob(parts).arrayBuffer()));
        }, side);
      const movDir = path.join(proj, 'game', 'movies');
      fs.mkdirSync(movDir, { recursive: true });
      fs.writeFileSync(path.join(movDir, 'zz_side.webm'), Buffer.from(await bake(true)));
      fs.writeFileSync(path.join(movDir, 'zz_plain.webm'), Buffer.from(await bake(false)));
      await page.locator('.fdv-item', { hasText: '영상' }).first().click();
      const tipOf = async (name) => {
        await page.locator('.fdv-tile', { hasText: name }).click();
        await wait(2500);
        return (await page.locator('p.tip').allInnerTexts().catch(() => [])).join(' ');
      };
      if (/투명 영상 같아요/.test(await tipOf('zz_plain.webm'))) fail('[폴더] 보기가 보통 영상을 투명 영상으로 봄');
      await untilAsync('[폴더] 보기가 mask_ 없는 투명 영상을 못 알아봄', async () => /투명 영상 같아요/.test(await tipOf('zz_side.webm')), 15000);
      acceptNext = true;
      await page.locator('p.tip button', { hasText: 'mask_ 붙이기' }).click();
      await until('[mask_ 붙이기]로 이름이 안 바뀜', () => fs.existsSync(path.join(movDir, 'mask_zz_side.webm')));
      console.log('투명 영상 알아보기: 됨');
    }

    await page.locator('.view-tabs [role=tab]', { hasText: '이미지 편집' }).click();
    for (const [nav, head] of [['투명 영상', '투명 영상'], ['아이콘', '아이콘'], ['pixel 제작기', 'pixel 제작기'], ['webm 제작기', 'webm 제작기']]) {
      await page.locator('.itl-item', { hasText: nav }).click();
      await page.waitForSelector(`.itl-pane .mask-head h3:text-is("${head}")`, { timeout: 10000 });
      if (nav === '아이콘') {
        // 새 이름과 예시 그림(빌드에 들어간 WebP)이 그려지는지
        const t = await page.locator('.icon-card-head b').allInnerTexts();
        if (t.join('|') !== '작업표시줄 아이콘|실행 파일 아이콘') fail('아이콘 칸 이름이 다름: ' + t.join('|'));
        await untilAsync('아이콘 예시 그림이 안 그려짐', async () =>
          (await page.locator('.icon-example img').evaluateAll((a) => a.filter((i) => i.complete && i.naturalWidth > 0).length)) === 2);
        if (process.env.ZZ_ICON_SHOT) await page.locator('.itl-pane.icon-dlg').screenshot({ path: process.env.ZZ_ICON_SHOT });
      }
    }
    if ((await page.evaluate(() => typeof window.pygaki.saveFile)) !== 'function') fail('saveFile이 없음');
    await page.locator('.wm input[type=file]').setInputFiles([path.join(imgDir, 'zz_red.png'), blue]);
    await untilAsync('webm 제작기에 그림이 안 들어감', async () => (await page.locator('.wm-th').count()) === 2);
    await page.locator('.wm button', { hasText: 'WebM 만들기' }).click();
    const wmMsg = () => page.locator('.wm .mask-alert').innerText().catch(() => '');
    await untilAsync('webm 제작기가 영상을 다 굽지 못함', async () => /^완료|못/.test(await wmMsg()), 30000);
    if (!/^완료/.test(await wmMsg())) fail('webm 제작기 오류: ' + (await wmMsg()));
    if (!(await page.locator('.wm .mask-done canvas').count())) fail('webm 제작기 결과 미리보기가 없음');
    console.log('이미지 편집 탭:', (await page.locator('.wm .mask-alert').innerText()).slice(0, 60));
    // pixel 제작기: 여러 장 → 장면 줄 → webm (2026-12-11)
    await page.locator('.itl-item', { hasText: 'pixel 제작기' }).click();
    await page.waitForSelector('.itl-pane .mask-head h3:text-is("pixel 제작기")', { timeout: 10000 });
    await page.locator('.px input[type=file]').first().setInputFiles([path.join(imgDir, 'zz_red.png'), blue]);
    await untilAsync('pixel 제작기에 장면 둘이 안 들어감', async () => (await page.locator('.px .wm-th:not(.px-add)').count()) === 2);
    await page.locator('.px button', { hasText: 'WebM 만들기' }).click();
    const pxMsg = () => page.locator('.px .mask-alert').innerText().catch(() => '');
    await untilAsync('pixel 제작기가 webm을 다 굽지 못함', async () => /^완료|못/.test(await pxMsg()), 30000);
    if (!/^완료/.test(await pxMsg())) fail('pixel 제작기 webm 오류: ' + (await pxMsg()));
    if (!(await page.locator('.px .mask-done video').count())) fail('pixel 제작기 webm 결과 미리보기가 없음');
    console.log('pixel 제작기 webm:', (await pxMsg()).slice(0, 60));
    if (process.env.ZZ_PX_SHOT) await page.locator('.itl-pane.px').screenshot({ path: process.env.ZZ_PX_SHOT });
    // 투명 바탕: 렌파이 투명 영상 꼴(왼쪽 색 + 오른쪽 투명도, 가로 두 배)로 굽고 두 쪽을 합쳐 미리보기 (2026-12-11)
    await page.locator('.px label.mask-check', { hasText: '투명 바탕' }).locator('input').check();
    if ((await page.locator('.px .px-screen canvas.checker').count()) !== 1) fail('pixel 제작기 투명 바탕인데 체크 무늬가 없음');
    await page.locator('.px button', { hasText: 'WebM 만들기' }).click();
    await untilAsync('pixel 제작기가 투명 webm을 다 굽지 못함', async () => /^완료|못/.test(await pxMsg()), 30000);
    if (!/^완료.*투명 영상 1600×720/.test(await pxMsg())) fail('pixel 제작기 투명 webm이 왼쪽 색 + 오른쪽 투명도 꼴이 아님: ' + (await pxMsg()));
    if (!(await page.locator('.px .mask-done canvas').count())) fail('pixel 제작기 투명 webm 결과 미리보기(두 쪽 합침)가 없음');
    console.log('pixel 제작기 투명 webm:', (await pxMsg()).slice(0, 60));
    if (process.env.ZZ_PX_SHOT) await page.locator('.itl-pane.px').screenshot({ path: process.env.ZZ_PX_SHOT.replace(/\.png$/, '_alpha.png') });
    fs.rmSync(blue, { force: true });
    // 패턴 메이커: 견본 도형 무늬 → 움직이는 webm, 투명 바탕이면 sidemask (2026-12-12)
    await page.locator('.itl-item', { hasText: '패턴 메이커' }).click();
    await page.waitForSelector('.ptm-stage canvas', { timeout: 10000 });
    await page.locator('.ptm-rng', { hasText: '영상 크기' }).locator('select').selectOption('720');
    await page.locator('.ptm-rng', { hasText: 'fps' }).locator('select').selectOption('24');
    const ptMsg = () => page.locator('.ptm .mask-alert').innerText().catch(() => '');
    for (const alpha of [false, true]) {
      if (alpha) await page.locator('.ptm label.mask-check', { hasText: '투명 바탕' }).locator('input').check();
      await page.locator('.ptm button', { hasText: /WebM (다시 )?만들기/ }).click();
      await untilAsync('패턴 메이커가 webm을 다 굽지 못함', async () => /^완료|못/.test(await ptMsg()), 60000);
      if (!/^완료/.test(await ptMsg()) || (alpha && !/sidemask/.test(await ptMsg()))) fail('패턴 메이커 webm 오류: ' + (await ptMsg()));
      console.log('패턴 메이커 webm:', (await ptMsg()).slice(0, 60));
    }
    // 영상 자르기: 견본 영상을 열고 구간·크기 조절해서 내보내기 (mediabunny, 2026-12-12)
    await page.locator('.itl-item', { hasText: '영상 자르기' }).click();
    await page.locator('.wtc input[type=file]').setInputFiles(path.join(__dirname, '..', 'public', 'effects', 'dissolve.webm'));
    await untilAsync('영상 자르기가 영상을 못 엶', async () => (await page.locator('.wtc-file').count()) === 1, 15000);
    await page.locator('.wtc-time').first().fill('1.0');
    await page.locator('.wtc-time').first().press('Enter');
    await page.locator('.wtc .ptm-chips button', { hasText: '200%' }).click();
    await page.locator('.wtc button', { hasText: 'WebM으로 내보내기' }).click();
    const trMsg = () => page.locator('.wtc .mask-alert').innerText().catch(() => '');
    await untilAsync('영상 자르기가 다 내보내지 못함', async () => /^완료|못/.test(await trMsg()), 60000);
    if (!/^완료: 960×100 · 0:01\.40/.test(await trMsg())) fail('영상 자르기 결과가 다름: ' + (await trMsg()));
    console.log('영상 자르기:', (await trMsg()).slice(0, 60));

    // 스티커 제작기 (2026-12-23): 모두 그려지는지, 글꼴이 들어오는지, 보관함에 담고 다시 열기, PNG
    // 고치던 스티커는 앱에 기억되므로(사용자 앱과 같은 자리) 비우고 시작해서 끝나면 되돌림
    await page.locator('.itl-item', { hasText: '투명 영상' }).click();
    const stkOld = await page.evaluate(() => {
      const v = localStorage.getItem('pygaki-sticker');
      localStorage.removeItem('pygaki-sticker');
      return v;
    });
    await page.locator('.itl-item', { hasText: '스티커 제작기' }).click();
    await page.waitForSelector('.stk-stage canvas', { timeout: 10000 });
    const nStk = fs.readdirSync(path.join(__dirname, '..', 'src', 'imageTools', 'stickers')).filter((f) => /^\d.*\.ts$/.test(f)).length;
    if ((await page.locator('.stk-list .stk-th').count()) !== nStk) fail('스티커 수가 파일 수와 다름');
    await untilAsync('스티커 글꼴이 안 들어옴', () => page.evaluate(() => [...document.fonts].some((f) => /Black Han Sans/.test(f.family) && f.status === 'loaded')), 20000);
    const blank = await page.locator('.stk-list canvas').evaluateAll((a) => a.filter((c) => c.width < 100 || !c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data[3]).length);
    if (blank) fail('안 그려진 스티커 ' + blank + '개');
    const pic = () => page.locator('.stk-stage canvas').evaluate((c) => c.toDataURL());
    // 글꼴 조각이 더 들어와 다시 그려지는 동안은 기다림 (1초 동안 그대로면 다 된 것)
    const settled = async () => {
      let was = '', same = 0;
      await untilAsync('스티커 그림이 멈추지 않음', async () => {
        const now = (await page.evaluate(() => document.fonts.status)) === 'loaded' ? await pic() : ''; // 느린 컴퓨터에서 글꼴이 늦으면 덜 그린 그림을 처음 모양으로 잡았음
        same = now && now === was ? same + 1 : 0;
        was = now;
        return same >= 5;
      }, 20000);
      return was;
    };
    // 지금 미리보기가 그 그림과 같은지. 그림판이 GPU로 그릴 때와 아닐 때 색이 1쯤 달라져서 2까지는 같은 것으로 봄
    const looks = (url) => page.evaluate(async (u) => {
      const im = new Image();
      im.src = u;
      await im.decode();
      const c = document.querySelector('.stk-stage canvas');
      if (im.width !== c.width || im.height !== c.height) return false;
      const o = document.createElement('canvas');
      o.width = c.width;
      o.height = c.height;
      const g = o.getContext('2d');
      g.drawImage(im, 0, 0);
      const A = g.getImageData(0, 0, c.width, c.height).data, B = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      return A.every((x, i) => Math.abs(x - B[i]) <= 2);
    }, url);
    const before = await settled();
    await page.locator('.stk-text input').first().fill('시험상호');
    await page.locator('.stk .ptm-chips button', { hasText: '몇 년' }).click();
    const worn = await settled();
    if (await looks(before)) fail('글자·낡은 정도를 바꿔도 그림이 그대로');
    await page.locator('.stk button', { hasText: '보관함에 담기' }).click();
    const boxFile = path.join(proj, '.pygaki_stickers.json');
    await until('보관함 파일이 안 생김', () => fs.existsSync(boxFile) && JSON.parse(fs.readFileSync(boxFile, 'utf8')).stickers.length === 1);
    if (process.env.ZZ_STK_SHOT) await page.locator('.itl-pane.stk').screenshot({ path: process.env.ZZ_STK_SHOT });
    await page.locator('.stk button', { hasText: '되돌리기' }).click();
    await page.locator('.stk button', { hasText: '되돌리기' }).click();
    await untilAsync('되돌리기로 처음 모양이 안 됨', () => looks(before));
    await page.locator('.stk-list .stk-th').nth(3).click();
    await page.locator('.stk-kept .stk-th').click();
    await untilAsync('보관함에서 연 스티커가 담은 것과 다름', () => looks(worn));
    // 저장 창은 사람 대신 처음 자리를 그대로 고른 것으로
    await app.evaluate(({ dialog }) => {
      dialog.zzOld = dialog.showSaveDialog;
      dialog.showSaveDialog = async (...a) => ({ canceled: false, filePath: a[a.length - 1].defaultPath });
    });
    await page.locator('.stk button', { hasText: 'PNG 저장' }).click();
    const stkPng = path.join(proj, 'game', 'images', 'stickers', 'sticker labor.png');
    await until('스티커 PNG가 안 생김', () => fs.existsSync(stkPng));
    await untilAsync('스티커 원고 줄이 다름', async () => (await page.locator('.stk .wm-rpy').innerText().catch(() => '')) === 'show sticker labor');
    const wh = [fs.readFileSync(stkPng).readUInt32BE(16), fs.readFileSync(stkPng).readUInt32BE(20)].join(' × ');
    if (!(await page.locator('.stk-out').innerText()).endsWith(wh)) fail('PNG 크기가 화면에 적힌 것과 다름: ' + wh);
    await app.evaluate(({ dialog }) => void (dialog.showSaveDialog = dialog.zzOld));
    await page.locator('.itl-item', { hasText: '투명 영상' }).click();
    await page.evaluate((v) => (v === null ? localStorage.removeItem('pygaki-sticker') : localStorage.setItem('pygaki-sticker', v)), stkOld);
    console.log('스티커 제작기:', nStk + '종, PNG', wh);

    // 서류 제작기 (2026-12-23): 번호 앞자리 0, 문양은 늘 하나, PNG 파일 정보, 보관함. 끄면 안 되는 장치라 꼭 확인
    {
      const old = await page.evaluate(() => {
        const v = localStorage.getItem('pygaki-propdoc');
        localStorage.removeItem('pygaki-propdoc');
        // 그림에 찍히는 글자와 기본 문양의 안쪽 동그라미를 엿봄
        const P = CanvasRenderingContext2D.prototype;
        window.zzDoc = { text: '', ring: 0, fill: P.fillText, arc: P.arc };
        P.fillText = function (t, ...a) { window.zzDoc.text += t; return window.zzDoc.fill.call(this, t, ...a); };
        P.arc = function (...a) { if (!a[0] && !a[1] && a[2] === 0.84) window.zzDoc.ring++; return window.zzDoc.arc.apply(this, a); };
        return v;
      });
      await page.locator('.itl-item', { hasText: '서류 제작기' }).click();
      // 그리기는 고친 뒤 0.7초까지 늦게 시작하고, 느린 컴퓨터에서는 앞 그리기가 끝난 뒤에야 그 시간을 재니 1초 내리 조용해야 다 그린 것
      const idle = async () => {
        let since = Date.now();
        await untilAsync('서류가 다 그려지지 않음', async () => {
          const at = Date.now();
          const still = (await page.locator('.doc-stage').getAttribute('aria-busy')) === 'false' && (await page.locator('.doc-stage canvas').evaluate((c) => c.width)) > 400;
          if (!still || Date.now() - at > 400) since = Date.now(); // 답이 늦었으면 그사이에 그리던 것
          return still && Date.now() - since > 1000;
        }, 60000);
      };
      const kind = (t) => page.locator('.doc > .ptm-chips button', { hasText: t }).click();
      await idle();
      await kind('카드전표');
      const put = (l, v) => page.locator('.doc .stk-text', { has: page.locator('span', { hasText: new RegExp('^' + l + '$') }) }).locator('input').first().fill(v);
      for (const [l, v] of [['사업자번호', '123-45-67890'], ['전화', '02-123-4567'], ['가맹점번호', '123456789'], ['카드 끝자리', '1234567890123456'], ['승인번호', '98765432']]) await put(l, v);
      await idle();
      const seen = await page.evaluate(() => window.zzDoc.text);
      const twice = (t) => [...t].map((c) => c + c).join(''); // 굵은 글씨는 두 번 겹쳐 찍음
      for (const w of ['사업자번호:000-00-12345', 'TEL:000-123-4567', '가맹점번호:000456789', twice('0000-00**-****-3456'), '승인번호:' + twice('00005432')]) if (!seen.includes(w)) fail('서류 번호 앞자리가 0이 아님: ' + w);
      // 주문서와 영수증 뒷면 (2026-12-29): 전화 앞자리 0, 컬러 문구를 더하면 그 색으로 찍힘, 올린 로고도 제 색으로
      await kind('주문서');
      await page.evaluate(() => (window.zzDoc.text = ''));
      await put('전화', '02-765-4321');
      await idle();
      if (!(await page.evaluate(() => window.zzDoc.text)).includes('TEL:000-765-4321')) fail('주문서 전화 앞자리가 0이 아님');
      await kind('영수증 뒷면');
      await idle();
      const tinted = (rgb) => page.locator('.doc-stage canvas').evaluate((c, [r, g, b]) => {
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        // 흐린 인쇄(fade) 무늬의 옅은 자리에 놓이면 종이색과 섞여 찍히니, 종이색(#fafaf8)과 45% 넘게 섞인 점까지 셈 (자리는 컴퓨터 글꼴에 따라 달라짐)
        const P = [250, 250, 248], v = [r - P[0], g - P[1], b - P[2]], vv = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
        let n = 0;
        for (let i = 0; i < d.length; i += 4) {
          const q = [d[i] - P[0], d[i + 1] - P[1], d[i + 2] - P[2]], a = (q[0] * v[0] + q[1] * v[1] + q[2] * v[2]) / vv;
          if (a > 0.45 && Math.abs(q[0] - a * v[0]) + Math.abs(q[1] - a * v[1]) + Math.abs(q[2] - a * v[2]) < 45) n++;
        }
        return n;
      }, rgb);
      if ((await tinted([224, 32, 160])) || (await tinted([32, 64, 224]))) fail('뒷면 견본에 시험 색이 이미 있음');
      await page.locator('.doc button', { hasText: '문구 더하기' }).click();
      const last = page.locator('.doc .doc-item').last();
      await last.locator('textarea').fill('PINK TEST'); // 리눅스 CI에는 한글 글꼴이 없을 수 있어 영문으로, 크게
      await last.locator('input[type=color]').fill('#e020a0');
      await last.locator('input[type=range]').fill('70');
      const logo = Buffer.from((await page.evaluate(() => {
        const c = document.createElement('canvas');
        c.width = c.height = 80;
        const g = c.getContext('2d');
        g.fillStyle = '#fff';
        g.fillRect(0, 0, 80, 80);
        g.fillStyle = '#2040e0';
        g.fillRect(15, 15, 50, 50);
        return c.toDataURL();
      })).split(',')[1], 'base64');
      await page.locator('.doc .doc-img input[type=file]').first().setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: logo });
      await page.locator('.doc .doc-img img').first().waitFor();
      await idle();
      const pink = await tinted([224, 32, 160]);
      if (pink < 100) fail('컬러 문구가 고른 색으로 안 찍힘: 점 ' + pink + '개');
      console.log('뒷면 컬러 문구: 점', pink + '개');
      const blue = await tinted([32, 64, 224]);
      if (blue < 300) {
        // 덜 그린 것인지 색이 다른 것인지 가려서 알림
        await page.waitForTimeout(3000);
        const later = await tinted([32, 64, 224]);
        const top = await page.locator('.doc-stage canvas').evaluate((c) => {
          const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, m = {};
          for (let i = 0; i < d.length; i += 4) if (d[i + 2] - d[i] > 40) { const k = [d[i], d[i + 1], d[i + 2]].map((x) => (x >> 4) * 16).join(','); m[k] = (m[k] || 0) + 1; }
          return JSON.stringify(Object.entries(m).sort((x, y) => y[1] - x[1]).slice(0, 6));
        });
        fail('올린 로고가 제 색으로 안 찍힘: 점 ' + blue + '개, 3초 뒤 ' + later + '개, 파란 색들 ' + top);
      }
      console.log('뒷면에 올린 로고: 점', blue + '개');
      if (process.env.ZZ_DOC_SHOT) await page.locator('.itl-pane.doc').screenshot({ path: process.env.ZZ_DOC_SHOT.replace('.png', '_back.png') });
      await kind('카드전표');
      await idle();
      await page.locator('.doc-fold', { hasText: '구석 문양' }).click();
      await page.locator('.doc .ptm-chips button', { hasText: '직접 그리기' }).click();
      await idle();
      await page.evaluate(() => (window.zzDoc.ring = 0));
      await page.locator('.doc button', { hasText: '얼룩 자리 바꾸기' }).click();
      await idle();
      if (!(await page.evaluate(() => window.zzDoc.ring))) fail('문양 그림이 비었을 때 달 문양이 안 찍힘');
      await kind('복약안내표');
      for (const t of ['약국 서식', '약 정보형', '바랜 표']) {
        await page.locator('.doc .stk-side .ptm-chips button', { hasText: t }).click();
        await idle();
      }
      if (await page.locator('.doc .mask-alert.err').count()) fail('서류 오류: ' + (await page.locator('.doc .mask-alert.err').innerText()));
      if (process.env.ZZ_DOC_SHOT) await page.locator('.itl-pane.doc').screenshot({ path: process.env.ZZ_DOC_SHOT });
      // 약 세트와 템플릿 (2026-12-23): 세트로 바꾸기 → 템플릿 이름 고치기 → 서류의 약도 바꾸기, 주의 아이콘 바꾸기, 세트로 담기
      const box = path.join(proj, '.pygaki_docs.json');
      const boxed = () => (fs.existsSync(box) ? JSON.parse(fs.readFileSync(box, 'utf8')) : {});
      const shelf = page.locator('.doc-sec', { has: page.locator('.doc-fold', { hasText: '약 세트와 템플릿' }) });
      const drugNames = () => page.locator('.doc-sec', { has: page.locator('.doc-fold', { hasText: /^약\s*▾/ }) }).locator('.doc-drug b').allInnerTexts();
      const shelfTab = (t) => shelf.locator('[role=radiogroup]').first().locator('button', { hasText: new RegExp('^' + t + '$') }).click();
      await shelf.locator('.doc-set', { hasText: '감기약' }).locator('button', { hasText: '이 세트로 바꾸기' }).click();
      await untilAsync('약 세트가 서류에 안 들어감', async () => (await drugNames()).join() === '솜구름정500밀리그램,마른이슬정,고요새시럽,맑은샘캡슐');
      await shelfTab('약');
      await shelf.locator('.doc-tpl', { hasText: '솜구름정' }).locator('.doc-pen').click();
      await shelf.locator('.stk-text', { has: page.locator('span', { hasText: /^약 이름$/ }) }).locator('input').fill('시험약정');
      await shelf.locator('button', { hasText: '지금 서류의 이 약도 바꾸기' }).click();
      await untilAsync('고친 약 템플릿이 서류에 안 들어감', async () => (await drugNames())[0] === '시험약정');
      await shelfTab('주의 아이콘');
      await shelf.locator('.doc-more button', { hasText: '음주 금지' }).click();
      await shelf.locator('.doc-custom button[title="눈송이"]').click();
      await shelf.locator('button', { hasText: '지금 서류의 아이콘도 바꾸기' }).click();
      await shelfTab('세트');
      await shelf.locator('button', { hasText: '지금 서류의 약들을 세트로 담기' }).click();
      await until('약 템플릿이 보관함 파일에 안 남음', () => {
        const b = boxed().book;
        return b?.sets.length === 1 && b.sets[0].items.length === 4 && b.sets[0].items[0].id === 'b_fever' && b.drugs.length === 1 && b.drugs[0].p.name === '시험약정' && b.cautions[0]?.sym === '눈송이';
      });
      await idle();
      await page.locator('.doc button', { hasText: '보관함에 담기' }).click();
      await until('서류 보관함 파일이 안 생김', () => boxed().docs?.length === 1);
      if (boxed().book.drugs.length !== 1) fail('서류를 담을 때 약 템플릿이 지워짐');
      if (boxed().docs[0].data.d.customs[0]?.sym !== '눈송이') fail('바꾼 주의 아이콘이 서류에 안 들어감');
      // 다른 도구에 갔다 와도 템플릿이 남아 있는지
      await page.locator('.itl-item', { hasText: '투명 영상' }).click();
      await page.locator('.itl-item', { hasText: '서류 제작기' }).click();
      await untilAsync('약 템플릿이 다시 안 열림', async () => (await shelf.locator('.doc-set').count()) === 10);
      await shelfTab('약');
      if (!(await shelf.locator('.doc-tpl').allInnerTexts()).some((t) => t.includes('시험약정'))) fail('고친 약 템플릿이 다시 안 열림');
      await idle();
      await kind('영수증 1');
      await page.locator('.doc .stk-kept .stk-th').click();
      await untilAsync('보관함에서 서류가 안 열림', async () => (await page.locator('.doc > .ptm-chips button.on').innerText()) === '복약안내표');
      await app.evaluate(({ dialog }) => {
        dialog.zzOld = dialog.showSaveDialog;
        dialog.showSaveDialog = async (...a) => ({ canceled: false, filePath: a[a.length - 1].defaultPath });
      });
      await page.locator('.doc button', { hasText: 'PNG 저장' }).click();
      const png = path.join(proj, 'game', 'images', 'docs', 'doc_med.png');
      await until('서류 PNG가 안 생김', () => fs.existsSync(png));
      if (!fs.readFileSync(png).includes('Fictional game prop')) fail('서류 PNG에 설명이 없음');
      await untilAsync('서류 원고 줄이 다름', async () => (await page.locator('.doc .wm-rpy').innerText().catch(() => '')) === 'show doc_med');
      await app.evaluate(({ dialog }) => void (dialog.showSaveDialog = dialog.zzOld));
      await page.locator('.itl-item', { hasText: '투명 영상' }).click();
      await page.evaluate((v) => {
        const P = CanvasRenderingContext2D.prototype;
        P.fillText = window.zzDoc.fill;
        P.arc = window.zzDoc.arc;
        v === null ? localStorage.removeItem('pygaki-propdoc') : localStorage.setItem('pygaki-propdoc', v);
      }, old);
      console.log('서류 제작기: 번호 앞자리, 문양, PNG 정보, 보관함, 약 템플릿');
    }

    // 그림 이름 바꾸기 (2026-12-04): images·movies 안에서만, 같은 폴더·확장자로만
    const ren = (pairs) => page.evaluate((p) => window.pygaki.renameMedia(p).then(() => 'ok', (e) => 'blocked: ' + e.message), pairs);
    if ((await ren([['script_flow.rpy', 'x.rpy']])) === 'ok') fail('images 밖 파일 이름을 바꿈');
    if ((await ren([['images/zz_red.png', 'movies/zz_red.png']])) === 'ok') fail('다른 폴더로 옮김');
    if ((await ren([['images/zz_red.png', 'images/zz_red.jpg']])) === 'ok') fail('확장자를 바꿈');
    // [번역] 탭 (2026-12-16): tl에 있는 언어 더하기 → language_config.rpy, 현황 세기, 다국어 켜기, SDK가 없으면 안내만
    {
      const tl = path.join(proj, 'game', 'tl', 'english');
      fs.mkdirSync(tl, { recursive: true });
      fs.writeFileSync(
        path.join(tl, 'script.rpy'),
        '# game/script.rpy:3\ntranslate english start_a:\n\n    # e "안녕"\n    e "Hello"\n\n# game/script.rpy:4\ntranslate english start_b:\n\n    # e "잘 가"\n    e "잘 가"\n\ntranslate english strings:\n\n    # game/screens.rpy:1\n    old "시작"\n    new "시작"\n'
      );
      fs.writeFileSync(path.join(tl, 'common.rpy'), 'translate english strings:\n\n    old "Back"\n    new "Back"\n');
      // 묶음·태그 (2026-12-16): 앞뒤 태그를 감싼 대사, pygaki 대본이 아닌 rpy의 대사(대본 밖 대사 묶음, 처음엔 숨김)
      fs.writeFileSync(path.join(proj, 'game', 'zz_other.rpy'), 'label zz_other:\n    "예시 대사"\n    return\n');
      fs.writeFileSync(
        path.join(tl, 'zz.rpy'),
        '# game/zz_flow.rpy:2\ntranslate english zz_wrap:\n\n    # "{b}굵게{/b}{nw}"\n    "{b}굵게{/b}{nw}"\n\n# game/zz_other.rpy:2\ntranslate english zz_other_a:\n\n    # "예시 대사"\n    "예시 대사"\n',
      );
      const cfg = () => fs.readFileSync(path.join(proj, 'game', 'ui_kit', 'language_config.rpy'), 'utf8');
      await page.locator('.view-tabs [role=tab]', { hasText: '번역' }).click();
      await page.waitForSelector('.tlv', { timeout: 10000 });
      await page.locator('.tlv-add').selectOption('english');
      await untilAsync('[번역] 현황 막대가 안 보임', async () => (await page.locator('.tlv-bars').innerText().catch(() => '')).includes('1 / 3'));
      if (!/\("english", "English", None\)/.test(cfg())) fail('language_config.rpy에 english 줄이 없음');
      await untilAsync('[번역] 번역 표에 안 한 글 3개가 안 보임 (렌파이 기본 글·대본 밖 대사는 빼야 함)', async () => (await page.locator('.tlv-tr').count()) === 3);
      if ((await page.locator('.tlv-chip', { hasText: '대본 밖 대사' }).getAttribute('aria-pressed')) !== 'false') fail('[번역] 대본 밖 대사 묶음이 처음부터 켜져 있음');
      await page.locator('.tlv-chip', { hasText: '대본 밖 대사' }).click();
      await untilAsync('[번역] 대본 밖 대사 묶음을 켜도 예시 대사가 안 보임', async () => (await page.locator('.tlv-tr', { hasText: '예시 대사' }).count()) === 1);
      if (!(await page.locator('.tlv-tr', { hasText: '예시 대사' }).innerText()).includes('pygaki 대본이 아닌')) fail('[번역] 대본 밖 대사 안내가 없음');
      await page.locator('.tlv-chip', { hasText: '대본 밖 대사' }).click();
      // 앞뒤 태그: 칸에는 안쪽 글만, 넣으면 원문 태그를 다시 붙임
      const zzText = () => fs.readFileSync(path.join(tl, 'zz.rpy'), 'utf8');
      await page.locator('.tlv-tr', { hasText: '굵게' }).locator('.tlv-tr-btn').click();
      if ((await page.locator('.tlv-input').inputValue()) !== '굵게') fail('[번역] 앞뒤 태그를 벗긴 글이 칸에 안 나옴: ' + (await page.locator('.tlv-input').inputValue()));
      await page.locator('.tlv-input').fill('Bold');
      await page.locator('.tlv-input').press('Control+Enter');
      await untilAsync('[번역] 앞뒤 태그가 번역에 다시 안 붙음', async () => zzText().includes('    "{b}Bold{/b}{nw}"\n'));
      // 번역 표 (2단계): 칸을 눌러 쓰고 Tab → 그 줄 따옴표 안만 바뀜, 다음 줄 칸이 열림
      const tlText = () => fs.readFileSync(path.join(tl, 'script.rpy'), 'utf8');
      await page.locator('.tlv-tr', { hasText: '잘 가' }).locator('.tlv-tr-btn').click();
      await page.locator('.tlv-input').fill('Bye "pal"\nsee you');
      await page.locator('.tlv-input').press('Tab');
      await untilAsync('[번역] 번역 표에서 쓴 글이 파일에 안 들어감', async () => tlText().includes('    e "Bye \\"pal\\"\\nsee you"\n'));
      if (!tlText().includes('    # e "잘 가"\n')) fail('[번역] 번역 표가 원문 주석을 바꿈');
      await untilAsync('[번역] Tab으로 다음 줄 칸이 안 열림', async () => (await page.locator('.tlv-tr.editing').innerText().catch(() => '')).includes('시작'));
      await page.locator('.tlv-input').press('Escape');
      // 표 내보내기·받기: 저장·열기 창을 흉내 냄
      const csvOut = path.join(proj, 'zz_english.csv');
      const csvIn = path.join(proj, 'zz_english_in.csv');
      fs.writeFileSync(csvIn, '﻿id,kind,where,source,translation\r\n시작,string,game/screens.rpy:1,시작,Start\r\nstart_b,say,,잘 가,\r\nnope_1,say,,,X\r\n');
      await app.evaluate(({ dialog }, f) => {
        globalThis.__zzSave = dialog.showSaveDialog;
        globalThis.__zzOpen2 = dialog.showOpenDialog;
        dialog.showSaveDialog = async () => ({ canceled: false, filePath: f.out });
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [f.in] });
      }, { out: csvOut, in: csvIn });
      await page.locator('.tlv-left button', { hasText: '표로 내보내기' }).click();
      await until('[번역] 표로 내보내기 파일이 안 생김', () => fs.existsSync(csvOut) && /^﻿id,kind,group,where,note,source,translation\r\n/.test(fs.readFileSync(csvOut, 'utf8')) && fs.readFileSync(csvOut, 'utf8').includes('"Bye ""pal""\nsee you"'));
      await page.locator('.tlv-left button', { hasText: '표 받기' }).click();
      await untilAsync('[번역] 표 받기 미리 보기가 안 나옴', async () => (await page.locator('.tlv-plan').innerText().catch(() => '')).includes('1'));
      await page.locator('.tlv-plan button.primary').click();
      await untilAsync('[번역] 표 받기가 파일에 안 들어감', async () => tlText().includes('    new "Start"\n'));
      if (!tlText().includes('Bye \\"pal\\"')) fail('[번역] 표의 빈 번역 칸이 있던 번역을 지움');
      await app.evaluate(({ dialog }) => {
        dialog.showSaveDialog = globalThis.__zzSave;
        dialog.showOpenDialog = globalThis.__zzOpen2;
      });
      await page.locator('.dub-nav', { hasText: '다국어 설정' }).click();
      await page.locator('.tlv-card .ip-toggle', { hasText: '켬' }).click();
      await untilAsync('다국어 켜기가 파일에 안 적힘', async () => /pygaki_lang\.enabled = True/.test(cfg()));
      await page.locator('.dub-nav', { hasText: 'English' }).click();
      await page.locator('.tlv-card button.primary').first().click();
      await untilAsync('[번역 파일 만들기] SDK 없음 안내가 안 보임', async () => (await page.locator('.tlv-log').innerText().catch(() => '')).includes('SDK'));
      // [게임에서 이 언어로 보기]: 게임이 연결되지 않았으면 막힘 (2026-12-16)
      const glb = page.locator('.tlv-card button', { hasText: '게임에서 이 언어로 보기' });
      if ((await glb.count()) !== 1 || !(await glb.isDisabled())) fail('[번역] 게임 연결 없이 [게임에서 이 언어로 보기]가 눌림');
      console.log('번역 탭: 됨');
    }
    // 그림 고르기 창: zz_red를 줄에 넣고, 다시 열어 F2로 "bg zz red"로 바꾸면 파일과 줄이 같이 바뀜
    await page.locator('.view-tabs [role=tab]', { hasText: '대본 편집' }).click();
    {
      const box = page.locator('.react-flow__node-box').first();
      await box.locator('.box-head').dblclick();
      await page.locator('.box.editing').waitFor({ timeout: 5000 }).catch(() => fail('상자 안 편집이 안 열림 (이름 바꾸기)'));
      const ta = page.locator('.box.editing textarea.pl-text').first();
      await ta.click();
      await page.keyboard.press('Alt+ArrowLeft');
      await page.locator('.lt-opt', { hasText: /이미지 넣기$/ }).first().click();
      await box.locator('.ip-open').first().click();
      await page.locator('.ip-modal .ip-item[data-name="zz_red"]').waitFor({ timeout: 5000 }).catch(() => fail('그림 고르기 창에 zz_red가 없음'));
      await page.locator('.ip-modal .ip-item[data-name="zz_red"]').click();
      await page.locator('.ip-modal').waitFor({ state: 'detached', timeout: 5000 });
      await box.locator('.ip-open').first().click();
      await page.locator('.ip-modal .ip-item.cur[data-name="zz_red"]').waitFor({ timeout: 5000 }).catch(() => fail('넣은 그림이 골라져 있지 않음'));
      await page.keyboard.press('F2');
      const inp = page.locator('.ip-modal .ip-ren-in');
      await inp.waitFor({ timeout: 5000 }).catch(() => fail('F2로 이름 칸이 안 열림'));
      await inp.fill('Bad 이름');
      if (!(await page.locator('.ip-modal .ip-ren-tip.bad').count())) fail('안 되는 이름을 짚지 않음');
      await inp.fill('bg zz red');
      await inp.press('Enter');
      await until('파일 이름이 안 바뀜', () => fs.existsSync(path.join(imgDir, 'bg zz red.png')) && !fs.existsSync(path.join(imgDir, 'zz_red.png')));
      await page.locator('.ip-modal .ip-item[data-name="bg zz red"]').waitFor({ timeout: 5000 }).catch(() => fail('바꾼 이름이 창에 안 보임'));
      await page.keyboard.press('Escape');
      await page.locator('.ip-modal').waitFor({ state: 'detached', timeout: 5000 });
      const lineName = await box.locator('.ip-open').first().evaluate((b) => b.parentElement?.querySelector('input')?.value ?? '');
      if (lineName !== 'bg zz red') fail('줄의 그림 이름이 안 바뀜: ' + lineName);
      await page.locator('.react-flow__pane').click({ position: { x: 5, y: 5 } });
      console.log('그림 이름 바꾸기: 됨');
    }
  }

  if (errors.length) fail('화면 오류: ' + errors.join(' / '));
  await app.close();

  // 대본 파일이 여러 개면 고르게 하고, 고른 파일을 연다
  const proj2 = fs.mkdtempSync(path.join(os.tmpdir(), 'pykaki-smoke2-'));
  fs.mkdirSync(path.join(proj2, 'game'), { recursive: true });
  fs.writeFileSync(path.join(proj2, 'game', 'gui.rpy'), 'init python:\n    gui.init(1280, 720)\n');
  for (const [f, title] of [['a.flow.json', '대본 가'], ['b.flow.json', '대본 나']])
    fs.writeFileSync(path.join(proj2, f), JSON.stringify({ ...stamped, project: { ...stamped.project, title } }, null, 2));
  const app2 = await electron.launch({ args: ['--no-sandbox', '--lang=' + (process.env.ZZ_LANG || 'ko'), __dirname, '--project', proj2] });
  const page2 = await app2.firstWindow();
  await page2.waitForSelector('.flow-pick button', { timeout: 20000 });
  if ((await page2.locator('.flow-pick button').count()) !== 2) fail('대본 고르기 칸 수가 다름');
  await page2.locator('.flow-pick button', { hasText: 'b.flow.json' }).click();
  await page2.waitForFunction(() => document.querySelector('.ptitle')?.value === '대본 나', null, { timeout: 20000 });
  await page2.locator('.sidebar .fold-all button', { hasText: '모두 펼치기' }).click();
  if (!(await page2.locator('.link-panel').innerText()).includes('b.flow.json')) fail('왼쪽 칸에 고른 대본 파일 이름이 없음');
  await app2.close();
  console.log('대본 파일 고르기: 됨');
  console.log('모두 통과');
})().catch((e) => {
  if (e.message === '__fail__') return;
  try {
    fail(e.stack || e.message);
  } catch {
    // 클립보드를 되돌리는 중: fail이 끝낸다
  }
});
