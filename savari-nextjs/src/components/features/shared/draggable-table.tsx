"use client"

import {
    DndContext,
    DragOverlay,
    KeyboardSensor,
    PointerSensor,
    TouchSensor,
    closestCenter,
    defaultDropAnimationSideEffects,
    useSensor,
    useSensors,
    type DragEndEvent,
    type UniqueIdentifier
} from "@dnd-kit/core"
import {
    SortableContext,
    arrayMove,
    sortableKeyboardCoordinates,
    useSortable,
    verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import {
    getCoreRowModel,
    useReactTable,
    type ColumnDef,
    type Row,
} from "@tanstack/react-table"
import { Check, GripVertical, Loader2, Pencil, Trash2, X } from "lucide-react"
import * as React from "react"
import { toast } from "sonner"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import {
    Table,
    TableBody,
    TableCell,
    TableRow,
} from "~/components/ui/table"

import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger
} from "~/components/ui/dialog"

import { z } from "zod"

export type Item = {
    id: string
    name: string
}

function DragHandle({ id }: { id: string }) {
    const { attributes, listeners } = useSortable({ id })
    return (
        <Button
            {...attributes}
            {...listeners}
            variant="ghost"
            size="icon"
            className="text-muted-foreground size-7 hover:bg-transparent hover:text-primary cursor-grab active:cursor-grabbing transition-colors duration-200"
        >
            <GripVertical className="size-4" />
            <span className="sr-only">Drag to reorder</span>
        </Button>
    )
}

// Custom component for the drag overlay
function DragOverlayRow({ item }: { item: Item }) {
    return (
        <div className="bg-background border shadow-md rounded-md opacity-80 p-2 flex items-center justify-between gap-1">
            <div className="flex items-center gap-1 w-full">
                <Button
                    variant="ghost"
                    size="icon"
                    className="text-primary size-7 cursor-grabbing"
                >
                    <GripVertical className="size-4" />
                </Button>
                <span className="break-words whitespace-normal max-w-[-webkit-fill-available] inline-block overflow-hidden">{item.name}</span>
            </div>
        </div>
    )
}

function DraggableRow({
    row,
    isEditing,
    editValue,
    setEditValue,
    onEditToggle,
    onSave,
    onDelete,
    deletingId,
    localItems,
}: {
    row: Row<Item>
    isEditing: boolean
    editValue: string
    setEditValue: React.Dispatch<React.SetStateAction<string>>
    onEditToggle: (id: string) => void
    onSave: (id: string) => void
    onDelete: (id: string) => void
    deletingId?: string | null
    localItems: Item[]
}) {
    const { transform, transition, setNodeRef, isDragging, attributes, listeners } = useSortable({
        id: row.original.id,
        transition: {
            duration: 150,
            easing: 'cubic-bezier(0.25, 1, 0.5, 1)',
        },
    })

    // Find the current item in local state
    const currentItem = localItems.find(item => item.id === row.original.id)
    const displayName = currentItem ? currentItem.name : row.original.name

    return (
        <TableRow
            data-dragging={isDragging}
            ref={setNodeRef}
            style={{
                transform: CSS.Transform.toString(transform),
                transition,
                opacity: isDragging ? 0.4 : 1,
                zIndex: isDragging ? 999 : 'auto',
            }}
            className={`
                relative
                transition-all duration-200
                ${isDragging ? 'bg-muted/50' : 'hover:bg-muted/30'}
            `}
        >
            <TableCell className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1 w-full">
                    <DragHandle id={row.original.id} />
                    {isEditing ? (
                        <Input
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            className="focus:ring-1 focus:ring-primary"
                            autoFocus
                        />
                    ) : (
                        <span className="break-words whitespace-normal max-w-[-webkit-fill-available] inline-block overflow-hidden">{displayName}</span>
                    )}
                </div>
                <div className="flex gap-1 ml-auto">
                    {isEditing ? (
                        <>
                            <Button
                                variant="ghost"
                                className="hover:bg-green-100 hover:text-green-600 transition-colors cursor-pointer"
                                size="icon"
                                onClick={() => onSave(row.original.id)}
                            >
                                <Check className="w-4 h-4" />
                            </Button>
                            <Button
                                variant="ghost"
                                className="hover:bg-red-100 hover:text-red-600 transition-colors cursor-pointer"
                                size="icon"
                                onClick={() => onEditToggle(row.original.id)}
                            >
                                <X className="w-4 h-4" />
                            </Button>
                        </>
                    ) : (
                        <>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="hover:bg-blue-100 hover:text-blue-600 transition-colors cursor-pointer"
                                onClick={() => onEditToggle(row.original.id)}
                            >
                                <Pencil className="w-4 h-4" />
                            </Button>

                            {/* Delete Confirmation Dialog */}
                            <Dialog>
                                <DialogTrigger asChild>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="hover:bg-red-100 hover:text-red-600 transition-colors cursor-pointer"
                                        disabled={deletingId === row.original.id}
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </Button>
                                </DialogTrigger>
                                <DialogContent>
                                    <DialogHeader>
                                        <DialogTitle>Are you sure?</DialogTitle>
                                        <DialogDescription>
                                            This will permanently delete{" "}
                                            <b>{displayName}</b>.
                                        </DialogDescription>
                                    </DialogHeader>
                                    <DialogFooter>
                                        <DialogClose asChild>
                                            <Button variant="outline">Cancel</Button>
                                        </DialogClose>
                                        <Button
                                            variant="destructive"
                                            className="hover:bg-red-100 hover:text-red-600 transition-colors cursor-pointer"
                                            disabled={deletingId === row.original.id}
                                            onClick={() => {
                                                onDelete(row.original.id)
                                            }}
                                        >
                                            {deletingId === row.original.id
                                                ? (<><Loader2 className="w-4 h-4 animate-spin mr-2" />Delete</>)
                                                : (<>Delete</>)}
                                        </Button>
                                    </DialogFooter>
                                </DialogContent>
                            </Dialog>
                        </>
                    )}
                </div>
            </TableCell>
        </TableRow>
    )
}

