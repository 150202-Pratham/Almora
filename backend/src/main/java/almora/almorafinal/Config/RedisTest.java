package almora.almorafinal.Config;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

@Slf4j
@Component
public class RedisTest implements CommandLineRunner {

    private final StringRedisTemplate redisTemplate;

    public RedisTest(StringRedisTemplate redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    @Override
    public void run(String... args) {
        try {
            redisTemplate.opsForValue().set("almora:test", "Redis is working");
            String value = redisTemplate.opsForValue().get("almora:test");
            log.info("Redis health check: {}", value);
        } catch (Exception ex) {
            log.warn("Redis unavailable during startup ({}); caching will fall back to database", ex.getMessage());
        }
    }
}
