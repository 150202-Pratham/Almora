package almora.almorafinal.common.validation;

import almora.almorafinal.common.exception.BadRequestException;

import java.util.regex.Pattern;

/**
 * Validates email addresses that arrive as plain query parameters.
 *
 * <p>Bean Validation constraints ({@code @Email}) are not applied to controller method parameters
 * in this application - only to {@code @Valid @RequestBody} payloads - so an annotated request
 * parameter would silently accept any string. Endpoints that identify a caller by email use this
 * instead, which keeps the check and its error response identical everywhere.
 */
public final class Emails {

    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");

    private Emails() {
    }

    /**
     * @return the email trimmed of surrounding whitespace
     * @throws BadRequestException (400) when the value is missing or is not an email address
     */
    public static String requireValid(String email) {
        String normalized = email != null ? email.trim() : "";
        if (!EMAIL_PATTERN.matcher(normalized).matches()) {
            throw new BadRequestException("A valid email query parameter is required");
        }
        return normalized;
    }
}
