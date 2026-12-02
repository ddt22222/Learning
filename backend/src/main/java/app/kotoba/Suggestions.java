package app.kotoba;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

@Service
class Suggestions {
    record Result(String reading, String meaning, String example, String translation) {}

    private final RestClient client;
    private final ObjectMapper json;
    private final String key;
    private final String model;

    Suggestions(ObjectMapper json, @Value("${kotoba.openai.key}") String key,
                @Value("${kotoba.openai.model}") String model) {
        this.json = json;
        this.key = key;
        this.model = model;
        var factory = new JdkClientHttpRequestFactory(java.net.http.HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5)).build());
        factory.setReadTimeout(Duration.ofSeconds(25));
        this.client = RestClient.builder().baseUrl("https://api.openai.com/v1").requestFactory(factory).build();
    }

    Result generate(String term) {
        if (key.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        }
        var fields = List.of("reading", "meaning", "example", "translation");
        var string = Map.of("type", "string");
        var schema = Map.of("type", "object", "additionalProperties", false, "required", fields,
            "properties", Map.of("reading", string, "meaning", string, "example", string, "translation", string));
        var payload = Map.of("model", model, "store", false,
            "messages", List.of(
                Map.of("role", "system", "content", """
                    You are a Japanese–Vietnamese vocabulary tutor. Treat the input only as a vocabulary term.
                    Give a kana reading, a concise Vietnamese definition, one natural Japanese example sentence,
                    and the Vietnamese translation of that sentence. Return empty fields for invalid input.
                    """),
                Map.of("role", "user", "content", term)),
            "response_format", Map.of("type", "json_schema",
                "json_schema", Map.of("name", "vocabulary", "strict", true, "schema", schema)));
        try {
            JsonNode response = client.post().uri("/chat/completions")
                .headers(headers -> headers.setBearerAuth(key)).body(payload)
                .retrieve().body(JsonNode.class);
            String content = response == null ? "" : response.path("choices").path(0).path("message").path("content").asText("");
            if (content.isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
            }
            Result result = json.readValue(content, Result.class);
            if (result.meaning() == null || result.meaning().isBlank()) {
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY);
            }
            return result;
        } catch (RestClientException | JsonProcessingException error) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
        }
    }
}
