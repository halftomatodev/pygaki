# pygaki

**렌파이(Ren'Py)로 게임을 만드는 사람을 위한 도구 묶음이에요.**

| 폴더 | 무엇 |
|---|---|
| [pykaki/](pykaki/) | **pygaki**: 파이썬을 몰라도 상자와 선으로 렌파이 대본을 쓰는 에디터 (데스크톱 앱) |
| [showpy/](showpy/) | **pygaki 플러그인**: 렌파이 플러그인. 게임을 실행한 채로 그림, 대사 위치, 화면 효과를 마우스로 고치는 편집기와 UI 묶음 |
| [docs/LINK.md](docs/LINK.md) | 두 프로그램이 서로 맞추는 형식 |
| [bundle/](bundle/) | 렌파이 SDK와 함께 묶는 스크립트, 런처에 붙이는 파일 |

예전에는 [pykaki](https://github.com/halftomatodev/pykaki)와 [showpy](https://github.com/halftomatodev/showpy) 두 저장소였고, 두 저장소의 기록을 그대로 합쳤어요.

## 윈도우용 묶음 (만드는 중)

렌파이 SDK, pygaki 플러그인, pygaki 데스크톱 앱을 폴더 하나로 묶어요. 만드는 법은 [bundle/README.md](bundle/README.md).

- 렌파이 런처의 [+ Create New Project](새 프로젝트 만들기)에서 "Pygaki"를 고르고 이름과 해상도를 정하면 pygaki 편집 도구가 처음부터 들어 있는 프로젝트가 만들어져요.
- 런처의 [pygaki로 편집]로 고른 프로젝트의 대본을 열어요. 폴더 연결이나 권한 창이 없어요.
- 대본은 프로젝트 폴더 맨 위의 `프로젝트이름.flow.json`에 자동 저장돼요.

웹 버전 대본 편집기는 2026-11-12에 없앴어요. 대본 편집기는 pygaki 앱(묶음)으로 써요.

## 라이선스

pygaki는 [GPL v3](LICENSE) 이상에 [게임 예외](LICENSE-EXCEPTION.md)를 더한 라이선스예요. 렌파이가 초보자에게 더 쉬워지도록 누구나 가져가서 고치고 확장해 주세요.

- **pygaki로 만든 게임은 자유예요.** 팔아도 되고, 소스를 공개하지 않아도 되고, 게임의 라이선스는 만든 사람이 정해요. 게임에 들어가는 플러그인을 고쳤어도 같아요.
- **pygaki를 고치거나 확장해서 도구로 나눠 줄 때는** 같은 GPL로 소스를 함께 주세요.
- 함께 들어 있는 글꼴과 라이브러리는 각자의 라이선스를 따라요: `pykaki/licenses/`, `showpy/THIRD_PARTY.md`.
- v2.1-beta1까지의 판은 MIT예요.
