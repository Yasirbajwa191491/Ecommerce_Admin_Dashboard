// Shared map utilities for routing and coordinate handling
import { useMemo } from 'react';

export interface AddressWithIndex {
    address: any;
    originalIndex: number;
}

export interface RouteData {
    geometry: any;
    distance: number;
    duration: number;
    legs?: any[];
    validAddressMapping: AddressWithIndex[];
}

// Helper function to get valid addresses with their original indices
export const getValidAddressesWithIndices = (addresses: any[]): AddressWithIndex[] => {
    const validAddresses: AddressWithIndex[] = [];

    addresses.forEach((addr, index) => {
        if (addr &&
            addr.latitude &&
            addr.longitude &&
            addr.latitude !== "" &&
            addr.longitude !== "" &&
            !isNaN(parseFloat(addr.latitude)) &&
            !isNaN(parseFloat(addr.longitude))
        ) {
            validAddresses.push({ address: addr, originalIndex: index });
        }
    });

    return validAddresses;
};

// Helper function to get valid addresses for routing (legacy compatibility)
export const getValidAddresses = (addresses: any[]) => {
    return addresses.filter(addr =>
        addr &&
        addr.latitude &&
        addr.longitude &&
        addr.latitude !== "" &&
        addr.longitude !== "" &&
        !isNaN(parseFloat(addr.latitude)) &&
        !isNaN(parseFloat(addr.longitude))
    );
};

// Calculate distance between two points using Haversine formula
function calculateHaversineDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = 
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c; // Distance in km
}

// Simple rate limiting for map API calls
const mapApiCallTracker = {
    calls: [] as number[],
    maxCallsPerMinute: 60, // Adjust based on your Mapbox plan

    canMakeCall(): boolean {
        const now = Date.now();
        const oneMinuteAgo = now - 60000;

        // Remove calls older than 1 minute
        this.calls = this.calls.filter(timestamp => timestamp > oneMinuteAgo);

        // Check if we're under the limit
        if (this.calls.length >= this.maxCallsPerMinute) {
            return false;
        }

        // Record this call
        this.calls.push(now);
        return true;
    }
};

