import {useEffect,useRef,useState} from 'react';
import type {WorkBook} from 'xlsx';
import type {Fields} from './data';
import {parseImportRows} from './import';
import type {ImportRow} from './import';

export function ImportDialog({terms,onClose,onImport}:{terms:string[];onClose:()=>void;onImport:(fields:Fields[])=>Promise<void>}){
  const [book,setBook]=useState<WorkBook|null>(null);
  const [sheet,setSheet]=useState('');
  const [rows,setRows]=useState<ImportRow[]>([]);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [fileName,setFileName]=useState('');
  const dialog=useRef<HTMLElement>(null);
  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null;
    dialog.current?.focus();
    return ()=>previous?.focus();
  },[]);
  async function preview(workbook:WorkBook,name:string){
    const {utils}=await import('xlsx');
    setRows(parseImportRows(utils.sheet_to_json<unknown[]>(workbook.Sheets[name],{header:1,defval:'',raw:false,blankrows:true}),terms));
  }
  async function load(file:File|undefined){
    if(!file)return;
    setError('');setRows([]);setBook(null);setSheet('');setFileName(file.name);setBusy(true);
    try{
      if(!/\.(xlsx|xls|csv)$/i.test(file.name))throw new Error('Hãy chọn file .xlsx, .xls hoặc .csv.');
      if(file.size>10*1024*1024)throw new Error('File quá lớn. Giới hạn 10 MB.');
      const {read}=await import('xlsx');
      const workbook=read(await file.arrayBuffer(),{type:'array',sheetRows:1022});
      if(!workbook.SheetNames.length)throw new Error('Không tìm thấy sheet trong file.');
      setBook(workbook);setSheet(workbook.SheetNames[0]);
      await preview(workbook,workbook.SheetNames[0]);
    }catch(e){setError((e as Error).message||'Không đọc được file. Hãy thử lưu lại dưới dạng .xlsx.');}
    finally{setBusy(false);}
  }
  const valid=rows.filter(row=>!row.issue);
  return <div className="overlay" onClick={e=>{if(e.target===e.currentTarget&&!busy)onClose();}}>
    <section ref={dialog} tabIndex={-1} className="dialog import-dialog" role="dialog" aria-modal="true" aria-labelledby="import-title" onKeyDown={e=>{
      if(e.key==='Escape'&&!busy)onClose();
      if(e.key==='Tab'){
        const controls=Array.from(dialog.current!.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]'));
        const first=controls[0],last=controls.at(-1);
        if(e.shiftKey&&(document.activeElement===first||document.activeElement===dialog.current)){e.preventDefault();last?.focus();}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
      }
    }}>
      <div className="card-title"><h2 id="import-title">Import từ Excel</h2><button className="quiet" disabled={busy} aria-label="Đóng import" onClick={onClose}>✕</button></div>
      <p className="muted import-help">Cần cột <strong>Từ vựng</strong> và <strong>Nghĩa</strong>. Cách đọc, Ví dụ và Bản dịch có thể để trống. Ô Ví dụ có thể chứa “Câu: …” và “Dịch: …” như bảng của bạn.</p>
      <label className="file-picker">Chọn file Excel<input type="file" accept=".xlsx,.xls,.csv" disabled={busy} onChange={e=>{void load(e.target.files?.[0]);e.target.value='';}}/></label>
      <p className="muted import-help">Tối đa 1.000 dòng/lần, 10 MB. Từ trùng được bỏ qua, không ghi đè dữ liệu cũ.</p>
      {book&&<label className="sheet-picker">Sheet<select disabled={busy} value={sheet} onChange={async e=>{
        const name=e.target.value;setSheet(name);setError('');setRows([]);setBusy(true);
        try{await preview(book,name);}catch(e){setError((e as Error).message);}finally{setBusy(false);}
      }}>{book.SheetNames.map(name=><option key={name}>{name}</option>)}</select></label>}
      {rows.length>0&&<>
        <p role="status" className="import-help"><strong>{valid.length} từ sẵn sàng nhập</strong> · {rows.length-valid.length} dòng bỏ qua · {fileName}</p>
        <div className="import-preview" tabIndex={0} aria-label="Xem trước dữ liệu Excel"><table><thead><tr><th>Dòng</th><th>Từ vựng / Cách đọc</th><th>Nghĩa</th><th>Ví dụ / Bản dịch</th><th>Trạng thái</th></tr></thead><tbody>{rows.map(({row,fields,issue})=><tr key={row}><td>{row}</td><td><strong lang="ja">{fields.term}</strong><div className="muted">{fields.reading||'—'}</div></td><td>{fields.meaning}</td><td><div lang="ja">{fields.example}</div><div className="muted">{fields.translation}</div></td><td className={issue?'error':''}>{issue||'Sẵn sàng'}</td></tr>)}</tbody></table></div>
      </>}
      {error&&<p className="error" role="alert">{error}</p>}
      <div className="import-actions"><button className="secondary" disabled={busy} onClick={onClose}>Hủy</button><button className="primary" disabled={busy||!valid.length} onClick={async()=>{
        setBusy(true);setError('');try{await onImport(valid.map(row=>row.fields));onClose();}catch(e){setError((e as Error).message);}finally{setBusy(false);}
      }}>{busy?'Đang xử lý…':`Nhập ${valid.length} từ`}</button></div>
    </section>
  </div>;
}
