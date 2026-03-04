"use client";


import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { toast } from "sonner";
import EmailTemplate from "~/components/features/settings/email-template/email-template";
import ItemCard, { type Item } from "~/components/features/settings/item-card";
import NominalCard from "~/components/features/settings/nominal-codes/nominal-card";
import OperatorProfile from "~/components/features/settings/operator/OperatorProfile";
import { Skeleton } from "~/components/ui/skeleton";
import { useAddDeclineReason, useDeclineReasonsByType, useDeleteDeclineReason, useEditDeclineReason, useReorderDeclineReasons } from "~/hooks/queries/use-decline-reasons";
import { useAddJourneyType, useDeleteJourneyType, useEditJourneyType, useJourneyTypes, useReorderJourneyTypes } from "~/hooks/queries/use-journey-type";
import {
    useAddLuggageType,
    useDeleteLuggageType,
    useEditLuggageType,
    useLuggageTypes,
    useReorderLuggageTypes,
} from "~/hooks/queries/use-luggage-types";
import { useAddSource, useDeleteSource, useEditSource, useReorderSources, useSources } from "~/hooks/queries/use-sources";
import { useAddVehicleClass, useDeleteVehicleClass, useEditVehicleClass, useReorderVehicleClasses, useVehicleClasses } from "~/hooks/queries/use-vehicle-classes";
import { useAddVehicleType, useDeleteVehicleType, useEditVehicleType, useReorderVehicleTypes, useVehicleTypes } from "~/hooks/queries/use-vehicle-types";

import { useSettings } from "~/lib/contexts/settings-context";
import { fromUrlParam, toUrlParam } from "~/lib/utils/url-params";


function useDummyData() {
    const [Items, setItems] = useState<Item[]>([
        { id: "1", name: "Small Suitcase" },
        { id: "2", name: "Large Suitcase" },
        { id: "3", name: "Backpack" },
    ]);

    const handleAdd = async (name: string): Promise<{ success: boolean }> => {
        const newItem: Item = { id: Date.now().toString(), name };
        setItems((prev) => [...prev, newItem]);
        return { success: true };
    };

    const handleEdit = async (id: string, name: string) => {
        setItems((prev) =>
            prev.map((item) => (item.id === id ? { ...item, name } : item))
        );
    };

    const handleDelete = async (id: string) => {
        setItems((prev) => prev.filter((item) => item.id !== id));
    };

    return { Items, handleAdd, handleEdit, handleDelete };
}

function SettingsContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { activeItem, setActiveItem } = useSettings();

    useEffect(() => {
        const sectionParam = searchParams.get("section");
        if (sectionParam) {
            const itemFromUrl = fromUrlParam(sectionParam);
            setActiveItem(itemFromUrl);
        }
    }, [searchParams, setActiveItem]);

    useEffect(() => {
        if (activeItem) {
            const newParam = toUrlParam(activeItem);
            router.replace(`/tms/settings/general?section=${newParam}`);
        }
    }, [activeItem, router]);

    return (
        <section className="settings-page">
            <article className="settings-container">
                <div className="settings-wrapper">
                    <section className="settings-sections">
                        {activeItem === "Operator Settings" && <OperatorSettings />}
                        {activeItem === "Journey Type" && <JourneyType />}
                        {activeItem === "Luggage Type" && <LuggageType />}
                        {activeItem === "Vehicle Types" && <VehicleTypes />}
                        {activeItem === "Vehicle Classes" && <VehicleClasses />}
                        {activeItem === "Sources" && <Sources />}
                        {activeItem === "Email Templates" && <EmailTemplates />}
                        {activeItem === "Nominal Codes" && <NominalCodes />}
                        {activeItem === "Decline Reasons" && <DeclineReasons />}
                    </section>
                </div>
            </article>
        </section>
    );
}

function OperatorSettings() {
    return (
        <article className="settings-item">
            <div className="settings-content mb-4">
                <h1 className="mb-10 text-2xl font-bold">Operator Setting</h1>
            </div>
            <OperatorProfile />
        </article>
    );
}

