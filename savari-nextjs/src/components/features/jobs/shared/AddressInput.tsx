import { PencilIcon } from 'lucide-react';
import React, { useEffect, useRef, useState } from "react";
import { useFormContext } from 'react-hook-form';
import { FormControl, FormField, FormItem } from '~/components/ui/form';
import { Input } from '~/components/ui/input';
import { useOperatorCountry } from '~/hooks/queries/use-auth';
import { useGoogleMaps } from '~/hooks/use-google-maps';
import AddressEditDialog from './AddressEditDialog';
import './AddressInput.css';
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

interface AddressNameOptions {
    originalName: string;
    formattedAddress?: string;
    city?: string;
    postalCode?: string;
    county?: string;
}

/**
 * Generates a clean address name by filtering out duplicate words and avoiding redundancy
 */
function generateCleanAddressName({
    originalName,
    formattedAddress,
    city,
    postalCode,
    county
}: AddressNameOptions): string {
    // Helper function to filter words from baseName that already exist in other address components
    const filterExistingWords = (baseName: string, ...addressComponents: (string | undefined)[]): string => {
        if (!baseName) return '';

        // Road/street abbreviation equivalents (for matching purposes only)
        const roadEquivalents: Record<string, string[]> = {
            'road': ['rd', 'road'],
            'street': ['st', 'street'],
            'avenue': ['ave', 'avenue'],
            'lane': ['ln', 'lane'],
            'drive': ['dr', 'drive'],
            'court': ['ct', 'court'],
            'place': ['pl', 'place'],
            'boulevard': ['blvd', 'boulevard']
        };

        // Helper to check if two words are equivalent road terms
        const areEquivalentRoadTerms = (word1: string, word2: string): boolean => {
            const lower1 = word1.trim().toLowerCase();
            const lower2 = word2.trim().toLowerCase();

            for (const variants of Object.values(roadEquivalents)) {
                if (variants.includes(lower1) && variants.includes(lower2)) {
                    return true;
                }
            }
            return false;
        };

        // Combine all address components for comparison
        const allComponents = addressComponents
            .filter(component => component && component.trim())
            .join(' ')
            .toLowerCase();

        if (!allComponents) return baseName;

        // Get all words from components (excluding numbers and very short words)
        const componentWords = allComponents.split(/\s+/)
            .map(word => word.trim().toLowerCase())
            .filter(word => word.length > 2 && !/^\d+$/.test(word));

        // Filter the base name words
        const baseWords = baseName.split(/\s+/);

        const filteredWords = baseWords.filter(word => {
            const trimmedWord = word.trim();
            const lowercaseWord = trimmedWord.toLowerCase();

            // Always keep numbers
            if (/^\d+$/.test(trimmedWord)) {
                return true;
            }

            // Check if this word exists in components FIRST (before short word check)
            const existsInComponents = componentWords.some(componentWord => {
                // Check for exact matches or partial matches
                if (componentWord === lowercaseWord ||
                    componentWord.includes(lowercaseWord) ||
                    lowercaseWord.includes(componentWord)) {
                    return true;
                }

                // Check for road term equivalents (Rd = Road, St = Street, etc.)
                if (areEquivalentRoadTerms(trimmedWord, componentWord)) {
                    return true;
                }

                return false;
            });

            // If word exists in components, remove it
            if (existsInComponents) {
                return false;
            }

            // Keep very short words (but only if they don't exist in components)
            if (trimmedWord.length <= 2) {
                return true;
            }

            return true;
        });

        return filteredWords.join(' ').trim();
    };

    const filteredName = filterExistingWords(
        originalName,
        formattedAddress,
        city,
        postalCode,
        county
    );

    // Check if filtered name is already contained in formatted address
    const isFilteredNameInFormattedAddress = filteredName && formattedAddress &&
        formattedAddress.toLowerCase().includes(filteredName.toLowerCase());

    // Build the final name with filtered base name and other components
    const nameParts = [
        // Only include filtered name if it's not empty AND not already in formatted address
        filteredName && filteredName.trim() && !isFilteredNameInFormattedAddress ? filteredName : null,
        formattedAddress,
        city,
        postalCode,
        county
    ].filter(part => part && part.trim()); // Remove empty parts

    return nameParts.join(', ');
}

/**
 * Get allowed region codes based on operator country
 * - USA: only USA
 * - UAE: only UAE 
 * - UK: UK + all of Europe
 * - Canada: only Canada
 */
function getCountryRegionCodes(operatorCountry: string): string[] {
    const countryCode = operatorCountry?.toUpperCase();

    switch (countryCode) {
        case 'US':
            return ['US'];
        case 'AE':
            return ['AE'];
        case 'CA':
            return ['CA'];
        case 'GB':
        case 'UK':
            // UK + Major European countries (limited to 15 max for API compliance)`
            return [
                'GB', 'DE', 'FR', 'IT', 'ES', 'NL', 'BE', 'AT', 'CH', 'IE', 'SE', 'NO', 'DK', 'PL', 'PT'
            ];
        default:
            // If country not recognized, allow global search (no restrictions)
            return [];
    }
}

