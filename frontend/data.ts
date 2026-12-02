export type Fields = {term:string; reading:string; meaning:string; example:string; translation:string};
export type Word = Fields & {id:string};
export type Attempt = {id:string; wordId:string; remembered:boolean};
export type Data = {words:Word[]; attempts:Attempt[]};
export const empty:Fields = {term:'',reading:'',meaning:'',example:'',translation:''};
const examples = [
  ['拍車を掛ける','はくしゃをかける','Thúc đẩy, làm tăng tốc','株価の下落に拍車を掛けています。','Điều này càng đẩy nhanh đà giảm của giá cổ phiếu.'],
  ['弾丸日程','だんがんにってい','Lịch trình gấp gáp','弾丸日程で東京に出張した。','Tôi đi công tác Tokyo với lịch trình gấp gáp.'],
  ['根に持つ','ねにもつ','Để bụng','彼女は昔の裏切りを根に持っている。','Cô ấy vẫn để bụng chuyện bị phản bội năm xưa.'],
  ['次の一手','つぎのいって','Bước đi tiếp theo','社長は次の一手を考えている。','Giám đốc đang nghĩ về bước đi tiếp theo.'],
  ['鉄砲水','てっぽうみず','Lũ ống, lũ quét','大雨で谷に鉄砲水が発生した。','Mưa lớn gây lũ quét trong thung lũng.'],
  ['削孔','さっこう','Khoan lỗ','トンネルの削孔作業が始まった。','Công việc khoan lỗ trong đường hầm đã bắt đầu.'],
  ['管渠','かんきょ','Kênh, cống dẫn nước','管渠の清掃を行う。','Tiến hành dọn sạch cống dẫn nước.'],
  ['報復','ほうふく','Trả đũa','報復関税を発動する。','Áp dụng thuế quan trả đũa.'],
  ['応酬','おうしゅう','Đáp trả qua lại','激しい議論の応酬があった。','Hai bên đã tranh luận gay gắt qua lại.'],
  ['食い物にする','くいものにする','Lợi dụng, trục lợi từ ai đó','彼は友達を食い物にしている。','Anh ta đang lợi dụng bạn bè để trục lợi.'],
];
export const sample:Data = {words:examples.map(([term,reading,meaning,example,translation],i)=>({id:`sample-${i}`,term,reading,meaning,example,translation})),attempts:[]};
export function dueIds(attempts:Attempt[]) {
  const latest = new Map<string,boolean>();
  for (const attempt of attempts) latest.set(attempt.wordId,attempt.remembered);
  return new Set([...latest].filter(([,remembered])=>!remembered).map(([id])=>id));
}
export function shuffle<T>(items:T[]) {
  const result=[...items];
  for(let i=result.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}
