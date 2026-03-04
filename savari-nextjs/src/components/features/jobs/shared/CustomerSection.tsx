"use client";

import { Loader2 } from "lucide-react";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { CustomerCombobox } from "~/components/features/shared/CustomerCombobox";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "~/components/ui/form";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { SearchableSelect } from "~/components/ui/searchable-select";
import { useAddSource } from "~/hooks/queries/use-sources";
import type { Customer } from "~/lib/types/customer";

interface Props {
    onAddNewCustomer: (email?: string) => void;
    customers: Customer[];
    isLoadingCustomer?: boolean;
    sources: {
        id: string;
        name: string;
    }[];
    isLoadingSources: boolean;
    form: any;
    error?: Error | null;
    refetchCustomers?: () => void;
    newlyCreatedCustomerId?: string;
}

export function CustomerSection({
    form,
    customers,
    isLoadingCustomer,
    onAddNewCustomer,
    sources,
    isLoadingSources,
    error,
    refetchCustomers,
    newlyCreatedCustomerId
}: Props) {
    const [isAddingSource, setIsAddingSource] = useState(false);
    const [newSourceName, setNewSourceName] = useState("");
    const addSourceMutation = useAddSource();



    const handleAddSource = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newSourceName.trim()) return;

        try {
            await addSourceMutation.mutateAsync({ name: newSourceName });
            setNewSourceName("");
            setIsAddingSource(false);
        } catch (error) {
            toast.error("Failed to add source");
        }
    };


    const handleCustomerChange = useCallback(
        (value: string) => {
            form.setValue("customerId", value, { shouldDirty: true });
        },
        [form]
    );

    return (
        <Card className=" h-fit bg-[#F8FAFC]">
            <CardHeader>
                <CardTitle className="text-lg">Select Customer</CardTitle>
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="business">Customer *</Label>
                        {error ? (
                            <div className="flex flex-col gap-2">
                                <p className="text-red-500">Failed to load customers</p>
                                {refetchCustomers && (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={refetchCustomers}
                                        disabled={isLoadingCustomer}
                                    >
                                        {isLoadingCustomer ? (
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        ) : null}
                                        Retry
                                    </Button>
                                )}
                            </div>
                        ) : (
                            <CustomerCombobox
                                value={form.getValues("customerId")}
                                onChange={handleCustomerChange}
                                onAddNewCustomer={onAddNewCustomer}
                                initialCustomers={customers}
                                isLoading={isLoadingCustomer}
                                newlyCreatedCustomerId={newlyCreatedCustomerId}
                            />
                        )}
                        {form.formState.errors.customerId && (
                            <p className="text-sm text-red-500">
                                {form.formState.errors.customerId.message}
                            </p>
                        )}
                    </div>

                    <div className="space-y-2">
                        <FormField
                            control={form.control}
                            name="sourceId"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Source</FormLabel>
                                    <FormControl>
                                        <SearchableSelect
                                            items={sources as any}
                                            value={field.value}
                                            onChange={(value) => {
                                                field.onChange(value)
                                                form.trigger("sourceId")
                                            }}
                                            isLoading={isLoadingSources || addSourceMutation.isPending}
                                            placeholder="Select a source"
                                            searchPlaceholder="Search sources..."
                                            className="bg-white"
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
                </div>
            </CardContent>

            <CardContent>
                <FormField
                    control={form.control}
                    name="customerReference"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Customer Ref</FormLabel>
                            <FormControl>
                                <Input
                                    placeholder="CUST-94821"
                                    className="bg-white"
                                    {...field}
                                />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />
            </CardContent>
        </Card>
    );
}