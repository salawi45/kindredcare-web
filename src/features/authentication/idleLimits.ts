/**
 * Automatic sign-out. The API ends a session after 15 minutes without a request (D-043),
 * and the screen must not show data for longer than that (D-051). If D-043's limit
 * changes, change both values here.
 */
export const ASK_AFTER_MS = 13 * 60 * 1000
export const SIGN_OUT_AFTER_MS = 15 * 60 * 1000
