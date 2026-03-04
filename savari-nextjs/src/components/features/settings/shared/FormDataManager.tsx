"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect, useRef, useState } from "react"
import type { Path, PathValue, UseFormReturn } from "react-hook-form"
import { useForm } from "react-hook-form"
import { ZodType } from "zod"

import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "~/components/ui/alert-dialog"
import { Button } from "~/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card"
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "~/components/ui/dialog"
import { Input } from "~/components/ui/input"
import { Skeleton } from "~/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table"

import { isEditorEmpty } from "~/lib/editor/isEditorEmpty"
import { DataTable } from "../../shared/data-table"

type ReusableFormProps<TBase extends Record<string, any>, T extends TBase & { id: string }> = {
    title: string
    schema: ZodType<TBase, any, any>
    defaultData: T[]
    columns: (handlers: {
        onEdit: (id: string) => void
        onDelete: (id: string) => void
        onSetPrimary: (id: string) => void
    }) => any
    renderForm: (props: {
        register: UseFormReturn<TBase>["register"]
        errors: UseFormReturn<TBase>["formState"]["errors"]
        setValue: UseFormReturn<TBase>["setValue"]
        watch: UseFormReturn<TBase>["watch"]
        editingId: string | null
        editorContent: string
        setEditorContent: (val: string) => void
        editorError: string | null
    }) => React.ReactNode
    createItem: (
        values: TBase,
        editingId: string | null,
        editorContent: string
    ) => Promise<T>
    onDeleteItem: (id: string) => Promise<void>

    searchValue?: string
    onSearchChange?: (value: string) => void
    page?: number
    pageSize?: number
    total?: number
    onPageChange?: (page: number) => void
    onPageSizeChange?: (pageSize: number) => void
    isLoading?: boolean
}

export default function FormDataManager<
    TBase extends Record<string, any>,
    T extends TBase & { id: string }
