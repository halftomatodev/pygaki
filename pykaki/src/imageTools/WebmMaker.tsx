// [이미지 편집] ② webm 제작기 (데스크톱 앱만). 그림 여러 장 → 움직이는 webm.
// 그림을 끌어 놓거나 골라서 더하고, 아래 줄에서 끌기·◀▶로 순서를 바꾸고, 장마다 몇 프레임 보일지 정한다.
// 8/12/24fps, 재생 방식(무한 루프 / 시간 정하기 / n번 틀고 끝), sidemask(왼쪽 색 + 오른쪽 투명도) 켜고 끄기.
// 굽기는 WebCodecs VideoEncoder(VP9, 안 되면 VP8) + maskVideo/webm.ts (밖의 라이브러리나 통신 없음).
// [저장…]은 저장 창: 처음 자리는 game/movies, 다른 폴더를 고르면 밖으로 내보내기. game 안이면 원고 한 줄을 보여 줌
import { useEffect, useRef, useState } from 'react';
import { desktop } from '../desktop';
import { scanFolder } from '../gameFolder';
import { useStore } from '../store';
import { muxWebm, type Chunk } from '../maskVideo/webm';
import { MaskMovie } from '../maskVideo/MaskMovie';

interface Item {
  id: number;
  img: HTMLImageElement;
  url: string;
  hold: number; // 이 그림을 몇 프레임 동안 보일지
  name: string;
}
type Mode = 'loop' | 'once';
type LoopKind = 'inf' | 'time';

const MAX_FRAMES = 20000;
let seq = 0;

// 모든 그림이 들어가는 크기 (짝수로)
function dims(items: Item[]): [number, number] {
  let W = 0,
    H = 0;
  for (const i of items) (W = Math.max(W, i.img.naturalWidth)), (H = Math.max(H, i.img.naturalHeight));
  return [W + (W % 2), H + (H % 2)];
}
// 가운데에 놓기
function put(ctx: CanvasRenderingContext2D, img: HTMLImageElement, W: number, H: number) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(img, Math.round((W - img.naturalWidth) / 2), Math.round((H - img.naturalHeight) / 2));
}
// 한 바퀴의 프레임 → 그림 번호
const cycle = (items: Item[]) => items.flatMap((it, i) => Array<number>(it.hold).fill(i));

