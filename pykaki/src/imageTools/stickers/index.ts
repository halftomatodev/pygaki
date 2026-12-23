// 이 폴더의 스티커 파일을 모두 모은다 (파일 이름 차례). 더하고 빼는 법은 README.md
import type { Sticker } from '../stickerKit';

const files = import.meta.glob<{ default: Sticker }>('./[0-9]*.ts', { eager: true });
export const STICKERS: Sticker[] = Object.keys(files).sort().map((k) => files[k].default);
export const CATS = [...new Set(STICKERS.map((s) => s.cat))];
export const byId = (id: string) => STICKERS.find((s) => s.id === id);
