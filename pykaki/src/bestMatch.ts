// 고르기 창의 찾기: 걸러진 목록에서 먼저 골라 둘 것. 이름이 똑같은 것 > 이름이 그 말로 시작 > 이름에 들어 있음 > 설명만 맞는 것(첫 줄)
export function bestMatch<T>(items: T[], q: string, namesOf: (it: T) => string[]): T | undefined {
  const w = q.trim().toLowerCase();
  const has = (test: (n: string) => boolean) => items.find((it) => namesOf(it).some((n) => test(n.toLowerCase())));
  return has((n) => n === w) ?? has((n) => n.startsWith(w)) ?? has((n) => n.includes(w)) ?? items[0];
}
