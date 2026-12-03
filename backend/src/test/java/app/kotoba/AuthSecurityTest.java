package app.kotoba;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties={
    "debug=false","logging.level.root=WARN","logging.level.org.springframework=WARN",
    "spring.autoconfigure.exclude=org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration,org.springframework.boot.autoconfigure.orm.jpa.HibernateJpaAutoConfiguration,org.springframework.boot.autoconfigure.flyway.FlywayAutoConfiguration,org.springframework.boot.autoconfigure.data.jpa.JpaRepositoriesAutoConfiguration"
})
@AutoConfigureMockMvc
@SuppressWarnings({"unchecked","rawtypes"})
class AuthSecurityTest {
    @Autowired MockMvc mvc;
    @MockitoBean JdbcTemplate jdbc;
    @MockitoBean WordRepository words;

    @Test void vocabularyAndLogoutRequireABackendSession() throws Exception {
        mvc.perform(get("/api/data")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/logout").contentType("application/json").content("{}"))
            .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/data").header("Authorization","Bearer old.supabase.token"))
            .andExpect(status().isUnauthorized());
    }
    @Test void invalidLoginReturnsAnAuthErrorRatherThanRequiringAnExistingToken() throws Exception {
        mvc.perform(post("/api/auth/login").contentType("application/json")
            .content("{\"email\":\"missing@example.test\",\"password\":\"password123\"}"))
            .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("invalid_credentials"))
            .andExpect(header().string("Cache-Control","no-store"));
    }
    @Test void identityComesFromTheValidatedSessionAndScopesVocabularyToItsOwner() throws Exception {
        UUID owner=UUID.randomUUID();String token=Accounts.randomToken();
        when(jdbc.query(contains("join kotoba_accounts"),any(RowMapper.class),eq(Accounts.hash(token))))
            .thenReturn(List.of(new Accounts.User(owner,"owner@example.test")));
        mvc.perform(get("/api/auth/me").header("Authorization","Bearer "+token))
            .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(owner.toString()));
        mvc.perform(get("/api/data").header("Authorization","Bearer "+token))
            .andExpect(status().isOk());
        verify(words).findAllByOwnerOrderByCreatedAtDescIdDesc(owner);
    }
}
