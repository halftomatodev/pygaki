// webm 제작기·pixel 제작기가 같이 쓰는 굽기: 프레임마다 캔버스를 받아 WebCodecs VideoEncoder(VP9, 안 되면 VP8)로 굽고
// maskVideo/webm.ts로 묶는다 (밖의 라이브러리나 통신 없음).
import { muxWebm, type Chunk } from '../maskVideo/webm';

export interface Baked {
  bytes: Uint8Array;
  codec: 'VP9' | 'VP8';
}

/** 지원 안 되면 사용자에게 보일 글을 담은 Error를 던진다. frame(f)는 w×h 캔버스를 돌려준다. */
export async function encodeWebm(opt: {
  w: number;
  h: number;
  fps: number;
  total: number;
  frame: (f: number) => HTMLCanvasElement;
  onProg?: (done: number) => void;
  bitsPerPixel?: number; // 픽셀 하나·프레임 하나에 줄 비트 (기본 0.3, 디더링 그림은 더 크게)
}): Promise<Baked> {
  const { w, h, fps, total, frame, onProg } = opt;
  if (!('VideoEncoder' in window)) throw new Error('이 앱에서는 영상을 만들 수 없어요 (WebCodecs 없음).');
  const cfg: VideoEncoderConfig = { codec: 'vp09.00.10.08', width: w, height: h, bitrate: Math.round(Math.min(20e6, Math.max(2e6, w * h * fps * (opt.bitsPerPixel ?? 0.3)))), framerate: fps };
  let mc = 'V_VP9';
  const ok = async () => !!(await VideoEncoder.isConfigSupported(cfg).then((r) => r.supported).catch(() => false));
  if (!(await ok())) {
    cfg.codec = 'vp8';
    mc = 'V_VP8';
    if (!(await ok())) throw new Error('이 크기로는 VP8/VP9 영상을 만들 수 없어요.');
  }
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
    for (let f = 0; f < total; f++) {
      if (failed) throw failed;
      const vf = new VideoFrame(frame(f), { timestamp: Math.round((f * 1e6) / fps), duration: Math.round(1e6 / fps), alpha: 'discard' });
      enc.encode(vf, { keyFrame: f % fps === 0 });
      vf.close();
      while (enc.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 4));
      if (f % 4 === 0) {
        onProg?.(f);
        await new Promise((r) => setTimeout(r));
      }
    }
    await enc.flush();
    if (failed) throw failed;
    chunks.sort((a, b) => a.ms - b.ms);
    return { bytes: muxWebm(chunks, w, h, (total * 1000) / fps, fps, mc), codec: mc === 'V_VP9' ? 'VP9' : 'VP8' };
  } finally {
    if (enc.state !== 'closed') enc.close();
  }
}
