// Simple in-memory cache for API operations

// src/lib/cache.ts
import { createHash } from 'crypto';
interface CacheEntry {
    value: unknown;
    timestamp: number;
    expiresAt: number;
}

class SimpleCache {
    private cache = new Map<string, CacheEntry>();
    private defaultTTL = 5 * 60 * 1000; // 5 minutes

    set(key: string, value: unknown, ttl?: number): void {
        const now = Date.now();
        const expirationTime = ttl ?? this.defaultTTL;

        this.cache.set(key, {
            value,
            timestamp: now,
            expiresAt: now + expirationTime
        });

        // Clean up expired entries periodically
        if (this.cache.size > 100) {
            this.cleanup();
        }
    }

    get(key: string): unknown | null {
        const entry = this.cache.get(key);

        if (!entry) {
            return null;
        }

        // Check if expired
        if (Date.now() > entry.expiresAt) {
            this.cache.delete(key);
            return null;
        }

        return entry.value;
    }

    delete(key: string): boolean {
        return this.cache.delete(key);
    }

    clear(): void {
        this.cache.clear();
    }

    private cleanup(): void {
        const now = Date.now();
        for (const [key, entry] of this.cache.entries()) {
            if (now > entry.expiresAt) {
                this.cache.delete(key);
            }
        }
    }

    size(): number {
        return this.cache.size;
    }
}

// Export singleton instance
export const cache = new SimpleCache();

// Utility function to generate cache keys
export function generateCacheKey(...parts: (string | undefined)[]): string {
    return parts
        .filter(part => part !== undefined && part !== null)
        .join(':');
}



// src/lib/utils/cache.ts
interface CachedUser {
    id: string;
    name: string;
    firstName: string;
    lastName: string;
    email: string;
    activeOperatorId: string | null;
    emailVerified: boolean;
    image: string | null;
    // Operator details
    activeOperatorCurrency?: string;
    activeOperatorCountry?: string;
    activeOperatorTimezone?: string;
    // Add timestamp for cache validation
    cachedAt: number;
}

const userCache = new Map<string, CachedUser>();
const CACHE_TTL = 15 * 60 * 1000; // 15 minutes

export function cacheUser(user: Omit<CachedUser, 'cachedAt'>): string {
    const hash = createHash('sha256').update(JSON.stringify(user)).digest('hex');
    userCache.set(hash, { ...user, cachedAt: Date.now() });
    return hash;
}

export function getCachedUser(hash: string): CachedUser | null {
    const cached = userCache.get(hash);
    if (!cached) return null;

    // Check if cache is expired
    if (Date.now() - cached.cachedAt > CACHE_TTL) {
        userCache.delete(hash);
        return null;
    }

    return cached;
}
export function invalidateUserCache(userId: string): void {
    for (const [hash, cachedUser] of userCache.entries()) {
        if (cachedUser.id === userId) {
            userCache.delete(hash);
        }
    }
}