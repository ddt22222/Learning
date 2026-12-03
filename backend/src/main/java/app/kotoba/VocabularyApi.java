package app.kotoba;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.OAuth2AuthenticatedPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
class VocabularyApi {
    record Fields(@NotBlank @Size(max=200) String term, @Size(max=200) String reading,
                  @NotBlank @Size(max=1000) String meaning, @Size(max=2000) String example,
                  @Size(max=2000) String translation) {}
    record WordView(UUID id, String term, String reading, String meaning, String example, String translation) {
        static WordView from(Word word) {
            return new WordView(word.id, word.term, word.reading, word.meaning, word.example, word.translation);
        }
    }
    record Attempt(@NotNull UUID id, @NotNull UUID wordId, @NotNull Boolean remembered) {}
    record Data(List<WordView> words, List<Attempt> attempts) {}
    record SuggestionRequest(@NotBlank @Size(max=200) String term) {}
    record ImportRequest(@NotEmpty @Size(max=1000) List<@NotNull @Valid Fields> words) {}
    record ImportResult(List<WordView> words, int imported, int skipped) {}

    private final WordRepository words;
    private final JdbcTemplate jdbc;
    private final Suggestions suggestions;

    VocabularyApi(WordRepository words, JdbcTemplate jdbc, Suggestions suggestions) {
        this.words = words;
        this.jdbc = jdbc;
        this.suggestions = suggestions;
    }

    @GetMapping("/data")
    @Transactional(readOnly = true)
    Data data(@AuthenticationPrincipal OAuth2AuthenticatedPrincipal jwt) {
        UUID owner = owner(jwt);
        var vocabulary = words.findAllByOwnerOrderByCreatedAtDescIdDesc(owner).stream().map(WordView::from).toList();
        var attempts = jdbc.query("""
            select id, word_id, remembered from kotoba_review_attempts
            where owner = ? order by reviewed_at, id
            """, (rs, row) -> new Attempt(rs.getObject("id", UUID.class),
                    rs.getObject("word_id", UUID.class), rs.getBoolean("remembered")), owner);
        return new Data(vocabulary, attempts);
    }

    @PostMapping("/words")
    @ResponseStatus(HttpStatus.CREATED)
    WordView add(@AuthenticationPrincipal OAuth2AuthenticatedPrincipal jwt, @Valid @RequestBody Fields fields) {
        return save(new Word(owner(jwt)), fields);
    }

    @PutMapping("/words/{id}")
    WordView edit(@AuthenticationPrincipal OAuth2AuthenticatedPrincipal jwt, @PathVariable UUID id, @Valid @RequestBody Fields fields) {
        return save(words.findByIdAndOwner(id, owner(jwt))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND)), fields);
    }

    @PostMapping("/words/import")
    @Transactional
    ImportResult importWords(@AuthenticationPrincipal OAuth2AuthenticatedPrincipal jwt, @Valid @RequestBody ImportRequest request) {
        UUID owner = owner(jwt);
        var candidates = request.words().stream().map(fields -> {
            Word word = new Word(owner);
            word.update(fields);
            return word;
        }).toList();
        jdbc.batchUpdate("""
            insert into kotoba_vocabulary(id, owner, term, reading, meaning, example, translation, created_at)
            values (?, ?, ?, ?, ?, ?, ?, ?) on conflict (owner, term) do nothing
            """, candidates, 250, (statement, word) -> {
                statement.setObject(1, word.id);
                statement.setObject(2, owner);
                statement.setString(3, word.term);
                statement.setString(4, word.reading);
                statement.setString(5, word.meaning);
                statement.setString(6, word.example);
                statement.setString(7, word.translation);
                statement.setTimestamp(8, java.sql.Timestamp.from(word.createdAt));
            });
        int imported = words.findAllById(candidates.stream().map(word -> word.id).toList()).size();
        var vocabulary = words.findAllByOwnerOrderByCreatedAtDescIdDesc(owner).stream().map(WordView::from).toList();
        return new ImportResult(vocabulary, imported, candidates.size() - imported);
    }

    @PostMapping("/attempts")
    @Transactional
    Attempt review(@AuthenticationPrincipal OAuth2AuthenticatedPrincipal jwt, @Valid @RequestBody Attempt attempt) {
        UUID owner = owner(jwt);
        if (words.findByIdAndOwner(attempt.wordId(), owner).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        jdbc.update("""
            insert into kotoba_review_attempts(id, owner, word_id, remembered)
            values (?, ?, ?, ?) on conflict (id) do nothing
            """, attempt.id(), owner, attempt.wordId(), attempt.remembered());
        Boolean matches = jdbc.queryForObject("""
            select exists (
                select 1 from kotoba_review_attempts where id = ? and owner = ? and word_id = ? and remembered = ?
            )
            """, Boolean.class, attempt.id(), owner, attempt.wordId(), attempt.remembered());
        if (!Boolean.TRUE.equals(matches)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
        return attempt;
    }

    @PostMapping("/suggest")
    Suggestions.Result suggest(@AuthenticationPrincipal OAuth2AuthenticatedPrincipal jwt, @Valid @RequestBody SuggestionRequest request) {
        owner(jwt);
        return suggestions.generate(request.term().strip());
    }

    private WordView save(Word word, Fields fields) {
        word.update(fields);
        try {
            return WordView.from(words.saveAndFlush(word));
        } catch (DataIntegrityViolationException conflict) {
            throw new ResponseStatusException(HttpStatus.CONFLICT);
        }
    }

    private static UUID owner(OAuth2AuthenticatedPrincipal jwt) {
        try {
            return UUID.fromString(jwt.getName());
        } catch (IllegalArgumentException | NullPointerException invalid) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
    }
}
