'use client';

import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import Map, { FullscreenControl, Layer, Marker, NavigationControl, Popup, Source } from 'react-map-gl/mapbox';
import FinishPin from '~/components/Icons/FinishPin';
import StartPin from '~/components/Icons/StartPin';
import StopPin from '~/components/Icons/StopPin';
import { useOperatorCountry } from '~/hooks/queries/use-auth';
import { type Address } from '~/types/job';
import { fetchRouteData, formatDuration, useCoordinates } from './mapUtils';

type SelectedMarker = { address: Address; index: number } | null;

interface MapViewProps {
    addresses: Address[];
    className?: string;
    // New props for editable mode
    editable?: boolean;
    onMarkerDrag?: (lat: number, lng: number, index?: number) => void;
    height?: string;
}

function convertDistanceOperatorBasedOnCountry(distance: string, country: string) {
    const distanceNumber = parseFloat(distance);

    // Check for invalid input
    if (isNaN(distanceNumber)) {
        return distance + " km";
    }

    // Only convert to miles for countries that use miles (GB and US)
    if (country === "GB" || country === "US") {
        return (distanceNumber * 0.621371).toFixed(2) + " miles";
    }

    // Australia (AU) and United Arab Emirates (AE) use kilometers
    return distanceNumber.toFixed(2) + " km";
}

