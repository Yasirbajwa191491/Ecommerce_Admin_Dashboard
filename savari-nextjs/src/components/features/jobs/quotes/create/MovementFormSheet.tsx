import { useEffect, useState } from "react";
import { VehicleCombobox } from "~/components/features/shared/VehicleCombobox";
import { AddVehicleModal } from "~/components/features/vehicles/VehicleModal";
import { Button } from "~/components/ui/button";
import { FormControl, FormField, FormItem, FormMessage } from "~/components/ui/form";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "~/components/ui/sheet";
import { useOperatorCurrencySign } from "~/hooks/queries/use-auth";
import { useVehicleTypes } from "~/hooks/queries/use-vehicle-types";
import { calculateTotalWithVAT, calculateVAT } from "~/lib/utils/financial";

interface MovementFormSheetProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    form: any;
    basePath: string;
    movementIndex?: number;
    onSave: () => void;
    isEdit?: boolean;
}

export default function MovementFormSheet({
    open,
    onOpenChange,
    form,
    basePath,
    movementIndex,
    onSave,
    isEdit = false
}: MovementFormSheetProps) {
    const { data: vehicleTypes, isLoading: isLoadingVehicleTypes } = useVehicleTypes();
    const [showAddTypeModal, setShowAddTypeModal] = useState(false);

    // Move hook call to top level
    const currencySign = useOperatorCurrencySign();

    const searchVehicleTypes = async (term: string) => {
        return vehicleTypes?.filter((item) =>
            item.name.toLowerCase().includes(term.toLowerCase())
        ) || [];
    };

    // Calculate totals when price or VAT changes
    useEffect(() => {
        if (movementIndex === undefined) return;

        const fieldPath = `${basePath}.movements.${movementIndex}`;

        // Watch the specific price and VAT fields for this movement
        const subscription = form.watch((value: any, { name }: { name?: string }) => {
            // Only react to changes in price or vat fields for this specific movement
            if (!name || !name.startsWith(fieldPath)) {
                return;
            }

            // Only process if it's for our specific movement
            if (!name.startsWith(fieldPath)) {
                return;
            }

            // Get the current values directly from the form
            const currentPrice = form.getValues(`${fieldPath}.price`);
            const currentVat = form.getValues(`${fieldPath}.vat`);

            const price = parseFloat(currentPrice) || 0;
            const vatValue = currentVat || "income";

            let newTotalVatPrice = 0;
            let newTotalPrice = 0;

            // Only calculate VAT for numeric values (20 or 5)
            if (price > 0 && (vatValue === "20" || vatValue === "5")) {
                const vatPercentage = parseFloat(vatValue);
                const vatAmount = calculateVAT(price, vatPercentage);
                const total = calculateTotalWithVAT(price, vatPercentage);
                newTotalVatPrice = vatAmount;
                newTotalPrice = total;
            } else if (price > 0) {
                // For non-numeric VAT values (exempt, no, goodsIncome, service, income), no VAT is applied
                newTotalVatPrice = 0;
                newTotalPrice = price;
            }

            // Only update if values have actually changed to prevent infinite loops
            const currentTotalVatPrice = form.getValues(`${fieldPath}.totalVatPrice`);
            const currentTotalPrice = form.getValues(`${fieldPath}.totalPrice`);

            if (currentTotalVatPrice !== newTotalVatPrice) {
                form.setValue(`${fieldPath}.totalVatPrice`, newTotalVatPrice, { shouldValidate: false });
            }

            if (currentTotalPrice !== newTotalPrice) {
                form.setValue(`${fieldPath}.totalPrice`, newTotalPrice, { shouldValidate: false });
            }
        });

        return () => subscription.unsubscribe();
    }, [form, basePath, movementIndex]);

    const handleSave = () => {
        onSave(); // Parent handles validation and closing
    };

    const handleCancel = () => {
        onOpenChange(false); // Parent handles cancel logic
    };

    // Don't render if no movement index is provided
    if (movementIndex === undefined) return null;

    const fieldPath = `${basePath}.movements.${movementIndex}`;

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent className="sm:max-w-[540px] px-7 pt-3">
                <SheetHeader>
                    <SheetTitle className="text-xl font-semibold">
                        {isEdit ? "Edit Movements" : "Add Movement"}
                    </SheetTitle>
                    <SheetDescription>
                        {isEdit ? "Edit your movement details." : "Add your movement details."}
                    </SheetDescription>
                </SheetHeader>

                <div className="mt-8 space-y-6">
                    {/* movements Information Section */}
                    <div>
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-lg font-semibold">Movement Information</h3>
                            <div className="flex items-center gap-2">
                                <span className="text-sm text-gray-600">No of PAX</span>
                                <span className="bg-primary text-white px-2 py-1 rounded text-sm font-medium">
                                    {(() => {
                                        // Get the journey data from the form
                                        const journeyPath = basePath.split('.movements')[0]; // Extract journey path from basePath
                                        const journey = form.getValues(journeyPath);

                                        if (!journey) return 0;

                                        // Calculate total passengers from collection, destination, and stops
                                        const collectionPassengers = Number(journey.collection?.passengers || 0);
                                        const destinationPassengers = Number(journey.destination?.passengers || 0);
                                        const stopsPassengers = (journey.stops || []).reduce((total: number, stop: any) => {
                                            return total + Number(stop.passengers || 0);
                                        }, 0);

                                        return collectionPassengers + destinationPassengers + stopsPassengers;
                                    })()}
                                </span>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <FormField
                                control={form.control}
                                name={`${fieldPath}.vehicleTypeId`}
                                rules={{
                                    required: "Vehicle type is required",
                                    validate: (value) => {
                                        if (!value || !value.trim()) {
                                            return "Vehicle type is required";
                                        }
                                        return true;
                                    }
                                }}
                                render={({ field }) => (
                                    <FormItem>
                                        <FormControl>
                                            <div>
                                                <Label htmlFor="vehicleTypes" className="text-base font-medium">
                                                    Vehicle Types <span className="text-red-500">*</span>
                                                </Label>
                                                <VehicleCombobox
                                                    value={field.value}
                                                    onChange={field.onChange}
                                                    type="type"
                                                    placeholder="Select type"
                                                    onAddNew={() => setShowAddTypeModal(true)}
                                                    fetchItems={async () => vehicleTypes || []}
                                                    searchItems={searchVehicleTypes}
                                                />
                                                {/* <Select
                                                    key={`vehicle-type-${field.value || 'empty'}`}
                                                    onValueChange={field.onChange}
                                                    value={field.value || undefined}
                                                    disabled={isLoadingVehicleTypes}
                                                >
                                                    <SelectTrigger className="mt-1">
                                                        <SelectValue placeholder={isLoadingVehicleTypes ? "Loading..." : "Select a vehicle type"} />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {vehicleTypes?.map((vehicleType) => (
                                                            <SelectItem key={vehicleType.id} value={vehicleType.id}>
                                                                {vehicleType.name}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select> */}
                                            </div>
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>
                    </div>

                    {/* Payment Info Section */}
                    <div>
                        <h3 className="text-lg font-semibold mb-4">Payment Info</h3>

                        <div className="space-y-4">
                            <FormField
                                control={form.control}
                                name={`${fieldPath}.price`}
                                render={({ field }) => (
                                    <FormItem>
                                        <FormControl>
                                            <div>
                                                <Label htmlFor="movementPrice" className="text-base font-medium">
                                                    Vehicle Price ({currencySign})
                                                </Label>
                                                <Input
                                                    id="movementPrice"
                                                    type="number"
                                                    value={field.value ?? ''}
                                                    onChange={(e) => {
                                                        // Let Zod handle the string-to-number coercion
                                                        field.onChange(e.target.value);
                                                    }}
                                                    placeholder="Vehicle Price"
                                                    className="mt-1"
                                                />
                                            </div>
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <div className="grid grid-cols-2 gap-4">
                                <FormField
                                    control={form.control}
                                    name={`${fieldPath}.vat`}
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormControl>
                                                <div>
                                                    <Label htmlFor="vat" className="text-base font-medium">
                                                        VAT <span className="text-red-500">*</span>
                                                    </Label>
                                                    <Select onValueChange={(val) => field.onChange(val)} value={field.value}>
                                                        <SelectTrigger className="w-full">
                                                            <SelectValue placeholder="Select VAT" />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            <SelectGroup>
                                                                <SelectItem value="20">20% (VAT on Income)</SelectItem>
                                                                <SelectItem value="5">5% (VAT on Income)</SelectItem>
                                                                <SelectItem value="exempt">Exempt Income</SelectItem>
                                                                <SelectItem value="no">No VAT</SelectItem>
                                                                <SelectItem value="goodsIncome">Zero Rated EC Goods Income</SelectItem>
                                                                <SelectItem value="service">Zero Rated EC Services</SelectItem>
                                                                <SelectItem value="income">Zero Rated Income</SelectItem>
                                                            </SelectGroup>
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name={`${fieldPath}.totalVatPrice`}
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormControl>
                                                <div>
                                                    <Label htmlFor="totalVatPrice" className="text-base font-medium">
                                                        Total VAT Amount
                                                    </Label>
                                                    <Input
                                                        id="totalVatPrice"
                                                        value={typeof field.value === 'number' ? field.value.toFixed(2) : '0.00'}
                                                        readOnly
                                                        className="mt-1 bg-gray-50"
                                                    />
                                                </div>
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>

                            <FormField
                                control={form.control}
                                name={`${fieldPath}.totalPrice`}
                                render={({ field }) => (
                                    <FormItem>
                                        <FormControl>
                                            <div>
                                                <Label htmlFor="totalPrice" className="text-base font-medium">
                                                    Total Price ({currencySign})
                                                </Label>
                                                <Input
                                                    id="totalPrice"
                                                    value={typeof field.value === 'number' ? field.value.toFixed(2) : '0.00'}
                                                    readOnly
                                                    className="mt-1 bg-gray-50"
                                                />
                                            </div>
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        </div>
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="flex justify-end gap-3 mt-8 pt-6 border-t">
                    <Button
                        variant="outline"
                        onClick={handleCancel}
                    >
                        Cancel
                    </Button>
                    <Button
                        onClick={handleSave}
                        className="bg-primary cursor-pointer hover:bg-primary/90"
                    >
                        {isEdit ? "Update Movement" : "Add Movement"}
                    </Button>
                </div>
                <section>
                    <AddVehicleModal
                        type="type"
                        open={showAddTypeModal}
                        onClose={() => setShowAddTypeModal(false)}
                        onSuccess={(newId) => {
                            form.setValue(`${fieldPath}.vehicleTypeId`, newId)
                            setShowAddTypeModal(false)
                        }}
                    />
                </section>
            </SheetContent>
        </Sheet>
    );
} 