// 서류 제작기 [약 세트와 템플릿]: 세트나 약을 골라 복약안내표에 넣고, 템플릿의 약 그림·내용·주의 아이콘을 고침.
// 자료와 저장 꼴은 drugStore.ts, 처음부터 있는 것은 drugList.ts. 약의 칸은 서류의 약과 같은 것(docFields.tsx DrugForm)
import { useContext, useState, type ReactNode } from 'react';
import { drug, type DrugSet, type Rec } from './drugList';
import { CautionForm, Doses, DrugForm, Field, Icon, Moves, PillPic, move, type Put } from './docFields';
import { ShelfCtx, allDrugs, allSets, cautionDiffers, cautionOf, drop, isBase, newId, putCaution, putDrug, putSet, sameDrug, saveSet, takeDrugs, withCautions, type Book } from './drugStore';
import { PropDoc } from './propDoc';

type Tab = keyof Book;
const TABS: [Tab, string][] = [['sets', '세트'], ['drugs', '약'], ['cautions', '주의 아이콘']];

export function DrugShelf({ o, put }: { o: Rec; put: Put }) {
  const { book, change, locked } = useContext(ShelfCtx);
  const [tab, setTab] = useState<Tab>('sets');
  const [editing, setEditing] = useState('');
  const [msg, setMsg] = useState('');
  const drugs = allDrugs(book), sets = allSets(book);
  const go = (t: Tab, id = '') => {
    setTab(t);
    setEditing(id);
    setMsg('');
  };
  /** 서류에 넣기 (다른 서류처럼 [되돌리기]로 돌아감) */
  const insert = (ps: Rec[], swap: boolean) => put({ drugs: swap ? ps : [...o.drugs, ...ps], customs: withCautions(o.customs, ps, book.cautions) });

  const set = tab === 'sets' ? sets.find((s) => s.id === editing) : undefined;
  const tpl = tab === 'drugs' ? drugs.find((t) => t.id === editing) : undefined;
  const cau = tab === 'cautions' && editing ? cautionOf(editing, book.cautions) : undefined;
  const own = book[tab].some((x) => x.id === editing);
  const name = set ? set.name : tpl ? tpl.p.name : cau?.name;

  const remove = () => {
    const base = isBase(tab, editing);
    if (!confirm(base ? '고친 것을 버리고 처음 모양으로 되돌릴까요?' : '이 템플릿을 지울까요? 이미 만든 서류는 그대로예요.')) return;
    change((b) => drop(b, tab, editing));
    if (!base) setEditing('');
  };
  const back = (
    <div className="doc-hd">
      <button className="doc-back" onClick={() => setEditing('')}>← 목록</button>
      {own && <button className="doc-back" disabled={locked} onClick={remove}>{isBase(tab, editing) ? '처음 모양으로' : '템플릿 지우기'}</button>}
    </div>
  );

  return (
    <>
      <div className="ptm-chips" role="radiogroup" aria-label="템플릿 종류">
        {TABS.map(([k, l]) => <button key={k} role="radio" aria-checked={tab === k} className={tab === k ? 'on' : ''} onClick={() => go(k)}>{l}</button>)}
      </div>
      {msg && <span className="mask-dim" role="status">{msg}</span>}

      {tab === 'sets' && !set && (
        <>
          <div className="doc-sets">
          {sets.map((s) => {
            const ps = takeDrugs(book, s.items);
            return (
              <div key={s.id} className="doc-item doc-set">
                <div className="doc-hd">
                  <b data-no-tr={book.sets.some((x) => x.id === s.id) ? '' : undefined}>{s.name || '-'}</b>
                  <button className="doc-back" title="이름과 들어 있는 약 바꾸기" disabled={locked} onClick={() => go('sets', s.id)}>✎ 고치기</button>
                </div>
                <div className="doc-pills" data-no-tr>{ps.map((p, i) => <span key={i} title={p.name}><PillPic p={p} /></span>)}</div>
                <div className="wm-btns">
                  <button disabled={!ps.length} title="지금 서류의 약을 빼고 이 세트로 채워요" onClick={() => insert(ps, true)}>이 세트로 바꾸기</button>
                  <button disabled={!ps.length} title="지금 서류의 약 뒤에 이어서 넣어요" onClick={() => insert(ps, false)}>＋ 뒤에 넣기</button>
                </div>
              </div>
            );
          })}
          </div>
          <div className="wm-btns">
            <button
              disabled={locked || !o.drugs.length}
              onClick={() => {
                const r = saveSet(book, '새 세트', o.drugs, o.customs);
                change(() => r.book);
                go('sets', r.set.id);
                if (r.made) setMsg(`템플릿에 없던 약 ${r.made}개도 같이 담았어요`);
              }}
            >지금 서류의 약들을 세트로 담기</button>
          </div>
        </>
      )}
      {set && <SetForm key={set.id} s={set} book={book} onEdit={(s) => change((b) => putSet(b, s))} onDrug={(id) => go('drugs', id)}>{back}</SetForm>}

      {tab === 'drugs' && !tpl && (
        <>
          <span className="mask-dim">약을 누르면 서류에 들어가요. ✎를 누르면 그림과 내용을 바꿔요.</span>
          <div className="doc-shelf" data-no-tr>
            {drugs.map((t) => (
              <div key={t.id} className="doc-tpl">
                <button className="doc-take" title={[t.p.name, t.p.cat].filter(Boolean).join(', ')} onClick={() => insert(takeDrugs(book, [{ id: t.id }]), false)}>
                  <PillPic p={t.p} />
                  <span>{t.p.name || '-'}</span>
                </button>
                <button className="doc-pen" title="고치기" aria-label={`${t.p.name} 고치기`} disabled={locked} onClick={() => go('drugs', t.id)}>✎</button>
              </div>
            ))}
          </div>
          <div className="wm-btns">
            <button
              disabled={locked}
              onClick={() => {
                const id = newId('t');
                change((b) => putDrug(b, id, drug()));
                go('drugs', id);
              }}
            >＋ 새 약 템플릿</button>
          </div>
        </>
      )}
      {tpl && (
        <div className="doc-item">
          {back}
          <div className="doc-drug"><PillPic p={tpl.p} /><b data-no-tr>{name || '-'}</b></div>
          {o.drugs.some((p: Rec) => p.tpl === tpl.id && !sameDrug(p, tpl.p)) && (
            <div className="wm-btns">
              <button
                onClick={() => put({
                  drugs: o.drugs.map((p: Rec) => (p.tpl === tpl.id ? { ...tpl.p, qty: p.qty, times: p.times, days: p.days, tpl: tpl.id } : p)),
                  customs: withCautions(o.customs, [tpl.p], book.cautions),
                })}
              >지금 서류의 이 약도 바꾸기</button>
            </div>
          )}
          <DrugForm
            key={tpl.id}
            shelf
            o={{ layout: o.layout, customs: book.cautions, drugs: [tpl.p] }}
            p={tpl.p}
            set={(v) => change((b) => putDrug(b, tpl.id, { ...allDrugs(b).find((t) => t.id === tpl.id)!.p, ...v }))}
            put={(v) => change((b) => ({ ...(v.drugs ? putDrug(b, tpl.id, v.drugs[0]) : b), cautions: v.customs ?? b.cautions }))}
          />
        </div>
      )}

      {tab === 'cautions' && !cau && (
        <>
          <span className="mask-dim">누르면 이름과 아이콘을 바꿔요. 앞으로 넣는 약에 바뀐 모양으로 나와요.</span>
          <div className="ptm-chips doc-more">
            {[...Object.keys(PropDoc.CAUTIONS), ...book.cautions.filter((c) => !isBase('cautions', c.id)).map((c) => c.id)].map((id) => {
              const q = cautionOf(id, book.cautions);
              return <button key={id} disabled={locked} onClick={() => go('cautions', id)}><Icon q={q} /><span>{q.name || '이름 없음'}</span></button>;
            })}
            <button
              className="doc-new"
              disabled={locked}
              onClick={() => {
                const id = newId('c');
                change((b) => putCaution(b, { ...cautionOf('주의', []), id, name: '새 주의사항' }));
                go('cautions', id);
              }}
            >＋ 새로 만들기</button>
          </div>
        </>
      )}
      {cau && (
        <>
          {back}
          <CautionForm m={cau} put={(v) => change((b) => putCaution(b, { ...cautionOf(editing, b.cautions), ...v }))}>
            {cautionDiffers(o, editing, book) && <button onClick={() => put({ customs: [...o.customs.filter((c: Rec) => c.id !== editing), cau] })}>지금 서류의 아이콘도 바꾸기</button>}
          </CautionForm>
        </>
      )}
    </>
  );
}

