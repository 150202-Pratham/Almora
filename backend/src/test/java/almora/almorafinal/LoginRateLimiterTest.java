package almora.almorafinal;

import almora.almorafinal.Config.LoginRateLimiter;
import almora.almorafinal.common.exception.RateLimitExceededException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class LoginRateLimiterTest {

    @Test
    void allowsUpToLimitAndBlocksNextAttempt() {
        LoginRateLimiter limiter = new LoginRateLimiter(5, 60_000L);

        for (int i = 0; i < 5; i++) {
            assertDoesNotThrow(() -> limiter.checkAllowed("127.0.0.1|alice@example.com"));
        }
        assertThrows(RateLimitExceededException.class, () -> limiter.checkAllowed("127.0.0.1|alice@example.com"));
    }

    @Test
    void keysAreIndependent() {
        LoginRateLimiter limiter = new LoginRateLimiter(2, 60_000L);

        limiter.checkAllowed("ip1|alice@example.com");
        limiter.checkAllowed("ip1|alice@example.com");
        assertThrows(RateLimitExceededException.class, () -> limiter.checkAllowed("ip1|alice@example.com"));
        assertDoesNotThrow(() -> limiter.checkAllowed("ip2|alice@example.com"));
    }

    @Test
    void resetClearsTheCounter() {
        LoginRateLimiter limiter = new LoginRateLimiter(2, 60_000L);

        limiter.checkAllowed("key");
        limiter.checkAllowed("key");
        limiter.reset("key");
        assertDoesNotThrow(() -> limiter.checkAllowed("key"));
    }

    @Test
    void newWindowStartsAfterWindowEnds() {
        LoginRateLimiter limiter = new LoginRateLimiter(1, 0L);

        assertDoesNotThrow(() -> limiter.checkAllowed("key"));
        assertDoesNotThrow(() -> limiter.checkAllowed("key"));
    }
}