// Add the validation schema (same as in item-card.tsx)
const nameSchema = z.string()
    .min(1, { message: "Name is required" })
    .max(50, { message: "Name must be less than 50 characters" })
    .refine(name => /^[a-zA-Z0-9\s\-_]+$/.test(name), {
        message: "Name can only contain letters, numbers, spaces, hyphens and underscores"
    })

export function DraggableTable({
    items,
    onItemsChange,
    enableScroll = false,
    maxHeight = 400,
    deletingId,
}: {
    items: Item[]
    onItemsChange: (updated: Item[], source: "drag" | "edit" | "delete") => void
    enableScroll?: boolean
    maxHeight?: number
    deletingId?: string | null
}) {
    const [editingId, setEditingId] = React.useState<string | null>(null)
    const [editValue, setEditValue] = React.useState<string>("")
    // Add local state to immediately reflect changes
    const [localItems, setLocalItems] = React.useState<Item[]>(items)
    // State to track the currently dragged item
    const [activeId, setActiveId] = React.useState<UniqueIdentifier | null>(null)

    // Update local items when props change
    React.useEffect(() => {
        setLocalItems(items)
    }, [items])

    // Get the active item for the drag overlay
    const activeItem = React.useMemo(() => {
        return activeId ? localItems.find(item => item.id === activeId) : null
    }, [activeId, localItems])

    // Configure sensors with better options
    const sensors = useSensors(
        useSensor(PointerSensor, {
            // Require a more intentional drag gesture
            activationConstraint: {
                distance: 5, // 5px of movement required before activating
            }
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        }),
        useSensor(TouchSensor, {
            // Prevent scrolling while dragging on touch devices
            activationConstraint: {
                delay: 100,
                tolerance: 5,
            }
        })
    )

    const dataIds = React.useMemo<UniqueIdentifier[]>(
        () => localItems.map(({ id }) => id),
        [localItems]
    )

    const table = useReactTable({
        data: localItems,
        columns: React.useMemo<ColumnDef<Item>[]>(() => [], []),
        getRowId: (row) => row.id.toString(),
        getCoreRowModel: getCoreRowModel(),
    })

    const handleDragStart = (event: { active: { id: UniqueIdentifier } }) => {
        setActiveId(event.active.id)
    }

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event

        setActiveId(null)

        if (over && active.id !== over.id) {
            const oldIndex = dataIds.indexOf(active.id)
            const newIndex = dataIds.indexOf(over.id)
            const newItems = arrayMove(localItems, oldIndex, newIndex)
            setLocalItems(newItems)
            onItemsChange(newItems, "drag")
        }
    }

    const handleEditToggle = (id: string) => {
        if (editingId === id) {
            setEditingId(null)
            setEditValue("")
        } else {
            const current = localItems.find((item) => item.id === id)
            if (current) {
                setEditingId(id)
                setEditValue(current.name)
            }
        }
    }

    const handleSave = (id: string) => {
        const trimmed = editValue.trim()

        // Validate using the schema
        const result = nameSchema.safeParse(trimmed)
        if (!result.success) {
            toast.error(result.error.errors[0]?.message, {
                className: "text-white bg-red-600",
            })
            return
        }

        const exists = localItems.some(
            (item) =>
                item.name.toLowerCase() === trimmed.toLowerCase() &&
                item.id !== id
        )
        if (exists) {
            toast.error("Name already exists!", {
                className: "text-white bg-orange-600",
            })
            return
        }

        // Update local state immediately
        const updated = localItems.map((item) =>
            item.id === id ? { ...item, name: trimmed } : item
        )
        setLocalItems(updated)

        // Trigger the API update
        onItemsChange(updated, "edit")
        setEditingId(null)
        setEditValue("")
    }

    const handleDelete = (id: string) => {
        // Update local state immediately
        const updated = localItems.filter((item) => item.id !== id)
        setLocalItems(updated)

        // Trigger the API update
        onItemsChange(updated, "delete")
    }

    // Custom drop animation
    const dropAnimation = {
        sideEffects: defaultDropAnimationSideEffects({
            styles: {
                active: {
                    opacity: '0.5',
                },
            },
        }),
    }

    return (
        <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
        >
            <SortableContext items={dataIds} strategy={verticalListSortingStrategy}>
                <div className={enableScroll ? "overflow-y-auto mt-5" : ''} style={enableScroll ? { maxHeight: `${maxHeight}px` } : {}}>
                    <Table>
                        <TableBody>
                            {table.getRowModel().rows.map((row) => (
                                <DraggableRow
                                    key={row.id}
                                    row={row}
                                    isEditing={editingId === row.original.id}
                                    editValue={editValue}
                                    setEditValue={setEditValue}
                                    onEditToggle={handleEditToggle}
                                    onSave={handleSave}
                                    onDelete={handleDelete}
                                    deletingId={deletingId}
                                    localItems={localItems}
                                />
                            ))}
                        </TableBody>
                    </Table>
                </div>
            </SortableContext>

            {/* Drag overlay for better visual feedback */}
            <DragOverlay dropAnimation={dropAnimation}>
                {activeItem ? <DragOverlayRow item={activeItem} /> : null}
            </DragOverlay>
        </DndContext>
    )
}
