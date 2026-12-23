// An Android SMS Retriever app hash: 11 characters of base64. Anything else is ignored so callers can't add text to the SMS.
const APP_HASH_PATTERN = /^[A-Za-z0-9+/]{11}$/

// The mobile apps send their own hash as `token` (from the SMS Retriever plugin), so each app's OTP SMS ends with its
// own hash. An app sends `token: ''` when the OTP goes to a number that is not on this phone.
// Returns '' when there is no valid hash (web portal, empty or missing token), and then no hash is sent to MSG91.
export const getAppHash = (token: unknown): string =>
    typeof token === 'string' && APP_HASH_PATTERN.test(token) ? token : ''
