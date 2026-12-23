################################################################################
## 화면 효과 — 액체 무늬(liquid) 효과 설정
##
## 여기만 고치면 됩니다. 적지 않은 값은 엔진의 기본값을 따릅니다.
##
## 물감을 푼 액체처럼 일렁이는 무늬를 입힙니다. 소용돌이치는 동심원 띠가 번져 나가고
## 다섯 색이 돌며, 원본 그림이 무늬와 같이 휘어 비칩니다.
##
##     $ screen_fx.shaders("liquid")                 # 1번 자리에 액체 무늬
##     $ screen_fx.shaders("liquid", "vhs_crt")      # 액체 무늬 + VHS 덮개
##     $ screen_fx.shaders("none")                   # 끄기
##     $ liquid.preset("deepsea")                    # 아래 presets 묶음으로
##     $ liquid.set(image_mix=0.0)                   # 원본 없이 무늬만
##     show eileen at screen_fx.image_fx("liquid")   # 그림 하나에만 (투명한 곳은 그대로 투명)
##     show eileen at screen_fx.image_fx("liquid", image_mix=0.6, rings=12)
##
## pygaki editor(F9 → "화면 효과" 탭 → "액체 무늬")로 바꿔 저장하면
## liquid_layout.rpy가 만들어지고, 그 파일의 값이 여기 값보다 우선합니다.
################################################################################

## 효과 켜기·끄기 (False면 이 효과를 골라도 깨끗한 화면)
define liquid.enabled = True

## 이 효과를 1번에 쓸 때 2번(덮개, VHS)을 기본으로 켤지
define liquid.overlay = False

## 글자 빼기: 효과를 씌우지 않을 글자 ("say" 대사, "choice" 선택지, "screens" 메뉴·화면)
##   define liquid.exclude = ("say", "choice")  # 대사·선택지는 무늬 위에 또렷하게 (기본)
##   define liquid.exclude = ()                 # 대사창까지 같이 일렁임
define liquid.exclude = ("say", "choice")

## 화면 효과 값
define liquid.settings = {
    ## ── 원본 ──
    "strength": 1.0,        # 전체 세기 (0 = 원래 화면)
    "image_mix": 0.35,      # 원본 보이기 (0 = 무늬만, 1 = 색은 그대로 두고 일그러뜨리기만)
    "image_warp": 0.08,     # 원본이 무늬를 따라 휘는 정도
    "image_lum": 0.6,       # 원본의 밝고 어두운 윤곽을 따라 띠가 생기는 정도

    ## ── 일그러짐 ──
    "scale": 1.4,           # 클수록 무늬가 잘고 촘촘함
    "warp": 0.5,            # 좌표를 한 번 휘게 함
    "curl": 0.6,            # 한 번 더 휘어 눈알 모양을 만듦
    "detail": 1.0,          # 노이즈를 겹치는 횟수 (1~5, 높을수록 무거움)
    "seed": 7.0,            # 다른 자리의 무늬를 봄
    "speed": 0.08,          # 무늬 자체가 변하는 속도 (0 = 멈춤)

    ## ── 띠 ──
    "rings": 8.0,           # 같은 넓이에 들어가는 동심원 수
    "ring_flow": 0.25,      # 1초에 지나가는 띠 수 (음수 = 반대로)
    "ring_shape": 0.0,      # 0 = 부드러운 물결, 1 = 한쪽이 끊긴 톱니
    "ring_sharp": 0.25,     # 띠 경계의 선명도
    "ring_dark": 0.55,      # 띠 사이를 검게 누르는 정도
    "ring_tint": 0.25,      # 띠가 색을 건너뛰는 폭

    ## ── 색 ──
    "color_mix": 1.0,       # 색 입히기 (0 = 흑백 무늬)
    "color_repeat": 1.6,    # 다섯 색을 몇 번 되풀이할지
    "color_cycle": 0.06,    # 1초에 색이 도는 바퀴 수 (음수 = 반대로)
    "color_soft": 0.7,      # 0 = 색이 딱 끊김, 1 = 부드럽게 섞임
    "color1": "#2a0a4a",    # 색 1
    "color2": "#8a2be0",    # 색 2
    "color3": "#111018",    # 색 3
    "color4": "#3fb8b4",    # 색 4
    "color5": "#c0309a",    # 색 5
}