export default function AddressInput({ path }: { path: string }) {
    const { setValue, getValues, trigger } = useFormContext();
    const ref = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
    const [suggestions, setSuggestions] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const operatorCountry = useOperatorCountry();

    // Use the global Google Maps hook
    const { isLoaded: isGoogleLoaded, hasError: googleLoadError } = useGoogleMaps();



    // Fetch place suggestions using the new API
    const fetchSuggestions = async (query: string) => {
        if (!query.trim() || !isGoogleLoaded || googleLoadError) {
            setSuggestions([]);
            setShowSuggestions(false);
            return;
        }

        try {
            setIsLoading(true);
            const googleApi = (window as any).google as GoogleMapsAPI | undefined;
            if (!googleApi) return;

            // Import the new AutocompleteSuggestion library
            const { AutocompleteSuggestion } = await googleApi.maps.importLibrary('places');

            const allowedRegionCodes = getCountryRegionCodes(operatorCountry);
            const options = {
                input: query,
                ...(allowedRegionCodes.length > 0 && { includedRegionCodes: allowedRegionCodes }),
            };

            const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions(options);

            setSuggestions(suggestions || []);
            if (suggestions && suggestions.length > 0) {
                setShowSuggestions(true);
            }
        } catch (error) {
            console.warn('Failed to fetch place suggestions:', error);
            setSuggestions([]);
            setShowSuggestions(false);
        } finally {
            setIsLoading(false);
        }
    };

    // Get place details using place ID
    const getPlaceDetails = async (placeId: string) => {
        try {
            const googleApi = (window as any).google as GoogleMapsAPI | undefined;
            if (!googleApi) return;

            const { PlacesService } = await googleApi.maps.importLibrary('places');
            const service = new PlacesService(document.createElement('div'));

            const request = {
                placeId: placeId,
                fields: ["address_components", "geometry", "formatted_address", "name"],
            };

            return new Promise((resolve, reject) => {
                service.getDetails(request, (place: any, status: any) => {
                    if (status === 'OK' && place) {
                        resolve(place);
                    } else {
                        reject(status);
                    }
                });
            });
        } catch (error) {
            console.warn('Failed to get place details:', error);
            return null;
        }
    };

    const formData = (data: any) => {
        const addressComponents = data?.address_components;
        const componentMap = {
            subPremise: "",
            premise: "",
            street_number: "",
            route: "",
            country: "",
            postal_code: "",
            administrative_area_level_2: "",
            administrative_area_level_1: "",
            locality: "",
        };

        if (addressComponents) {
            for (const component of addressComponents) {
                const componentType = component.types[0];
                if (componentMap.hasOwnProperty(componentType as keyof typeof componentMap)) {
                    componentMap[componentType as keyof typeof componentMap] = component.long_name;
                }
            }
        }

        const formattedAddress =
            `${componentMap.subPremise} ${componentMap.premise} ${componentMap.street_number} ${componentMap.route}`.trim();
        const latitude = data?.geometry?.location?.lat();
        const longitude = data?.geometry?.location?.lng();
        const city = componentMap.locality || componentMap.administrative_area_level_2;
        const county = componentMap.administrative_area_level_1;

        // Set form values using the same structure as PlaceKit
        setValue(`${path}.country`, componentMap.country || '', { shouldDirty: true });
        setValue(`${path}.county`, county || '', { shouldDirty: true });
        setValue(`${path}.postCode`, componentMap.postal_code || '', { shouldDirty: true });
        setValue(`${path}.latitude`, latitude?.toString() || '', { shouldDirty: true });
        setValue(`${path}.longitude`, longitude?.toString() || '', { shouldDirty: true });
        setValue(`${path}.firstLineAddress`, formattedAddress || data?.formatted_address || '', { shouldDirty: true });
        setValue(`${path}.secondLineAddress`, city || '', { shouldDirty: true });

        // Generate clean address name using helper function
        const cleanAddressName = generateCleanAddressName({
            originalName: data?.name || '',
            formattedAddress,
            city,
            postalCode: componentMap.postal_code,
            county
        });

        setValue(`${path}.name`, cleanAddressName, { shouldDirty: true });
        trigger(`${path}.name`);
        trigger(`${path}.latitude`);
        trigger(`${path}.longitude`);
    };

    // Handle suggestion selection
    const handleSuggestionSelect = async (suggestion: any) => {
        const placeId = suggestion.placePrediction?.placeId;
        if (!placeId) return;

        setShowSuggestions(false);
        setIsLoading(true);

        try {
            const placeDetails = await getPlaceDetails(placeId);
            if (placeDetails) {
                formData(placeDetails);
            }
        } catch (error) {
            console.warn('Failed to get place details:', error);
        } finally {
            setIsLoading(false);
        }
    };

    // Debounced function to fetch suggestions
    const debouncedFetchSuggestions = useRef<NodeJS.Timeout | null>(null);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        setValue(`${path}.name`, value, { shouldDirty: true });

        // Clear previous debounced call
        if (debouncedFetchSuggestions.current) {
            clearTimeout(debouncedFetchSuggestions.current);
        }

        // If the input is empty, clear all address values and suggestions
        if (!value.trim()) {
            setValue(`${path}.country`, '', { shouldDirty: true });
            setValue(`${path}.county`, '', { shouldDirty: true });
            setValue(`${path}.postCode`, '', { shouldDirty: true });
            setValue(`${path}.latitude`, '', { shouldDirty: true });
            setValue(`${path}.longitude`, '', { shouldDirty: true });
            setValue(`${path}.firstLineAddress`, '', { shouldDirty: true });
            setValue(`${path}.secondLineAddress`, '', { shouldDirty: true });
            setSuggestions([]);
            setShowSuggestions(false);
            trigger(`${path}.name`);
            return;
        }

        // Debounce the suggestions fetch
        debouncedFetchSuggestions.current = setTimeout(() => {
            fetchSuggestions(value);
        }, 300);
    };

    const handlePencilClick = () => {
        setIsEditDialogOpen(true);
    };

    // Cleanup debounced function on unmount
    useEffect(() => {
        return () => {
            if (debouncedFetchSuggestions.current) {
                clearTimeout(debouncedFetchSuggestions.current);
            }
        };
    }, []);

    // Close suggestions when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (ref.current && !ref.current.contains(event.target as Node)) {
                setShowSuggestions(false);
            }
        };

        if (showSuggestions) {
            document.addEventListener('mousedown', handleClickOutside);
        }

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [showSuggestions]);

    const getPlaceholder = () => {
        if (!isGoogleLoaded && !googleLoadError) {
            return "Loading autocomplete...";
        }
        if (googleLoadError) {
            return "Enter address (autocomplete unavailable)";
        }
        return "Enter address...";
    };

    return (
        <>
            <div className='w-full' ref={ref}>
                <FormField
                    name={`${path}.name`}
                    render={({ field: formField, fieldState }) => (
                        <FormItem>
                            <FormControl>
                                <div className={`${fieldState.error ? 'border border-red-500 rounded' : ''} relative`}>
                                    <div className='relative address-input'>
                                        <Input
                                            {...formField}
                                            ref={(element) => {
                                                formField.ref(element);
                                                inputRef.current = element;
                                            }}
                                            placeholder={getPlaceholder()}
                                            className="pr-10"
                                            autoComplete="off"
                                            onChange={handleInputChange}
                                            disabled={!isGoogleLoaded && !googleLoadError}
                                            onFocus={() => {
                                                if (suggestions.length > 0) {
                                                    setShowSuggestions(true);
                                                }
                                            }}
                                            onKeyDown={(e) => {
                                                // Keep input focused and handle navigation
                                                if (e.key === 'Escape') {
                                                    setShowSuggestions(false);
                                                }
                                            }}
                                        />
                                        <PencilIcon
                                            className='absolute top-2 right-2 cursor-pointer hover:text-blue-600 transition-colors'
                                            size={18}
                                            color='gray'
                                            onClick={handlePencilClick}
                                        />
                                    </div>

                                    {/* Simple Absolute Positioned Suggestions */}
                                    {showSuggestions && suggestions.length > 0 && (
                                        <div className="absolute top-full left-0 right-0 z-[9999] bg-white text-popover-foreground border border-border rounded-md shadow-md max-h-60 overflow-y-auto mt-1">
                                            {isLoading && (
                                                <div className="px-4 py-2 text-muted-foreground text-sm">Loading...</div>
                                            )}
                                            {suggestions.map((suggestion, index) => (
                                                <div
                                                    key={index}
                                                    className="relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-hidden hover:bg-accent hover:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 border-b border-border last:border-b-0"
                                                    onMouseDown={(e) => {
                                                        // Prevent input from losing focus when clicking suggestion
                                                        e.preventDefault();
                                                    }}
                                                    onClick={() => handleSuggestionSelect(suggestion)}
                                                >
                                                    <div className="flex flex-col">
                                                        <div className="font-medium">
                                                            {suggestion.placePrediction?.mainText?.text || 'Unknown place'}
                                                        </div>
                                                        <div className="text-muted-foreground text-xs">
                                                            {suggestion.placePrediction?.secondaryText?.text || ''}
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </FormControl>
                        </FormItem>
                    )}
                />
            </div>

            <AddressEditDialog
                open={isEditDialogOpen}
                onOpenChange={setIsEditDialogOpen}
                path={path}
            />
        </>
    )
}