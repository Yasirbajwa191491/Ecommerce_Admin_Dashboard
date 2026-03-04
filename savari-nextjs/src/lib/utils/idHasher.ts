import crypto from 'crypto';
import Hashids from 'hashids';

// Initialize Hashids (for reversible encoding)
const hashids = new Hashids(process.env.HASHIDS_SALT || 'your-secret-salt', 8);

const algorithm = 'aes-128-cbc';
let key: Buffer;
if (typeof window === 'undefined') {

    if (!process.env.BETTER_AUTH_SECRET) {
        throw new Error('BETTER_AUTH_SECRET environment variable is required');
    }

    key = crypto.scryptSync(process.env.BETTER_AUTH_SECRET, 'custom-strong-salt-value', 16);
}

/**
 * Encrypt a string using AES
 */
export function encryptString(text: string): string {
    if (typeof window !== 'undefined') {
        throw new Error('decryptString can only be used server-side');
    }
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(algorithm, key, iv);

    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const ivHex = iv.toString('hex');

    // Prepend IV to encrypted string for use in decryption
    return `${ivHex}:${encrypted}`;
}


/**
 * Decrypt an AES-encrypted string
 */
export function decryptString(encryptedText: string): string {
    if (typeof window !== 'undefined') {
        throw new Error('decryptString can only be used server-side');
    }
    const [ivHex, encrypted] = encryptedText.split(':');
    if (!ivHex || !encrypted) throw new Error('Invalid encrypted format');

    const iv = Buffer.from(ivHex, 'hex');
    const decipher = crypto.createDecipheriv(algorithm, key, iv);

    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
}



/**
 * Encodes a numeric ID into a hashed string (reversible)
 * Example: 123 → "xk2d9LmW"
 */
export function encodeId(id: number): string {
    if (typeof id !== 'number') {
        throw new Error('ID must be a number');
    }
    return hashids.encode(id);
}

/**
 * Decodes a hashed string back to the original ID
 * Example: "xk2d9LmW" → 123
 * @throws Error if decoding fails
 */
export function decodeId(hashedId: string): number {
    const decoded = hashids.decode(hashedId);
    if (decoded.length === 0 || decoded[0] === undefined) {
        throw new Error('Invalid hashed ID');
    }
    return decoded[0] as number; // Explicitly cast to number
}

/**
 * Encodes a UUID string into a hashed string
 * For UUIDs, we'll use a one-way hash since they're too long for Hashids
 * Example: "550e8400-e29b-41d4-a716-446655440000" → "a1b2c3d4e5f6"
 */
export function encodeUuid(uuid: string): string {
    if (typeof uuid !== 'string' || !uuid) {
        throw new Error('UUID must be a non-empty string');
    }

    if (!isValidUuid(uuid)) {
        throw new Error('Invalid UUID format');
    }

    // Create a hash of the UUID and take first 12 characters
    const hash = crypto.createHash('sha256').update(uuid).digest('hex');
    return hash.substring(0, 12);
}

/**
 * One-way hash (SHA-256) for irreversible hashing (e.g., auth tokens)
 * Example: "123" → "a665a459..."
 */
export function hashId(id: string): string {
    return crypto.createHash('sha256').update(id).digest('hex');
}

/**
 * Creates a hash for operator UUIDs
 * This is a one-way hash suitable for operator ID hashing
 */
export function createOperatorHash(operatorId: string): string {
    if (typeof operatorId !== 'string' || !operatorId) {
        throw new Error('Operator ID must be a non-empty string');
    }

    if (!isValidUuid(operatorId)) {
        throw new Error('Invalid operator ID format');
    }

    // Create a hash of the operator ID and take first 16 characters
    const hash = crypto.createHash('sha256').update(operatorId).digest('hex');
    return hash.substring(0, 16);
}

/**
 * Validates if a string is a valid UUID
 */
export function isValidUuid(uuid: string): boolean {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(uuid);
}

/**
 * For operator ID hashing, we need a different approach since we can't decode UUIDs
 * This function creates a hash that can be used to verify operator IDs
 */
export function hashOperatorId(operatorId: string): string {
    return createOperatorHash(operatorId);
}