import 'mapbox-gl/dist/mapbox-gl.css';
import { useEffect, useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { Button } from '~/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from '~/components/ui/dialog';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '~/components/ui/form';
import { Input } from '~/components/ui/input';
import MapView from './MapView';

interface AddressEditDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    path: string;
}

export default function AddressEditDialog({
    open,
    onOpenChange,
    path,
}: AddressEditDialogProps) {
    const form = useFormContext();
    const [tempValues, setTempValues] = useState<{
        firstLineAddress: string;
        secondLineAddress: string;
        county: string;
        country: string;
        postCode: string;
        latitude: string;
        longitude: string;
        name: string;
    }>({
        firstLineAddress: '',
        secondLineAddress: '',
        county: '',
        country: '',
        postCode: '',
        latitude: '',
        longitude: '',
        name: '',
    });

    // Load values when dialog opens
    useEffect(() => {
        if (open) {

            const currentValues = {
                firstLineAddress: form.getValues(`${path}.firstLineAddress`) || '',
                secondLineAddress: form.getValues(`${path}.secondLineAddress`) || '',
                county: form.getValues(`${path}.county`) || '',
                country: form.getValues(`${path}.country`) || '',
                postCode: form.getValues(`${path}.postCode`) || '',
                latitude: form.getValues(`${path}.latitude`) || '',
                longitude: form.getValues(`${path}.longitude`) || '',
                name: form.getValues(`${path}.name`) || '',
            };

            setTempValues(currentValues);
        }
    }, [open, path, form]);

    // Load current values when dialog opens
    const handleOpenChange = (isOpen: boolean) => {
        if (isOpen) {
            // Load current form values into temp state
            setTempValues({
                firstLineAddress: form.getValues(`${path}.firstLineAddress`) || '',
                secondLineAddress: form.getValues(`${path}.secondLineAddress`) || '',
                county: form.getValues(`${path}.county`) || '',
                country: form.getValues(`${path}.country`) || '',
                postCode: form.getValues(`${path}.postCode`) || '',
                latitude: form.getValues(`${path}.latitude`) || '',
                longitude: form.getValues(`${path}.longitude`) || '',
                name: form.getValues(`${path}.name`) || '',
            });
        }
        onOpenChange(isOpen);
    };

    const handleSave = async () => {
        // Validate the address fields
        const fieldsToValidate = [
            `${path}.firstLineAddress`,
            `${path}.secondLineAddress`,
            `${path}.county`,
            `${path}.country`,
            `${path}.postCode`,
            `${path}.latitude`,
            `${path}.longitude`,
        ];

        // Set temporary values to form for validation and mark as dirty
        Object.entries(tempValues).forEach(([key, value]) => {
            form.setValue(`${path}.${key}`, value, { shouldDirty: true });
        });

        const isValid = await form.trigger(fieldsToValidate);

        if (isValid) {
            // Values are already set in form, just close dialog
            onOpenChange(false);
        }
        // If validation fails, keep dialog open to show errors
    };

    const handleCancel = () => {
        // Reset temp values and close dialog without saving
        setTempValues({
            firstLineAddress: form.getValues(`${path}.firstLineAddress`) || '',
            secondLineAddress: form.getValues(`${path}.secondLineAddress`) || '',
            county: form.getValues(`${path}.county`) || '',
            country: form.getValues(`${path}.country`) || '',
            postCode: form.getValues(`${path}.postCode`) || '',
            latitude: form.getValues(`${path}.latitude`) || '',
            longitude: form.getValues(`${path}.longitude`) || '',
            name: form.getValues(`${path}.name`) || '',
        });
        onOpenChange(false);
    };

    // Handle marker drag to update coordinates
    const handleMarkerDrag = (lat: number, lng: number) => {

        setTempValues(prev => ({
            ...prev,
            latitude: lat.toString(),
            longitude: lng.toString(),
        }));
    };

    // Create address object for MapView
    const currentAddress = {
        name: tempValues.name || 'Selected Location',
        feedName: 'Selected Location',
        icon: '', // Not relevant for address editing
        latitude: tempValues.latitude,
        longitude: tempValues.longitude,
        country: tempValues.country,
        county: tempValues.county,
        postCode: tempValues.postCode,
        firstLineAddress: tempValues.firstLineAddress,
        secondLineAddress: tempValues.secondLineAddress,
        date: undefined, // Not relevant for address editing
        time: undefined, // Not relevant for address editing
        arrivalDate: undefined, // Not relevant for address editing
        departureDate: undefined, // Not relevant for address editing
        passengers: 0, // Not relevant for address editing
    };

    // Only show map if we have valid coordinates
    const hasValidCoordinates = tempValues.latitude &&
        tempValues.longitude &&
        !isNaN(parseFloat(tempValues.latitude)) &&
        !isNaN(parseFloat(tempValues.longitude));

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="sm:max-w-[800px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Edit Address Details</DialogTitle>
                </DialogHeader>

                <div className="grid gap-4 py-4">
                    {/* First Row: First Line Address, Second Line Address */}
                    <div className="grid grid-cols-2 gap-4">
                        <FormField
                            control={form.control}
                            name={`${path}.firstLineAddress`}
                            render={({ fieldState }) => (
                                <FormItem>
                                    <FormLabel>First Line Address</FormLabel>
                                    <FormControl>
                                        <Input
                                            value={tempValues.firstLineAddress}
                                            onChange={(e) =>
                                                setTempValues(prev => ({
                                                    ...prev,
                                                    firstLineAddress: e.target.value
                                                }))
                                            }
                                            placeholder="Enter first line address"
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name={`${path}.secondLineAddress`}
                            render={({ fieldState }) => (
                                <FormItem>
                                    <FormLabel>Second Line Address</FormLabel>
                                    <FormControl>
                                        <Input
                                            value={tempValues.secondLineAddress}
                                            onChange={(e) =>
                                                setTempValues(prev => ({
                                                    ...prev,
                                                    secondLineAddress: e.target.value
                                                }))
                                            }
                                            placeholder="Enter second line address"
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>

                    {/* Second Row: County, Country */}
                    <div className="grid grid-cols-2 gap-4">
                        <FormField
                            control={form.control}
                            name={`${path}.county`}
                            render={({ fieldState }) => (
                                <FormItem>
                                    <FormLabel>County</FormLabel>
                                    <FormControl>
                                        <Input
                                            value={tempValues.county}
                                            onChange={(e) =>
                                                setTempValues(prev => ({
                                                    ...prev,
                                                    county: e.target.value
                                                }))
                                            }
                                            placeholder="Enter county"
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name={`${path}.country`}
                            render={({ fieldState }) => (
                                <FormItem>
                                    <FormLabel>Country</FormLabel>
                                    <FormControl>
                                        <Input
                                            value={tempValues.country}
                                            onChange={(e) =>
                                                setTempValues(prev => ({
                                                    ...prev,
                                                    country: e.target.value
                                                }))
                                            }
                                            placeholder="Enter country"
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>

                    {/* Third Row: Post Code */}
                    <div className="grid grid-cols-1">
                        <FormField
                            control={form.control}
                            name={`${path}.postCode`}
                            render={({ fieldState }) => (
                                <FormItem>
                                    <FormLabel>Post Code</FormLabel>
                                    <FormControl>
                                        <Input
                                            value={tempValues.postCode}
                                            onChange={(e) =>
                                                setTempValues(prev => ({
                                                    ...prev,
                                                    postCode: e.target.value
                                                }))
                                            }
                                            placeholder="Enter post code"
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>

                    {/* Fourth Row: Coordinates */}
                    <div className="grid grid-cols-2 gap-4">
                        <FormField
                            control={form.control}
                            name={`${path}.latitude`}
                            render={({ fieldState }) => (
                                <FormItem>
                                    <FormLabel>Latitude</FormLabel>
                                    <FormControl>
                                        <Input
                                            value={tempValues.latitude}
                                            disabled={true}
                                            onChange={(e) =>
                                                setTempValues(prev => ({
                                                    ...prev,
                                                    latitude: e.target.value
                                                }))
                                            }
                                            placeholder="Enter latitude"
                                            type="number"
                                            step="any"
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name={`${path}.longitude`}
                            render={({ fieldState }) => (
                                <FormItem>
                                    <FormLabel>Longitude</FormLabel>
                                    <FormControl>
                                        <Input
                                            value={tempValues.longitude}
                                            disabled={true}
                                            onChange={(e) =>
                                                setTempValues(prev => ({
                                                    ...prev,
                                                    longitude: e.target.value
                                                }))
                                            }
                                            placeholder="Enter longitude"
                                            type="number"
                                            step="any"
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>

                    {/* Map Section */}
                    <div className="mt-4">
                        <FormLabel className="text-base font-medium">Location on Map</FormLabel>
                        <div className="mt-2 border rounded-lg overflow-hidden">
                            <MapView
                                addresses={[currentAddress]}
                                editable={true}
                                onMarkerDrag={handleMarkerDrag}
                                height="h-[250px]"
                            />
                        </div>
                        <p className="text-sm text-gray-600 mt-1">
                            💡 Drag the marker on the map or click to set coordinates. {!hasValidCoordinates && "Default location (Dubai) shown - drag marker to set your location."}
                        </p>
                    </div>
                </div>

                <div className="flex justify-end gap-3">
                    <Button type="button" variant="outline" onClick={handleCancel}>
                        Cancel
                    </Button>
                    <Button type="button" onClick={handleSave}>
                        Save
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
} 