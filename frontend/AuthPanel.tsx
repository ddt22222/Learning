import {useState} from 'react';
import type {FormEvent} from 'react';
import type {SupabaseClient} from '@supabase/supabase-js';
import './auth.css';
import {submitAuth} from './authActions';

type Mode='login'|'register'|'forgot'|'magic'|'reset';
const titles:Record<Mode,string>={login:'Chào mừng trở lại',register:'Bắt đầu hành trình của bạn',forgot:'Quên mật khẩu?',magic:'Đăng nhập qua email',reset:'Đặt mật khẩu mới'};
const descriptions:Record<Mode,string>={login:'Đăng nhập để tiếp tục học và đồng bộ từ vựng của bạn.',register:'Tạo tài khoản để lưu từ vựng và theo dõi những gì bạn đã học.',forgot:'Nhập email tài khoản để nhận liên kết đặt lại mật khẩu.',magic:'Nhận liên kết đăng nhập trong email, không cần mật khẩu.',reset:'Chọn mật khẩu mới cho tài khoản của bạn.'};
const actions:Record<Mode,string>={login:'Đăng nhập',register:'Tạo tài khoản',forgot:'Gửi liên kết đặt lại',magic:'Gửi liên kết đăng nhập',reset:'Lưu mật khẩu mới'};
function authError(error:{code?:string;status?:number}){
  const messages:Record<string,string>={
    invalid_credentials:'Email hoặc mật khẩu chưa đúng. Hãy kiểm tra lại.',
    email_not_confirmed:'Hãy mở email xác nhận tài khoản trước khi đăng nhập.',
    user_already_exists:'Email này đã được sử dụng. Hãy đăng nhập hoặc đặt lại mật khẩu.',
    weak_password:'Mật khẩu chưa đủ mạnh. Hãy dùng mật khẩu dài hơn với chữ hoa, chữ thường, số và ký tự đặc biệt.',
    same_password:'Mật khẩu mới cần khác mật khẩu hiện tại.',
    otp_expired:'Liên kết đã hết hạn. Hãy yêu cầu liên kết mới.',
    signup_disabled:'Đăng ký tài khoản mới đang tạm dừng.',
    over_email_send_rate_limit:'Bạn đã thử quá nhiều lần. Hãy đợi một lúc rồi thử lại.',
    over_request_rate_limit:'Bạn đã thử quá nhiều lần. Hãy đợi một lúc rồi thử lại.',
  };
  return messages[error.code??'']??(error.status===429?messages.over_request_rate_limit:'Không thể hoàn tất yêu cầu. Hãy kiểm tra kết nối và thử lại.');
}
export function AuthPanel({client,recovery=false,hasSession=false,initialError='',onRecovered,onCancelRecovery}:{client:SupabaseClient;recovery?:boolean;hasSession?:boolean;initialError?:string;onRecovered:()=>void;onCancelRecovery:()=>void}){
  const [mode,setMode]=useState<Mode>('login');
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [confirmation,setConfirmation]=useState('');
  const [visible,setVisible]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(initialError);
  const [message,setMessage]=useState('');
  const [sent,setSent]=useState(false);
  const current:Mode=recovery?'reset':mode;
  const needsPassword=['login','register','reset'].includes(current);
  const confirm=current==='register'||current==='reset';
  function change(next:Mode){setMode(next);setPassword('');setConfirmation('');setVisible(false);setError('');setMessage('');setSent(false);}
  async function submit(event:FormEvent){
    event.preventDefault();if(busy||sent)return;
    setError('');setMessage('');
    if(confirm&&password.length<8){setError('Mật khẩu cần ít nhất 8 ký tự.');return;}
    if(confirm&&password!==confirmation){setError('Hai mật khẩu chưa khớp nhau.');return;}
    setBusy(true);
    try{
      const result=await submitAuth(client,current,{email,password,confirmation,hasSession,redirectTo:window.location.origin});
      setPassword('');setConfirmation('');setMessage(result.message);setSent(result.sent);
      if(current==='reset')onRecovered();
    }catch(e){setError(authError(e as {code?:string;status?:number}));}
    finally{setBusy(false);}
  }
  return <section className="auth-layout" aria-label="Tài khoản Kotoba">
    <aside className="auth-story"><span className="auth-eyebrow">KOTOBA · NHẬT–VIỆT</span><h1>Mỗi ngày một từ.<br/>Mỗi ngày tiến bộ.</h1><p>Gom những từ bạn muốn nhớ vào một nơi, rồi biến chúng thành vốn từ của riêng mình.</p><div className="auth-word"><span lang="ja">積み重ね</span><small>つみかさね</small><strong>Tích lũy từng chút một</strong><p>Học từ mới · Ôn tập · Theo dõi tiến bộ</p></div></aside>
    <div className="auth-card">
      {current!=='reset'&&<div className="auth-tabs" aria-label="Chọn thao tác"><button type="button" className={current==='register'?'':'active'} disabled={busy} onClick={()=>change('login')}>Đăng nhập</button><button type="button" className={current==='register'?'active':''} disabled={busy} onClick={()=>change('register')}>Đăng ký</button></div>}
      <h2>{titles[current]}</h2><p className="auth-description">{descriptions[current]}</p>
      {current==='reset'&&!hasSession?<div><p className="error" role="alert">Liên kết không hợp lệ hoặc đã hết hạn. Hãy yêu cầu email đặt lại mật khẩu mới.</p><button className="secondary full" onClick={onCancelRecovery}>Quay lại đăng nhập</button></div>:<form onSubmit={submit}>
        {current!=='reset'&&<label htmlFor="auth-email">Email<input id="auth-email" type="email" autoComplete="email" placeholder="ban@example.com" value={email} disabled={busy||sent} onChange={e=>setEmail(e.target.value)} required/></label>}
        {needsPassword&&<label htmlFor="auth-password">{current==='reset'?'Mật khẩu mới':'Mật khẩu'}<div className="auth-password"><input id="auth-password" type={visible?'text':'password'} autoComplete={current==='login'?'current-password':'new-password'} minLength={confirm?8:undefined} placeholder={confirm?'Ít nhất 8 ký tự':'Nhập mật khẩu của bạn'} value={password} disabled={busy||sent} onChange={e=>setPassword(e.target.value)} required/><button type="button" className="quiet" aria-label={visible?'Ẩn mật khẩu':'Hiện mật khẩu'} aria-pressed={visible} disabled={busy||sent} onClick={()=>setVisible(!visible)}>{visible?'Ẩn':'Hiện'}</button></div></label>}
        {confirm&&<label htmlFor="auth-confirm">Nhập lại mật khẩu<input id="auth-confirm" type={visible?'text':'password'} autoComplete="new-password" minLength={8} value={confirmation} disabled={busy||sent} onChange={e=>setConfirmation(e.target.value)} required/></label>}
        {current==='login'&&<button type="button" className="auth-link auth-forgot" disabled={busy} onClick={()=>change('forgot')}>Quên mật khẩu?</button>}
        {error&&<p className="error auth-feedback" role="alert">{error}</p>}
        {message&&<p className="auth-success auth-feedback" role="status">{message}</p>}
        <button className="primary full auth-submit" disabled={busy||sent}>{busy?'Đang xử lý…':sent?'Đã gửi email':actions[current]}</button>
      </form>}
      {current==='login'&&<><div className="auth-divider"><span>hoặc</span></div><button type="button" className="secondary full" disabled={busy} onClick={()=>change('magic')}>Đăng nhập bằng liên kết email</button><p className="auth-footnote">Trước đây bạn dùng liên kết email? Chọn <button type="button" className="auth-link" disabled={busy} onClick={()=>change('forgot')}>Quên mật khẩu</button> để tạo mật khẩu cho tài khoản hiện có.</p></>}
      {(current==='forgot'||current==='magic'||(current==='register'&&sent))&&<button type="button" className="auth-link auth-back" disabled={busy} onClick={()=>change('login')}>← Quay lại đăng nhập</button>}
      <p className="auth-footer">Từ vựng của bạn được đồng bộ theo tài khoản.</p>
    </div>
  </section>;
}
