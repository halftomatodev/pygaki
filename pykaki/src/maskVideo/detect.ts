// 이름이 mask_로 시작하지 않는 영상이 렌파이 투명 영상 꼴(왼쪽 색 + 오른쪽 투명도)처럼 보이는지 어림한다.
// 한 장면을 작게 그려서: 오른쪽 반이 거의 다 흑백이고, 오른쪽 반에 검은 곳과 흰 곳이 다 있고, 왼쪽 반에 색이 있거나 오른쪽 반이 거의 검정·흰색뿐이면 그렇다고 본다.
// 틀릴 수 있으니 쓰는 쪽은 꼭 사용자에게 묻는다.

const cache = new Map<string, boolean>();

export const isMaskName = (path: string) => /^mask_/i.test(path.replace(/\\/g, '/').replace(/^.*\//, ''));

export async function looksSideMask(url: string): Promise<boolean> {
  const hit = cache.get(url);
  if (hit !== undefined) return hit;
  const r = await measure(url).catch(() => false);
  cache.set(url, r);
  return r;
}

function measure(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const v = document.createElement('video');
    v.muted = true;
    v.preload = 'auto';
    v.playsInline = true;
    let done = false;
    const end = (r: boolean) => {
      if (done) return;
      done = true;
      v.removeAttribute('src');
      v.load();
      resolve(r);
    };
    const timer = setTimeout(() => end(false), 5000);
    v.onerror = () => (clearTimeout(timer), end(false));
    // 브라우저가 녹화한 webm 등은 길이가 적혀 있지 않아 Infinity로 나온다. 그대로 0초로 가면 첫 장면을 까맣게 읽으니
    // 먼저 아주 먼 곳으로 가서 진짜 길이를 알아낸 뒤 가운데쯤(1초까지)으로 간다
    let probing = false;
    const goMiddle = () => {
      const d = isFinite(v.duration) ? v.duration : 0;
      v.currentTime = Math.min(1, d / 2) || 0.05;
    };
    v.onloadedmetadata = () => {
      if (isFinite(v.duration)) return goMiddle();
      probing = true;
      v.currentTime = 1e9;
    };
    v.onseeked = () => {
      if (probing) {
        probing = false;
        return goMiddle();
      }
      clearTimeout(timer);
      try {
        end(judge(v));
      } catch {
        end(false);
      }
    };
    v.src = url;
  });
}

function judge(v: HTMLVideoElement): boolean {
  const vw = v.videoWidth,
    vh = v.videoHeight;
  if (!vw || !vh || vw < 8) return false;
  const W = 160,
    H = Math.max(4, Math.round((W * vh) / vw));
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return false;
  g.drawImage(v, 0, 0, W, H);
  const px = g.getImageData(0, 0, W, H).data;
  const half = W >> 1;
  let rGray = 0,
    rExt = 0,
    rDark = 0,
    rLight = 0,
    rN = 0,
    lColor = 0,
    lN = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      // 가운데 줄 근처는 압축 번짐이 있어 뺀다
      if (Math.abs(x - half) < 2) continue;
      const i = (y * W + x) * 4,
        r = px[i],
        gg = px[i + 1],
        b = px[i + 2];
      const spread = Math.max(r, gg, b) - Math.min(r, gg, b);
      if (x > half) {
        rN++;
        if (spread < 24) rGray++;
        const lum = (r + gg + b) / 3;
        if (lum < 40 || lum > 215) rExt++;
        if (lum < 40) rDark++;
        if (lum > 215) rLight++;
      } else {
        lN++;
        if (spread >= 24) lColor++;
      }
    }
  if (!rN || !lN) return false;
  // 온통 검거나 흰 장면(페이드 등)은 투명도 판이라고 볼 수 없음
  if (rDark / rN < 0.02 || rLight / rN < 0.02) return false;
  return rGray / rN >= 0.97 && (lColor / lN >= 0.03 || rExt / rN >= 0.85);
}