function JourneyType() {
    const { data: journeyTypes = [], isLoading } = useJourneyTypes();
    const addMutation = useAddJourneyType();
    const editMutation = useEditJourneyType();
    const deleteMutation = useDeleteJourneyType();
    const reorderMutation = useReorderJourneyTypes();

    const types = journeyTypes.map((type) => ({
        id: type.id,
        name: type.name,
    }));

    const handleAdd = async (name: string): Promise<{ success: boolean }> => {
        try {
            await addMutation.mutateAsync({ name });
            return { success: true };
        } catch (err) {
            return { success: false };
        }
    };

    const handleEdit = async (id: string, name: string): Promise<void> => {
        try {
            await editMutation.mutateAsync({ id, data: { name } });
        } catch (err) {
        }
    };

    const handleDelete = async (id: string): Promise<void> => {
        try {
            await deleteMutation.mutateAsync(id);
        } catch (err) {
        }
    };

    const handleReorder = async (ordered: Item[]): Promise<void> => {
        try {
            const orderedJourneyTypes = ordered.map((item, index) => ({
                id: item.id,
                name: item.name,
                position: index,
            }));
            await reorderMutation.mutateAsync(orderedJourneyTypes);
        } catch (err) {
        }
    };

    return (
        <article className="settings-item">
            <div className="settings-content mb-4">
                <h1 className="text-2xl font-bold mb-2">Journey Types</h1>
                <p className="text-sm text-gray-500">Journey types for bookings</p>
            </div>
            <div className="flex flex-col gap-4 sm:flex-col md:flex-col lg:flex-row">
                {isLoading ? (
                    <div className="w-full">
                        <Skeleton className="mb-4 h-10 w-1/2" />
                        <Skeleton className="mb-2 h-12 w-full" />
                        <Skeleton className="mb-2 h-12 w-full" />
                        <Skeleton className="mb-2 h-12 w-full" />
                    </div>
                ) : (
                    <ItemCard
                        type="Journey Type"
                        items={types}
                        addItem={handleAdd}
                        editItem={handleEdit}
                        deleteItem={handleDelete}
                        loading={isLoading}
                        onReorder={handleReorder}
                    />
                )}
            </div>
        </article>
    );
}

function LuggageType() {
    const { data: luggageTypes = [], isLoading } = useLuggageTypes();
    const addMutation = useAddLuggageType();
    const editMutation = useEditLuggageType();
    const deleteMutation = useDeleteLuggageType();
    const reorderMutation = useReorderLuggageTypes();

    const types = luggageTypes.map(type => ({ id: type.id, name: type.name }));

    const handleAdd = async (name: string): Promise<{ success: boolean }> => {
        try {
            await addMutation.mutateAsync({ name });
            return { success: true };
        } catch (err) {
            return { success: false };
        }
    };

    const handleEdit = async (id: string, name: string) => {
        try {
            await editMutation.mutateAsync({ id, data: { name } });
        } catch (err) {
        }
    };

    const handleDelete = async (id: string): Promise<void> => {
        try {
            await deleteMutation.mutateAsync(id);
        } catch (err) {
        }
    };

    const handleReorder = async (ordered: Item[]) => {
        try {
            const orderedLuggageTypes = ordered.map((item, index) => ({
                id: item.id,
                name: item.name,
                position: index,
            }));
            await reorderMutation.mutateAsync(orderedLuggageTypes);
        } catch (err) {
        }
    };

    return (
        <article className="settings-item">
            <div className="settings-content mb-4">
                <h1 className="text-2xl font-bold mb-2">Luggage</h1>
                <p className="text-sm text-gray-500">Luggage Type for booking</p>
            </div>
            <div className="flex flex-col gap-4 sm:flex-col md:flex-col lg:flex-row">
                {isLoading ? (
                    <div className="w-full">
                        <Skeleton className="mb-4 h-10 w-1/2" />
                        <Skeleton className="mb-2 h-12 w-full" />
                        <Skeleton className="mb-2 h-12 w-full" />
                        <Skeleton className="mb-2 h-12 w-full" />
                    </div>
                ) : (
                    <ItemCard
                        type="Luggage Type"
                        items={types}
                        addItem={handleAdd}
                        editItem={handleEdit}
                        deleteItem={handleDelete}
                        loading={isLoading}
                        onReorder={handleReorder}
                    />
                )}
            </div>
        </article>
    );
}


