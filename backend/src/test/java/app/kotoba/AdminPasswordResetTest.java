package app.kotoba;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

class AdminPasswordResetTest {
    Connection db;
    PreparedStatement select,update,revoke,unlock;
    ResultSet result;
    UUID owner=UUID.randomUUID();
    @BeforeEach void setup() throws Exception {
        db=mock(Connection.class);select=mock(PreparedStatement.class);update=mock(PreparedStatement.class);
        revoke=mock(PreparedStatement.class);unlock=mock(PreparedStatement.class);result=mock(ResultSet.class);
        when(db.prepareStatement(startsWith("select id"))).thenReturn(select);
        when(db.prepareStatement(startsWith("update kotoba.kotoba_accounts"))).thenReturn(update);
        when(db.prepareStatement(startsWith("delete from kotoba.kotoba_sessions"))).thenReturn(revoke);
        when(db.prepareStatement(startsWith("delete from kotoba.kotoba_auth_limits"))).thenReturn(unlock);
        when(select.executeQuery()).thenReturn(result);when(result.next()).thenReturn(true);
        when(result.getObject("id",UUID.class)).thenReturn(owner);when(update.executeUpdate()).thenReturn(1);
    }
    @Test void resetsOnlyTheSelectedAccountHashesPasswordAndRevokesItsSessions() throws Exception {
        AdminPasswordReset.resetPassword(db," Owner@Example.test "," New-password123 ".toCharArray());
        verify(select).setString(1,"owner@example.test");
        var encoded=ArgumentCaptor.forClass(String.class);verify(update).setString(eq(1),encoded.capture());
        assertTrue(new BCryptPasswordEncoder().matches(" New-password123 ",encoded.getValue()));
        assertNotEquals(" New-password123 ",encoded.getValue());
        verify(update).setObject(2,owner);verify(revoke).setObject(1,owner);
        verify(unlock).setString(1,Accounts.hash("email:owner@example.test"));
        verify(db).commit();verify(db,never()).rollback();
        verify(db,never()).prepareStatement(contains("vocabulary"));
    }
    @Test void missingEmailCannotChangeAnyPassword() throws Exception {
        when(result.next()).thenReturn(false);
        assertThrows(IllegalArgumentException.class,()->AdminPasswordReset.resetPassword(db,"missing@example.test","password123".toCharArray()));
        verify(update,never()).executeUpdate();verify(db).rollback();verify(db,never()).commit();
    }
    @Test void failureRevokingSessionsRollsBackThePasswordUpdate() throws Exception {
        when(revoke.executeUpdate()).thenThrow(new SQLException("test failure"));
        assertThrows(SQLException.class,()->AdminPasswordReset.resetPassword(db,"owner@example.test","password123".toCharArray()));
        verify(db).rollback();verify(db,never()).commit();
    }
    @Test void invalidPasswordsAreRejectedBeforeOpeningATransaction() {
        assertThrows(IllegalArgumentException.class,()->AdminPasswordReset.resetPassword(db,"owner@example.test","short".toCharArray()));
        assertThrows(IllegalArgumentException.class,()->AdminPasswordReset.validate("語".repeat(25).toCharArray()));
        verifyNoInteractions(db);
    }
}
