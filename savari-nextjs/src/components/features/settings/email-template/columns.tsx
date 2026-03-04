import { type ColumnDef } from "@tanstack/react-table"
import { Pencil, Trash2 } from "lucide-react"
import { Button } from "~/components/ui/button"
import type { Contact } from "./schemas"

export const contactColumns = ({
    onEdit,
    onDelete,
    onSetPrimary,
}: {
    onEdit: (id: string) => void
    onDelete: (id: string) => void
    onSetPrimary: (id: string) => void
}): ColumnDef<Contact>[] => [
        {
            accessorKey: "name",
            header: "Name",
        },
        {
            accessorKey: "subject",
            header: "Subject",
        },
        {
            accessorKey: "createdByName",
            header: "Created By",
        },
        {
            accessorKey: "updatedAt",
            header: "Last Updated",
            cell: ({ row }) => {
                const value = row.original.updatedAt
                return value ? new Date(value).toLocaleDateString() : "-"
            },
        },
        {
            id: "actions",
            header: "Actions",
            cell: ({ row }) => {
                const item = row.original
                return (
                    <div className="flex gap-2">
                        <Button className="cursor-pointer" variant="ghost" size="icon" onClick={() => onEdit?.(item.id)}>
                            <Pencil className="h-4 w-4" />
                        </Button>
                        <Button className="cursor-pointer" variant="ghost" size="icon" onClick={() => onDelete(item.id)}>
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    </div>
                )
            },
        },
    ]
