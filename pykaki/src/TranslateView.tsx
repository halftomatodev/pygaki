// [번역] 화면 (데스크톱 앱만, 2026-12-16 사용자): 게임을 여러 언어로 낼 때 쓰는 것을 한 곳에.
// 왼쪽: [다국어 설정] + 언어 목록(원본, 번역 언어마다 남은 글 수) + 언어 더하기.
// 가운데: 다국어 설정 카드(켜기, 스플래시 맨 앞 언어 고르기, 원본 이름·글꼴) 또는 고른 언어 카드
//   (이름·글꼴, [번역 파일 만들기 / 새 글 더하기], 번역 현황 막대, 아직 번역 안 한 글 목록).
// 설정은 game/ui_kit/language_config.rpy 하나에 (translateLib.ts, LINK.md "번역(다국어) 설정"),
// 번역 글은 렌파이 방식 그대로 game/tl/<코드>. 번역 파일은 렌파이 SDK의 translate 명령으로 만든다(main.cjs).
import { useEffect, useMemo, useState } from 'react';
import { desktop, isDesktop } from './desktop';
import { useGameFolder } from './gameFolder';
import { useLive } from './showpyLive';
import { gameFonts } from './fontsLib';
import {
  okCode, PRESETS, readLangCfg, saveLangCfg, tlFolders, tlStats,
  type Lang, type LangCfg, type TlStats,
} from './translateLib';

const SETUP = '\u0000setup';
const fileName = (p: string) => p.split('/').pop() ?? p;

function Bar({ done, all, label }: { done: number; all: number; label: string }) {
  const pct = all ? Math.round((done / all) * 100) : 0;
  return (
    <div className="tlv-bar" title={`${label}: ${all}개 중 ${done}개 번역함`}>
      <span className="tlv-bar-label">{label}</span>
      <span className="tlv-bar-track" aria-hidden>
        <span className="tlv-bar-fill" style={{ width: pct + '%' }} />
      </span>
      <span className="tlv-bar-num">{all ? `${done} / ${all}` : '없음'}</span>
    </div>
  );
}

function FontPick({ value, onChange, none }: { value: string | null; onChange: (v: string | null) => void; none: string }) {
  const media = useGameFolder((s) => s.media);
  const fonts = useMemo(() => gameFonts(), [media]);
  return (
    <select value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} aria-label="글꼴">
      <option value="">{none}</option>
      {value && !fonts.includes(value) && <option value={value}>{fileName(value)} (없는 파일)</option>}
      {fonts.map((f) => (
        <option key={f} value={f}>
          {fileName(f)}
        </option>
      ))}
    </select>
  );
}

