// [이미지 편집] 화면 (데스크톱 앱만): 그림·영상을 다루는 도구를 한 곳에. 왼쪽 탭 여덟, 오른쪽이 그 도구
// ① 투명 영상: 투명 webm·움직이는 그림·초록 화면 → 렌파이용 sidemask webm (imageTools/MaskPane.tsx)
// ② webm 제작기: 그림 여러 장 → 움직이는 webm (imageTools/WebmMaker.tsx)
// ③ pixel 제작기: 사진 → 휴대용 게임기 카메라 꼴 픽셀 그림 (imageTools/PixelMaker.tsx)
// ④ 아이콘: 작업표시줄 아이콘, 실행 파일 아이콘 (imageTools/IconsPane.tsx)
// ⑤ 패턴 메이커: 그림 1~4장 → 이어지는 무늬 PNG, 움직이는 무늬 webm (imageTools/PatternMaker.tsx)
// ⑥ 영상 자르기: 구간 자르기, 크롭, 크기 조절 → webm (imageTools/TrimPane.tsx)
// ⑦ 스티커 제작기: 길거리 전단 꼴 스티커 → 투명 PNG (imageTools/StickerMaker.tsx, 종류는 imageTools/stickers/)
// ⑧ 서류 제작기: 영수증, 카드전표, 주문서, 복약안내표 꼴 소품 → 투명 PNG (imageTools/DocMaker.tsx, 그리기 propDoc.ts)
// 고른 탭은 이 컴퓨터에 기억한다. 다른 탭으로 가면 그 도구의 작업은 사라진다(굽던 것은 멈춤)
import { useState } from 'react';
import { MaskPane } from './imageTools/MaskPane';
import { WebmMaker } from './imageTools/WebmMaker';
import { PixelMaker } from './imageTools/PixelMaker';
import { IconsPane } from './imageTools/IconsPane';
import { PatternMaker } from './imageTools/PatternMaker';
import { TrimPane } from './imageTools/TrimPane';
import { StickerMaker } from './imageTools/StickerMaker';
import { DocMaker } from './imageTools/DocMaker';

type Tool = 'mask' | 'webm' | 'pixel' | 'icons' | 'pattern' | 'sticker' | 'doc' | 'trim';
const TOOLS: { id: Tool; icon: string; label: string; use: string }[] = [
  { id: 'mask', icon: '🎞', label: '투명 영상', use: '투명 webm, 움직이는 그림, 초록 화면 영상을 렌파이에서 투명하게 나오는 sidemask 영상으로' },
  { id: 'webm', icon: '🎬', label: 'webm 제작기', use: '그림 여러 장을 이어 붙여 움직이는 webm으로' },
  { id: 'pixel', icon: '👾', label: 'pixel 제작기', use: '사진을 작은 픽셀 그림으로 (게임보이 카메라 꼴)' },
  { id: 'pattern', icon: '🧩', label: '패턴 메이커', use: '그림 1~4장으로 끝없이 이어지는 무늬 PNG, 움직이는 무늬 webm' },
  { id: 'sticker', icon: '🏷', label: '스티커 제작기', use: '길거리 전단 꼴 스티커를 글자·색·낡은 정도를 바꿔 투명 PNG로' },
  { id: 'doc', icon: '🧾', label: '서류 제작기', use: '게임에 나올 영수증, 카드전표, 주문서, 복약안내표를 채워서 투명 PNG로' },
  { id: 'trim', icon: '✂', label: '영상 자르기', use: '영상 앞뒤 자르기, 화면 일부만 남기기(크롭), 크기 바꾸기' },
  { id: 'icons', icon: '🪟', label: '아이콘', use: '작업표시줄 아이콘과 실행 파일 아이콘' },
];
const KEY = 'pygaki-image-tool';
const first = (): Tool => {
  try {
    const v = localStorage.getItem(KEY) as Tool | null;
    return TOOLS.some((t) => t.id === v) ? v! : 'mask';
  } catch {
    return 'mask';
  }
};

export function ImageToolsView() {
  const [tool, setTool] = useState<Tool>(first);
  const choose = (t: Tool) => {
    setTool(t);
    try {
      localStorage.setItem(KEY, t);
    } catch {
      // 기억 못 해도 됨
    }
  };
  return (
    <div className="sp-view itl">
      <nav className="sp-nav itl-nav" aria-label="이미지 편집 도구">
        {TOOLS.map((t) => (
          <button key={t.id} className={'sp-nav-item itl-item' + (t.id === tool ? ' on' : '')} title={t.use} onClick={() => choose(t.id)}>
            <span className="fdv-icon">{t.icon}</span>
            <span className="fdv-title">{t.label}</span>
          </button>
        ))}
      </nav>
      <div className="itl-main">
        {tool === 'mask' && <MaskPane />}
        {tool === 'webm' && <WebmMaker />}
        {tool === 'pixel' && <PixelMaker />}
        {tool === 'pattern' && <PatternMaker />}
        {tool === 'sticker' && <StickerMaker />}
        {tool === 'doc' && <DocMaker />}
        {tool === 'trim' && <TrimPane />}
        {tool === 'icons' && <IconsPane />}
      </div>
    </div>
  );
}