// Consolidated route fetching function with caching and rate limiting
export const fetchRouteData = async (addresses: any[]): Promise<RouteData | null> => {
    const validAddressesWithIndices = getValidAddressesWithIndices(addresses);

    if (validAddressesWithIndices.length < 2) {
        return null;
    }

        const coords = validAddressesWithIndices
        .map(({ address }, index) => {
            // Strip any non-numeric characters except decimal points and minus signs
            const cleanLngStr = String(address.longitude).replace(/[^-0-9.]/g, '');
            const cleanLatStr = String(address.latitude).replace(/[^-0-9.]/g, '');
            
            const cleanLng = parseFloat(cleanLngStr);
            const cleanLat = parseFloat(cleanLatStr);
            
            // Validate coordinates
            if (isNaN(cleanLng) || isNaN(cleanLat)) {
                console.error(`[MapAPI] Invalid coordinates at index ${index}:`, { 
                    original: { lng: address.longitude, lat: address.latitude },
                    cleaned: { lng: cleanLngStr, lat: cleanLatStr },
                    parsed: { lng: cleanLng, lat: cleanLat }
                });
                return null;
            }
            
            // Validate coordinate ranges (longitude: -180 to 180, latitude: -90 to 90)
            if (cleanLng < -180 || cleanLng > 180 || cleanLat < -90 || cleanLat > 90) {
                console.error(`[MapAPI] Coordinates out of valid range at index ${index}:`, { lng: cleanLng, lat: cleanLat });
                return null;
            }
            
            return `${cleanLng},${cleanLat}`;
        })
        .filter(coord => coord !== null)
        .join(';');



    // Create cache key from coordinates
    const cacheKey = `route:${coords}`;
    
    // Try to get cached result first
    const { cache } = await import('../../../../lib/utils/cache');
    const cachedResult = cache.get(cacheKey) as RouteData | null;
    
    if (cachedResult) {
        // Return cached result with updated validAddressMapping for current request
        return {
            ...cachedResult,
            validAddressMapping: validAddressesWithIndices
        };
    }

    // Check rate limiting before making API call
    if (!mapApiCallTracker.canMakeCall()) {
        return null;
    }

    // Validate coordinate string before making API call
    if (!coords || coords.split(';').length < 2) {
        console.error('[MapAPI] Not enough valid coordinates for routing:', coords);
        return null;
    }

    // Parse coordinate pairs for distance calculations
    const coordPairs = coords.split(';').map(coord => {
        const [lng, lat] = coord.split(',').map(parseFloat);
        return { lng, lat };
    });

    // Calculate approximate total distance using Haversine formula
    const calculateTotalDistance = () => {
        let totalDistance = 0;
        for (let i = 0; i < coordPairs.length - 1; i++) {
            totalDistance += calculateHaversineDistance(
                coordPairs[i].lat, coordPairs[i].lng,
                coordPairs[i + 1].lat, coordPairs[i + 1].lng
            );
        }
        return totalDistance;
    };

    const totalDistance = calculateTotalDistance();

    // Mapbox has a limit of approximately 25,000 km for driving routes
    const maxDistance = 25000; // km
    if (totalDistance > maxDistance) {
        console.warn(`[MapAPI] Route distance (${totalDistance.toFixed(2)} km) exceeds Mapbox limit (${maxDistance} km). Skipping API call.`);
        return {
            geometry: null,
            distance: totalDistance * 1000, // Convert to meters
            duration: totalDistance * 60, // Rough estimate: 60 seconds per km
            legs: [],
            validAddressMapping: validAddressesWithIndices
        };
    }

    const apiUrl = `https://api.mapbox.com/directions/v5/mapbox/driving/${coords}?geometries=geojson&access_token=${process.env.NEXT_PUBLIC_MAPBOX_TOKEN}`;

    try {
        const startTime = Date.now();
        const res = await fetch(apiUrl);
        const fetchDuration = Date.now() - startTime;

        if (!res.ok) {
            console.error(`[MapAPI] Mapbox API call failed with status: ${res.status} ${res.statusText} (${fetchDuration}ms)`);
            console.error('[MapAPI] Failed URL:', apiUrl.substring(0, 150) + '...');
            
            // Try to get error details from response
            let errorMessage = '';
            try {
                const errorData = await res.text();
                console.error('[MapAPI] Error response:', errorData);
                errorMessage = errorData;
            } catch (e) {
                console.error('[MapAPI] Could not read error response');
            }
            
            // If it's a distance limitation error, return a fallback result
            if (res.status === 422 && errorMessage.includes('distance limitation')) {
                console.warn('[MapAPI] Route exceeds distance limit, returning approximate values');
                const fallbackDistance = calculateTotalDistance();
                
                return {
                    geometry: null,
                    distance: fallbackDistance * 1000, // Convert to meters
                    duration: fallbackDistance * 60, // Rough estimate: 60 seconds per km
                    legs: [],
                    validAddressMapping: validAddressesWithIndices
                };
            }
            
            return null;
        }

        const data = await res.json();

        // Check if the response has routes and at least one route
        if (!data.routes || !Array.isArray(data.routes) || data.routes.length === 0) {
            return null;
        }

        const route = data.routes[0];

        // Validate route has required properties
        if (!route || !route.geometry || !route.distance || !route.duration) {
            return null;
        }

        const routeData: RouteData = {
            geometry: route.geometry,
            distance: route.distance,
            duration: route.duration,
            legs: route.legs,
            validAddressMapping: validAddressesWithIndices
        };

        // Cache the result for 30 minutes (routes don't change frequently)
        cache.set(cacheKey, {
            geometry: route.geometry,
            distance: route.distance,
            duration: route.duration,
            legs: route.legs,
            validAddressMapping: [] // Don't cache the mapping as it's request-specific
        }, 30 * 60 * 1000);

        return routeData;
    } catch (error) {
        console.error('[MapAPI] Error in fetchRouteData:', error);
        return null;
    }
};

// Custom hook to memoize coordinates only (for MapView)
export const useCoordinates = (addresses: any[]) => {
    return useMemo(() => {
        const coordinates = addresses
            .filter(address =>
                address &&
                address.latitude &&
                address.longitude &&
                address.latitude !== "" &&
                address.longitude !== "" &&
                !isNaN(parseFloat(address.latitude)) &&
                !isNaN(parseFloat(address.longitude))
            )
            .map(address => ({
                lat: parseFloat(address.latitude),
                lng: parseFloat(address.longitude),
                name: address.name || '',
                feedName: address.feedName || '',
                country: address.country || '',
                firstLineAddress: address.firstLineAddress || ''
            }));

        // Create a string representation for deep comparison
        const coordString = coordinates
            .map(coord => `${coord.lat},${coord.lng}`)
            .join('|');

        return { coordinates, coordString };
    }, [addresses]);
};

/**
 * Format duration in minutes to a human-readable format with hours and minutes
 * @param minutes - Duration in minutes
 * @returns Formatted string like "1h 30min" or "45min"
 */
export function formatDuration(minutes: number): string {
    // Round to avoid floating point precision issues
    const roundedMinutes = Math.round(minutes);

    if (roundedMinutes < 60) {
        return `${roundedMinutes}min`;
    }

    const hours = Math.floor(roundedMinutes / 60);
    const remainingMinutes = roundedMinutes % 60;

    if (remainingMinutes === 0) {
        return `${hours}h`;
    }

    return `${hours}h ${remainingMinutes}min`;
}