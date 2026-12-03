import {useState} from 'react';
import type {FormEvent} from 'react';
import type {AuthClient} from './api';
import {submitAuth} from './authActions';
import type {AuthMode} from './authActions';
import './auth.css';

export function AuthPanel({client}:{client:AuthClient}){
  const [mode,setMode]=useState<AuthMode>('login');
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [confirmation,setConfirmation]=useState('');
  const [visible,setVisible]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const registering=mode==='register';
  function change(next:AuthMode){setMode(next);setPassword('');setConfirmation('');setVisible(false);setError('');}
  async function submit(event:FormEvent){
    event.preventDefault();if(busy)return;
    setError('');setBusy(true);
    try{
      const session=await submitAuth(client.request,mode,{email,password,confirmation});
      setPassword('');setConfirmation('');client.acceptSession(session);
    }catch(e){setError((e as Error).message);}
    finally{setBusy(false);}
  }
  return <section className="auth-layout" aria-label="Tài khoản Kotoba">
    <aside className="auth-story"><span className="auth-eyebrow">KOTOBA · NHẬT–VIỆT</span><h1>Mỗi ngày một từ.<br/>Mỗi ngày tiến bộ.</h1><p>Gom những từ bạn muốn nhớ vào một nơi, rồi biến chúng thành vốn từ của riêng mình.</p><div className="auth-word"><span lang="ja">積み重ね</span><small>つみかさね</small><strong>Tích lũy từng chút một</strong><p>Học từ mới · Ôn tập · Theo dõi tiến bộ</p></div></aside>
    <div className="auth-card">
      <div className="auth-tabs" aria-label="Chọn thao tác"><button type="button" className={!registering?'active':''} disabled={busy} onClick={()=>change('login')}>Đăng nhập</button><button type="button" className={registering?'active':''} disabled={busy} onClick={()=>change('register')}>Đăng ký</button></div>
      <h2>{registering?'Bắt đầu hành trình của bạn':'Chào mừng trở lại'}</h2>
      <p className="auth-description">{registering?'Tạo tài khoản và bắt đầu ngay, không cần xác nhận email.':'Đăng nhập bằng email và mật khẩu để tiếp tục học.'}</p>
      <form onSubmit={submit}>
        <label htmlFor="auth-email">Email<input id="auth-email" type="email" autoComplete="email" placeholder="ban@example.com" maxLength={254} value={email} disabled={busy} onChange={e=>setEmail(e.target.value)} required/></label>
        <label htmlFor="auth-password">Mật khẩu<div className="auth-password"><input id="auth-password" type={visible?'text':'password'} autoComplete={registering?'new-password':'current-password'} minLength={registering?8:undefined} maxLength={72} placeholder={registering?'Ít nhất 8 ký tự':'Nhập mật khẩu của bạn'} value={password} disabled={busy} onChange={e=>setPassword(e.target.value)} required/><button type="button" className="quiet" aria-label={visible?'Ẩn mật khẩu':'Hiện mật khẩu'} aria-pressed={visible} disabled={busy} onClick={()=>setVisible(!visible)}>{visible?'Ẩn':'Hiện'}</button></div></label>
        {registering&&<label htmlFor="auth-confirm">Nhập lại mật khẩu<input id="auth-confirm" type={visible?'text':'password'} autoComplete="new-password" minLength={8} maxLength={72} value={confirmation} disabled={busy} onChange={e=>setConfirmation(e.target.value)} required/></label>}
        {error&&<p className="error auth-feedback" role="alert">{error}</p>}
        <button className="primary full auth-submit" disabled={busy}>{busy?'Đang xử lý…':registering?'Tạo tài khoản':'Đăng nhập'}</button>
      </form>
      <p className="auth-footer">Tài khoản được quản lý bởi Kotoba · Không cần liên kết Gmail</p>
    </div>
  </section>;
}