export function TranslateView() {
  const folderName = useGameFolder((s) => s.name);
  const [cfg, setCfg] = useState<LangCfg | null>(null);
  const [engine, setEngine] = useState(true);
  const [folders, setFolders] = useState<string[]>([]);
  const [stats, setStats] = useState<Record<string, TlStats | null>>({});
  const [pick, setPick] = useState<string>(SETUP);
  const [busy, setBusy] = useState<string | null>(null);
  const [log, setLog] = useState<{ code: string; ok: boolean; text: string } | null>(null);
  const [empty, setEmpty] = useState(false);
  const [adding, setAdding] = useState('');
  const [custom, setCustom] = useState({ code: '', name: '' });
  const [q, setQ] = useState('');
  const [seq, setSeq] = useState(0);

  useEffect(() => {
    if (!isDesktop) return;
    void readLangCfg().then((r) => (setCfg(r.cfg), setEngine(r.engine)));
    void tlFolders().then(setFolders);
  }, [folderName, seq]);

  // 언어마다 번역 현황 (설정에 있는 언어 + tl 폴더에만 있는 언어)
  const codes = useMemo(() => [...new Set([...(cfg?.languages.map((l) => l.code) ?? []), ...folders])], [cfg, folders]);
  useEffect(() => {
    let stop = false;
    void (async () => {
      const out: Record<string, TlStats | null> = {};
      for (const c of codes) out[c] = await tlStats(c).catch(() => null);
      if (!stop) setStats(out);
    })();
    return () => void (stop = true);
  }, [codes.join(','), seq]);

  if (!isDesktop)
    return (
      <div className="sp-view dub dub-empty">
        <p className="tip">번역은 pygaki 앱에서 렌파이 프로젝트를 열었을 때 써요.</p>
      </div>
    );
  if (!cfg) return <div className="sp-view dub dub-empty"><p className="tip">읽는 중…</p></div>;

  const save = (next: LangCfg) => {
    setCfg(next);
    void saveLangCfg(next).then((ok) => !ok && alert('language_config.rpy를 쓰지 못했어요.'));
  };
  const setLang = (code: string, patch: Partial<Lang>) => save({ ...cfg, languages: cfg.languages.map((l) => (l.code === code ? { ...l, ...patch } : l)) });
  const lang = cfg.languages.find((l) => l.code === pick) ?? null;
  const loose = folders.filter((f) => !cfg.languages.some((l) => l.code === f)); // tl 폴더만 있고 설정에 없는 언어

  const addLang = (l: Lang) => {
    if (!okCode(l.code)) return alert('언어 코드는 영문, 숫자, _만 써요. (숫자로 시작하지 않게)');
    if (cfg.languages.some((x) => x.code === l.code)) return setPick(l.code);
    save({ ...cfg, languages: [...cfg.languages, { ...l, name: l.name || l.code }] });
    setPick(l.code);
    setAdding('');
    setCustom({ code: '', name: '' });
  };
  const removeLang = (code: string) => {
    if (!confirm(`'${code}'를 언어 목록에서 뺄까요? game/tl/${code} 폴더의 번역 파일은 지우지 않고 그대로 둬요.`)) return;
    save({ ...cfg, languages: cfg.languages.filter((l) => l.code !== code) });
    setPick(SETUP);
  };

  const generate = async (code: string) => {
    if (!desktop?.translate) return alert('이 앱 판에서는 번역 파일을 만들 수 없어요.');
    setBusy(code);
    setLog(null);
    try {
      const r = await desktop.translate(code, empty);
      const msg =
        r.code === 'done' ? `game/tl/${code}에 번역 파일을 만들었어요. 이미 번역한 글은 그대로 두고 새 글만 더했어요.`
        : r.code === 'no-sdk' ? '렌파이 SDK를 찾지 못했어요. pygaki 묶음 안에서 앱을 켜 주세요.'
        : r.code === 'busy' ? '다른 번역 파일을 만드는 중이에요. 끝난 뒤 다시 눌러 주세요.'
        : '번역 파일을 만들지 못했어요. 게임에 오류가 있으면 렌파이가 멈춰요. 아래 기록을 확인해 주세요.';
      setLog({ code, ok: r.ok, text: msg + (r.ok || !r.log ? '' : '\n\n' + r.log) });
    } finally {
      setBusy(null);
      setSeq((n) => n + 1);
    }
  };

  const goSplash = () => useLive.setState({ view: 'showpy', want: { tab: 'splash', field: null, n: Date.now() } });

  const navItem = (k: string, title: React.ReactNode, count?: React.ReactNode, tip?: string) => (
    <button key={k} className={'sp-nav-item dub-nav' + (pick === k ? ' on' : '')} onClick={() => setPick(k)} title={tip}>
      <span className="fdv-title">{title}</span>
      {count !== undefined && <span className="dub-count">{count}</span>}
    </button>
  );
  const leftOf = (code: string) => {
    const s = stats[code];
    if (s === undefined) return '…';
    if (s === null) return '파일 없음';
    const all = s.sayAll + s.strAll;
    const left = s.sayLeft + s.strLeft;
    return left ? `${all - left}/${all}` : '✓';
  };

  const st = lang ? stats[lang.code] : undefined;
  const leftList = st ? st.left.filter((x) => !q || x.src.includes(q) || x.where.includes(q)) : [];

  return (
    <div className="sp-view dub tlv">
      <nav className="sp-nav dub-side" aria-label="번역 고르기">
        {navItem(SETUP, '⚙ 다국어 설정', cfg.enabled ? '켬' : '끔')}
        <h4 className="dub-head">언어</h4>
        <div className="sp-nav-item dub-nav tlv-src" title="대본을 쓴 언어예요. 번역 파일이 없어요">
          <span className="fdv-title">{cfg.sourceName || '원본'}</span>
          <span className="dub-count">원본</span>
        </div>
        {cfg.languages.map((l) => navItem(l.code, l.name || l.code, leftOf(l.code), `${l.code} · 번역한 글 / 전체 (렌파이 기본 글 빼고)`))}
        <select className="tlv-add" value={adding} onChange={(e) => {
          const v = e.target.value;
          if (v === '\u0000custom') setAdding(v);
          else if (v) addLang(PRESETS.find((p) => p.code === v) ?? { code: v, name: v, font: null });
        }} aria-label="언어 더하기">
          <option value="">+ 언어 더하기…</option>
          {loose.map((c) => (
            <option key={c} value={c}>{`${c} (game/tl에 있음)`}</option>
          ))}
          {PRESETS.filter((p) => !cfg.languages.some((l) => l.code === p.code) && !loose.includes(p.code)).map((p) => (
            <option key={p.code} value={p.code}>{`${p.name} (${p.code})`}</option>
          ))}
          <option value={'\u0000custom'}>직접 적기…</option>
        </select>
        {adding === '\u0000custom' && (
          <div className="tlv-custom">
            <input placeholder="코드 (예: korean)" value={custom.code} onChange={(e) => setCustom({ ...custom, code: e.target.value.trim() })} aria-label="언어 코드" />
            <input placeholder="이름 (예: 한국어)" value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} aria-label="언어 이름" />
            <div className="tlv-row">
              <button className="primary" disabled={!custom.code} onClick={() => addLang({ code: custom.code, name: custom.name.trim(), font: null })}>더하기</button>
              <button onClick={() => setAdding('')}>취소</button>
            </div>
          </div>
        )}
        <h4 className="dub-head">tl 폴더</h4>
        <button className="sp-nav-item dub-nav" onClick={() => void desktop?.openFolder('game/tl', true)} title="game/tl 폴더를 탐색기로 열어요 (없으면 만들어요)">
          <span className="fdv-title">📂 폴더 열기</span>
        </button>
      </nav>

      <div className="dub-main tlv-main">
        {!engine && (
          <p className="tlv-alert">
            이 게임의 pygaki 플러그인이 예전 판이라 다국어 설정(언어 고르기, 언어마다 글꼴)이 게임에 안 먹어요. 렌파이 런처의 pygaki 버튼에서 플러그인을 새 판으로 바꿔 주세요. 번역 파일 만들기는 그대로 돼요.
          </p>
        )}

        {pick === SETUP || !lang ? (
          <div className="tlv-body">
            <section className="tlv-card">
              <h3>다국어 대응</h3>
              <p className="tip">게임을 여러 언어로 낼 때 켜요. 켜면 플레이어가 언어를 고를 수 있고, 언어마다 다른 글꼴을 쓸 수 있어요.</p>
              <div className="tlv-row">
                <button className={'ip-toggle' + (cfg.enabled ? ' on' : '')} aria-pressed={cfg.enabled} onClick={() => save({ ...cfg, enabled: true })}>켬</button>
                <button className={'ip-toggle' + (!cfg.enabled ? ' on' : '')} aria-pressed={!cfg.enabled} onClick={() => save({ ...cfg, enabled: false })}>끔</button>
              </div>
              {cfg.enabled && !cfg.languages.length && <p className="tlv-alert">왼쪽 [+ 언어 더하기]로 번역할 언어를 하나 이상 더해 주세요. 그 전에는 언어를 고를 수 없어요.</p>}
            </section>

            <section className={'tlv-card' + (cfg.enabled ? '' : ' off')}>
              <h3>스플래시 맨 앞에 언어 고르기</h3>
              <p className="tip">게임을 처음 켤 때 로고보다 먼저 언어 고르기 화면이 나와요. 한 번 고르면 다음부터는 안 나오고, 고른 언어로 계속 켜져요.</p>
              <div className="tlv-row">
                <button className={'ip-toggle' + (cfg.splashSelect ? ' on' : '')} aria-pressed={cfg.splashSelect} disabled={!cfg.enabled} onClick={() => save({ ...cfg, splashSelect: true })}>넣기</button>
                <button className={'ip-toggle' + (!cfg.splashSelect ? ' on' : '')} aria-pressed={!cfg.splashSelect} disabled={!cfg.enabled} onClick={() => save({ ...cfg, splashSelect: false })}>안 넣기</button>
                <span className="grow" />
                <button disabled={!cfg.enabled || !cfg.splashSelect} onClick={goSplash} title="[GUI 편집]의 스플래시 칸으로 가요. 게임이 켜져 있으면 언어 고르기 페이지의 글·자리·크기를 고칠 수 있어요">
                  GUI 편집에서 꾸미기
                </button>
              </div>
              <p className="tip">단추에는 언어마다 아래에 적은 이름이 그 언어의 글꼴로 나와요. 제목(처음은 "Language")과 자리, 크기는 GUI 편집 스플래시 칸에서 다른 페이지처럼 고쳐요.</p>
            </section>

            <section className="tlv-card">
              <h3>원본 언어</h3>
              <p className="tip">대본을 쓴 언어예요. 언어 고르기 단추에 나오는 이름과, 이 언어일 때 쓸 글꼴을 정해요.</p>
              <label className="tlv-field">
                <span>이름</span>
                <input value={cfg.sourceName} onChange={(e) => setCfg({ ...cfg, sourceName: e.target.value })} onBlur={() => save(cfg)} aria-label="원본 언어 이름" />
              </label>
              <label className="tlv-field">
                <span>글꼴</span>
                <FontPick value={cfg.sourceFont} onChange={(v) => save({ ...cfg, sourceFont: v })} none="gui.rpy 그대로" />
              </label>
            </section>

            <section className="tlv-card">
              <h3>번역하는 차례</h3>
              <ol className="tlv-steps">
                <li>왼쪽 [+ 언어 더하기]로 언어를 더해요.</li>
                <li>그 언어를 골라 [번역 파일 만들기]를 눌러요. game/tl/언어 폴더에 대사와 메뉴 글이 원문 그대로 적힌 파일이 생겨요.</li>
                <li>그 파일의 원문 아래 줄을 번역한 글로 바꿔요 (번역가에게 tl 폴더를 넘겨도 돼요).</li>
                <li>대본을 고친 뒤에는 다시 [번역 파일 만들기]를 누르면, 이미 번역한 글은 두고 새 글만 더해져요.</li>
              </ol>
            </section>
          </div>
        ) : (
          <div className="tlv-body">
            <section className="tlv-card">
              <div className="tlv-row">
                <h3 className="grow">{lang.name || lang.code}</h3>
                <code className="tip">game/tl/{lang.code}</code>
              </div>
              <label className="tlv-field">
                <span>이름</span>
                <input value={lang.name} onChange={(e) => setCfg({ ...cfg, languages: cfg.languages.map((l) => (l.code === lang.code ? { ...l, name: e.target.value } : l)) })} onBlur={() => save(cfg)} aria-label="언어 이름" />
              </label>
              <p className="tip">언어 고르기 단추에 나오는 이름이에요. 그 언어로 적어요 (예: English, 日本語).</p>
              <label className="tlv-field">
                <span>글꼴</span>
                <FontPick value={lang.font} onChange={(v) => setLang(lang.code, { font: v })} none="원본과 같음" />
              </label>
              <p className="tip">이 언어일 때 대사, 이름, 메뉴 글꼴을 이 글꼴로 바꿔요. 원본 글꼴에 없는 글자(예: 중국어 한자)를 쓰는 언어는 꼭 골라 주세요. 글꼴은 [글꼴] 탭에서 넣어요.</p>
            </section>

            <section className="tlv-card">
              <h3>번역 파일</h3>
              {st === undefined ? (
                <p className="tip">세는 중…</p>
              ) : st === null ? (
                <p className="tip">{`아직 번역 파일이 없어요. [번역 파일 만들기]를 누르면 game/tl/${lang.code}에 생겨요.`}</p>
              ) : (
                <div className="tlv-bars">
                  <Bar label="대사" done={st.sayAll - st.sayLeft} all={st.sayAll} />
                  <Bar label="메뉴·화면 글" done={st.strAll - st.strLeft} all={st.strAll} />
                  <Bar label="렌파이 기본 글" done={st.engAll - st.engLeft} all={st.engAll} />
                </div>
              )}
              <div className="tlv-row">
                <button className="primary" disabled={!!busy} onClick={() => void generate(lang.code)} title="렌파이 SDK로 번역 파일을 만들어요. 이미 번역한 글은 그대로 두고 새로 생긴 글만 더해요">
                  {busy === lang.code ? '만드는 중…' : st ? '새 글 더하기' : '번역 파일 만들기'}
                </button>
                <label className="tlv-check" title="새로 더하는 글의 번역 칸을 원문 대신 빈칸으로 둬요">
                  <input type="checkbox" checked={empty} onChange={(e) => setEmpty(e.target.checked)} /> 번역 칸 비워 두기
                </label>
                <span className="grow" />
                <button disabled={!st} onClick={() => void desktop?.openFolder('game/tl/' + lang.code)}>📂 폴더 열기</button>
                <button onClick={() => setSeq((n) => n + 1)} title="번역 파일을 다시 세요">↻</button>
              </div>
              {log && log.code === lang.code && <pre className={'tlv-log' + (log.ok ? '' : ' bad')}>{log.text}</pre>}
              <p className="tip">{`렌파이 기본 글은 저장·불러오기 화면이나 설정 화면에 렌파이가 넣은 글(game/tl/${lang.code}/common.rpy)과 개발 모드에서만 보이는 pygaki editor 글이에요. 아래 목록에는 안 나와요.`}</p>
            </section>

            {st && (
              <section className="tlv-card tlv-left">
                <div className="tlv-row">
                  <h3 className="grow">{st.left.length ? `아직 번역 안 한 글 (${st.left.length})` : '아직 번역 안 한 글'}</h3>
                  {st.left.length > 0 && <input className="dub-search" value={q} placeholder="찾기 (원문, 자리)" onChange={(e) => setQ(e.target.value)} aria-label="찾기" />}
                </div>
                {!st.left.length ? (
                  <p className="tip">모두 번역했어요. (렌파이 기본 글 빼고)</p>
                ) : (
                  <div className="tlv-table" role="list">
                    {leftList.slice(0, 300).map((x) => (
                      <div key={x.file + ':' + x.line} className="tlv-item" role="listitem" onDoubleClick={() => void desktop?.showFile?.(`game/tl/${lang.code}/${x.file}`)} title="두 번 누르면 이 번역 파일을 탐색기에서 보여요">
                        <span className={'tlv-kind ' + x.kind}>{x.kind === 'say' ? '대사' : '글'}</span>
                        <span className="tlv-src">{x.src || <em className="tip">(빈 글)</em>}</span>
                        <code className="tlv-where">{x.where || `${x.file}:${x.line}`}</code>
                      </div>
                    ))}
                    {leftList.length > 300 && <p className="tip">{`… ${leftList.length - 300}개 더 있어요.`}</p>}
                  </div>
                )}
              </section>
            )}

            <section className="tlv-card">
              <div className="tlv-row">
                <span className="tip grow">{`이 언어를 목록에서 빼도 game/tl/${lang.code}의 번역 파일은 남아요.`}</span>
                <button onClick={() => removeLang(lang.code)}>언어 빼기</button>
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