## 게임 중에 $ liquid.preset("이름")으로 한 번에 바꿀 수 있는 묶음.
## 원본 값(image_mix 등)은 적지 않아서 위 설정을 그대로 따릅니다.
define liquid.presets = {
    "eye": {                # 보라 눈알 (기본과 같음)
        "scale": 1.4,
        "warp": 0.5,
        "curl": 0.6,
        "detail": 1.0,
        "seed": 7.0,
        "speed": 0.08,
        "rings": 8.0,
        "ring_flow": 0.25,
        "ring_shape": 0.0,
        "ring_sharp": 0.25,
        "ring_dark": 0.55,
        "ring_tint": 0.25,
        "color_mix": 1.0,
        "color_repeat": 1.6,
        "color_cycle": 0.06,
        "color_soft": 0.7,
        "color1": "#2a0a4a",
        "color2": "#8a2be0",
        "color3": "#111018",
        "color4": "#3fb8b4",
        "color5": "#c0309a",
    },
    "marble": {             # 흰 대리석
        "scale": 1.5,
        "warp": 1.1,
        "curl": 1.3,
        "seed": 23.0,
        "rings": 5.0,
        "ring_dark": 0.12,
        "ring_tint": 0.4,
        "color_repeat": 2.0,
        "color_soft": 0.55,
        "color1": "#f7f5f2",
        "color2": "#d9d5d2",
        "color3": "#8d8a90",
        "color4": "#ffffff",
        "color5": "#c9c6c8",
    },
    "flesh": {              # 살점
        "scale": 2.1,
        "warp": 1.2,
        "curl": 0.7,
        "detail": 3.0,
        "seed": 41.0,
        "rings": 9.0,
        "ring_flow": -0.35,
        "ring_sharp": 0.4,
        "ring_dark": 0.7,
        "color_repeat": 1.2,
        "color_cycle": 0.03,
        "color1": "#2b0306",
        "color2": "#8e1218",
        "color3": "#e08a78",
        "color4": "#4a0a14",
        "color5": "#c7352f",
    },
    "deepsea": {            # 심해
        "scale": 1.2,
        "warp": 1.5,
        "curl": 1.0,
        "seed": 62.0,
        "rings": 11.0,
        "ring_flow": 0.15,
        "ring_dark": 0.45,
        "ring_tint": 0.1,
        "color_repeat": 1.0,
        "color_cycle": 0.02,
        "speed": 0.05,
        "color1": "#03131f",
        "color2": "#0b4a5c",
        "color3": "#58d0c0",
        "color4": "#062a3a",
        "color5": "#1b7f8c",
    },
    "film": {               # 흑백 필름
        "scale": 1.8,
        "warp": 0.9,
        "curl": 0.8,
        "seed": 15.0,
        "rings": 14.0,
        "ring_flow": 0.3,
        "ring_shape": 1.0,
        "ring_dark": 0.85,
        "ring_tint": 0.0,
        "color_repeat": 1.0,
        "color_cycle": 0.0,
        "color1": "#111111",
        "color2": "#8c8c8c",
        "color3": "#e6e6e6",
        "color4": "#5a5a5a",
        "color5": "#c4c4c4",
    },
    "poster": {             # 포스터 물감
        "scale": 1.4,
        "warp": 1.3,
        "curl": 1.4,
        "seed": 88.0,
        "rings": 4.0,
        "ring_sharp": 1.0,
        "ring_dark": 0.0,
        "ring_tint": 0.4,
        "color_repeat": 2.4,
        "color_soft": 0.05,
        "color_cycle": 0.1,
        "color1": "#e8208c",
        "color2": "#ffd23f",
        "color3": "#1c1a5e",
        "color4": "#2bb8a8",
        "color5": "#f4f0e6",
    },
}

## 게임 중에 값 바꾸기 (세이브·되감기에 저장)
##     $ liquid.set(rings=14, duration=1.0)           # 1초 동안 띠를 촘촘하게
##     $ liquid.reset()                               # 이 파일의 값으로

## 부드럽게 바뀔 때의 속도 곡선
define liquid.warper = "ease"

## 다시 그리는 간격(초). 0 = 매 프레임. 느린 컴퓨터에서는 0.033(1초에 30번)쯤으로
define liquid.redraw = 0.0
