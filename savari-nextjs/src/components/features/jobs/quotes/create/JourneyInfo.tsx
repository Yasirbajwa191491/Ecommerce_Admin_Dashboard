import { CopyIcon, PencilIcon, TrashIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "~/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "~/components/ui/dialog";
import { FormControl, FormField, FormItem, FormMessage } from "~/components/ui/form";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Switch } from "~/components/ui/switch";
import { useOperatorCurrencySign } from "~/hooks/queries/use-auth";

interface journeyInfoProps {
    form: any;
    basePath: string;
    journeyIndex: number;
    totalJourneys: number;
    onDuplicate: (index: number) => void;
    onDeleteJourney: (index: number) => void;
}

export default function JourneyInfo({
    form,
    basePath,
    journeyIndex,
    totalJourneys,
    onDuplicate,
    onDeleteJourney
}: journeyInfoProps) {
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    // Initialize name from form value, fallback to calculated value if needed
    const formName = form.watch(`${basePath}.name`);
    const [name, setName] = useState(formName || `Journey ${journeyIndex + 1}`);

    // Move hook call to top level
    const currencySign = useOperatorCurrencySign();

    // Sync local name state with form value changes only when modal is closed
    useEffect(() => {
        if (formName && formName !== name && !isEditModalOpen) {
            setName(formName);
        }
    }, [formName, name, isEditModalOpen]);

    const handleSavename = () => {
        // Here you can add logic to save the journey name to the form or state
        // For now, we'll just close the modal
        form.setValue(`${basePath}.name`, name, { shouldDirty: true });
        setIsEditModalOpen(false);
    };

    const handleCancelEdit = () => {
        // Reset to form value if available, otherwise use calculated value
        setName(formName || `Journey ${journeyIndex + 1}`);
        setIsEditModalOpen(false);
    };

    const handleDeleteJourney = () => {
        onDeleteJourney(journeyIndex);
        setIsEditModalOpen(false);
    };

    return (
        <>
            <section className="flex my-10 gap-5 justify-between ">
                <article className="space-y-1">
                    {/* Journey Indicator */}
                    <div className="flex items-center gap-2 mb-2">
                        <div className="w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center">
                            <span className="text-white font-bold text-xs">{journeyIndex + 1}</span>
                        </div>
                        <p className="text-sm text-gray-600 font-medium">
                            {form.watch(`${basePath}.name`) ? (
                                <>
                                    {form.watch(`${basePath}.name`)} <span className="text-gray-400">({journeyIndex + 1} of {totalJourneys})</span>
                                </>
                            ) : (
                                <>Journey {journeyIndex + 1} of {totalJourneys}</>
                            )}
                        </p>
                    </div>
                    
                    <p className="text-lg font-semibold"><span className="text-gray-600">Total Amount:</span> <span className="font-medium text-primary">
                        {/* show current journey total price */}
                        {currencySign} {form.watch(`${basePath}.totalPrice`)}
                    </span> </p>
                </article>
                <article className="flex gap-5 items-center justify-between">
                    <FormField
                        control={form.control}
                        name={`${basePath}.isFlightEnabled`}
                        render={({ field }) => (
                            <>
                                <FormItem>
                                    <FormControl>
                                        <div className="flex gap-2 items-center">
                                            <Label className="mb-0">Flight Number</Label>
                                            <Switch
                                                checked={field.value}
                                                onCheckedChange={field.onChange}
                                            />
                                        </div>
                                    </FormControl>
                                </FormItem>
                            </>
                        )}
                    />
                    <Button
                        type="button"
                        className="text-base text-black bg-secondary font-medium cursor-pointer hover:bg-secondary"
                        onClick={() => onDuplicate(journeyIndex)}
                    >
                        <CopyIcon className="text-black" /> Duplicate
                    </Button>
                    <Button
                        className="text-base text-black bg-secondary font-medium cursor-pointer hover:bg-secondary"
                        onClick={() => {
                            // Initialize the name with current form value when opening modal
                            setName(formName || `Journey ${journeyIndex + 1}`);
                            setIsEditModalOpen(true);
                        }}
                    >
                        <PencilIcon className="text-black" /> Edit
                    </Button>
                </article>
            </section>

            {
                form.watch(`${basePath}.isFlightEnabled`) && (

                    <div className="my-5 border border-gray-100 bg-slate-100 rounded-2xl py-4 px-4">
                        <FormField
                            control={form.control}
                            name={`${basePath}.flightNumber`}
                            render={({ field }) => (
                                <FormItem>
                                    <FormControl>
                                        <div className="">
                                            <Label className="mb-3 text-base font-medium">Flight Number</Label>
                                            <Input
                                                placeholder="Enter flight number"
                                                className="bg-white w-[500px]"
                                                {...field}
                                            />
                                        </div>
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>

                )}

            {/* Edit Journey Name Modal */}
            <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
                <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-semibold">Enter Journey Name</DialogTitle>
                        <p className="text-gray-600 text-sm mt-2">Enter your Journey name below.</p>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="journey-name" className="text-base font-medium">
                                Name
                            </Label>
                            <Input
                                id="journey-name"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Enter name"
                                className="w-full"
                            />
                        </div>
                    </div>
                    <div className="flex justify-between">
                        <div>
                            {totalJourneys > 1 && (
                                <Button
                                    variant="destructive"
                                    onClick={handleDeleteJourney}
                                    className="text-white"
                                >
                                    <TrashIcon className="w-4 h-4 mr-2" />
                                    Delete Journey
                                </Button>
                            )}
                        </div>
                        <div className="flex gap-2">
                            <Button
                                variant="outline"
                                onClick={handleCancelEdit}
                            >
                                Cancel
                            </Button>
                            <Button
                                onClick={handleSavename}
                                className="bg-primary hover:bg-primary/90"
                            >
                                Save
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    )
}