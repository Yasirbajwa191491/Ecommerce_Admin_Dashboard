"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useRef, useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "~/components/ui/alert-dialog"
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
import { Label } from "~/components/ui/label"
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "~/components/ui/select"
import { Skeleton } from "~/components/ui/skeleton"
import {
    useAddNominalCode,
    useDeleteNominalCode,
    useEditNominalCode,
    useNominalCodes,
    useSetPrimaryNominalCode,
    useUnsetPrimaryNominalCode,
    type NominalCode
} from "~/hooks"
import { DataTable } from "../../shared/data-table"
import { createColumns, type Nominal } from "./columns"

const formSchema = z.object({
    title: z.string().trim().min(1, "Title is required"),
    nominalCode: z
        .string()
        .trim()
        .min(1, "Nominal code is required")
        .regex(/^\d+$/, "Nominal code must be a number"),
    vat: z.string().min(1, "VAT selection is required"),
})

type FormValues = z.infer<typeof formSchema>

// Helper function to transform server data to UI format
const transformNominalCodeData = (items: NominalCode[]): Nominal[] => {
    return (items ?? []).map((item) => ({
        id: item.id,
        title: item.title,
        primary: item.primary === "true" || item.primary === "Yes" ? "Yes" : "No",
        nominalCode: item.nominalNumber,
        vat: item.vat,
        createdAt: item.createdAt ? new Date(item.createdAt).toLocaleDateString() : null,
        createdBy: item.createdBy,
        lastUpdated: item.updatedAt ? new Date(item.updatedAt).toLocaleDateString() : null,
    }))
}