function SetForm({ s, book, onEdit, onDrug, children }: { s: DrugSet; book: Book; onEdit: (s: DrugSet) => void; onDrug: (id: string) => void; children: ReactNode }) {
  const all = allDrugs(book);
  const items = s.items.filter((i) => all.some((t) => t.id === i.id));
  const save = (v: Partial<DrugSet>) => onEdit({ ...s, items, ...v });
  return (
    <div className="doc-item">
      {children}
      <Field f={{ k: 'name', l: '세트 이름' }} o={s} put={(v) => save(v)} />
      {items.map((it, i) => {
        const p = all.find((t) => t.id === it.id)!.p;
        return (
          <div key={i} className="doc-custom">
            <div className="doc-hd">
              <button className="doc-drug" title="이 약 템플릿 고치기" onClick={() => onDrug(it.id)}><PillPic p={p} /><b data-no-tr>{p.name || '-'}</b></button>
              <Moves i={i} n={items.length} onMove={(n) => save({ items: move(items, i, n) })} onDel={() => save({ items: items.filter((_, j) => j !== i) })} />
            </div>
            <Doses p={it} put={(v) => save({ items: items.map((x, j) => (j === i ? { ...x, ...v } : x)) })} />
          </div>
        );
      })}
      <span className="mask-dim">눌러서 더하기</span>
      <div className="ptm-chips" data-no-tr>
        {all.map((t) => <button key={t.id} onClick={() => save({ items: [...items, { id: t.id, qty: t.p.qty, times: t.p.times, days: t.p.days }] })}>{t.p.name || '-'}</button>)}
      </div>
    </div>
  );
}
