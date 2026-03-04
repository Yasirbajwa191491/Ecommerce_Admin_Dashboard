import { type ColumnDef } from "@tanstack/react-table"
import { Pencil, Star, StarOff, Trash2 } from "lucide-react"
import { Button } from "~/components/ui/button"

export type Nominal = {
    id: string
    primary: string | null
    title: string
    nominalCode: number
    vat: string | number
    createdAt: string | null
    createdBy: string | null
    lastUpdated: string | null
}

interface CreateColumnsProps {
    onDelete: (id: string) => void
    onEdit?: (id: string) => void
    // onSetPrimary?: (id: string) => void
    onTogglePrimary?: (id: string, isPrimary: boolean) => void

}

export const createColumns = ({ onDelete, onEdit, onTogglePrimary }: CreateColumnsProps): ColumnDef<Nominal>[] => [
    {
        accessorKey: "primary",
        header: "Primary",
        cell: ({ row }) => {
            const item = row.original
            const isPrimary = item.primary === "Yes"

            return (
                <Button
                    className="cursor-pointer !bg-transparent"
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                        onTogglePrimary?.(item.id, isPrimary)
                    }}
                >
                    {isPrimary ? (
                        <Star fill="yellow" className="!w-[21px] !h-[21px] text-yellow-400 " />
                    ) : (
                        <StarOff className="!w-[21px] !h-[21px] text-muted-foreground " />
                    )}
                </Button>
            )
        },
    },
    {
        accessorKey: "title",
        header: "Title",
    },
    {
        accessorKey: "nominalCode",
        header: "Nominal Number",
    },
    {
        accessorKey: "vat",
        header: "VAT",
    },
    {
        accessorKey: "createdAt",
        header: "Date Created",
    },
    {
        accessorKey: "createdBy",
        header: "Created By",
    },
    {
        accessorKey: "lastUpdated",
        header: "Last Updated",
    },
    {
        id: "actions",
        header: "Actions",
        cell: ({ row }) => {
            const item = row.original
            return (
                <div className="flex gap-2">
                    <Button className="cursor-pointer !bg-transparent" variant="ghost" size="icon" onClick={() => onEdit?.(item.id)}>
                        <Pencil className="h-4 w-4" />
                    </Button>
                    <Button className="cursor-pointer !bg-transparent" variant="ghost" size="icon" onClick={() => onDelete(item.id)}>
                        <Trash2 className="h-4 w-4" />
                    </Button>
                </div>
            )
        },
    },
]
