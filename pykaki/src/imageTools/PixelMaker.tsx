// [이미지 편집] ③ pixel 제작기 (데스크톱 앱만). 사진을 160×144(80×72, 40×36) 픽셀로 줄이고
// 휴대용 게임기 카메라처럼 4색(게임보이) 또는 15비트 색(게임보이 컬러)으로 디더링한다.
// 팔레트(정해진 것 + 직접 입력 + 내 팔레트 저장·지우기 + 무작위 색), 디더링 3가지, 맞춤 3가지, 밝기·대비·윤곽 강조, 격자선.
// [저장…]은 저장 창: 처음 자리는 game/images, 다른 폴더를 고르면 밖으로 내보내기. 원본 크기와 확대(가로 800) 둘
import { useEffect, useRef, useState } from 'react';
import { desktop } from '../desktop';
import { scanFolder } from '../gameFolder';
import { useStore } from '../store';

type Pal = [string, string, string, string];
const DMG: Record<string, Pal> = {
  '클래식 그린': ['#9bbc0f', '#8bac0f', '#306230', '#0f380f'],
  '밝은 그린': ['#e0f8d0', '#88c070', '#346856', '#081820'],
  '포켓 그레이': ['#c4cfa1', '#8b956d', '#4d533c', '#1f1f1f'],
  흑백: ['#ffffff', '#aaaaaa', '#555555', '#000000'],
};
const GBC: Record<string, Pal | null> = {
  '주황·갈색': ['#ffffff', '#ffad63', '#843100', '#000000'],
  '분홍·적갈색': ['#ffffff', '#ff8484', '#943a3a', '#000000'],
  '베이지·황토': ['#ffe6c5', '#ce9c84', '#846b29', '#5a3108'],
  '청록·파랑': ['#ffffff', '#65a49b', '#0000ff', '#000000'],
  '연보라·남보라': ['#ffffff', '#8b8cde', '#52528c', '#000000'],
  회색: ['#ffffff', '#a5a5a5', '#525252', '#000000'],
  '연노랑·분홍·연보라': ['#ffffa5', '#ff9494', '#9494ff', '#000000'],
  '노랑·빨강': ['#ffffff', '#ffff00', '#ff0000', '#000000'],
  '노랑·갈색': ['#ffffff', '#ffff00', '#7b4a00', '#000000'],
  '연두·주황': ['#ffffff', '#52ff00', '#ff4200', '#000000'],
  '연두·파랑': ['#ffffff', '#7bff31', '#0063c5', '#000000'],
  '검정·청록·노랑·흰색': ['#000000', '#008484', '#ffde00', '#ffffff'],
  '풀컬러 (15비트)': null,
};
const CUSTOM = '사용자 지정';
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const PAL_KEY = 'pygaki-pixel-palettes';
const SLOT_LABEL = ['가장 밝은 색', '밝은 중간색', '어두운 중간색', '가장 어두운 색'];