function VehicleTypes() {
    const { data: vehicleTypes = [], isLoading } = useVehicleTypes();
    const addMutation = useAddVehicleType();
    const editMutation = useEditVehicleType();
    const deleteMutation = useDeleteVehicleType();
    const reorderMutation = useReorderVehicleTypes();

    const types = vehicleTypes.map(type => ({ id: type.id, name: type.name }));

    const handleAdd = async (name: string): Promise<{ success: boolean }> => {
        try {
            await addMutation.mutateAsync({ name });
            return { success: true };
        } catch {
            return { success: false };
        }
    };

    const handleEdit = async (id: string, name: string) => {
        try {
            await editMutation.mutateAsync({ id, data: { name } });

        } catch {

        }
    };

    const handleDelete = async (id: string) => {
        try {
            await deleteMutation.mutateAsync(id);
        } catch {
        }
    };

    const handleReorder = async (ordered: Item[]) => {
        try {
            const orderedVehicleTypes = ordered.map(item => ({
                id: item.id,
                name: item.name,
                position: ordered.indexOf(item),
            }));
            await reorderMutation.mutateAsync(orderedVehicleTypes);

        } catch {
        }
    };

    return (
        <article className="settings-item">
            <div className="settings-content mb-4">
                <h1 className="mb-2 text-2xl font-bold">Vehicle Types</h1>
                <p className="text-sm text-gray-500">
                    Configure vehicle types for bookings
                </p>
            </div>
            <div className="flex flex-col gap-4 sm:flex-col md:flex-col lg:flex-row">
                {isLoading ? (
                    <div className="w-full">
                        <Skeleton className="mb-4 h-10 w-1/2" />
                        <Skeleton className="mb-2 h-12 w-full" />
                        <Skeleton className="mb-2 h-12 w-full" />
                        <Skeleton className="mb-2 h-12 w-full" />
                    </div>
                ) : (
                    <ItemCard
                        type="Vehicle Type"
                        items={types}
                        addItem={handleAdd}
                        editItem={handleEdit}
                        deleteItem={handleDelete}
                        loading={isLoading}
                        onReorder={handleReorder}
                    />
                )}
            </div>
        </article>
    );
}

function VehicleClasses() {
    const { data: vehicleClasses = [], isLoading } = useVehicleClasses();
    const addMutation = useAddVehicleClass();
    const editMutation = useEditVehicleClass();
    const deleteMutation = useDeleteVehicleClass();
    const reorderMutation = useReorderVehicleClasses();

    const classes = vehicleClasses.map(cls => ({ id: cls.id, name: cls.name }));

    const handleAdd = async (name: string): Promise<{ success: boolean }> => {
        try {
            await addMutation.mutateAsync({ name });
            return { success: true };
        } catch {
            return { success: false };
        }
    };

    const handleEdit = async (id: string, name: string) => {
        try {
            await editMutation.mutateAsync({ id, data: { name } });
        } catch {
            // Error handled by mutation
        }
    };

    const handleDelete = async (id: string) => {
        try {
            await deleteMutation.mutateAsync(id);
        } catch {
            // Error handled by mutation
        }
    };

    const handleReorder = async (ordered: Item[]) => {
        try {
            // Find the original class objects to preserve required fields

            const orderedVehicleClasses = ordered.map(item => {
                const original = vehicleClasses.find(cls => cls.id === item.id);
                return {
                    ...original,
                    id: item.id,
                    name: item.name,
                    position: ordered.indexOf(item),
                };
            });
            await reorderMutation.mutateAsync(orderedVehicleClasses);
        } catch {
            // Error handled by mutation
        }
    };

    return (
        <article className="settings-item">
            <div className="settings-content mb-4">
                <h1 className="mb-2 text-2xl font-bold">Vehicle Classes</h1>
                <p className="text-sm text-gray-500">
                    Configure vehicle classes for bookings
                </p>
            </div>
            <div className="flex flex-col gap-4 sm:flex-col md:flex-col lg:flex-row">
                {isLoading ? (
                    <div className="w-full">
                        <Skeleton className="mb-4 h-10 w-1/2" />
                        <Skeleton className="mb-2 h-12 w-full" />
                        <Skeleton className="mb-2 h-12 w-full" />
                        <Skeleton className="mb-2 h-12 w-full" />
                    </div>
                ) : (
                    <ItemCard
                        type="Class"
                        items={classes}
                        addItem={handleAdd}
                        editItem={handleEdit}
                        deleteItem={handleDelete}
                        loading={isLoading}
                        onReorder={handleReorder}
                    />
                )}
            </div>
        </article>
    );
}

