import type {AuthSession} from './authActions';
const env=import.meta.env;
const apiBase=env.VITE_API_URL||'/api';
export class ApiError extends Error {
  constructor(message:string,public status:number,public code=''){super(message);}
}
export async function api<T>(path:string,token:string,body?:unknown,method='POST'):Promise<T>{
  let response:Response;
  try{response=await fetch(`${apiBase}${path}`,{
    method:body===undefined?'GET':method,
    headers:{...(token?{Authorization:`Bearer ${token}`} :{}),'Content-Type':'application/json'},
    body:body===undefined?undefined:JSON.stringify(body),
  });}catch{throw new ApiError('Không kết nối được máy chủ. Hãy thử lại sau.',0);}
  if(!response.ok){
    if(path.startsWith('/auth/')){
      const detail=await response.json().catch(()=>({}));
      throw new ApiError(detail.message||'Không thể đăng nhập. Hãy kiểm tra thông tin và thử lại.',response.status,detail.code);
    }
    if(response.status===503)throw new ApiError('Máy chủ chưa cấu hình dịch vụ AI.',503);
    if(path==='/suggest'&&response.status===502)throw new ApiError('Không nhận được phản hồi AI. Hãy kiểm tra API key, hạn mức và kết nối của backend.',502);
    if(response.status===401)throw new ApiError('Phiên đăng nhập hết hạn. Hãy đăng xuất và đăng nhập lại.',401);
    if(response.status===409)throw new ApiError('Từ này đã có trong danh sách.',409);
    throw new ApiError('Không thể hoàn tất thao tác. Hãy thử lại.',response.status);
  }
  return response.json();
}
const sessionKey='kotoba-account-session-v1';
type Listener=(session:AuthSession|null)=>void;
const listeners=new Set<Listener>();
function readSession():AuthSession|null{
  try{
    const stored=localStorage.getItem(sessionKey)||sessionStorage.getItem(sessionKey);
    if(!stored)return null;
    const value=JSON.parse(stored) as AuthSession;
    return typeof value.access_token==='string'&&value.user?.id&&value.expires_at>Date.now()/1000?value:null;
  }catch{return null;}
}
let currentSession=readSession();
let expiryTimer:ReturnType<typeof setTimeout>|undefined;
function publish(session:AuthSession|null){
  currentSession=session;clearTimeout(expiryTimer);
  if(session)expiryTimer=setTimeout(()=>{store(null);publish(null);},Math.max(0,session.expires_at*1000-Date.now()));
  listeners.forEach(listener=>listener(session));
}
function store(session:AuthSession|null){
  // Persist only the session, never the one-time recovery code.
  const value=session?JSON.stringify({access_token:session.access_token,expires_at:session.expires_at,user:session.user}):null;
  try{sessionStorage.removeItem(sessionKey);if(value)localStorage.setItem(sessionKey,value);else localStorage.removeItem(sessionKey);}
  catch{try{if(value)sessionStorage.setItem(sessionKey,value);else sessionStorage.removeItem(sessionKey);}catch{/* In-memory session when storage is blocked. */}}
}
const initialized=(async()=>{
  const saved=currentSession;
  if(saved){
    try{const user=await api<AuthSession['user']>('/auth/me',saved.access_token);if(currentSession===saved)currentSession={...saved,user};}
    catch(e){if(currentSession===saved&&e instanceof ApiError&&e.status===401){store(null);currentSession=null;}}
  }
})();
window.addEventListener('storage',event=>{if(event.key===sessionKey)publish(readSession());});
const client={
  request:(path:string,body:unknown)=>api<AuthSession>(path,'',body),
  acceptSession(session:AuthSession){store(session);publish(session);},
  subscribe(listener:Listener){listeners.add(listener);let active=true;void initialized.then(()=>{if(active)publish(currentSession);});return()=>{active=false;listeners.delete(listener);};},
  async signOut(){
    let error:Error|null=null;
    try{if(currentSession)await api('/auth/logout',currentSession.access_token,{});}catch(e){error=e as Error;}
    store(null);publish(null);return {error};
  },
};
export type AuthClient=typeof client;
export const auth=env.VITE_AUTH_MODE==='demo'?null:client;
