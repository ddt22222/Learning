import {useState} from 'react';
import type {FormEvent} from 'react';
import type {AuthClient} from './api';
import {submitAuth} from './authActions';
import type {AuthMode,AuthSession} from './authActions';
import './auth.css';

export function AuthPanel({client}:{client:AuthClient}){
  const [mode,setMode]=useState<AuthMode>('login');
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [confirmation,setConfirmation]=useState('');
  const [recoveryCode,setRecoveryCode]=useState('');
  const [pending,setPending]=useState<AuthSession|null>(null);
  const [saved,setSaved]=useState(false);
  const [visible,setVisible]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const confirm=mode!=='login';
  function change(next:AuthMode){setMode(next);setPassword('');setConfirmation('');setRecoveryCode('');setVisible(false);setError('');}
  async function submit(event:FormEvent){
    event.preventDefault();if(busy)return;
    setError('');setBusy(true);
    try{
      const session=await submitAuth(client.request,mode,{email,password,confirmation,recoveryCode});
      setPassword('');setConfirmation('');setRecoveryCode('');
      if(session.recoveryCode){setPending(session);setSaved(false);}else client.acceptSession(session);
    }catch(e){setError((e as Error).message);}
    finally{setBusy(false);}
  }
  return <section className="auth-layout" aria-label="Tài khoản Kotoba">
    <aside className="auth-story"><span className="auth-eyebrow">KOTOBA · NHẬT–VIỆT</span><h1>Mỗi ngày một từ.<br/>Mỗi ngày tiến bộ.</h1><p>Gom những từ bạn muốn nhớ vào một nơi, rồi biến chúng thành vốn từ của riêng mình.</p><div className="auth-word"><span lang="ja">積み重ね</span><small>つみかさね</small><strong>Tích lũy từng chút một</strong><p>Học từ mới · Ôn tập · Theo dõi tiến bộ</p></div></aside>
    <div className="auth-card">
      {pending?<>
        <h2>Lưu mã khôi phục của bạn</h2><p className="auth-description">Mã này thay cho email khi bạn quên mật khẩu. Chỉ hiển thị một lần; hãy cất ở nơi riêng tư. Sau khi sử dụng, mã sẽ được thay bằng mã mới.</p>
        <label>Mã khôi phục<textarea className="recovery-code" readOnly value={pending.recoveryCode??''} aria-label="Mã khôi phục mới" onFocus={e=>e.target.select()}/></label>
        <label className="recovery-saved"><input type="checkbox" checked={saved} onChange={e=>setSaved(e.target.checked)}/>Tôi đã lưu mã khôi phục ở nơi an toàn.</label>
        <button className="primary full" disabled={!saved} onClick={()=>{client.acceptSession(pending);setPending(null);}}>Tiếp tục vào Kotoba</button>
      </>:<>
        <div className="auth-tabs" aria-label="Chọn thao tác"><button type="button" className={mode==='register'?'':'active'} disabled={busy} onClick={()=>change('login')}>Đăng nhập</button><button type="button" className={mode==='register'?'active':''} disabled={busy} onClick={()=>change('register')}>Đăng ký</button></div>
        <h2>{mode==='login'?'Chào mừng trở lại':mode==='register'?'Bắt đầu hành trình của bạn':'Khôi phục tài khoản'}</h2>
        <p className="auth-description">{mode==='login'?'Đăng nhập bằng email và mật khẩu để tiếp tục học.':mode==='register'?'Tạo tài khoản và bắt đầu ngay, không cần xác nhận email.':'Nhập email, mã khôi phục và mật khẩu mới. Không gửi email.'}</p>
        <form onSubmit={submit}>
          <label htmlFor="auth-email">Email<input id="auth-email" type="email" autoComplete="email" placeholder="ban@example.com" maxLength={254} value={email} disabled={busy} onChange={e=>setEmail(e.target.value)} required/></label>
          {mode==='recover'&&<label htmlFor="auth-recovery">Mã khôi phục<input id="auth-recovery" autoComplete="off" maxLength={100} value={recoveryCode} disabled={busy} onChange={e=>setRecoveryCode(e.target.value)} required/></label>}
          <label htmlFor="auth-password">{mode==='recover'?'Mật khẩu mới':'Mật khẩu'}<div className="auth-password"><input id="auth-password" type={visible?'text':'password'} autoComplete={mode==='login'?'current-password':'new-password'} minLength={confirm?8:undefined} maxLength={72} placeholder={confirm?'Ít nhất 8 ký tự':'Nhập mật khẩu của bạn'} value={password} disabled={busy} onChange={e=>setPassword(e.target.value)} required/><button type="button" className="quiet" aria-label={visible?'Ẩn mật khẩu':'Hiện mật khẩu'} aria-pressed={visible} disabled={busy} onClick={()=>setVisible(!visible)}>{visible?'Ẩn':'Hiện'}</button></div></label>
          {confirm&&<label htmlFor="auth-confirm">Nhập lại mật khẩu<input id="auth-confirm" type={visible?'text':'password'} autoComplete="new-password" minLength={8} maxLength={72} value={confirmation} disabled={busy} onChange={e=>setConfirmation(e.target.value)} required/></label>}
          {mode==='login'&&<button type="button" className="auth-link auth-forgot" disabled={busy} onClick={()=>change('recover')}>Quên mật khẩu?</button>}
          {error&&<p className="error auth-feedback" role="alert">{error}</p>}
          <button className="primary full auth-submit" disabled={busy}>{busy?'Đang xử lý…':mode==='login'?'Đăng nhập':mode==='register'?'Tạo tài khoản':'Đặt lại mật khẩu'}</button>
        </form>
        {mode==='recover'?<><p className="auth-footnote">Nếu trước đây chỉ dùng link email hoặc bị mất mã, hãy liên hệ chủ dự án để được cấp mã sau khi xác minh tài khoản.</p><button className="auth-link auth-back" disabled={busy} onClick={()=>change('login')}>← Quay lại đăng nhập</button></>:<p className="auth-footnote">Tài khoản cũ đã có mật khẩu: dùng cùng email và mật khẩu. Từ vựng vẫn được giữ nguyên.</p>}
      </>}
      <p className="auth-footer">Tài khoản được quản lý bởi Kotoba · Không cần liên kết Gmail</p>
    </div>
  </section>;
}
