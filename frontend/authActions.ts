import type {SupabaseClient} from '@supabase/supabase-js';
export type AuthMode='login'|'register'|'forgot'|'magic'|'reset';
type Input={email:string;password:string;confirmation:string;hasSession:boolean;redirectTo:string};
export async function submitAuth(client:SupabaseClient,mode:AuthMode,input:Input){
  const {password,confirmation,redirectTo}=input;
  const email=input.email.trim();
  if(mode==='register'||mode==='reset'){
    if(password.length<8)throw new Error('Mật khẩu cần ít nhất 8 ký tự.');
    if(password!==confirmation)throw new Error('Hai mật khẩu chưa khớp nhau.');
  }
  if(mode==='login'){
    const {error}=await client.auth.signInWithPassword({email,password});if(error)throw error;
  }else if(mode==='register'){
    const {data,error}=await client.auth.signUp({email,password,options:{emailRedirectTo:redirectTo}});if(error)throw error;
    if(!data.session)return {message:'Hãy kiểm tra email và mở liên kết xác nhận. Nếu email đã có tài khoản, hãy đăng nhập hoặc đặt lại mật khẩu.',sent:true};
  }else if(mode==='forgot'){
    const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo});if(error)throw error;
    return {message:'Nếu email này có tài khoản, bạn sẽ nhận được liên kết đặt lại mật khẩu. Kiểm tra cả thư mục spam.',sent:true};
  }else if(mode==='magic'){
    const {error}=await client.auth.signInWithOtp({email,options:{emailRedirectTo:redirectTo,shouldCreateUser:false}});if(error)throw error;
    return {message:'Hãy kiểm tra email để mở liên kết đăng nhập. Kiểm tra cả thư mục spam.',sent:true};
  }else{
    if(!input.hasSession)throw new Error('Liên kết không còn hiệu lực. Hãy yêu cầu liên kết mới.');
    const {error}=await client.auth.updateUser({password});if(error)throw error;
  }
  return {message:'',sent:false};
}