export function WebmMaker() {
  const [items, setItems] = useState<Item[]>([]);
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [fps, setFps] = useState(12);
  const [mode, setMode] = useState<Mode>('loop');
  const [loopKind, setLoopKind] = useState<LoopKind>('inf');
  const [secs, setSecs] = useState(5);
  const [times, setTimes] = useState(1);
  const [side, setSide] = useState(true);
  const [name, setName] = useState('anim');
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState({ done: 0, count: 1 });
  const [msg, setMsg] = useState('');
  const [drop, setDrop] = useState(false);
  const [over, setOver] = useState(-1);
  const [result, setResult] = useState<{ bytes: Uint8Array; url: string; side: boolean; loop: boolean; w: number; h: number } | null>(null);
  const [saved, setSaved] = useState<{ path: string; rel: string | null } | null>(null);
  const pv = useRef<HTMLCanvasElement>(null);
  const fileIn = useRef<HTMLInputElement>(null);
  const dragI = useRef(-1);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => () => itemsRef.current.forEach((i) => URL.revokeObjectURL(i.url)), []);
  useEffect(() => () => void (result && URL.revokeObjectURL(result.url)), [result]);

  // 미리보기 그리기
  const show = (i: number) => {
    const c = pv.current;
    if (!c) return;
    if (!items.length) {
      c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
      return;
    }
    const k = Math.max(0, Math.min(items.length - 1, i));
    const [W, H] = dims(items);
    if (c.width !== W || c.height !== H) (c.width = W), (c.height = H);
    put(c.getContext('2d')!, items[k].img, W, H);
  };
  useEffect(() => show(cur), [items, cur]);

  // 재생: fps마다 한 바퀴를 돎
  useEffect(() => {
    if (!playing) return;
    const s = cycle(items);
    if (!s.length) return setPlaying(false);
    let k = 0;
    const t = setInterval(() => setCur(s[k++ % s.length]), 1000 / fps);
    return () => clearInterval(t);
  }, [playing, fps, items]);
  const stop = () => setPlaying(false);

  const add = async (files: File[]) => {
    const got: Item[] = [];
    for (const f of files) {
      if (!f.type.startsWith('image/')) continue;
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.src = url;
      try {
        await img.decode();
      } catch {
        URL.revokeObjectURL(url);
        continue;
      }
      got.push({ id: seq++, img, url, hold: 1, name: f.name });
    }
    if (!got.length) return setMsg('그림 파일을 골라 주세요 (PNG, JPEG, WebP, GIF 첫 장).');
    setMsg('');
    setItems((o) => [...o, ...got]);
  };
  const mv = (a: number, b: number) => {
    if (a < 0 || b < 0 || a >= items.length || b >= items.length || a === b) return;
    const n = [...items];
    const [x] = n.splice(a, 1);
    n.splice(b, 0, x);
    setItems(n);
    setCur(b);
  };
  const remove = (i: number) => {
    URL.revokeObjectURL(items[i].url);
    const n = items.filter((_, k) => k !== i);
    setItems(n);
    setCur((c) => Math.max(0, Math.min(c, n.length - 1)));
  };
  const setHold = (i: number, v: number) => setItems((o) => o.map((it, k) => (k === i ? { ...it, hold: Math.max(1, Math.round(v) || 1) } : it)));

  // 길이 요약
  const cyc = cycle(items).length;
  let summary = '';
  if (cyc) {
    const c = cyc / fps;
    summary = `1사이클 ${cyc}프레임 (${c.toFixed(2)}초)`;
    if (mode === 'once') summary += ` · 총 ${(c * Math.max(1, times)).toFixed(2)}초`;
    else if (loopKind === 'time') summary += ` · 총 ${secs}초`;
  }
  const [W, H] = items.length ? dims(items) : [0, 0];
  const fileName = (side && !/^mask_/i.test(name) ? 'mask_' : '') + (name.trim() || 'anim') + '.webm';

  const make = async () => {
    if (!items.length) return setMsg('그림을 먼저 더해 주세요.');
    if (!('VideoEncoder' in window)) return setMsg('이 앱에서는 영상을 만들 수 없어요 (WebCodecs 없음).');
    stop();
    const OW = side ? W * 2 : W;
    const seqs = cycle(items);
    let total: number;
    let loopForever = false;
    if (mode === 'once') total = seqs.length * Math.max(1, times);
    else if (loopKind === 'inf') (total = seqs.length), (loopForever = true);
    else total = Math.max(1, Math.round(secs * fps));
    if (total > MAX_FRAMES) return setMsg(`프레임이 너무 많아요 (최대 ${MAX_FRAMES}).`);
    const cfg: VideoEncoderConfig = { codec: 'vp09.00.10.08', width: OW, height: H, bitrate: Math.round(Math.min(20e6, Math.max(2e6, OW * H * fps * 0.3))), framerate: fps };
    let mc = 'V_VP9';
    const ok = async () => !!(await VideoEncoder.isConfigSupported(cfg).then((r) => r.supported).catch(() => false));
    if (!(await ok())) {
      cfg.codec = 'vp8';
      mc = 'V_VP8';
      if (!(await ok())) return setMsg('이 크기로는 VP8/VP9 영상을 만들 수 없어요.');
    }
    setBusy(true);
    setSaved(null);
    setProg({ done: 0, count: total });
    setMsg('굽는 중…');
    const chunks: Chunk[] = [];
    let failed: Error | null = null;
    const enc = new VideoEncoder({
      output: (c) => {
        const data = new Uint8Array(c.byteLength);
        c.copyTo(data);
        chunks.push({ data, ms: c.timestamp / 1000, key: c.type === 'key' });
      },
      error: (e) => (failed = e as Error),
    });
    try {
      enc.configure(cfg);
      const src = document.createElement('canvas');
      src.width = W;
      src.height = H;
      const sx = src.getContext('2d', { willReadFrequently: true })!;
      const out = document.createElement('canvas');
      out.width = OW;
      out.height = H;
      const ox = out.getContext('2d')!;
      let last = -1;
      for (let f = 0; f < total; f++) {
        if (failed) throw failed;
        const idx = seqs[f % seqs.length];
        if (idx !== last) {
          put(sx, items[idx].img, W, H);
          if (side) {
            const d = sx.getImageData(0, 0, W, H).data;
            const o = ox.createImageData(OW, H);
            const od = o.data;
            for (let y = 0; y < H; y++)
              for (let x = 0; x < W; x++) {
                const p = (y * W + x) * 4,
                  q = (y * OW + x) * 4,
                  r = q + W * 4;
                od[q] = d[p];
                od[q + 1] = d[p + 1];
                od[q + 2] = d[p + 2];
                od[q + 3] = 255;
                od[r] = od[r + 1] = od[r + 2] = d[p + 3];
                od[r + 3] = 255;
              }
            ox.putImageData(o, 0, 0);
          } else {
            ox.fillStyle = '#000';
            ox.fillRect(0, 0, W, H);
            ox.drawImage(src, 0, 0);
          }
          last = idx;
        }
        const vf = new VideoFrame(out, { timestamp: Math.round((f * 1e6) / fps), duration: Math.round(1e6 / fps), alpha: 'discard' });
        enc.encode(vf, { keyFrame: f % fps === 0 });
        vf.close();
        while (enc.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 4));
        if (f % 4 === 0) {
          setProg({ done: f, count: total });
          await new Promise((r) => setTimeout(r));
        }
      }
      await enc.flush();
      if (failed) throw failed;
      chunks.sort((a, b) => a.ms - b.ms);
      const bytes = muxWebm(chunks, OW, H, (total * 1000) / fps, fps, mc);
      setResult({ bytes, url: URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'video/webm' })), side, loop: loopForever, w: W, h: H });
      setMsg(`완료: ${total}프레임, ${(bytes.length / 1024).toFixed(0)}KB (${mc === 'V_VP9' ? 'VP9' : 'VP8'}, ${OW}×${H}). [저장…]으로 저장해요.`);
    } catch (e: any) {
      setMsg('만들지 못했어요: ' + (e?.message ?? e));
    } finally {
      if (enc.state !== 'closed') enc.close();
      setBusy(false);
    }
  };

  const save = async () => {
    if (!result || !desktop?.saveFile) return;
    try {
      const r = await desktop.saveFile('movies', fileName, 'webm', result.bytes);
      if (!r) return;
      setSaved(r);
      if (r.rel) await scanFolder().catch(() => {});
      useStore.getState().say(r.rel ? `game/${r.rel}에 저장했어요` : `${r.path}에 내보냈어요`);
    } catch (e: any) {
      setMsg('저장하지 못했어요: ' + (e?.message ?? e));
    }
  };

  const tag = (saved?.rel ?? fileName).replace(/^.*\//, '').replace(/\.webm$/i, '').replace(/^mask_/i, '').replace(/[^A-Za-z0-9_]+/g, '_').toLowerCase() || 'anim';
  const rpy = saved?.rel
    ? `image ${tag} = Movie(play="${saved.rel}", side_mask=${result?.side ? 'True' : 'False'}, loop=${result?.loop ? 'True' : 'False'})` + (result?.loop ? '' : '\n# 정한 횟수·시간은 파일에 들어 있어요 — loop=False로 틀어요')
    : '';

  return (
    <div className="itl-pane wm" onDragOver={(e) => [...e.dataTransfer.types].includes('Files') && (e.preventDefault(), setDrop(true))} onDragLeave={(e) => e.currentTarget === e.target && setDrop(false)} onDrop={(e) => {
      if (!e.dataTransfer.files.length) return;
      e.preventDefault();
      setDrop(false);
      void add([...e.dataTransfer.files]);
    }}>
      <div className="mask-head">
        <h3>webm 제작기</h3>
      </div>
      <p className="mask-lead">그림 여러 장을 이어 붙여 움직이는 webm을 만들어요. 장마다 몇 프레임 보일지 정하고, sidemask를 켜면 렌파이에서 투명하게 나와요.</p>

      <div className="wm-body">
        <div className="wm-main">
          <div className="wm-stage checker">
            <canvas ref={pv} width={320} height={240} />
          </div>
          <div className="wm-bar">
            <button disabled={!items.length} onClick={() => (stop(), setCur((c) => Math.max(0, c - 1)))} title="앞 그림">◀</button>
            <button className="primary solid" disabled={!items.length || busy} onClick={() => setPlaying((p) => !p)}>{playing ? '■ 정지' : '▶ 재생'}</button>
            <button disabled={!items.length} onClick={() => (stop(), setCur((c) => Math.min(items.length - 1, c + 1)))} title="다음 그림">▶</button>
            <span className="mask-dim">{items.length ? `${cur + 1} / ${items.length} · ${W}×${H}px` : '그림을 더해 주세요'}</span>
          </div>
          <div className="wm-strip">
            {items.map((it, i) => (
              <div
                key={it.id}
                className={'wm-th' + (i === cur ? ' sel' : '') + (over === i ? ' ov' : '')}
                draggable
                onClick={() => (stop(), setCur(i))}
                onDragStart={(e) => ((dragI.current = i), e.dataTransfer.setData('text/plain', String(i)))}
                onDragOver={(e) => (e.preventDefault(), e.stopPropagation(), setOver(i))}
                onDragLeave={() => setOver(-1)}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setOver(-1);
                  if (e.dataTransfer.files.length) return void add([...e.dataTransfer.files]);
                  mv(dragI.current, i);
                }}
                title={it.name}
              >
                <img src={it.url} alt="" draggable={false} />
                <div className="wm-n">{i + 1}</div>
                <div className="wm-r">
                  <button onClick={(e) => (e.stopPropagation(), mv(i, i - 1))} title="앞으로">◀</button>
                  <input type="number" min={1} value={it.hold} title="유지 프레임 수" onClick={(e) => e.stopPropagation()} onChange={(e) => setHold(i, Number(e.target.value))} />
                  <button onClick={(e) => (e.stopPropagation(), mv(i, i + 1))} title="뒤로">▶</button>
                  <button onClick={(e) => (e.stopPropagation(), remove(i))} title="빼기">✕</button>
                </div>
              </div>
            ))}
          </div>
          <button className={'wm-drop' + (drop ? ' on' : '')} onClick={() => fileIn.current?.click()}>
            여기에 그림을 끌어 놓거나 눌러서 더하기
          </button>
          <input ref={fileIn} type="file" accept="image/*" multiple hidden onChange={(e) => (void add([...(e.target.files ?? [])]), (e.target.value = ''))} />
        </div>

        <div className="mask-side">
          <div className="mask-field">
            <label>프레임 레이트</label>
            <div className="seg" role="radiogroup">
              {[8, 12, 24].map((v) => (
                <button key={v} role="radio" aria-checked={fps === v} className={fps === v ? 'on' : ''} onClick={() => (stop(), setFps(v))}>{v}fps</button>
              ))}
            </div>
          </div>
          <div className="mask-field">
            <label>재생 방식</label>
            <label className="mask-check"><input type="radio" name="wm-mode" checked={mode === 'loop'} onChange={() => (stop(), setMode('loop'))} />루프</label>
            {mode === 'loop' && (
              <div className="mask-row wm-sub">
                <select value={loopKind} onChange={(e) => setLoopKind(e.target.value as LoopKind)}>
                  <option value="inf">무한 루프</option>
                  <option value="time">시간 설정</option>
                </select>
                {loopKind === 'time' && (
                  <>
                    <input type="number" className="sf-num" min={1} value={secs} onChange={(e) => setSecs(Math.max(1, Number(e.target.value) || 1))} />초
                  </>
                )}
              </div>
            )}
            <label className="mask-check"><input type="radio" name="wm-mode" checked={mode === 'once'} onChange={() => (stop(), setMode('once'))} />n회 실행 후 종료</label>
            {mode === 'once' && (
              <div className="mask-row wm-sub">
                <input type="number" className="sf-num" min={1} value={times} onChange={(e) => setTimes(Math.max(1, Math.round(Number(e.target.value)) || 1))} />회
              </div>
            )}
            {summary && <span className="mask-dim">{summary}</span>}
          </div>
          <div className="mask-field">
            <label>출력</label>
            <label className="mask-check" title="렌파이 Movie(side_mask=True)가 쓰는 꼴. 이름이 mask_로 시작하면 pygaki 플러그인이 저절로 투명하게 보여 줘요">
              <input type="checkbox" checked={side} onChange={(e) => setSide(e.target.checked)} />
              sidemask (왼쪽: 색, 오른쪽: 알파)
            </label>
            <span className="mask-dim">끄면 투명 없이 검은 바탕으로 만들어요.</span>
          </div>
          <div className="mask-field">
            <label>파일 이름</label>
            <div className="mask-row mask-name">
              {side && !/^mask_/i.test(name) && <span>mask_</span>}
              <input value={name} spellCheck={false} onChange={(e) => setName(e.target.value.replace(/[\\/:*?"<>|]/g, '_'))} />
              <span>.webm</span>
            </div>
          </div>
        </div>
      </div>

      {msg && <div className={'mask-alert' + (/못|없|너무/.test(msg) ? ' err' : '')} role="status">{msg}</div>}

      {result && (
        <div className="mask-done">
          <div className="mask-done-view checker">
            {result.side ? <MaskMovie key={result.url} src={result.url} maxW={240} /> : <video key={result.url} src={result.url} loop muted autoPlay playsInline style={{ maxWidth: 240 }} />}
          </div>
          <div>
            <b>{saved ? (saved.rel ? '저장했어요' : '내보냈어요') : '만들었어요 (아직 저장 안 함)'}</b>
            {saved && <code>{saved.rel ? `game/${saved.rel}` : saved.path}</code>}
            {rpy && <pre className="wm-rpy">{rpy}</pre>}
            {saved && !saved.rel && <small>game 폴더 밖이라 원고 줄은 없어요. 게임에 쓰려면 game/movies에 저장해요.</small>}
          </div>
        </div>
      )}

      <div className="mask-foot">
        {busy ? (
          <>
            <div className="mask-prog" role="progressbar" aria-valuemin={0} aria-valuemax={prog.count} aria-valuenow={prog.done}>
              <div style={{ width: `${(prog.done / Math.max(1, prog.count)) * 100}%` }} />
            </div>
            <span className="mask-num">{`${prog.done} / ${prog.count}`}</span>
          </>
        ) : (
          <>
            {saved && <button onClick={() => void (saved.rel ? desktop?.showFile?.('game/' + saved.rel) : desktop?.showSaved?.(saved.path))}>탐색기에서 보기</button>}
            <span className="sp" />
            <button className="primary solid" disabled={!items.length} onClick={() => void make()}>{result ? '다시 만들기' : 'WebM 만들기'}</button>
            <button className="primary solid" disabled={!result} onClick={() => void save()} title="저장 창이 game/movies에서 열려요. 다른 폴더를 고르면 밖으로 내보내요">저장…</button>
          </>
        )}
      </div>
    </div>
  );
}