export default function MapView({
    addresses,
    className,
    editable = false,
    onMarkerDrag,
    height = 'h-[300px]'
}: MapViewProps) {
    const mapRef = useRef<any>(null);
    const [route, setRoute] = useState<any>(null);
    const [distance, setDistance] = useState<string | null>(null);
    const [duration, setDuration] = useState<string | null>(null);
    const [selectedMarker, setSelectedMarker] = useState<SelectedMarker>(null);
    const [isDragging, setIsDragging] = useState(false);

    // Previous coordinates string for comparison
    const [prevCoordString, setPrevCoordString] = useState<string>('');

    // Get operator country for distance conversion
    const operatorCountry = useOperatorCountry();

    // Get coordinates with memoization using shared utility
    const { coordinates, coordString } = useCoordinates(addresses);

    // For editable mode, use first address or default to Dubai
    const defaultLat = 51.5072;
    const defaultLng = 0.1276;

    const editableMarkerPosition = useMemo(() => {
        if (!editable) return null;

        const firstAddress = addresses[0];
        if (firstAddress?.latitude && firstAddress?.longitude &&
            firstAddress.latitude !== "" && firstAddress.longitude !== "" &&
            !isNaN(parseFloat(firstAddress.latitude)) &&
            !isNaN(parseFloat(firstAddress.longitude))) {
            return {
                lat: parseFloat(firstAddress.latitude),
                lng: parseFloat(firstAddress.longitude)
            };
        }
        return { lat: defaultLat, lng: defaultLng };
    }, [editable, addresses, defaultLat, defaultLng]);

    // Memoize validAddresses based on the addresses array
    const validAddresses = useMemo(() => {
        return addresses.filter(address =>
            address &&
            address.latitude &&
            address.longitude &&
            address.latitude !== "" &&
            address.longitude !== "" &&
            !isNaN(parseFloat(address.latitude)) &&
            !isNaN(parseFloat(address.longitude))
        );
    }, [addresses]);

    const zoomToSelectedLoc = (e: any, address: Address, index: number) => {
        // stop event bubble-up which triggers unnecessary events
        e.stopPropagation();
        setSelectedMarker({ address, index });
        if (mapRef.current) {
            const lat = parseFloat(address.latitude);
            const lng = parseFloat(address.longitude);

            // Safety check for coordinates
            if (!isNaN(lat) && !isNaN(lng)) {
                mapRef.current.flyTo({ center: [lng, lat], zoom: 10 });
            }
        }
    };

    // Handle marker drag for editable mode
    const handleMarkerDragStart = () => {
        setIsDragging(true);
    };

    const handleMarkerDragEnd = (event: any, index?: number) => {
        setIsDragging(false);
        const { lng, lat } = event.lngLat;

        if (onMarkerDrag) {
            onMarkerDrag(lat, lng, index);
        }

    };

    // Handle map click for editable mode
    const handleMapClick = (event: any) => {
        if (!editable || !onMarkerDrag) return;

        const { lng, lat } = event.lngLat;
        onMarkerDrag(lat, lng, 0);
    };

    // Auto-scroll/zoom to fit addresses on map
    useEffect(() => {
        if (!mapRef.current || validAddresses.length === 0 || editable) return;

        const map = mapRef.current;

        // Function to perform the auto-scroll
        const performAutoScroll = () => {
            if (validAddresses.length === 1) {
                // Single address: zoom to that point
                const address = validAddresses[0];
                if (address && address.longitude && address.latitude) {
                    const lat = parseFloat(address.latitude);
                    const lng = parseFloat(address.longitude);

                    if (!isNaN(lat) && !isNaN(lng)) {
                        map.flyTo({
                            center: [lng, lat],
                            zoom: 14,
                            duration: 1000
                        });
                    }
                }
            } else {
                // Multiple addresses: fit bounds to include all points
                const bounds = validAddresses.reduce((bounds, address) => {
                    const lat = parseFloat(address.latitude);
                    const lng = parseFloat(address.longitude);

                    if (!isNaN(lat) && !isNaN(lng)) {
                        return bounds.extend([lng, lat]);
                    }
                    return bounds;
                }, new mapboxgl.LngLatBounds());

                if (!bounds.isEmpty()) {
                    map.fitBounds(bounds, {
                        padding: 50,
                        duration: 1000,
                        maxZoom: 15
                    });
                }
            }
        };

        // Check if map is loaded and ready
        if (map.isStyleLoaded()) {
            performAutoScroll();
        } else {
            // Wait for map to be fully loaded
            const handleMapLoad = () => {
                performAutoScroll();
                map.off('load', handleMapLoad);
            };

            map.on('load', handleMapLoad);

            // Also try with a longer timeout as fallback
            const timer = setTimeout(() => {
                if (map.isStyleLoaded()) {
                    performAutoScroll();
                }
            }, 500);

            return () => {
                clearTimeout(timer);
                map.off('load', handleMapLoad);
            };
        }
    }, [validAddresses, editable]);

    useEffect(() => {
        // Skip routing for editable mode
        if (editable) return;

        // Only make API call if coordinates actually changed
        if (coordString === prevCoordString) {
            return;
        }

        if (coordinates.length < 2) {
            setRoute(null);
            setDistance(null);
            setDuration(null);
            return;
        }

        setPrevCoordString(coordString);

        const fetchRoute = async () => {
            try {
                const routeData = await fetchRouteData(addresses);

                if (!routeData) {

                    setRoute(null);
                    setDistance(null);
                    setDuration(null);
                    return;
                }

                setRoute(routeData.geometry);
                setDistance((routeData.distance / 1000).toFixed(2));
                setDuration((routeData.duration / 60).toFixed(2));
            } catch (error) {
                setRoute(null);
                setDistance(null);
                setDuration(null);
            }
        };

        fetchRoute();
    }, [coordString, coordinates, prevCoordString, editable, addresses]);

    // Determine initial view state
    const initialViewState = useMemo(() => {
        if (editable && editableMarkerPosition) {
            return {
                longitude: editableMarkerPosition.lng,
                latitude: editableMarkerPosition.lat,
                zoom: 12,
            };
        }

        // For non-editable mode, use a default view that will be overridden by auto-scroll
        // We don't try to calculate bounds here as the map might not be ready
        return {
            longitude: 0.1276,
            latitude: 51.5072,
            zoom: 5,
        };
    }, [editable, editableMarkerPosition]);

    return (
        <div className={`w-full relative ${height} ${className || ''}`}>
            {/* Distance/Duration info - only for non-editable mode */}
            {!editable && (
                <div className="text-lg font-medium absolute top-2 left-2 px-2 z-50 bg-white">
                    {distance && duration && (
                        <>
                            🛣️ Distance: {convertDistanceOperatorBasedOnCountry(distance, operatorCountry)} | ⏱️ Duration: {formatDuration(Number(duration))}
                        </>
                    )}
                </div>
            )}

            <Map
                ref={mapRef}
                initialViewState={initialViewState}
                mapboxAccessToken={process.env.NEXT_PUBLIC_MAPBOX_TOKEN}
                mapStyle="mapbox://styles/mapbox/streets-v11"
                style={{ width: '100%', height: editable ? '100%' : 'calc(100% - 32px)' }}
                onClick={editable ? handleMapClick : undefined}
            >
                {/* Show route line - only for non-editable mode */}
                {!editable && route && (
                    <Source id="route" type="geojson" data={{ type: 'Feature', geometry: route, properties: {} }}>
                        <Layer
                            id="route-line"
                            type="line"
                            paint={{
                                'line-color': '#007cbf',
                                'line-width': 4,
                            }}
                        />
                    </Source>
                )}

                {/* Editable mode - single draggable marker */}
                {editable && editableMarkerPosition && (
                    <Marker
                        longitude={editableMarkerPosition.lng}
                        latitude={editableMarkerPosition.lat}
                        draggable={true}
                        onDragStart={handleMarkerDragStart}
                        onDragEnd={(event) => handleMarkerDragEnd(event, 0)}
                    >
                        <div
                            className={`w-6 h-6 bg-red-500 rounded-full border-2 border-white cursor-grab transition-all ${isDragging ? 'scale-125 cursor-grabbing' : 'hover:scale-110'
                                }`}
                            style={{
                                boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
                            }}
                        />
                    </Marker>
                )}

                {/* Non-editable mode - multiple markers with custom pins */}
                {!editable && validAddresses.map((address, i) => {
                    const lat = parseFloat(address.latitude);
                    const lng = parseFloat(address.longitude);

                    // Additional safety check to prevent NaN coordinates
                    if (isNaN(lat) || isNaN(lng)) {
                        return null;
                    }

                    return (
                        <Marker key={i} longitude={lng} latitude={lat}>
                            {selectedMarker && selectedMarker.index === i ? (
                                <Popup
                                    offset={25}
                                    latitude={lat}
                                    longitude={lng}
                                    onClose={() => {
                                        setSelectedMarker(null);
                                    }}
                                    closeButton={false}
                                >
                                    <h3 className='text-lg font-medium mb-3'>{selectedMarker.address.name}</h3>
                                    <div>
                                        <label className='text-base'>Position: </label>
                                        <span className='text-sm'>{selectedMarker.address.feedName}</span>
                                        <br />
                                        <label className='text-base'>Country: </label>
                                        <span className='text-sm'>{selectedMarker.address.country}</span>
                                        <br />
                                        <label className='text-base'>Address: </label>
                                        <span className='text-sm'>{selectedMarker.address.firstLineAddress}</span>
                                    </div>
                                </Popup>
                            ) : null}
                            <div onClick={(e) => zoomToSelectedLoc(e, address, i)}>
                                {i == 0 && <StartPin />}
                                {i == addresses.length - 1 && <FinishPin />}
                                {i != 0 && i != addresses.length - 1 && addresses.length > 2 && <StopPin />}
                            </div>
                        </Marker>
                    );
                })}

                {/* Navigation controls */}
                <NavigationControl position="top-right" />

                {/* Fullscreen only for non-editable mode */}
                {!editable && <FullscreenControl position="bottom-right" />}
            </Map>
        </div>
    );
}