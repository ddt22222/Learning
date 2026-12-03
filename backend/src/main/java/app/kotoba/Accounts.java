package app.kotoba;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.core.DefaultOAuth2AuthenticatedPrincipal;
import org.springframework.security.oauth2.core.OAuth2AuthenticatedPrincipal;
import org.springframework.security.oauth2.server.resource.introspection.BadOpaqueTokenException;
import org.springframework.security.oauth2.server.resource.introspection.OpaqueTokenIntrospector;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class Accounts implements OpaqueTokenIntrospector {
    record User(UUID id, String email) {}
    record Login(String access_token, long expires_at, User user, String recoveryCode) {
        @Override public String toString(){return "Login[user="+user+", credentials=REDACTED]";}
    }
    record Account(UUID id, String email, String passwordHash, String recoveryHash) {
        @Override public String toString(){return "Account[id="+id+", credentials=REDACTED]";}
    }
    static class Failure extends RuntimeException {
        final HttpStatus status;
        final String code;
        Failure(HttpStatus status, String code, String message) { super(message); this.status=status; this.code=code; }
    }
    private final JdbcTemplate jdbc;
    private final BCryptPasswordEncoder passwords = new BCryptPasswordEncoder(12);
    private final String dummyHash = passwords.encode(randomToken());
    Accounts(JdbcTemplate jdbc) { this.jdbc=jdbc; }

    static String normalizeEmail(String email) { return email.strip().toLowerCase(Locale.ROOT); }
    static void validatePassword(String password) {
        if (password.length()<8 || password.getBytes(StandardCharsets.UTF_8).length>72)
            throw new Failure(HttpStatus.BAD_REQUEST,"invalid_password","Mật khẩu cần ít nhất 8 ký tự và tối đa 72 byte UTF-8.");
    }
    static String randomToken() {
        byte[] bytes=new byte[32]; new SecureRandom().nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
    static String hash(String value) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8))); }
        catch (java.security.NoSuchAlgorithmException impossible) { throw new IllegalStateException(impossible); }
    }
    private List<Account> find(String email, boolean lock) {
        return jdbc.query("select id,email,password_hash,recovery_hash from kotoba_accounts where email=?"+(lock?" for update":""),
            (rs,row)->new Account(rs.getObject("id",UUID.class),rs.getString("email"),rs.getString("password_hash"),rs.getString("recovery_hash")),normalizeEmail(email));
    }
    @Transactional
    public Login register(String email,String password) {
        validatePassword(password);
        UUID id=UUID.randomUUID(); String code=randomToken(); String normalized=normalizeEmail(email);
        int inserted=jdbc.update("insert into kotoba_accounts(id,email,password_hash,recovery_hash) values (?,?,?,?) on conflict (email) do nothing",id,normalized,passwords.encode(password),hash(code));
        if(inserted==0)throw new Failure(HttpStatus.CONFLICT,"account_exists","Email này đã có tài khoản. Hãy đăng nhập hoặc khôi phục bằng mã; tài khoản cũ giữ nguyên dữ liệu.");
        return session(new User(id,normalized),code);
    }
    @Transactional
    public Login login(String email,String password) {
        List<Account> found=find(email,true);
        Account account=found.isEmpty()?null:found.getFirst();
        String encoded=account==null||account.passwordHash()==null?dummyHash:account.passwordHash();
        boolean matches=password.getBytes(StandardCharsets.UTF_8).length<=72 && passwords.matches(password,encoded);
        if(!matches||account==null||account.passwordHash()==null)
            throw new Failure(HttpStatus.UNAUTHORIZED,"invalid_credentials","Email hoặc mật khẩu chưa đúng. Tài khoản cũ chỉ dùng link email cần mã khôi phục do chủ dự án cấp.");
        String code=null;
        if(account.recoveryHash()==null){code=randomToken();jdbc.update("update kotoba_accounts set recovery_hash=? where id=?",hash(code),account.id());}
        return session(new User(account.id(),account.email()),code);
    }
    @Transactional
    public Login recover(String email,String recoveryCode,String newPassword) {
        validatePassword(newPassword);
        List<Account> found=find(email,true);
        Account account=found.isEmpty()?null:found.getFirst();
        String stored=account==null||account.recoveryHash()==null?hash("invalid"):account.recoveryHash();
        boolean matches=MessageDigest.isEqual(stored.getBytes(StandardCharsets.US_ASCII),hash(recoveryCode.strip()).getBytes(StandardCharsets.US_ASCII));
        if(!matches||account==null||account.recoveryHash()==null)
            throw new Failure(HttpStatus.UNAUTHORIZED,"invalid_recovery","Email hoặc mã khôi phục không đúng, hoặc mã đã được sử dụng.");
        String nextCode=randomToken();
        jdbc.update("update kotoba_accounts set password_hash=?, recovery_hash=? where id=?",passwords.encode(newPassword),hash(nextCode),account.id());
        jdbc.update("delete from kotoba_sessions where owner=?",account.id());
        return session(new User(account.id(),account.email()),nextCode);
    }
    private Login session(User user,String code) {
        String token=randomToken(); Instant expiry=Instant.now().plus(7,ChronoUnit.DAYS);
        jdbc.update("delete from kotoba_sessions where expires_at<now()");
        jdbc.update("delete from kotoba_auth_limits where window_start<now()-interval '1 day'");
        jdbc.update("insert into kotoba_sessions(token_hash,owner,expires_at) values (?,?,?)",hash(token),user.id(),java.sql.Timestamp.from(expiry));
        return new Login(token,expiry.getEpochSecond(),user,code);
    }
    public void logout(String token) { jdbc.update("delete from kotoba_sessions where token_hash=?",hash(token)); }
    @Override
    public OAuth2AuthenticatedPrincipal introspect(String token) {
        if(token==null||!token.matches("[A-Za-z0-9_-]{43}"))throw new BadOpaqueTokenException("Invalid session");
        var found=jdbc.query("select a.id,a.email from kotoba_sessions s join kotoba_accounts a on a.id=s.owner where s.token_hash=? and s.expires_at>now()",
            (rs,row)->new User(rs.getObject("id",UUID.class),rs.getString("email")),hash(token));
        if(found.isEmpty())throw new BadOpaqueTokenException("Expired or revoked session");
        User user=found.getFirst();
        return new DefaultOAuth2AuthenticatedPrincipal(user.id().toString(),Map.of("sub",user.id().toString(),"email",user.email()),List.of());
    }
}
