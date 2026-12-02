package app.kotoba;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface WordRepository extends JpaRepository<Word, UUID> {
    List<Word> findAllByOwnerOrderByCreatedAtDescIdDesc(UUID owner);
    Optional<Word> findByIdAndOwner(UUID id, UUID owner);
}
