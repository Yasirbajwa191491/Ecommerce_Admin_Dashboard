import { useEffect, useState } from "react";

// Define types for Google Maps (New API)
interface GoogleMapsAPI {
    maps: {
        places: {
            PlaceAutocompleteElement: any;
            AutocompleteSuggestion: any;
        };
        event: {
            clearInstanceListeners: (instance: any) => void;
        };
        importLibrary: (library: string) => Promise<any>;
    };
}

// Global state to track Google Maps loading across all components
let isGoogleMapsLoading = false;
let isGoogleMapsLoaded = false;
let googleMapsLoadError = false;
const loadingCallbacks: Array<(loaded: boolean, error: boolean) => void> = [];

export function useGoogleMaps() {
    const [isLoaded, setIsLoaded] = useState(isGoogleMapsLoaded);
    const [hasError, setHasError] = useState(googleMapsLoadError);

    useEffect(() => {
        // If already loaded or errored, set state immediately
        if (isGoogleMapsLoaded) {
            setIsLoaded(true);
            return;
        }

        if (googleMapsLoadError) {
            setHasError(true);
            return;
        }

        // Check if Google is already available
        const googleApi = (window as any).google as GoogleMapsAPI | undefined;
        if (googleApi && googleApi.maps && googleApi.maps.places) {
            isGoogleMapsLoaded = true;
            setIsLoaded(true);
            return;
        }

        // Add this component's callback to the list
        const callback = (loaded: boolean, error: boolean) => {
            setIsLoaded(loaded);
            setHasError(error);
        };
        loadingCallbacks.push(callback);

        // If not already loading, start loading
        if (!isGoogleMapsLoading) {
            loadGoogleMapsScript();
        }

        // Cleanup: remove callback when component unmounts
        return () => {
            const index = loadingCallbacks.indexOf(callback);
            if (index > -1) {
                loadingCallbacks.splice(index, 1);
            }
        };
    }, []);

    return {
        isLoaded,
        hasError,
        isLoading: isGoogleMapsLoading && !isGoogleMapsLoaded && !googleMapsLoadError
    };
}

function loadGoogleMapsScript() {
    if (isGoogleMapsLoading || isGoogleMapsLoaded || googleMapsLoadError) {
        return;
    }

    isGoogleMapsLoading = true;

    // Check for existing script
    const existingScript = document.querySelector('#google-places-script');
    if (existingScript) {
        // Script exists, check if it's already loaded
        const googleApi = (window as any).google as GoogleMapsAPI | undefined;
        if (googleApi && googleApi.maps && googleApi.maps.places) {
            handleScriptLoad();
            return;
        }

        // Add listeners to existing script
        const handleLoad = () => {
            handleScriptLoad();
            existingScript.removeEventListener('load', handleLoad);
        };

        const handleError = () => {
            handleScriptError();
            existingScript.removeEventListener('error', handleError);
        };

        existingScript.addEventListener('load', handleLoad);
        existingScript.addEventListener('error', handleError);
        return;
    }

    // Create new script
    const script = document.createElement('script');
    script.id = 'google-places-script';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${process.env.NEXT_PUBLIC_GOOGLE_AUTOCOMPLETE}&libraries=places&loading=async`;
    script.async = true;
    script.defer = true;

    script.onload = handleScriptLoad;
    script.onerror = handleScriptError;

    document.head.appendChild(script);
}

function handleScriptLoad() {
    isGoogleMapsLoading = false;
    isGoogleMapsLoaded = true;

    // Notify all components
    loadingCallbacks.forEach(callback => callback(true, false));
}

function handleScriptError() {
    isGoogleMapsLoading = false;
    googleMapsLoadError = true;

    console.warn('Failed to load Google Places API. Address input will work as a regular text field.');

    // Notify all components
    loadingCallbacks.forEach(callback => callback(false, true));
}