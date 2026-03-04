import { useEffect, useState } from "react";
import { Button } from "~/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "~/components/ui/dialog";
import { FormControl, FormField, FormItem, FormMessage } from "~/components/ui/form";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";

interface PassengerDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    form: any;
    path: string;
    onSave: () => void;
}

export default function PassengerDialog({
    open,
    onOpenChange,
    form,
    path,
    onSave
}: PassengerDialogProps) {
    const [originalPassengerCount, setOriginalPassengerCount] = useState<string>("");

    // Store the original value when dialog opens
    useEffect(() => {
        if (open) {
            const currentValue = form.getValues(`${path}.passengers`);
            // Show empty string if the value is 0 or undefined, otherwise show the actual value
            setOriginalPassengerCount(currentValue === undefined || currentValue === null ? "" : currentValue.toString());
        }
    }, [open, form, path]);

    const handleSave = () => {
        onSave();
        onOpenChange(false);
    };

    const handleCancel = () => {
        // Revert to original value
        const originalValue = originalPassengerCount === "" ? null : parseInt(originalPassengerCount, 10);
        form.setValue(`${path}.passengers`, originalValue, { shouldDirty: true });
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[400px]">
                <DialogHeader>
                    <DialogTitle className="text-xl font-semibold">Passengers</DialogTitle>
                    <p className="text-gray-600 text-sm mt-1">Write Passengers Details</p>
                </DialogHeader>

                <div className="py-6">
                    <FormField
                        control={form.control}
                        name={`${path}.passengers`}
                        rules={{
                            required: "Number of passengers is required",
                            validate: (value) => {
                                // Check if value is a valid number
                                if (typeof value !== 'number' || isNaN(value) || value < 0) {
                                    return "Please enter a valid number of passengers (0 or more)";
                                }
                                return true;
                            }
                        }}
                        render={({ field, fieldState }) => (
                            <FormItem>
                                <FormControl>
                                    <div className="space-y-2">
                                        <Label htmlFor="total-passengers" className="text-base font-medium">
                                            Total Passengers <span className="text-red-500">*</span>
                                        </Label>
                                        <Input
                                            id="total-passengers"
                                            type="number"
                                            value={field.value === 0 ? 0 : field.value || ""}
                                            onChange={(e) => {
                                                const value = e.target.value;
                                                // Convert empty string to 0, otherwise parse the number
                                                const numValue = value === "" ? 0 : parseInt(value, 10);
                                                field.onChange(numValue);
                                                form.trigger(`${path}.passengers`);
                                            }}
                                            placeholder="Enter number of passengers"
                                            min="0"
                                            className="w-full"
                                            aria-invalid={!!fieldState.error}
                                        />
                                    </div>
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={handleCancel}
                    >
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        onClick={handleSave}
                        className="bg-red-500 hover:bg-red-600 text-white"
                    >
                        Save
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
} 