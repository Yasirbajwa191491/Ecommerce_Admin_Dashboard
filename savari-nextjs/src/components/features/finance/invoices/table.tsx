"use client";

import { type ColumnDef, flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { Calculator, FileSpreadsheet, Hash, Package } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NominalCodeCombobox } from "~/components/features/shared/NominalCodeCombobox";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from "~/components/ui/card";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "~/components/ui/table";
import { useOperatorCurrencySign } from "~/hooks/queries/use-auth";
import { useNominalCodes } from "~/hooks/queries/use-nominal-codes";
import type { InvoiceTableItem, InvoiceTableProps } from "~/types/entities/invoices";

// Define column meta type
type ColumnMeta = {
    className?: string;
};

export function InvoiceTable({ items: initialItems, onItemsChange }: InvoiceTableProps) {
    const currencySign = useOperatorCurrencySign();
    const { data: fetchedNominalCodes } = useNominalCodes();

    const [items, setItems] = useState<InvoiceTableItem[]>(initialItems || []);

    // Find primary nominal code
    const primaryNominalCode = fetchedNominalCodes?.find(code => code.primary === "Yes");

    // Add a ref to track if we've already set the nominal codes
    const nominalCodesSetRef = useRef(false);

    useEffect(() => {
        if (primaryNominalCode && items.length > 0 && !nominalCodesSetRef.current) {
            nominalCodesSetRef.current = true; // Mark as set

            const updatedItems = items.map(item => {
                // Only set primary code if no code is already selected
                if (!item.nominalCode) {
                    return {
                        ...item,
                        nominalCode: primaryNominalCode.id,
                        nominalCodeDisplay: `${primaryNominalCode.nominalNumber} - ${primaryNominalCode.title}`
                    };
                }
                return item;
            });

            setItems(updatedItems);

            // Notify parent component of the changes
            if (onItemsChange) {
                onItemsChange(updatedItems);
            }
        }
    }, [primaryNominalCode, items]);

    // Create a separate component for the editable description cell
    const EditableDescriptionCell = ({ rowIndex, initialValue, dateTime }: {
        rowIndex: number,
        initialValue: string,
        dateTime: string
    }) => {
        // Local state for this specific cell
        const [value, setValue] = useState(initialValue);
        const textareaRef = useRef<HTMLTextAreaElement>(null);

        // Update local state when initialValue changes
        useEffect(() => {
            setValue(initialValue);
        }, [initialValue]);

        // Function to adjust the height of the textarea based on content
        const adjustHeight = () => {
            const textarea = textareaRef.current;
            if (textarea) {
                // Reset height to auto to get the correct scrollHeight
                textarea.style.height = 'auto';
                // Set the height to the scrollHeight to fit all content
                textarea.style.height = `${textarea.scrollHeight}px`;
            }
        };

        // Handle change locally first
        const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
            setValue(e.target.value);
            // Adjust height after content changes
            adjustHeight();
        };

        // Only update parent state when blur or Enter
        const handleUpdate = () => {
            const newItems = [...items];
            if (newItems[rowIndex]) {
                newItems[rowIndex] = {
                    ...newItems[rowIndex],
                    description: value
                };
                setItems(newItems);

                if (onItemsChange) {
                    // Pass true as second parameter to indicate user-initiated change
                    onItemsChange(newItems, true);
                }
            }
        };

        // Adjust height on initial render and when value changes
        useEffect(() => {
            adjustHeight();
        }, [value]);

        return (
            <div className="py-2">
                <textarea
                    ref={textareaRef}
                    className="w-full bg-transparent p-1 border border-input rounded-sm break-words whitespace-normal overflow-wrap-anywhere min-h-[40px] overflow-hidden"
                    value={value}
                    onChange={handleChange}
                    onBlur={handleUpdate}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleUpdate();
                        }
                    }}
                    rows={1}
                />
            </div>
        );
    };

    // Add this function to directly update the description
    const updateDescription = (rowIndex: number, newValue: string) => {
        const newItems = [...items];
        if (newItems[rowIndex]) {
            newItems[rowIndex] = {
                ...newItems[rowIndex],
                description: newValue
            };
            setItems(newItems);

            // Notify parent component immediately
            if (onItemsChange) {
                onItemsChange(newItems);
            }
        }
    };

    // Use a ref for debounce timer
    const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

    // Add a separate effect to sync with initialItems changes
    useEffect(() => {
        setItems(initialItems);
    }, [initialItems]);

    // Initialize temp description when editing starts
    useEffect(() => {
        // This effect is no longer needed as we are updating immediately
    }, [items]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (debounceTimerRef.current) {
                clearTimeout(debounceTimerRef.current);
            }
        };
    }, []);

    // Function to update a specific item's nominal code
    const updateNominalCode = (rowIndex: number, value: string) => {
        const updatedItems = [...items];
        const selectedCode = fetchedNominalCodes?.find(code => code.id === value);

        updatedItems[rowIndex] = {
            ...items[rowIndex],
            nominalCode: value,
            // Store the display value separately for PDF rendering
            nominalCodeDisplay: selectedCode ? `${selectedCode.nominalNumber} - ${selectedCode.title}` : value
        } as InvoiceTableItem;

        setItems(updatedItems);

        // Call the parent's update function if provided
        if (onItemsChange) {
            // Pass true as second parameter to indicate user-initiated change
            onItemsChange(updatedItems, true);
        }
    };

    // Handle changes to table items (for non-debounced fields)
    const handleItemChange = (index: number, field: keyof InvoiceTableItem, value: any) => {
        if (!onItemsChange) return;

        const newItems = [...items];
        const item = newItems[index];
        if (!item) return;

        // Update the field with the provided value
        newItems[index] = {
            ...item,
            [field]: value
        } as InvoiceTableItem;

        // Recalculate total if price, qty, or vatPercent changed
        if (field === 'price' || field === 'qty' || field === 'vatPercent') {
            // Values are stored in pence, so we need to work with them correctly
            const priceInPence = parseFloat(newItems[index].price?.toString() || '0');
            const qty = typeof newItems[index].qty === 'string' && newItems[index].qty === '' ? 0 :
                newItems[index].qty === null ? 0 :
                    parseFloat(newItems[index].qty?.toString() || '0');
            const vatPercent = parseFloat(newItems[index].vatPercent?.toString() || '0');

            // Calculate subtotal in pence
            const subtotalInPence = priceInPence * qty;
            // Calculate VAT amount in pence
            const vatAmountInPence = Math.round(subtotalInPence * (vatPercent / 100));
            // Total in pence
            newItems[index].total = subtotalInPence + vatAmountInPence;
        }

        // Update local state
        setItems(newItems);

        // Call the parent's update function
        onItemsChange(newItems, true);
    };

    // Define the columns for the invoice items table
    const invoiceItemsColumns: ColumnDef<InvoiceTableItem>[] = [
        {
            header: "Job ID",
            accessorKey: "jobId",
            cell: ({ row }) => (
                <div className="flex flex-col">
                    <div className="break-words whitespace-normal overflow-wrap-anywhere">{row.getValue("jobId")}</div>
                    <div className="text-sm text-muted-foreground break-words whitespace-normal">{row.original.dateTime}</div>
                </div>
            ),
            meta: {
                className: "border-r w-[120px]" // Increased width a bit more to accommodate date/time with word wrap
            }
        },
        {
            header: "Description",
            accessorKey: "description",
            cell: ({ row }) => (
                <EditableDescriptionCell
                    rowIndex={row.index}
                    initialValue={row.getValue("description") || ""}
                    dateTime=""
                />
            ),
            meta: {
                className: "border-r w-[300px]"
            }
        },
        {
            header: "Nominal Code",
            accessorKey: "nominalCode",
            cell: ({ row }) => (
                <div className="w-full">
                    <NominalCodeCombobox
                        value={items[row.index]?.nominalCode || ''}
                        onChange={(value) => updateNominalCode(row.index, value)}
                    />
                </div>
            ),
            meta: {
                className: "border-r w-[250px]"
            }
        },
        {
            header: "Qty",
            accessorKey: "qty",
            cell: ({ row }) => (
                <input
                    type="number"
                    className="w-full bg-transparent p-2"
                    disabled={true}
                    step="any"
                    value={typeof items[row.index]?.qty === 'number' && items[row.index]?.qty === 0 ? '' : items[row.index]?.qty ?? ''}
                    onChange={(e) => handleItemChange(row.index, 'qty', e.target.value ? parseFloat(e.target.value) : 0)}
                />
            ),
            meta: {
                className: "border-r w-[50px]"
            }
        },
        {
            header: "Price",
            accessorKey: "price",
            cell: ({ row }) => {
                const price = row.getValue("price") as number;
                return <div>{currencySign}{typeof price === 'number' ? price.toFixed(2) : '0.00'}</div>;
            },
            meta: {
                className: "border-r w-[80px]"
            }
        },
        {
            header: "VAT %",
            accessorKey: "vatPercent",
            cell: ({ row }) => <div>{row.getValue("vatPercent")}%</div>,
            meta: {
                className: "border-r w-[50px]"
            }
        },
        {
            header: "Total",
            accessorKey: "total",
            cell: ({ row }) => {
                const total = row.getValue("total") as number;
                const isLikelyPence = total >= 1000;

                // Format based on our determination
                const formattedTotal = typeof total === 'number'
                    ? (isLikelyPence ? (total / 100) : total).toFixed(2)
                    : '0.00';

                return <div>{currencySign}{formattedTotal}</div>;
            },
            meta: {
                className: "w-[80px]"
            }
        },
    ];

    const table = useReactTable({
        data: items,
        columns: invoiceItemsColumns,
        getCoreRowModel: getCoreRowModel(),
    });

    return (
        <Card className="mt-6 shadow-sm">
            <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-lg">
                    <FileSpreadsheet className="h-5 w-5 text-purple-600" />
                    Invoice Items
                </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
                <div className="rounded-lg overflow-hidden border border-gray-200">
                    <Table className="table-fixed">
                        <TableHeader className="bg-gradient-to-r from-gray-50 to-gray-100">
                            {table.getHeaderGroups().map((headerGroup) => (
                                <TableRow key={headerGroup.id} className="border-b border-gray-200">
                                    {headerGroup.headers.map((header) => (
                                        <TableHead
                                            key={header.id}
                                            className={`${(header.column.columnDef.meta as ColumnMeta)?.className} font-semibold text-gray-700 bg-gray-50/80`}
                                        >
                                            <div className="flex items-center gap-2">
                                                {header.column.id === 'jobId' && <Hash className="h-4 w-4" />}
                                                {header.column.id === 'description' && <Package className="h-4 w-4" />}
                                                {header.column.id === 'total' && <Calculator className="h-4 w-4" />}
                                                {header.isPlaceholder
                                                    ? null
                                                    : flexRender(
                                                        header.column.columnDef.header,
                                                        header.getContext()
                                                    )}
                                            </div>
                                        </TableHead>
                                    ))}
                                </TableRow>
                            ))}
                        </TableHeader>
                        <TableBody className="bg-white">
                            {table.getRowModel().rows.length ? (
                                table.getRowModel().rows.map((row, index) => (
                                    <TableRow
                                        key={row.id}
                                        className={`border-b border-gray-100 hover:bg-gray-50/50 transition-colors ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50/30'
                                            }`}
                                    >
                                        {row.getVisibleCells().map((cell) => (
                                            <TableCell
                                                key={cell.id}
                                                className={`${(cell.column.columnDef.meta as ColumnMeta)?.className} py-4`}
                                            >
                                                {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                            </TableCell>
                                        ))}
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow>
                                    <TableCell
                                        colSpan={invoiceItemsColumns.length}
                                        className="h-32 text-center"
                                    >
                                        <div className="flex flex-col items-center gap-2 text-gray-500">
                                            <Package className="h-8 w-8" />
                                            <p className="text-sm">No invoice items found.</p>
                                            <p className="text-xs text-gray-400">Items will appear here once added to the invoice.</p>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </div>
            </CardContent>
        </Card>
    );
}

export default InvoiceTable;
