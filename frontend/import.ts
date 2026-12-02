import type {Fields} from './data';

export type ImportRow = {row:number; fields:Fields; issue:string};
export const maxImportRows=1000;
const normalize=(value:unknown)=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/[^a-z0-9]/g,'');
const aliases:Record<keyof Fields,string[]>={
  term:['tuvung','tutiengnhat','tu','term','word'],
  meaning:['nghia','nghiatiengviet','meaning'],
  reading:['cachdoc','phienam','reading','kana'],
  example:['vidu','cauvidu','cauvidutiengnhat','example'],
  translation:['dich','bandich','bandichcauvidu','nghiavidu','translation'],
};
export function parseImportRows(rows:unknown[][],existingTerms:Iterable<string>):ImportRow[]{
  let header=-1;
  let columns:Partial<Record<keyof Fields,number>>={};
  for(let i=0;i<Math.min(rows.length,20);i++){
    const found:Partial<Record<keyof Fields,number>>={};
    rows[i].forEach((cell,index)=>{for(const key of Object.keys(aliases) as (keyof Fields)[]){if(aliases[key].includes(normalize(cell))&&found[key]===undefined)found[key]=index;}});
    if(found.term!==undefined&&found.meaning!==undefined){header=i;columns=found;break;}
  }
  if(header<0)throw new Error('Không tìm thấy hàng tiêu đề có cột “Từ vựng” và “Nghĩa” trong 20 dòng đầu.');
  const seen=new Set([...existingTerms].map(term=>term.trim()));
  const result:ImportRow[]=[];
  for(let i=header+1;i<rows.length;i++){
    if(!rows[i].some(cell=>String(cell??'').trim()))continue;
    if(result.length>=maxImportRows)throw new Error('Mỗi lần nhập tối đa 1.000 dòng. Hãy chia nhỏ bảng tính.');
    const get=(key:keyof Fields)=>columns[key]===undefined?'':String(rows[i][columns[key]!]??'').trim().replace(/\r\n?/g,'\n');
    const fields:Fields={term:get('term'),reading:get('reading'),meaning:get('meaning'),example:get('example'),translation:get('translation')};
    const translationLabel=/(?:^|\s)Dịch\s*[:：]\s*/i.exec(fields.example);
    if(translationLabel){
      if(!fields.translation)fields.translation=fields.example.slice(translationLabel.index+translationLabel[0].length).trim();
      fields.example=fields.example.slice(0,translationLabel.index).trim();
    }
    fields.example=fields.example.replace(/^Câu\s*[:：]\s*/i,'');
    let issue='';
    if(!fields.term||!fields.meaning)issue='Thiếu từ vựng hoặc nghĩa';
    else if(fields.term.length>200||fields.reading.length>200||fields.meaning.length>1000||fields.example.length>2000||fields.translation.length>2000)issue='Nội dung vượt giới hạn độ dài';
    else if(seen.has(fields.term))issue='Trùng từ — bỏ qua';
    if(!issue)seen.add(fields.term);
    result.push({row:i+1,fields,issue});
  }
  if(!result.length)throw new Error('Sheet này chưa có dữ liệu từ vựng.');
  return result;
}