export default function NominalCard() {
    const [open, setOpen] = useState(false)
    const [editingId, setEditingId] = useState<string | null>(null)
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
    const [confirmPrimaryId, setConfirmPrimaryId] = useState<string | null>(null)
    const [confirmUnsetPrimaryId, setConfirmUnsetPrimaryId] = useState<string | null>(null)

    const closeRef = useRef<HTMLButtonElement>(null)

    // TanStack Query hooks
    const { data: nominalCodes = [], isLoading } = useNominalCodes()
    const addMutation = useAddNominalCode()
    const editMutation = useEditNominalCode()
    const deleteMutation = useDeleteNominalCode()
    const setPrimaryMutation = useSetPrimaryNominalCode()
    const unsetPrimaryMutation = useUnsetPrimaryNominalCode()


    const {
        register,
        handleSubmit,
        setValue,
        watch,
        reset,
        formState: { errors },
    } = useForm<FormValues>({
        resolver: zodResolver(formSchema),
    })

    // Transform data for UI
    const data = transformNominalCodeData(nominalCodes)

    const handleDelete = (id: string) => {
        setConfirmDeleteId(id)
    }

    const confirmDelete = async () => {
        if (!confirmDeleteId) return
        try {
            await deleteMutation.mutateAsync(confirmDeleteId)
        } finally {
            setConfirmDeleteId(null)
        }
    }

    // const handleSetPrimary = (id: string) => {
    //     setConfirmPrimaryId(id)
    // }
    const handleTogglePrimary = (id: string, isPrimary: boolean) => {
        if (isPrimary) {
            setConfirmUnsetPrimaryId(id)
        } else {
            setConfirmPrimaryId(id)
        }
    }

    const confirmUnsetPrimary = async () => {
        if (!confirmUnsetPrimaryId) return
        try {
            await unsetPrimaryMutation.mutateAsync(confirmUnsetPrimaryId)
        } finally {
            setConfirmUnsetPrimaryId(null)
        }
    }
    const confirmSetPrimary = async () => {
        if (!confirmPrimaryId) return
        try {
            await setPrimaryMutation.mutateAsync(confirmPrimaryId)
        } finally {
            setConfirmPrimaryId(null)
        }
    }

    const onSubmit = async (values: FormValues) => {
        const payload = {
            title: values.title.trim(),
            nominalNumber: parseInt(values.nominalCode, 10),
            vat: values.vat,
        }

        try {
            if (editingId) {
                await editMutation.mutateAsync({ id: editingId, updates: payload })
            } else {
                await addMutation.mutateAsync(payload)
            }

            reset()
            setEditingId(null)
            closeRef.current?.click()
        } catch {
            // Errors are handled by the mutations
        }
    }

    const handleEdit = (id: string) => {
        const item = data.find((d) => d.id === id)
        if (!item) {
            return
        }
        setEditingId(id)
        reset({
            title: item.title ?? "",
            nominalCode: item.nominalCode?.toString() ?? "",
            vat: item.vat?.toString() ?? "",
        })
        setOpen(true)
    }

    const handleOpenChange = (newOpen: boolean) => {
        setOpen(newOpen)
        if (!newOpen) {
            setEditingId(null)
            reset({
                title: "",
                nominalCode: "",
                vat: "",
            })
        }
    }

    const isSubmitting = addMutation.isPending || editMutation.isPending

    return (
        <section className="space-y-6">
            <Card>
                <CardHeader className="flex items-center justify-between">
                    <CardTitle>Nominal Code</CardTitle>
                    <Dialog open={open} onOpenChange={handleOpenChange}>
                        <DialogTrigger asChild>
                            <Button
                                className="cursor-pointer"
                                onClick={() => setOpen(true)}
                            >
                                Add Nominal Code
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[425px]">
                            <form onSubmit={handleSubmit(onSubmit)}>
                                <DialogHeader>
                                    <DialogTitle className="-mt-2">
                                        {editingId ? "Edit Nominal Code" : "Add Nominal Code"}
                                    </DialogTitle>
                                </DialogHeader>

                                <div className="grid gap-4 mt-5">
                                    <div className="grid gap-3">
                                        <Label htmlFor="nominalCode">Nominal Code</Label>
                                        <Input
                                            id="nominalCode"
                                            type="text"
                                            placeholder="Enter number"
                                            {...register("nominalCode")}
                                            onChange={(e) => {
                                                const trimmed = e.target.value.replace(/^\s+/, "");
                                                e.target.value = trimmed;
                                                return register("nominalCode").onChange(e);
                                            }}
                                        />
                                        {errors.nominalCode && (
                                            <p className="text-sm text-red-500">{errors.nominalCode.message}</p>
                                        )}
                                    </div>

                                    <div className="grid gap-3">
                                        <Label htmlFor="title">Nominal Code Title</Label>
                                        <Input
                                            id="title"
                                            placeholder="Enter title"
                                            {...register("title")}
                                            onChange={(e) => {
                                                const trimmed = e.target.value.replace(/^\s+/, "");
                                                e.target.value = trimmed;
                                                return register("title").onChange(e);
                                            }}
                                        />
                                        {errors.title && (
                                            <p className="text-sm text-red-500">{errors.title.message}</p>
                                        )}
                                    </div>

                                    <div className="grid gap-3">
                                        <Label>VAT (%)</Label>
                                        <Select
                                            onValueChange={(val) => setValue("vat", val)}
                                            value={watch("vat")}
                                        >
                                            <SelectTrigger className="w-full">
                                                <SelectValue placeholder="Select VAT" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectGroup>
                                                    <SelectItem value="20">20% (VAT on Income)</SelectItem>
                                                    <SelectItem value="5">5% (VAT on Income)</SelectItem>
                                                    <SelectItem value="exempt">Exempt Income</SelectItem>
                                                    <SelectItem value="no">No VAT</SelectItem>
                                                    <SelectItem value="goodsIncome">Zero Rated EC Goods Income</SelectItem>
                                                    <SelectItem value="service">Zero Rated EC Services</SelectItem>
                                                    <SelectItem value="income">Zero Rated Income</SelectItem>
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>

                                        {errors.vat && (
                                            <p className="text-sm text-red-500">{errors.vat.message}</p>
                                        )}
                                    </div>
                                </div>

                                <DialogFooter className="mt-4">
                                    <DialogClose asChild>
                                        <Button className="cursor-pointer" type="button" variant="outline" ref={closeRef}>
                                            Cancel
                                        </Button>
                                    </DialogClose>
                                    <Button className="cursor-pointer" type="submit" disabled={isSubmitting}>
                                        {isSubmitting
                                            ? "Saving..."
                                            : editingId
                                                ? "Save changes"
                                                : "Save "}
                                    </Button>

                                </DialogFooter>
                            </form>
                        </DialogContent>
                    </Dialog>
                </CardHeader>

                <CardContent>
                    {isLoading ? (
                        <div className="space-y-4">
                            <div className="flex justify-between items-center">
                                <Skeleton className="h-4 w-[100px]" />
                                <Skeleton className="h-4 w-[100px]" />
                            </div>
                            {Array.from({ length: 5 }).map((_, i) => (
                                <div key={i} className="flex justify-between items-center">
                                    <Skeleton className="h-4 w-[200px]" />
                                    <Skeleton className="h-4 w-[100px]" />
                                    <Skeleton className="h-4 w-[80px]" />
                                    <Skeleton className="h-4 w-[60px]" />
                                </div>
                            ))}
                        </div>
                    ) : (
                        <DataTable
                            columns={createColumns({
                                onEdit: handleEdit,
                                onDelete: handleDelete,
                                onTogglePrimary: handleTogglePrimary,
                            })}
                            data={data}
                        />
                    )}
                </CardContent>
            </Card>

            {/* Delete Confirmation */}
            <AlertDialog open={!!confirmDeleteId} onOpenChange={(open) => !open && setConfirmDeleteId(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Are you sure you want to delete this nominal code?</AlertDialogTitle>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel className="cursor-pointer">Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            className="cursor-pointer"
                            onClick={confirmDelete}
                            disabled={deleteMutation.isPending}
                        >
                            {deleteMutation.isPending ? "Deleting..." : "Delete"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Set Primary Confirmation */}
            <AlertDialog open={!!confirmPrimaryId} onOpenChange={(open) => !open && setConfirmPrimaryId(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Do you want to set this as primary?</AlertDialogTitle>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel className="cursor-pointer">Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            className="cursor-pointer"
                            onClick={confirmSetPrimary}
                            disabled={setPrimaryMutation.isPending}
                        >
                            {setPrimaryMutation.isPending ? "Setting..." : "Set as Primary"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Unset Primary Confirmation */}
            <AlertDialog open={!!confirmUnsetPrimaryId} onOpenChange={(open) => !open && setConfirmUnsetPrimaryId(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Do you want to remove this as primary?</AlertDialogTitle>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel className="cursor-pointer">Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            className="cursor-pointer"
                            onClick={confirmUnsetPrimary}
                            disabled={unsetPrimaryMutation.isPending}
                        >
                            {unsetPrimaryMutation.isPending ? "Removing..." : "Unset as Primary"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

        </section>
    )
}
