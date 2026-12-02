import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseImportRows} from '../import.ts';
import * as XLSX from 'xlsx';

test('reads the pictured three-column Excel layout without a reading column',()=>{
  const input=[['Từ vựng','Nghĩa','Ví dụ'],['根に持つ','Để bụng','Câu: 彼女は根に持っている。\nDịch: Cô ấy để bụng.']];
  const workbook=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook,XLSX.utils.aoa_to_sheet(input),'Từ vựng');
  const bytes=XLSX.write(workbook,{type:'buffer',bookType:'xlsx'});
  const loaded=XLSX.read(bytes,{type:'buffer'});
  const rows=parseImportRows(XLSX.utils.sheet_to_json(loaded.Sheets['Từ vựng'],{header:1,defval:'',blankrows:true}),[]);
  assert.deepEqual(rows[0],{row:2,fields:{term:'根に持つ',reading:'',meaning:'Để bụng',example:'彼女は根に持っている。',translation:'Cô ấy để bụng.'},issue:''});
});
test('supports reordered optional columns and preserves a separate translation',()=>{
  const rows=parseImportRows([['Nghĩa','Cách đọc','Từ vựng','Bản dịch câu ví dụ','Ví dụ'],['Đáp trả','おうしゅう','応酬','Dịch riêng','Câu: 応酬。\nDịch: Dịch chung']],[]);
  assert.equal(rows[0].fields.reading,'おうしゅう');
  assert.equal(rows[0].fields.translation,'Dịch riêng');
  assert.equal(rows[0].fields.example,'応酬。');
});
test('skips duplicates in the file and existing vocabulary, flags invalid rows',()=>{
  const rows=parseImportRows([['Từ vựng','Nghĩa'],[' 根に持つ ','Để bụng'],['応酬','Đáp trả'],['応酬','Lặp'],[],[' thiếu nghĩa ',''],['x'.repeat(201),'Dài']],['根に持つ']);
  assert.match(rows[0].issue,/Trùng/);
  assert.equal(rows[1].issue,'');
  assert.match(rows[2].issue,/Trùng/);
  assert.equal(rows[3].row,6);
  assert.match(rows[3].issue,/Thiếu/);
  assert.match(rows[4].issue,/giới hạn/);
});
test('rejects missing headers, empty sheets and imports above the limit',()=>{
  assert.throws(()=>parseImportRows([['abc']],[]),/tiêu đề/);
  assert.throws(()=>parseImportRows([['Từ vựng','Nghĩa']],[]),/chưa có/);
  assert.throws(()=>parseImportRows([['Từ vựng','Nghĩa'],...Array.from({length:1001},(_,i)=>[String(i),'Nghĩa'])],[]),/1.000/);
});
