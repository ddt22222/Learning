import {useEffect,useState} from 'react';
import type {FormEvent} from 'react';
import {createRoot} from 'react-dom/client';
import type {Session} from '@supabase/supabase-js';
import {auth,api,initialRecovery,initialAuthError,persistRecovery} from './api';
import {AuthPanel} from './AuthPanel';
import {dueIds,empty,sample,shuffle} from './data';
import type {Attempt,Data,Fields,Word} from './data';
import './style.css';
import {ImportDialog} from './ImportDialog';

const storageKey='kotoba-c2-v1';
const labels:Record<keyof Fields,string>={term:'Từ tiếng Nhật',reading:'Cách đọc',meaning:'Nghĩa tiếng Việt',example:'Câu ví dụ tiếng Nhật',translation:'Bản dịch câu ví dụ'};
const keys=Object.keys(labels) as (keyof Fields)[];
type Run={words:Word[]; answers:Attempt[]; revealed:boolean};
function loadLocal():Data {
  try { const saved=localStorage.getItem(storageKey); return saved?JSON.parse(saved):sample; }
  catch { return sample; }
}
function App(){
  const [data,setData]=useState<Data>(()=>auth?{words:[],attempts:[]}:loadLocal());
  const [session,setSession]=useState<Session|null>(null);
  const [loading,setLoading]=useState(!!auth);
  const [loadError,setLoadError]=useState('');
  const [reload,setReload]=useState(0);
  const [recovery,setRecovery]=useState(initialRecovery);
  const [page,setPage]=useState<'words'|'review'>('words');
  const [query,setQuery]=useState('');
  const [onlyDue,setOnlyDue]=useState(false);
  const [form,setForm]=useState<Fields|null>(null);
  const [editing,setEditing]=useState<string|null>(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [importOpen,setImportOpen]=useState(false);
  const [size,setSize]=useState('10');
  const [pool,setPool]=useState<'all'|'due'>('all');
  const [run,setRun]=useState<Run|null>(null);
  const due=dueIds(data.attempts);
  const candidates=pool==='all'?data.words:data.words.filter(w=>due.has(w.id));
  const count=Number(size);
  const valid=Number.isSafeInteger(count)&&count>0&&count<=candidates.length;
  const current=run?.words[run.answers.length];
  const filtered=data.words.filter(w=>(!onlyDue||due.has(w.id))&&[w.term,w.reading,w.meaning].some(s=>s.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())));
  useEffect(()=>{
    if(!auth)return;
    const {data:{subscription}}=auth.auth.onAuthStateChange((event,next)=>{
      setSession(next);
      if(event==='PASSWORD_RECOVERY'){persistRecovery(true);setRecovery(true);setLoading(false);}
      if(!next){
        setLoading(false);setData({words:[],attempts:[]});setLoadError('');setForm(null);setRun(null);setImportOpen(false);
        if(event==='SIGNED_OUT'){persistRecovery(false);setRecovery(false);}
      }
    });
    return ()=>subscription.unsubscribe();
  },[]);
  const userId=session?.user.id;
  const token=session?.access_token;
  useEffect(()=>{
    if(recovery){setLoading(false);return;}
    if(!userId||!token)return;
    let active=true;
    setLoading(true);
    setLoadError('');
    api<Data>('/data',token).then(value=>{if(active)setData(value);}).catch(e=>{if(active)setLoadError(e.message);}).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[userId,token,reload,recovery]);
  function finishRecovery(){
    persistRecovery(false);setRecovery(false);
    window.history.replaceState(null,'',window.location.pathname+window.location.search);
    setNotice('Đã cập nhật mật khẩu. Lần sau bạn có thể đăng nhập bằng email và mật khẩu mới.');
  }
  function commit(next:Data){
    if(!auth)localStorage.setItem(storageKey,JSON.stringify(next));
    setData(next);
  }
  function open(word?:Word){
    setEditing(word?.id??null);
    setForm(word?{term:word.term,reading:word.reading,meaning:word.meaning,example:word.example,translation:word.translation}:{...empty});
    setError('');
  }
  async function importWords(fields:Fields[]){
    if(auth&&!token)throw new Error('Hãy đăng nhập lại trước khi nhập từ.');
    if(token){
      const result=await api<{words:Word[];imported:number;skipped:number}>('/words/import',token,{words:fields});
      commit({...data,words:result.words});
      setNotice(`Đã nhập ${result.imported} từ.${result.skipped?` Bỏ qua ${result.skipped} từ trùng.`:''}`);
    }else{
      const seen=new Set(data.words.map(word=>word.term));
      const added=fields.filter(word=>{if(seen.has(word.term))return false;seen.add(word.term);return true;}).map(word=>({...word,id:crypto.randomUUID()}));
      commit({...data,words:[...added,...data.words]});
      setNotice(`Đã nhập ${added.length} từ từ Excel.`);
    }
    setQuery('');setOnlyDue(false);
  }
  function navigate(next:'words'|'review'){
    setPage(next);setError('');
  }
  async function save(event:FormEvent){
    event.preventDefault();
    if(!form||busy)return;
    const fields=Object.fromEntries(keys.map(k=>[k,form[k].trim()])) as Fields;
    if(!fields.term||!fields.meaning){setError('Hãy nhập từ tiếng Nhật và nghĩa tiếng Việt.');return;}
    if(data.words.some(w=>w.id!==editing&&w.term===fields.term)){setError('Từ này đã có trong danh sách.');return;}
    setBusy(true);setError('');
    try{
      const word:Word=token?await api<Word>(editing?`/words/${editing}`:'/words',token,fields,editing?'PUT':'POST'):{id:editing||crypto.randomUUID(),...fields};
      commit({...data,words:editing?data.words.map(w=>w.id===editing?word:w):[word,...data.words]});
      setForm(null);setQuery('');setOnlyDue(false);setNotice(editing?'Đã cập nhật từ.':'Đã thêm từ mới.');
    }catch(e){setError((e as Error).message);}
    finally{setBusy(false);}
  }
  async function suggest(){
    if(!form?.term.trim()||busy)return;
    if(!token){setError('Gợi ý AI có trong chế độ kết nối máy chủ. Bạn vẫn có thể tự điền ở bản dùng thử.');return;}
    setBusy(true);setError('');
    try{const result=await api<Omit<Fields,'term'>>('/suggest',token,{term:form.term.trim()});
      setForm(old=>old?{
        ...old,
        reading:old.reading.trim()?old.reading:result.reading,
        meaning:old.meaning.trim()?old.meaning:result.meaning,
        example:old.example.trim()?old.example:result.example,
        translation:old.translation.trim()?old.translation:result.translation,
      }:old);
    }catch(e){setError((e as Error).message);}
    finally{setBusy(false);}
  }
  function start(words:Word[],amount=words.length){
    setError('');
    setRun({words:shuffle(words).slice(0,amount),answers:[],revealed:false});
  }
  async function rate(remembered:boolean){
    if(!run||!current||!run.revealed||busy)return;
    const attempt:Attempt={id:crypto.randomUUID(),wordId:current.id,remembered};
    setBusy(true);setError('');
    try{
      if(token)await api('/attempts',token,attempt);
      commit({...data,attempts:[...data.attempts,attempt]});
      setRun({...run,answers:[...run.answers,attempt],revealed:false});
    }catch(e){setError((e as Error).message);}
    finally{setBusy(false);}
  }
  return <>
    <header className="top"><div className="top-inner">
      <div className="brand"><span lang="ja">語</span><strong>Kotoba<small>NHẬT–VIỆT</small></strong></div>
      {(!auth||session&&!recovery)&&<nav aria-label="Điều hướng"><button className={page==='words'?'active':''} onClick={()=>navigate('words')}>Từ vựng</button><button className={page==='review'?'active':''} onClick={()=>navigate('review')}>Ôn tập</button></nav>}
      {auth&&session?<button className="quiet" onClick={async()=>{const result=await auth!.auth.signOut();if(result.error){setNotice('Không thể đăng xuất. Hãy thử lại.');return;}setData({words:[],attempts:[]});setRun(null);setForm(null);setPage('words');setNotice('');}}>Đăng xuất</button>:!auth&&<span className="local">Lưu trên thiết bị này</span>}
    </div></header>
    <main>
    {loading?<p role="status">Đang tải từ vựng…</p>:auth&&(!session||recovery)?
      <AuthPanel key={recovery?'recovery':'auth'} client={auth} recovery={recovery} hasSession={!!session} initialError={initialAuthError} onRecovered={finishRecovery} onCancelRecovery={()=>{persistRecovery(false);setRecovery(false);window.history.replaceState(null,'',window.location.pathname+window.location.search);}}/>
    :loadError?<section className="panel"><p className="error" role="alert">{loadError}</p><button className="secondary" onClick={()=>setReload(n=>n+1)}>Tải lại</button></section>
    :page==='words'?<>
      <div className="heading"><div><h1>Từ vựng</h1><p>{data.words.length} từ <span>·</span> {due.size} từ cần ôn lại</p></div><div className="heading-actions"><button className="secondary" onClick={()=>setImportOpen(true)}>↑ Import Excel</button><button className="primary" onClick={()=>open()}>＋ Thêm từ</button></div></div>
      <div className="filters"><label className="search"><span aria-hidden="true">⌕</span><input aria-label="Tìm từ" placeholder="Tìm từ, cách đọc hoặc nghĩa" value={query} onChange={e=>setQuery(e.target.value)}/></label><button className={onlyDue?'selected':'secondary'} aria-pressed={onlyDue} onClick={()=>setOnlyDue(!onlyDue)}>Cần ôn lại</button></div>
      {notice&&<p role="status" className="status">{notice}</p>}
      {filtered.length===0?<div className="panel empty">{data.words.length?'Không tìm thấy từ phù hợp.':'Danh sách đang trống. Hãy thêm từ đầu tiên.'}</div>:<>
        <div className="table-wrap"><table><thead><tr><th>Từ vựng</th><th>Cách đọc</th><th>Nghĩa tiếng Việt</th><th>Ví dụ</th><th scope="col"><span className="sr-only">Thao tác</span></th></tr></thead><tbody>{filtered.map(w=><tr key={w.id}><td><strong lang="ja">{w.term}</strong>{due.has(w.id)&&<small className="tag">Cần ôn lại</small>}</td><td lang="ja">{w.reading||'—'}</td><td>{w.meaning}</td><td><div lang="ja">{w.example||'—'}</div>{w.translation&&<div className="muted translation">{w.translation}</div>}</td><td><button className="quiet" aria-label={`Sửa ${w.term}`} onClick={()=>open(w)}>Sửa</button></td></tr>)}</tbody></table></div>
        <ul className="mobile-list">{filtered.map(w=><li key={w.id}><div className="card-title"><strong lang="ja">{w.term}</strong><button className="quiet" aria-label={`Sửa ${w.term}`} onClick={()=>open(w)}>Sửa</button></div><div className="card-pills">{w.reading&&<span lang="ja">{w.reading}</span>}<span>{w.meaning}</span></div>{due.has(w.id)&&<small className="tag">Cần ôn lại</small>}{(w.example||w.translation)&&<details><summary>Ví dụ</summary><div lang="ja">{w.example}</div><div className="muted">{w.translation}</div></details>}</li>)}</ul>
      </>}
    </>:<section className="review">
      <div className="heading"><div><h1>Ôn tập</h1>{!run&&<p>Chọn nhóm từ và số thẻ cho lượt ôn.</p>}</div>{run&&<button className="quiet" disabled={busy} onClick={()=>{setRun(null);setError('');}}>Về thiết lập</button>}</div>
      {!run?<div className="panel setup">
        <fieldset><legend>Nhóm từ</legend><div className="choices"><button className={pool==='all'?'selected':'secondary'} aria-pressed={pool==='all'} onClick={()=>setPool('all')}>Tất cả ({data.words.length})</button><button className={pool==='due'?'selected':'secondary'} aria-pressed={pool==='due'} onClick={()=>setPool('due')}>Cần ôn lại ({due.size})</button></div></fieldset>
        <fieldset><legend>Số lượng</legend><div className="choices">{[10,20,30].map(n=><button key={n} className={Number(size)===n?'selected':'secondary'} aria-pressed={Number(size)===n} onClick={()=>setSize(String(n))}>{n}</button>)}<input aria-label="Số từ muốn ôn" type="number" min="1" max={candidates.length} value={size} onChange={e=>setSize(e.target.value)}/></div></fieldset>
        <p className="muted">{candidates.length?valid?`Có ${candidates.length} từ trong nhóm.`:`Hãy chọn từ 1 đến ${candidates.length} từ.`:'Nhóm này chưa có từ.'}</p><button className="primary full" disabled={!valid} onClick={()=>start(candidates,count)}>Bắt đầu ôn</button>
      </div>:current?<div className="session">
        <div className="progress-label"><span>Thẻ {run.answers.length+1} / {run.words.length}</span><span>{run.answers.filter(a=>a.remembered).length} đã nhớ</span></div>
        <progress value={run.answers.length} max={run.words.length} aria-label="Tiến độ ôn tập"/>
        <button className="flash" onClick={()=>!busy&&setRun({...run,revealed:!run.revealed})} aria-label={run.revealed?'Ẩn đáp án':'Hiện đáp án'}>
          <strong lang="ja">{current.term}</strong>
          {run.revealed?<>{current.reading&&<span lang="ja" className="reading">{current.reading}</span>}<span className="meaning">{current.meaning}</span>{current.example&&<span lang="ja">{current.example}</span>}{current.translation&&<span className="muted">{current.translation}</span>}</>:<span className="muted">Chạm để hiện đáp án</span>}
        </button>
        {error&&<p role="alert" className="error">{error}</p>}
        {run.revealed&&<div className="review-actions"><button className="secondary" disabled={busy} onClick={()=>rate(false)}>Chưa nhớ</button><button className="primary" disabled={busy} onClick={()=>rate(true)}>Đã nhớ</button></div>}
      </div>:<div className="panel summary"><h2>Hoàn thành lượt ôn</h2><p><strong>{run.answers.filter(a=>a.remembered).length}</strong> đã nhớ · <strong>{run.answers.filter(a=>!a.remembered).length}</strong> chưa nhớ</p>
      {run.answers.some(a=>!a.remembered)&&<><ul>{run.words.filter(w=>run.answers.some(a=>a.wordId===w.id&&!a.remembered)).map(w=><li key={w.id}><span lang="ja">{w.term}</span> · {w.meaning}</li>)}</ul><button className="primary" onClick={()=>start(run.words.filter(w=>run.answers.some(a=>a.wordId===w.id&&!a.remembered)))}>Ôn lại từ sai</button></>}</div>}
    </section>}
    </main>
    {importOpen&&(!auth||session)&&<ImportDialog terms={data.words.map(word=>word.term)} onClose={()=>setImportOpen(false)} onImport={importWords}/>}
    {form&&<div className="overlay" onClick={e=>{if(e.target===e.currentTarget&&!busy)setForm(null);}}><section className="dialog" role="dialog" aria-modal="true" aria-labelledby="form-title"><div className="card-title"><h2 id="form-title">{editing?'Sửa từ vựng':'Thêm từ vựng'}</h2><button className="quiet" aria-label="Đóng" disabled={busy} onClick={()=>setForm(null)}>✕</button></div><form onSubmit={save}>
      {keys.map(k=><div key={k}><label>{labels[k]}{k==='term'||k==='meaning'?' *':''}{k==='example'||k==='translation'?<textarea disabled={busy} maxLength={2000} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})}/>:<input autoFocus={k==='term'} disabled={busy} required={k==='term'||k==='meaning'} maxLength={k==='meaning'?1000:200} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})}/>}</label>{k==='term'&&<button type="button" className="secondary ai" disabled={busy||!form.term.trim()} onClick={suggest}>✦ Gợi ý bằng AI</button>}</div>)}
      {error&&<p className="error" role="alert">{error}</p>}<button className="primary full" disabled={busy}>{busy?'Đang xử lý…':'Lưu từ'}</button>
    </form></section></div>}
  </>;
}
createRoot(document.getElementById('root')!).render(<App/>);