interface Saved {
  name: string;
  cols: Pal;
}
function loadSaved(): Saved[] {
  try {
    const v = JSON.parse(localStorage.getItem(PAL_KEY) || '[]');
    return Array.isArray(v) ? v.filter((p) => p && typeof p.name === 'string' && Array.isArray(p.cols) && p.cols.length === 4 && p.cols.every((c: any) => /^#[0-9a-f]{6}$/i.test(c))) : [];
  } catch {
    return [];
  }
}
function storeSaved(v: Saved[]) {
  try {
    localStorage.setItem(PAL_KEY, JSON.stringify(v));
  } catch {
    // 기억 못 해도 이번에는 씀
  }
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const hexRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function hsl(h: number, s: number, l: number) {
  s /= 100;
  l /= 100;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return '#' + [f(0), f(8), f(4)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
}
const normHex = (t: string) => {
  t = t.trim().toLowerCase();
  if (t[0] !== '#') t = '#' + t;
  if (/^#[0-9a-f]{3}$/.test(t)) t = '#' + [1, 2, 3].map((i) => t[i] + t[i]).join('');
  return /^#[0-9a-f]{6}$/.test(t) ? t : null;
};

// 처음에 보이는 견본 그림
function demo() {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 288;
  const x = c.getContext('2d')!;
  let g = x.createLinearGradient(0, 0, 0, 288);
  g.addColorStop(0, '#fdf0c0');
  g.addColorStop(0.6, '#7aa7d6');
  g.addColorStop(1, '#2a4a3a');
  x.fillStyle = g;
  x.fillRect(0, 0, 320, 288);
  const r = x.createRadialGradient(220, 90, 5, 220, 90, 70);
  r.addColorStop(0, '#fff');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = r;
  x.fillRect(0, 0, 320, 288);
  x.fillStyle = '#c0392b';
  x.beginPath();
  x.arc(110, 180, 60, 0, 7);
  x.fill();
  x.fillStyle = '#1d2b24';
  x.fillRect(0, 230, 320, 58);
  x.fillStyle = '#f4d03f';
  x.fillRect(190, 150, 70, 80);
  return c;
}

function sharpen(a: Float32Array, amt: number, W: number, H: number) {
  if (!amt) return a;
  const o = new Float32Array(a.length);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x,
        c = a[i];
      const n = (a[y > 0 ? i - W : i] + a[y < H - 1 ? i + W : i] + a[x > 0 ? i - 1 : i] + a[x < W - 1 ? i + 1 : i]) / 4;
      o[i] = c + amt * (c - n);
    }
  return o;
}
// v: 0..levels 범위의 실수 → 정수 단계
function quant(v: Float32Array, levels: number, algo: string, W: number, H: number) {
  const out = new Uint8Array(v.length);
  if (algo === 'fs') {
    const e = Float32Array.from(v);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x,
          old = e[i],
          nw = clamp(Math.round(old), 0, levels),
          er = old - nw;
        out[i] = nw;
        if (x < W - 1) e[i + 1] += (er * 7) / 16;
        if (y < H - 1) {
          if (x > 0) e[i + W - 1] += (er * 3) / 16;
          e[i + W] += (er * 5) / 16;
          if (x < W - 1) e[i + W + 1] += er / 16;
        }
      }
  } else
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        out[i] = algo === 'bayer' ? clamp(Math.floor(v[i] + (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16), 0, levels) : clamp(Math.round(v[i]), 0, levels);
      }
  return out;
}

export function PixelMaker() {
  const [mode, setMode] = useState<'dmg' | 'gbc'>('dmg');
  const [pal, setPal] = useState('클래식 그린');
  const [custom, setCustom] = useState<Pal>(['#e0f8d0', '#88c070', '#346856', '#081820']);
  const [saved, setSaved] = useState<Saved[]>(loadSaved);
  const [hexText, setHexText] = useState<string[] | null>(null); // 고치는 중인 헥스 칸 글 (틀린 값도 남김)
  const [pname, setPname] = useState('');
  const [dith, setDith] = useState('bayer');
  const [fit, setFit] = useState('cover');
  const [res, setRes] = useState(160);
  const [bri, setBri] = useState(0);
  const [con, setCon] = useState(20);
  const [shp, setShp] = useState(10);
  const [grid, setGrid] = useState(false);
  const [msg, setMsg] = useState('');
  const [drop, setDrop] = useState(false);
  const [source, setSource] = useState<CanvasImageSource & { width: number; height: number }>(demo);
  const [srcName, setSrcName] = useState('pixel');
  const [boxW, setBoxW] = useState(600);
  const view = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const off = useRef<HTMLCanvasElement>(document.createElement('canvas'));
  const fileIn = useRef<HTMLInputElement>(null);

  const W = res,
    H = (res * 9) / 10;
  const set = mode === 'dmg' ? DMG : GBC;
  const savedIdx = pal.startsWith('u:') ? Number(pal.slice(2)) : -1;
  const cols: Pal | null = pal === CUSTOM ? custom : savedIdx >= 0 ? saved[savedIdx]?.cols ?? custom : (set as Record<string, Pal | null>)[pal] ?? null;
  const k = 800 / W;

  useEffect(() => storeSaved(saved), [saved]);
  // 모드를 바꾸면 그 모드의 첫 팔레트로
  const changeMode = (m: 'dmg' | 'gbc') => {
    setMode(m);
    setPal(Object.keys(m === 'dmg' ? DMG : GBC)[0]);
    setHexText(null);
  };

  // 화면 너비를 따라 확대 배율
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBoxW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 변환
  useEffect(() => {
    const o = off.current;
    if (o.width !== W || o.height !== H) (o.width = W), (o.height = H);
    const octx = o.getContext('2d', { willReadFrequently: true })!;
    const sw = source.width,
      sh = source.height;
    const sc = (fit === 'cover' ? Math.max : Math.min)(W / sw, H / sh),
      dw = sw * sc,
      dh = sh * sc;
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    octx.fillStyle = fit === 'white' ? '#fff' : '#000';
    octx.fillRect(0, 0, W, H);
    octx.drawImage(source, (W - dw) / 2, (H - dh) / 2, dw, dh);
    const img = octx.getImageData(0, 0, W, H),
      d = img.data,
      N = W * H;
    const b = bri * 2.55,
      f = (259 * (con + 255)) / (255 * (259 - con)),
      amt = shp / 10;
    const adj = (a: Float32Array) => {
      const r = new Float32Array(N);
      for (let i = 0; i < N; i++) r[i] = clamp(f * (a[i] + b - 128) + 128, 0, 255);
      return sharpen(r, amt, W, H);
    };
    if (cols) {
      const g = new Float32Array(N);
      for (let i = 0; i < N; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
      const a = adj(g),
        v = new Float32Array(N);
      for (let i = 0; i < N; i++) v[i] = (clamp(a[i], 0, 255) / 255) * 3;
      const q = quant(v, 3, dith, W, H),
        rgb = cols.map(hexRgb);
      for (let i = 0; i < N; i++) {
        const c = rgb[3 - q[i]];
        d[i * 4] = c[0];
        d[i * 4 + 1] = c[1];
        d[i * 4 + 2] = c[2];
        d[i * 4 + 3] = 255;
      }
    } else {
      const ch = [0, 1, 2].map((kk) => {
        const a = new Float32Array(N);
        for (let i = 0; i < N; i++) a[i] = d[i * 4 + kk];
        const bb = adj(a),
          v = new Float32Array(N);
        for (let i = 0; i < N; i++) v[i] = (clamp(bb[i], 0, 255) / 255) * 31;
        return quant(v, 31, dith, W, H);
      });
      for (let i = 0; i < N; i++) {
        for (let kk = 0; kk < 3; kk++) {
          const l = ch[kk][i];
          d[i * 4 + kk] = (l << 3) | (l >> 2);
        }
        d[i * 4 + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    // 화면에 크게
    const cv = view.current;
    if (!cv) return;
    const s = clamp(Math.floor((boxW - 20) / W), 1, 24);
    cv.width = W * s;
    cv.height = H * s;
    const vctx = cv.getContext('2d')!;
    vctx.imageSmoothingEnabled = false;
    vctx.drawImage(o, 0, 0, W * s, H * s);
    if (grid && s >= 3) {
      vctx.fillStyle = 'rgba(0,0,0,.28)';
      for (let x = 1; x < W; x++) vctx.fillRect(x * s, 0, 1, H * s);
      for (let y = 1; y < H; y++) vctx.fillRect(0, y * s, W * s, 1);
    }
  }, [source, W, H, fit, bri, con, shp, dith, cols?.join(','), grid, boxW]);

  // 색을 바꾸면: 내 팔레트를 고른 중이면 그것을 고치고, 아니면 "직접 입력"으로
  const useCustom = (c: Pal, tmp = false) => {
    if (!tmp && savedIdx >= 0 && saved[savedIdx]) setSaved((o) => o.map((p, i) => (i === savedIdx ? { ...p, cols: c } : p)));
    else {
      setCustom(c);
      setPal(CUSTOM);
    }
  };
  const shown = cols ?? custom;
  const setColor = (i: number, v: string) => {
    const c = [...shown] as Pal;
    c[i] = v;
    useCustom(c);
  };
  const typeHex = (i: number, t: string) => {
    const txt = hexText ?? [...shown];
    const n = [...txt];
    n[i] = t;
    setHexText(n);
    const h = normHex(t);
    if (h) setColor(i, h);
  };
  const savePal = () => {
    const nm = (pname.trim() || '내 팔레트 ' + (saved.length + 1)).slice(0, 20);
    setSaved((o) => [...o, { name: nm, cols: [...shown] as Pal }]);
    setPal('u:' + saved.length);
    setPname('');
    setHexText(null);
  };
  const delPal = () => {
    if (savedIdx < 0) return;
    setSaved((o) => o.filter((_, i) => i !== savedIdx));
    setPal(Object.keys(set)[0]);
    setHexText(null);
  };
  const random = () => {
    const h = Math.random() * 360,
      s = 40 + Math.random() * 50,
      d = (Math.random() < 0.5 ? 1 : -1) * (20 + Math.random() * 60);
    const c = [
      [h, s * 0.6, 92],
      [h + d * 0.4, s, 66],
      [h + d, s, 36],
      [h + d * 1.2, s * 0.9, 10],
    ].map((a) => hsl(((a[0] % 360) + 360) % 360, a[1], a[2])) as Pal;
    setHexText(null);
    useCustom(c, true);
  };

  const load = (file?: File) => {
    if (!file || !file.type.startsWith('image/')) return;
    const im = new Image();
    im.onload = () => {
      setSource(im);
      setSrcName(file.name.replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]/g, '_') || 'pixel');
      setMsg('');
    };
    im.onerror = () => setMsg('이 파일은 그림으로 열 수 없어요.');
    im.src = URL.createObjectURL(file);
  };

  const save = async (scale: number) => {
    if (!desktop?.saveFile) return;
    const c = document.createElement('canvas');
    c.width = W * scale;
    c.height = H * scale;
    const x = c.getContext('2d')!;
    x.imageSmoothingEnabled = false;
    x.drawImage(off.current, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'));
    if (!blob) return setMsg('저장하지 못했어요.');
    try {
      const r = await desktop.saveFile('images', `${srcName}-${W * scale}x${H * scale}.png`, 'png', new Uint8Array(await blob.arrayBuffer()));
      if (!r) return setMsg('저장을 취소했어요.');
      if (r.rel) await scanFolder().catch(() => {});
      setMsg(r.rel ? `game/${r.rel}에 저장했어요.` : `${r.path}에 내보냈어요.`);
      useStore.getState().say(r.rel ? `game/${r.rel}에 저장했어요` : `${r.path}에 내보냈어요`);
    } catch (e: any) {
      setMsg('저장하지 못했어요: ' + (e?.message ?? e));
    }
  };

  const hexes = hexText ?? shown;

  return (
    <div className="itl-pane px" onDragOver={(e) => [...e.dataTransfer.types].includes('Files') && (e.preventDefault(), setDrop(true))} onDragLeave={(e) => e.currentTarget === e.target && setDrop(false)} onDrop={(e) => {
      if (!e.dataTransfer.files.length) return;
      e.preventDefault();
      setDrop(false);
      load(e.dataTransfer.files[0]);
    }}>
      <div className="mask-head">
        <h3>pixel 제작기</h3>
      </div>
      <p className="mask-lead">사진을 160×144 픽셀로 줄이고 게임보이 카메라처럼 디더링해요. 모든 처리는 이 앱 안에서만 해요.</p>

      <div className="wm-body px-body">
        <div className="wm-main">
          <div className="px-screen" ref={wrap}>
            <canvas ref={view} width={160} height={144} aria-label="변환 결과" />
          </div>
          <button className={'wm-drop' + (drop ? ' on' : '')} onClick={() => fileIn.current?.click()}>사진을 여기에 놓거나 눌러서 고르기</button>
          <input ref={fileIn} type="file" accept="image/*" hidden onChange={(e) => (load(e.target.files?.[0]), (e.target.value = ''))} />
        </div>

        <div className="mask-side">
          <div className="mask-field">
            <label>모드</label>
            <div className="seg" role="radiogroup">
              <button role="radio" aria-checked={mode === 'dmg'} className={mode === 'dmg' ? 'on' : ''} onClick={() => changeMode('dmg')}>게임보이</button>
              <button role="radio" aria-checked={mode === 'gbc'} className={mode === 'gbc' ? 'on' : ''} onClick={() => changeMode('gbc')}>게임보이 컬러</button>
            </div>
          </div>
          <div className="mask-field">
            <label>팔레트</label>
            <select value={pal} onChange={(e) => (setPal(e.target.value), setHexText(null))}>
              {Object.keys(set).map((kk) => <option key={kk} value={kk}>{kk}</option>)}
              {saved.map((p, i) => <option key={'u' + i} value={'u:' + i}>{'★ ' + p.name}</option>)}
              <option value={CUSTOM}>직접 입력 (저장 안 됨)</option>
            </select>
            {cols && (
              <div className="px-editor">
                <span className="mask-dim">헥스 코드를 넣어요. 위에서 아래로 밝은 색 → 어두운 색이에요.</span>
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="px-hx">
                    <input type="color" value={shown[i]} aria-label={SLOT_LABEL[i]} onChange={(e) => (setHexText(null), setColor(i, e.target.value))} />
                    <input type="text" className={normHex(hexes[i]) ? '' : 'bad'} maxLength={7} spellCheck={false} autoComplete="off" aria-label={SLOT_LABEL[i] + ' 헥스 코드'} value={hexes[i]} onChange={(e) => typeHex(i, e.target.value)} onBlur={() => setHexText(null)} />
                  </div>
                ))}
                <input type="text" value={pname} maxLength={20} placeholder="저장할 이름 (비우면 저절로)" aria-label="팔레트 이름" onChange={(e) => setPname(e.target.value)} />
                <div className="mask-row">
                  <button className="grow" onClick={savePal}>지금 색 저장</button>
                  {savedIdx >= 0 && <button onClick={delPal}>삭제</button>}
                </div>
                <button onClick={random}>무작위 색</button>
              </div>
            )}
          </div>
          <div className="mask-field">
            <label>디더링</label>
            <select value={dith} onChange={(e) => setDith(e.target.value)}>
              <option value="bayer">베이어 4×4 (카메라 느낌)</option>
              <option value="fs">플로이드-스타인버그</option>
              <option value="none">없음 (단계만 나눔)</option>
            </select>
          </div>
          <div className="mask-field">
            <label>사진 맞춤</label>
            <select value={fit} onChange={(e) => setFit(e.target.value)}>
              <option value="cover">화면에 꽉 채우기 (가운데 자름)</option>
              <option value="black">전체 보이게 줄이기 (검은 여백)</option>
              <option value="white">전체 보이게 줄이기 (흰 여백)</option>
            </select>
          </div>
          <div className="mask-field">
            <label>해상도</label>
            <select value={res} onChange={(e) => setRes(Number(e.target.value))}>
              <option value={160}>160×144</option>
              <option value={80}>80×72</option>
              <option value={40}>40×36</option>
            </select>
          </div>
          <div className="mask-field">
            <label>밝기</label>
            <div className="mask-row"><input type="range" min={-100} max={100} value={bri} onChange={(e) => setBri(Number(e.target.value))} /><span className="mask-num">{bri}</span></div>
          </div>
          <div className="mask-field">
            <label>대비</label>
            <div className="mask-row"><input type="range" min={-100} max={100} value={con} onChange={(e) => setCon(Number(e.target.value))} /><span className="mask-num">{con}</span></div>
          </div>
          <div className="mask-field">
            <label>윤곽 강조</label>
            <div className="mask-row"><input type="range" min={0} max={30} value={shp} onChange={(e) => setShp(Number(e.target.value))} /><span className="mask-num">{(shp / 10).toFixed(1)}</span></div>
          </div>
          <label className="mask-check"><input type="checkbox" checked={grid} onChange={(e) => setGrid(e.target.checked)} /> 픽셀 격자선 보기</label>
        </div>
      </div>

      {msg && <div className={'mask-alert' + (/못|없/.test(msg) ? ' err' : '')} role="status">{msg}</div>}

      <div className="mask-foot">
        <span className="mask-dim">저장 창은 game/images에서 열려요. 다른 폴더를 고르면 밖으로 내보내요.</span>
        <span className="sp" />
        <button className="primary solid" onClick={() => void save(1)}>{`${W}×${H} PNG 저장…`}</button>
        <button onClick={() => void save(k)}>{`${k}배 확대 PNG 저장… (${W * k}×${H * k})`}</button>
      </div>
    </div>
  );
}
