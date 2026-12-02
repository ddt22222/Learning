import {createClient} from '@supabase/supabase-js';
const env = import.meta.env;
const callbackParams=new URLSearchParams(window.location.hash.slice(1));
export const initialAuthError=callbackParams.has('error')?'Liên kết đăng nhập đã hết hạn hoặc không hợp lệ. Hãy yêu cầu liên kết mới.':'';
export const initialRecovery=callbackParams.get('type')==='recovery'||readRecoveryFlag();
function readRecoveryFlag(){try{return sessionStorage.getItem('kotoba-recovery')==='1';}catch{return false;}}
export function persistRecovery(active:boolean){try{if(active)sessionStorage.setItem('kotoba-recovery','1');else sessionStorage.removeItem('kotoba-recovery');}catch{/* Storage can be unavailable. */}}
export const auth = env.VITE_SUPABASE_URL && env.VITE_SUPABASE_KEY
  ? createClient(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_KEY) : null;
export async function api<T>(path:string,token:string, body?:unknown, method='POST'):Promise<T> {
  const response=await fetch(`${env.VITE_API_URL || '/api'}${path}`,{
    method:body===undefined?'GET':method,
    headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
    body:body===undefined?undefined:JSON.stringify(body),
  });
  if(!response.ok) {
    if(response.status===503) throw new Error('Máy chủ chưa cấu hình AI. Hãy đặt OPENAI_API_KEY ở backend rồi khởi động lại backend.');
    if(path==='/suggest'&&response.status===502) throw new Error('Không nhận được phản hồi từ dịch vụ AI. Hãy kiểm tra API key, hạn mức sử dụng và kết nối mạng của backend.');
    if(path==='/suggest'&&response.status===422) throw new Error('AI chưa nhận diện được từ này. Hãy kiểm tra từ tiếng Nhật hoặc tự điền thông tin.');
    if(response.status===401) throw new Error('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.');
    if(response.status===409) throw new Error('Từ này đã có trong danh sách.');
    throw new Error('Không thể hoàn tất thao tác. Hãy thử lại.');
  }
  return response.json();
}
