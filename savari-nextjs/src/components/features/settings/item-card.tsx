"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2 } from "lucide-react"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"
import { DraggableTable } from "~/components/features/shared/draggable-table"
import { Button } from "~/components/ui/button"
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from "~/components/ui/card"
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormMessage,
} from "~/components/ui/form"
import { Input } from "~/components/ui/input"

// Update Item type to use string id
export type Item = {
    id: string;
    name: string;
};

// Add proper type definition to accept the 'type' prop
interface ItemCardProps {
    type: string;
    items: Item[];
    addItem: (name: string) => Promise<{ success: boolean }>; // Specify return type with success property
    editItem: (id: string, name: string) => Promise<void>;
    deleteItem: (id: string) => Promise<void>;
    loading: boolean;
    operatorId?: string;
    onReorder?: (ordered: Item[]) => Promise<void>;
}

// Define the validation schema using Zod
const formSchema = z.object({
    name: z.string()
        .min(1, { message: "Name is required" })
        .max(50, { message: "Name must be less than 50 characters" })
        .refine(name => name.trim().length > 0, {
            message: "Name is required"
        })
});

export default function ItemCard({ type, items, addItem, editItem, deleteItem, loading: externalLoading, onReorder }: ItemCardProps) {
    // Add local loading state
    const [isAdding, setIsAdding] = useState(false);
    const form = useForm<z.infer<typeof formSchema>>({
        resolver: zodResolver(formSchema),
        defaultValues: { name: "" },
    });
    const [deletingId, setDeletingId] = useState<string | null>(null);

    const handleAdd = async (values: z.infer<typeof formSchema>) => {
        const trimmed = values.name.trim();
        if (items.some(item => item.name.toLowerCase() === trimmed.toLowerCase())) {
            form.setError("name", { type: "manual", message: "This item already exists!" });
            toast.error(`Already exists in the ${type} list`);
            return;
        }

        // Set loading state before API call
        setIsAdding(true);
        try {
            await addItem(trimmed);
            // toast.success(`Added successfully to ${type}`);
            form.reset();
        } catch (error) {
            // toast.error(`Failed to add to ${type}`);
        } finally {
            // Reset loading state after API call
            setIsAdding(false);
        }
    };

    const handleUpdate = async (updated: Item[], source: "drag" | "edit" | "delete") => {
        if (source === "edit") {
            // Find the edited item
            const changed = updated.find(u => !items.some(i => i.id === u.id && i.name === u.name));
            if (changed) await editItem(changed.id, changed.name);
            // toast.success(`Item updated successfully!`, { className: "bg-green-700 text-white" });
        } else if (source === "delete") {
            // Find the deleted item
            const deleted = items.find(i => !updated.some(u => u.id === i.id));
            if (deleted) {
                setDeletingId(deleted.id);
                await deleteItem(deleted.id);
                setDeletingId(null);
            }
            /// toast.success(`Item deleted`, { className: "bg-red-600 text-white" });
        } else if (source === "drag") {
            // Call onReorder if provided
            if (onReorder) await onReorder(updated);
            // toast.success(`${type} list order updated`);
        }
    };

    // In the return statement, use the combined loading state
    const isLoading = externalLoading || isAdding;

    return (
        <Card className="w-full">
            <CardHeader>
                <CardTitle>{type}</CardTitle>
            </CardHeader>
            <CardContent>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(handleAdd)} className="space-y-4">
                        <div className="flex gap-2">
                            <FormField
                                control={form.control}
                                name="name"
                                render={({ field }) => (
                                    <FormItem className="flex-1">
                                        <FormControl>
                                            <Input
                                                placeholder="Enter Name"
                                                {...field}
                                                onChange={(e) => {
                                                    const trimmed = e.target.value.replace(/^\s+/, "")
                                                    field.onChange(trimmed)
                                                }}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <Button type="submit" className="cursor-pointer" disabled={isLoading}>
                                {isLoading ? (
                                    <>
                                        <Loader2 className="animate-spin" />
                                        Adding...
                                    </>
                                ) : "Add"}
                            </Button>
                        </div>
                    </form>
                </Form>
                <DraggableTable
                    items={items}
                    onItemsChange={handleUpdate}
                    enableScroll={true}
                    maxHeight={300}
                    deletingId={deletingId}
                />
            </CardContent>
        </Card>
    );
}
