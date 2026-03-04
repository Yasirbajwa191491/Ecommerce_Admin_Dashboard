import { useState } from "react";
import {
    AddVehicleModal
} from "~/components/features/vehicles/VehicleModal";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "~/components/ui/form";
import { SearchableSelect } from "~/components/ui/searchable-select";
import { Textarea } from "~/components/ui/textarea";
import { useLuggageTypes, useVehicleClasses } from "~/hooks";
import { useJourneyTypes } from "~/hooks/queries/use-journey-type";

export default function JobInfo({ form }: { form: any }) {

    // Fetch vehicle classes, luggage types, and journey types from backend
    const { data: vehicleClasses = [], isLoading: isLoadingVehicleClasses } = useVehicleClasses();
    const { data: luggageTypes = [], isLoading: isLoadingLuggageTypes } = useLuggageTypes();
    const { data: journeyTypes = [], isLoading: isLoadingJourneyTypes } = useJourneyTypes();
    const [showAddClassModal, setShowAddClassModal] = useState(false);
    return (
        <>
            <section className=" p-4 rounded-lg ">
                <h2 className="text-xl font-semibold">Job Information</h2>
                <article className="mt-5 grid grid-cols-3 gap-5 mb-5">
                    <div>
                        <FormField
                            control={form.control}
                            name="journeyTypeId"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Journey Type</FormLabel>
                                    <FormControl>
                                        <SearchableSelect
                                            key={field.value || "empty"}
                                            value={field.value || ""}
                                            onChange={(value) => {
                                                field.onChange(value)
                                                form.trigger("journeyTypeId")
                                            }}
                                            placeholder="Select Journey Type"
                                            searchPlaceholder="Search journey types..."
                                            items={journeyTypes}
                                            isLoading={isLoadingJourneyTypes}
                                            className="bg-white"
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
                    <div>
                        <FormField
                            control={form.control}
                            name="vehicleClassId"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Vehicle Class</FormLabel>
                                    <FormControl>
                                        <SearchableSelect
                                            value={field.value || ""}
                                            onChange={(value) => {
                                                field.onChange(value)
                                                form.trigger("vehicleClassId")
                                            }}
                                            placeholder="Select Vehicle Class"
                                            searchPlaceholder="Search vehicle classes..."
                                            items={vehicleClasses}
                                            isLoading={isLoadingVehicleClasses}
                                            className="bg-white"
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
                    <div>
                        <FormField
                            control={form.control}
                            name="luggageId"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Luggage</FormLabel>
                                    <FormControl>
                                        <SearchableSelect
                                            value={field.value || ""}
                                            onChange={(value) => {
                                                field.onChange(value)
                                                form.trigger("luggageId")
                                            }}
                                            placeholder="Select Luggage"
                                            searchPlaceholder="Search luggage types..."
                                            items={luggageTypes}
                                            isLoading={isLoadingLuggageTypes}
                                            className="bg-white"
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
                </article>
                <div className="col-span-4">
                    <FormField
                        control={form.control}
                        name="notes"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Note</FormLabel>
                                <FormControl>
                                    <Textarea rows={4} placeholder="Any special instructions or note?" className="bg-white" {...field} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </div>

                <section>
                    <AddVehicleModal
                        type="class"
                        open={showAddClassModal}
                        onClose={() => setShowAddClassModal(false)}
                        onSuccess={(newId) => {
                            form.setValue("vehicleClassId", newId)
                            setShowAddClassModal(false)
                        }}
                    />
                </section>
            </section >
        </>
    )
}