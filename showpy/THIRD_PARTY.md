# 함께 들어 있는 것, 참고한 것

pygaki 플러그인의 코드는 [GPL v3](LICENSE) 이상에 [게임 예외](../LICENSE-EXCEPTION.md)를 더한 라이선스입니다. 아래는 그 밖의 것들입니다.

## 함께 배포하는 파일

| 파일 | 출처 | 라이선스 |
|---|---|---|
| `game/screen_fx/fonts/neodgm.ttf` | [Neo둥근모](https://neodgm.dalgona.dev/), Copyright (c) 2017-2021, Eunbin Jeong (Dalgona.) | SIL Open Font License 1.1 (`game/screen_fx/fonts/neodgm_OFL.txt`). MIT가 아니며, 글꼴과 라이선스 파일을 함께 배포해야 합니다 |
| 묶음 `pygaki/fonts/Galmuri*.ttf`, `GalmuriMono*.ttf` (저장소 `bundle/fonts/`) | [갈무리](https://github.com/quiple/galmuri) v2.40.4, Copyright (c) 2019-2025 Lee Minseo | SIL Open Font License 1.1 (`Galmuri-OFL.txt`). 런처가 모든 Pygaki 새 프로젝트의 `game/fonts/`에 넣고, 레트로 해상도는 갈무리9를 기본 글꼴로 씀. 글꼴과 라이선스 파일을 함께 배포해야 합니다 |
| `game/ui_kit/editor/fonts/Galmuri9.ttf` | 위와 같은 갈무리 | SIL Open Font License 1.1 (같은 폴더의 `Galmuri-OFL.txt`). pygaki editor(게임 안 편집 화면) 글꼴이고, 개발 모드에서만 써서 게임 배포판에서는 빠집니다 |

## 가져온 코드

| 파일 | 출처 | 라이선스 |
|---|---|---|
| `game/screen_fx/engine/liquid.rpy`의 노이즈 함수 | [webgl-noise](https://github.com/stegu/webgl-noise), Ashima Arts, Stefan Gustavson | MIT (문구가 파일 맨 위에 있고, 지우지 않아야 합니다) |
| `game/ui_kit/effects/`의 `blackmail`, `boiling`, `crack`, `fume`, `inkbleed`, `refraction`, `shaking`, `spray` 속 해시 함수 | Hash without Sine, Copyright (c) 2014 David Hoskins | MIT (문구가 같은 폴더의 `LICENSE-hash-without-sine.txt`에 있고, 게임과 함께 배포해야 합니다) |
| `game/screen_fx/engine/`의 `boil`, `collage`, `gameboy`, `glitch`, `hologram`, `macroblock`, `nightvision`, `retro_term`, `screen_fx`, `shards` 속 해시 함수 | 위와 같은 것의 예전 판 | MIT (문구가 `game/screen_fx/LICENSE-hash-without-sine.txt`에 있고, 게임과 함께 배포해야 합니다) |

## 참고한 셰이더

코드를 그대로 가져오지 않고, 생각을 참고해 새로 썼습니다.

| 효과 | 참고한 것 | 그쪽 라이선스 | 참고한 내용 |
|---|---|---|---|
| VHS 덮개 | [VHS and CRT monitor effect](https://godotshaders.com/shader/vhs-and-crt-monitor-effect/) | CC0 | 원본 셰이더 |
| ASCII | [ASCII shader](https://godotshaders.com/shader/ascii-shader/), Daniel Bologna, Acerola의 아이디어 | MIT | 밝기로 글자를 고르는 생각 |
| 레트로 터미널 | [cool-retro-term](https://github.com/Swordfish90/cool-retro-term), Filippo Scognamiglio | GPL | 모습과 설정 목록 (코드 없음) |
| 게임보이 | [Retro dither](https://godotshaders.com/shader/retro-dither/), tcmug | CC0 | 4×4 디더링 무늬 |
| 게임보이 | [Gameboy Classic Shader](https://github.com/HarlequinVG/shaders/tree/master/gameboy_shader), Harlequin | GPL v3 | LCD 모습의 생각 (코드 없음) |

자세한 내용은 `game/screen_fx/README.md` 15장에 있습니다.

## 샘플

`examples/pykaki_sample`의 그림과 소리는 이 저장소를 위해 코드로 만든 시험용이며 pygaki와 같은 라이선스(게임 예외 포함)로 함께 배포합니다.