function Sources() {
    const { data: sources = [], isLoading, error } = useSources();
    const addSourceMutation = useAddSource();
    const editSourceMutation = useEditSource();
    const deleteSourceMutation = useDeleteSource();
    const reorderSourcesMutation = useReorderSources();

    // Convert sources to Item format for the ItemCard component
    const sourcesAsItems: Item[] = sources.map((source: { id: string; name: string }) => ({
        id: source.id,
        name: source.name
    }));

    const handleAdd = async (name: string): Promise<{ success: boolean }> => {
        try {
            await addSourceMutation.mutateAsync({ name });
            return { success: true };
        } catch (error) {
            // Error handling is done in the mutation hook
            return { success: false };
        }
    };

    const handleEdit = async (id: string, name: string) => {
        await editSourceMutation.mutateAsync({ id, name });
    };

    const handleDelete = async (id: string) => {
        await deleteSourceMutation.mutateAsync(id);
    };

    const handleReorder = async (ordered: Item[]) => {
        const orderedSources = ordered.map((item, index) => {
            const original = sources.find((src: any) => src.id === item.id);
            return {
                ...original,
                id: item.id,
                name: item.name,
                position: index,
            };
        });
        await reorderSourcesMutation.mutateAsync(orderedSources);
    };

    // Show error state if there's an error
    if (error) {
        toast.error('Failed to load sources');
    }

    return (
        <article className="settings-item">
            <div className="settings-content mb-4">
                <h1 className="mb-2 text-2xl font-bold">Sources</h1>
                <p className="text-sm text-gray-500">Configure sources for bookings</p>
            </div>
            <div className="flex flex-col gap-4 sm:flex-col md:flex-col lg:flex-row">
                {isLoading ? (
                    <div className="w-full">
                        <Skeleton className="mb-4 h-10 w-1/2" />
                        <Skeleton className="mb-2 h-12 w-full" />
                        <Skeleton className="mb-2 h-12 w-full" />
                        <Skeleton className="mb-2 h-12 w-full" />
                    </div>
                ) : (
                    <ItemCard
                        type="Sources of the Clients for Quotes"
                        items={sourcesAsItems}
                        addItem={handleAdd}
                        editItem={handleEdit}
                        deleteItem={handleDelete}
                        loading={isLoading ||
                            addSourceMutation.isPending ||
                            editSourceMutation.isPending ||
                            deleteSourceMutation.isPending ||
                            reorderSourcesMutation.isPending
                        }
                        onReorder={handleReorder}
                    />
                )}
            </div>
        </article>
    );
}

function EmailTemplates() {
    return (
        <article className="settings-item">

            <div className="settings-content mb-4">
                <h1 className="mb-2 text-2xl font-bold">Email Templates</h1>
                <p className="text-sm text-gray-500">
                    Manage and view all email templates and their status
                </p>
            </div>
            <div>
                <EmailTemplate />
            </div>

        </article>
    )
}

function NominalCodes() {
    return (
        <article className="settings-item">
            <div className="settings-content mb-4">
                <h1 className="mb-2 text-2xl font-bold">Nominal Codes</h1>
                <p className="text-sm text-gray-500">
                    Configure nominal codes for bookings
                </p>
            </div>
            <div>
                <NominalCard />
            </div>
        </article>
    );
}

