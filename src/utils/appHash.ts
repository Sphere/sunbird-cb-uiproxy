import { CONSTANTS } from './env'

// An Android SMS Retriever app hash: 11 characters of base64. Anything else is ignored so callers can't add text to the SMS.
const APP_HASH_PATTERN = /^[A-Za-z0-9+/]{11}$/

// Used when an app sends no valid `token` (older app versions), keyed by the `appId` the app sends.
const FALLBACK_APP_HASH: { [appId: string]: string } = {
    'com.aastrika.sphere': CONSTANTS.MSG91_APP_HASH_SPHERE,
    'org.aastrika.ekshamata': CONSTANTS.MSG91_APP_HASH_EKSHAMATA,
}

// The mobile apps send their own hash as `token` (from the SMS Retriever plugin), so each app's OTP SMS ends with its
// own hash. Returns '' when there is none (web portal, unknown app), and then no hash is sent to MSG91.
export const getAppHash = (token: unknown, appId: unknown): string => {
    if (typeof token === 'string' && APP_HASH_PATTERN.test(token)) {
        return token
    }
    const fallback = typeof appId === 'string' ? FALLBACK_APP_HASH[appId] || '' : ''
    return APP_HASH_PATTERN.test(fallback) ? fallback : ''
}
