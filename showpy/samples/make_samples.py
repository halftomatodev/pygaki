# 커서·클릭 대기 표시 샘플 그림을 다시 만든다 (64x64 투명 PNG, 12장씩).
#   python showpy/samples/make_samples.py
# 클릭 대기: 작은 점이 여러 갈래 별로 피었다가 돌아가는 반짝임 (따뜻한 주황).
# 커서: 기본 화살표 커서 모양에 홀로그램 스티커처럼 무지개 그라데이션이 비스듬히 흐름.
# 4배로 그린 뒤 줄여서 가장자리를 부드럽게 한다.
import colorsys
import math
import os

from PIL import Image, ImageChops, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
N = 12
S = 64
K = 4  # 크게 그릴 배율
B = S * K


def save(img, rel):
    path = os.path.join(HERE, "gui", rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.resize((S, S), Image.LANCZOS).save(path, optimize=True)


# ── 클릭 대기: 반짝이는 별 ──

# 장마다 (갈래 수, 크기 0~1, 돌림 각도)
CTC_STEPS = [
    (4, 0.18, 0), (4, 0.42, 8), (6, 0.62, 16), (6, 0.80, 24),
    (8, 0.92, 32), (8, 1.00, 40), (8, 0.94, 48), (6, 0.82, 56),
    (6, 0.64, 64), (4, 0.46, 72), (4, 0.28, 80), (4, 0.16, 88),
]
CTC_COLOR = (222, 115, 72)


def star(arms, size, turn):
    img = Image.new("RGBA", (B, B), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx = cy = B / 2
    r = B * 0.40 * size
    w = max(K * 2, B * 0.085 * (0.55 + 0.45 * size))
    for i in range(arms):
        a = math.radians(turn + 360.0 * i / arms)
        # 갈래는 끝이 둥근 굵은 선, 대각선 갈래는 조금 짧게 (반짝임처럼)
        rr = r * (1.0 if i % 2 == 0 or arms == 4 else 0.72)
        x, y = cx + math.cos(a) * rr, cy + math.sin(a) * rr
        d.line([(cx, cy), (x, y)], fill=CTC_COLOR + (255,), width=int(w))
        d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=CTC_COLOR + (255,))
    c = w * 0.75
    d.ellipse([cx - c, cy - c, cx + c, cy + c], fill=CTC_COLOR + (255,))
    return img


for n, (arms, size, turn) in enumerate(CTC_STEPS, 1):
    save(star(arms, size, turn), "ctc/ctc%d.png" % n)


# ── 커서: 홀로그램 화살표 ──

# 기본 화살표 커서 모양 (64칸 기준 좌표, 끝점이 왼쪽 위 0,0 근처라 클릭 기준점은 (2, 2))
ARROW = [(2, 2), (2, 46), (13, 36), (21, 54), (29, 50), (21, 33), (36, 33)]


def arrow_mask(grow=0):
    m = Image.new("L", (B, B), 0)
    ImageDraw.Draw(m).polygon([(x * K, y * K) for x, y in ARROW], fill=255)
    if grow:
        m = m.filter(ImageFilter.MaxFilter(grow * 2 + 1))
    return m


INNER = arrow_mask()
OUTER = arrow_mask(grow=2 * K)  # 테두리 (어두운 선)


def holo(phase):
    # 비스듬한 무지개 띠가 phase에 따라 흐르고, 반짝이는 흰 줄이 한 번 지나간다
    g = Image.new("RGB", (B, B))
    px = g.load()
    for y in range(0, B):
        for x in range(0, B):
            t = (x * 0.6 + y) / (B * 1.6)
            h = (t * 1.3 + phase) % 1.0
            r, gg, b = colorsys.hls_to_rgb(h, 0.70, 0.85)
            # 반짝임 줄
            s = abs(((t - phase * 1.4) % 1.0) - 0.5)
            shine = max(0.0, 1.0 - s / 0.06) * 0.55
            px[x, y] = (
                int(min(1, r + shine) * 255),
                int(min(1, gg + shine) * 255),
                int(min(1, b + shine) * 255),
            )
    return g


for n in range(1, N + 1):
    phase = (n - 1) / float(N)
    img = Image.new("RGBA", (B, B), (0, 0, 0, 0))
    edge = Image.new("RGBA", (B, B), (28, 22, 40, 255))
    img.paste(edge, (0, 0), OUTER)
    img.paste(holo(phase).convert("RGBA"), (0, 0), INNER)
    save(img, "cursor/cursor%d.png" % n)

print("만듦:", os.path.join(HERE, "gui"))