>({
    title,
    schema,
    defaultData,
    columns,
    renderForm,
    createItem,
    onDeleteItem,

    searchValue,
    onSearchChange,
    page = 1,
    pageSize = 10,
    total,
    onPageChange,
    onPageSizeChange,
    isLoading = false,
}: ReusableFormProps<TBase, T>) {

    const [data, setData] = useState<T[]>(defaultData)
    const [open, setOpen] = useState(false)
    const [shouldResetOnOpen, setShouldResetOnOpen] = useState(true)
    const [editingId, setEditingId] = useState<string | null>(null)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
    const [confirmPrimaryId, setConfirmPrimaryId] = useState<string | null>(null)
    const [editorContent, setEditorContent] = useState<string>("<p></p>")
    const [editorError, setEditorError] = useState<string | null>(null)
    const closeRef = useRef<HTMLButtonElement>(null)

    const {
        register,
        handleSubmit,
        setValue,
        watch,
        reset,
        formState: { errors },
    } = useForm<TBase>({
        resolver: zodResolver(schema as any),
    })

    const handleDelete = (id: string) => {
        setConfirmDeleteId(id)
    }

    const confirmDelete = async () => {
        if (!confirmDeleteId) return

        const idToDelete = confirmDeleteId
        setConfirmDeleteId(null)

        const itemToRestore = data.find(item => item.id === idToDelete)
        if (!itemToRestore) return

        // Optimistically remove it
        setData(prev => prev.filter(item => item.id !== idToDelete))

        try {
            await onDeleteItem(idToDelete)

        } catch (err) {

            setData(prev => [itemToRestore, ...prev])
        }
    }


    const handleSetPrimary = (id: string) => setConfirmPrimaryId(id)

    const confirmSetPrimary = () => {
        if (confirmPrimaryId) {
            setData(prev =>
                prev.map(item => ({
                    ...item,
                    primary: item.id === confirmPrimaryId ? "Yes" : "No",
                }))
            )
            setConfirmPrimaryId(null)
        }
    }

    const onSubmit = async (values: TBase) => {
        setIsSubmitting(true)

        if (isEditorEmpty(editorContent)) {
            setEditorError("Editor content cannot be empty")
            setIsSubmitting(false)
            return
        }
        setEditorError(null)
        try {
            const newItem = await createItem(values, editingId, editorContent!)

            setData(prev =>
                editingId
                    ? prev.map(item => (item.id === editingId ? newItem : item))
                    : [...prev, newItem]
            )

            reset()
            setEditorContent("<p></p>")
            setEditingId(null)
            setShouldResetOnOpen(true)
            closeRef.current?.click()
        } catch (err) {
            setShouldResetOnOpen(false)
        }

        setIsSubmitting(false)
    }

    const handleEdit = (id: string) => {
        const item = data.find(d => d.id === id)
        if (!item) return

        setEditingId(id)

        Object.keys(item).forEach(key => {
            setValue(key as Path<TBase>, item[key as keyof TBase] as PathValue<TBase, Path<TBase>>)
        })

        if ("editorContent" in item) {
            setEditorContent(item.editorContent as string)
        }

        setOpen(true)
    }

    useEffect(() => {
        setData(defaultData)
    }, [defaultData])


    useEffect(() => {
        if (!open) return;

        if (editingId) {
            const item = data.find(d => d.id === editingId);
            if (item) {
                reset(item);
                if ("editorContent" in item) {
                    setEditorContent(item.editorContent as string);
                }
            }
        } else if (shouldResetOnOpen) {
            reset({} as TBase);
            setEditorContent("<p></p>");

        }
    }, [open, editingId, data, reset, shouldResetOnOpen]);



    return (
        <section className="space-y-6">
            <Card>
                <CardHeader>
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <CardTitle>{title}</CardTitle>

                        <Dialog open={open} onOpenChange={setOpen}>
                            <DialogTrigger asChild>
                                <Button
                                    onClick={() => {
                                        setEditingId(null)
                                        setShouldResetOnOpen(true);
                                        setOpen(true)
                                    }}
                                >
                                    Add {title}
                                </Button>
                            </DialogTrigger>

                            <DialogContent className="w-full sm:max-w-md md:max-w-2xl">
                                <form onSubmit={handleSubmit(onSubmit)}>
                                    <DialogHeader>
                                        <DialogTitle>{editingId ? `Edit ${title}` : `Add ${title}`}</DialogTitle>
                                    </DialogHeader>

                                    <div className="grid gap-4 mt-5">
                                        {renderForm({
                                            register,
                                            errors,
                                            setValue,
                                            watch,
                                            editingId,
                                            editorContent,
                                            setEditorContent,
                                            editorError,
                                        })}
                                    </div>

                                    <DialogFooter className="mt-4">
                                        <DialogClose asChild>
                                            <Button type="button" variant="outline" ref={closeRef}>
                                                Cancel
                                            </Button>
                                        </DialogClose>
                                        <Button type="submit" disabled={isSubmitting}>
                                            {isSubmitting ? "Saving..." : "Save"}
                                        </Button>
                                    </DialogFooter>
                                </form>
                            </DialogContent>
                        </Dialog>
                    </div>

                    {onSearchChange && (
                        <div className="mt-4">
                            <Input
                                placeholder={`Search ${title.toLowerCase()}s...`}
                                className="max-w-sm"
                                value={searchValue}
                                onChange={e => onSearchChange(e.target.value)}
                            />
                        </div>
                    )}
                </CardHeader>

                <CardContent className="overflow-x-auto">
                    {isLoading ? (
                        <div className="w-full border border-gray-200 rounded-md p-1">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        {Array.from({ length: 5 }).map((_, i) => (
                                            <TableHead key={i}>
                                                <Skeleton className="h-4 w-[80%]" />
                                            </TableHead>
                                        ))}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {Array.from({ length: 6 }).map((_, rowIndex) => (
                                        <TableRow key={rowIndex}>
                                            {Array.from({ length: 5 }).map((_, colIndex) => (
                                                <TableCell key={colIndex}>
                                                    <Skeleton className="h-4 w-[80%]" />
                                                </TableCell>
                                            ))}
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    ) : (
                        <div className="w-full overflow-x-auto">
                            <div className="min-w-[900px]">
                                <DataTable
                                    columns={columns({
                                        onEdit: handleEdit,
                                        onDelete: handleDelete,
                                        onSetPrimary: handleSetPrimary,
                                    })}
                                    data={data}
                                    serverPagination={
                                        onPageChange && total !== undefined
                                            ? {
                                                pageIndex: page,
                                                pageSize,
                                                pageCount: Math.ceil(total / pageSize),
                                                total,
                                                onPageChange,
                                                onPageSizeChange,
                                            }
                                            : undefined
                                    }
                                />
                            </div>
                        </div>


                    )}
                </CardContent>
            </Card>

            {/* Confirm Delete */}
            <AlertDialog
                open={!!confirmDeleteId}
                onOpenChange={open => !open && setConfirmDeleteId(null)}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Are you sure you want to delete this item?</AlertDialogTitle>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={confirmDelete}>Delete</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Confirm Primary */}
            <AlertDialog
                open={!!confirmPrimaryId}
                onOpenChange={open => !open && setConfirmPrimaryId(null)}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Set this item as primary?</AlertDialogTitle>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={confirmSetPrimary}>Confirm</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </section>
    )
}
