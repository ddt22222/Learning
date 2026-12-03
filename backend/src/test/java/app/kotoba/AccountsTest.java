package app.kotoba;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.server.resource.introspection.BadOpaqueTokenException;

@SuppressWarnings({"unchecked","rawtypes"})
class AccountsTest {
    JdbcTemplate jdbc;
    Accounts accounts;
    final UUID owner=UUID.randomUUID();
    @BeforeEach void setup(){jdbc=mock(JdbcTemplate.class);accounts=new Accounts(jdbc);}
    void account(String passwordHash){
        when(jdbc.query(anyString(),any(RowMapper.class),anyString())).thenReturn(List.of(new Accounts.Account(owner,"learner@example.test",passwordHash)));
    }
    @Test void passwordRulesCountUtf8BytesAndNeverTrimThePassword(){
        assertThrows(Accounts.Failure.class,()->Accounts.validatePassword("short"));
        assertThrows(Accounts.Failure.class,()->Accounts.validatePassword("語".repeat(25)));
        assertDoesNotThrow(()->Accounts.validatePassword(" pass123 "));
    }
    @Test void unknownAccountAndMagicOnlyAccountCannotLogInOrCreateASession(){
        when(jdbc.query(anyString(),any(RowMapper.class),anyString())).thenReturn(List.of());
        assertThrows(Accounts.Failure.class,()->accounts.login("none@example.test","password123"));
        account(null);
        assertThrows(Accounts.Failure.class,()->accounts.login("learner@example.test","password123"));
        verify(jdbc,never()).update(startsWith("insert into kotoba_sessions"),any(Object[].class));
    }
    @Test void loginAcceptsTheExistingBcryptPasswordAndPreservesOwnership(){
        account(new BCryptPasswordEncoder().encode("Old-password123"));
        var login=accounts.login(" Learner@Example.test ","Old-password123");
        assertEquals(owner,login.user().id());
        assertEquals(43,login.access_token().length());
        verify(jdbc).update(eq("insert into kotoba_sessions(token_hash,owner,expires_at) values (?,?,?)"),eq(Accounts.hash(login.access_token())),eq(owner),any(java.sql.Timestamp.class));
    }
    @Test void malformedAndMissingSessionTokensAreRejected(){
        assertThrows(BadOpaqueTokenException.class,()->accounts.introspect("old.supabase.jwt"));
        when(jdbc.query(anyString(),any(RowMapper.class),anyString())).thenReturn(List.of());
        assertThrows(BadOpaqueTokenException.class,()->accounts.introspect(Accounts.randomToken()));
    }
    @Test void randomCredentialsAreDistinctAndHashesAreNotRawSecrets(){
        String first=Accounts.randomToken(),second=Accounts.randomToken();
        assertNotEquals(first,second);assertEquals(64,Accounts.hash(first).length());assertNotEquals(first,Accounts.hash(first));
    }
    @Test void debugRepresentationsNeverIncludePasswordsOrTokens(){
        assertFalse(new AuthApi.Credentials("a@example.test","private-password").toString().contains("private-password"));
        var response=new Accounts.Login("private-token",1,new Accounts.User(owner,"a@example.test"));
        assertFalse(response.toString().contains("private-token"));
    }
}
