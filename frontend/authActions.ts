export type AuthMode='login'|'register'|'recover';
export type AuthSession={access_token:string;expires_at:number;user:{id:string;email:string};recoveryCode?:string|null};
export type AuthRequest=(path:string,body:unknown)=>Promise<AuthSession>;
type Input={email:string;password:string;confirmation:string;recoveryCode:string};
export async function submitAuth(request:AuthRequest,mode:AuthMode,input:Input){
  const email=input.email.trim();
  if(mode!=='login'){
    if(input.password.length<8)throw new Error('Mật khẩu cần ít nhất 8 ký tự.');
    if(new TextEncoder().encode(input.password).length>72)throw new Error('Mật khẩu tối đa 72 byte UTF-8.');
    if(input.password!==input.confirmation)throw new Error('Hai mật khẩu chưa khớp nhau.');
  }
  if(mode==='recover'&&!input.recoveryCode.trim())throw new Error('Hãy nhập mã khôi phục đã lưu hoặc mã được chủ dự án cấp.');
  return request(`/auth/${mode}`,{email,password:input.password,...(mode==='recover'?{recoveryCode:input.recoveryCode.trim()}:{})});
}