function DeclineReasons() {
    const { data: bookingReasons = [], isLoading: bookingLoading } = useDeclineReasonsByType('bookings');
    const { data: quoteReasons = [], isLoading: quoteLoading } = useDeclineReasonsByType('quotes');

    const addMutation = useAddDeclineReason();
    const editMutation = useEditDeclineReason();
    const deleteMutation = useDeleteDeclineReason();
    const reorderMutation = useReorderDeclineReasons();

    const loading = bookingLoading || quoteLoading;

    // Convert decline reasons to Item format with proper typing
    const bookingItems = bookingReasons.map((r: { id: string; name: string }) => ({ id: r.id, name: r.name }));
    const quoteItems = quoteReasons.map((r: { id: string; name: string }) => ({ id: r.id, name: r.name }));

    const handleAddBooking = async (name: string): Promise<{ success: boolean }> => {
        try {
            await addMutation.mutateAsync({ name, type: 'bookings' });
            return { success: true };
        } catch {
            return { success: false };
        }
    };

    const handleAddQuote = async (name: string): Promise<{ success: boolean }> => {
        try {
            await addMutation.mutateAsync({ name, type: 'quotes' });
            return { success: true };
        } catch {
            return { success: false };
        }
    };

    const handleEditBooking = async (id: string, name: string) => {
        try {
            await editMutation.mutateAsync({ id, name, type: 'bookings' });
        } catch {
            // Error handled by mutation
        }
    };

    const handleEditQuote = async (id: string, name: string) => {
        try {
            await editMutation.mutateAsync({ id, name, type: 'quotes' });
        } catch {
            // Error handled by mutation
        }
    };

    const handleDeleteBooking = async (id: string) => {
        try {
            await deleteMutation.mutateAsync({ id, type: 'bookings' });
        } catch {
            // Error handled by mutation
        }
    };

    const handleDeleteQuote = async (id: string) => {
        try {
            await deleteMutation.mutateAsync({ id, type: 'quotes' });
        } catch {
            // Error handled by mutation
        }
    };

    const handleReorderBookings = async (ordered: Item[]) => {
        try {
            const orderedDeclineReasons = ordered.map(item => {
                const original = bookingReasons.find((r: any) => r.id === item.id);
                return {
                    ...original,
                    id: item.id,
                    name: item.name,
                    type: 'bookings' as const,
                    position: ordered.indexOf(item),
                };
            });
            await reorderMutation.mutateAsync({ orderedItems: orderedDeclineReasons, type: 'bookings' });
        } catch {
            // Error handled by mutation
        }
    };

    const handleReorderQuotes = async (ordered: Item[]) => {
        try {
            const orderedDeclineReasons = ordered.map(item => {
                const original = quoteReasons.find((r: any) => r.id === item.id);
                return {
                    ...original,
                    id: item.id,
                    name: item.name,
                    type: 'quotes' as const,
                    position: ordered.indexOf(item),
                };
            });
            await reorderMutation.mutateAsync({ orderedItems: orderedDeclineReasons, type: 'quotes' });
        } catch {
        }
    };

    return (
        <article className="settings-item">
            <div className="settings-content mb-4">
                <h1 className="mb-2 text-2xl font-bold">Decline Reasons</h1>
                <p className="text-sm text-gray-500">
                    Configure decline reasons for quotes and bookings
                </p>
            </div>
            <div className="flex flex-col gap-4 sm:flex-col md:flex-col lg:flex-row">
                {loading ? (
                    <>
                        {[1, 2].map((index) => (
                            <div key={index} className="w-full">
                                <Skeleton className="mb-4 h-10 w-1/2" />
                                <Skeleton className="mb-2 h-12 w-full" />
                                <Skeleton className="mb-2 h-12 w-full" />
                            </div>
                        ))}
                    </>
                ) : (
                    <>
                        <ItemCard
                            type="Quotes Decline Reasons"
                            items={quoteItems}
                            addItem={handleAddQuote}
                            editItem={handleEditQuote}
                            deleteItem={handleDeleteQuote}
                            loading={quoteLoading}
                            onReorder={handleReorderQuotes}
                        />

                        <ItemCard
                            type="Bookings Decline Reasons"
                            items={bookingItems}
                            addItem={handleAddBooking}
                            editItem={handleEditBooking}
                            deleteItem={handleDeleteBooking}
                            loading={bookingLoading}
                            onReorder={handleReorderBookings}
                        />
                    </>
                )}
            </div>
        </article>
    );
}

export default function SettingsPage() {
    return (
        <Suspense fallback={
            <div className="flex items-center justify-center h-screen">
                <div className="text-xl font-medium">Loading settings...</div>
            </div>
        }>
            <SettingsContent />
        </Suspense>
    );
}