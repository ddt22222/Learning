package app.kotoba;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.OAuth2AuthenticatedPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
class AuthApi {
    record Credentials(@NotBlank @Email @Size(max=254) String email,@NotBlank @Size(max=72) String password) {
        @Override public String toString(){return "Credentials[REDACTED]";}
    }
    record Recovery(@NotBlank @Email @Size(max=254) String email,@NotBlank @Size(max=100) String recoveryCode,@NotBlank @Size(max=72) String password) {
        @Override public String toString(){return "Recovery[REDACTED]";}
    }
    private final Accounts accounts;
    private final JdbcTemplate jdbc;
    AuthApi(Accounts accounts,JdbcTemplate jdbc){this.accounts=accounts;this.jdbc=jdbc;}
    @ModelAttribute
    void noCache(HttpServletResponse response){response.setHeader("Cache-Control","no-store");}
    private void rateLimit(String email,HttpServletRequest request){
        limit("ip:"+request.getRemoteAddr(),120);
        limit("email:"+Accounts.normalizeEmail(email),10);
    }
    private void limit(String key,int max){
        Integer count=jdbc.queryForObject("""
            insert into kotoba_auth_limits(key_hash,window_start,attempts) values (?,now(),1)
            on conflict (key_hash) do update set
              attempts=case when kotoba_auth_limits.window_start<now()-interval '15 minutes' then 1 else kotoba_auth_limits.attempts+1 end,
              window_start=case when kotoba_auth_limits.window_start<now()-interval '15 minutes' then now() else kotoba_auth_limits.window_start end
            returning attempts
            """,Integer.class,Accounts.hash(key));
        if(count!=null&&count>max)throw new Accounts.Failure(org.springframework.http.HttpStatus.TOO_MANY_REQUESTS,"rate_limited","Đã thử quá nhiều lần. Hãy đợi 15 phút rồi thử lại.");
    }
    @PostMapping("/register") Accounts.Login register(@Valid @RequestBody Credentials body,HttpServletRequest request){rateLimit(body.email(),request);return accounts.register(body.email(),body.password());}
    @PostMapping("/login") Accounts.Login login(@Valid @RequestBody Credentials body,HttpServletRequest request){rateLimit(body.email(),request);return accounts.login(body.email(),body.password());}
    @PostMapping("/recover") Accounts.Login recover(@Valid @RequestBody Recovery body,HttpServletRequest request){rateLimit(body.email(),request);return accounts.recover(body.email(),body.recoveryCode(),body.password());}
    @GetMapping("/me") Accounts.User me(@AuthenticationPrincipal OAuth2AuthenticatedPrincipal principal){return new Accounts.User(UUID.fromString(principal.getName()),principal.getAttribute("email"));}
    @PostMapping("/logout") Map<String,Boolean> logout(@RequestHeader("Authorization") String header){accounts.logout(header.substring(7));return Map.of("ok",true);}
    @ExceptionHandler(Accounts.Failure.class)
    ResponseEntity<Map<String,String>> failure(Accounts.Failure error){return ResponseEntity.status(error.status).body(Map.of("code",error.code,"message",error.getMessage()));}
}
