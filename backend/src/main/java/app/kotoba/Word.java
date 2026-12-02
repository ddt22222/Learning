package app.kotoba;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "kotoba_vocabulary")
class Word {
    @Id UUID id;
    UUID owner;
    String term;
    String reading;
    String meaning;
    String example;
    String translation;
    Instant createdAt;

    protected Word() {}

    Word(UUID owner) {
        this.id = UUID.randomUUID();
        this.owner = owner;
        this.createdAt = Instant.now();
    }

    void update(VocabularyApi.Fields fields) {
        term = fields.term().strip();
        reading = normalized(fields.reading());
        meaning = fields.meaning().strip();
        example = normalized(fields.example());
        translation = normalized(fields.translation());
    }

    private static String normalized(String value) {
        return value == null ? "" : value.strip();
    }
}
