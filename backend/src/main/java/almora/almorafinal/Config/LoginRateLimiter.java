package almora.almorafinal.Config;

import almora.almorafinal.common.exception.RateLimitExceededException;
import org.springframework.stereotype.Component;

import java.util.concurrent.ConcurrentHashMap;

/**
 * Simple in-memory login rate limit.
 * One key (client IP + email) may try at most 5 logins in a 60-second fixed window.
 * This is per JVM only: it resets on restart and is not shared between instances.
 */
@Component
public class LoginRateLimiter {

    public static final int DEFAULT_MAX_ATTEMPTS = 5;
    public static final long DEFAULT_WINDOW_MILLIS = 60_000L;

    private final int maxAttempts;
    private final long windowMillis;
    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();

    public LoginRateLimiter() {
        this(DEFAULT_MAX_ATTEMPTS, DEFAULT_WINDOW_MILLIS);
    }

    public LoginRateLimiter(int maxAttempts, long windowMillis) {
        this.maxAttempts = maxAttempts;
        this.windowMillis = windowMillis;
    }

    /**
     * Counts one attempt for the key and throws 429 when the window limit is passed.
     */
    public void checkAllowed(String key) {
        long now = System.currentTimeMillis();
        Window window = windows.compute(key, (k, existing) -> {
            if (existing == null || now - existing.startMillis() >= windowMillis) {
                return new Window(now, 1);
            }
            return new Window(existing.startMillis(), existing.count() + 1);
        });
        if (windows.size() > 1000) {
            removeExpired(now);
        }
        if (window.count() > maxAttempts) {
            throw new RateLimitExceededException("Too many login attempts. Try again later.");
        }
    }

    /**
     * Clears the counter for the key after a successful login.
     */
    public void reset(String key) {
        windows.remove(key);
    }

    private void removeExpired(long now) {
        windows.entrySet().removeIf(e -> now - e.getValue().startMillis() >= windowMillis);
    }

    private record Window(long startMillis, int count) {
    }
}
