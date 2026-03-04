"use client";

import { Download, UploadCloud } from "lucide-react";
import type { FormEvent } from "react";
import { useState, useTransition } from "react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";

interface OperatorOption {
    id: string;
    name: string | null;
}

interface Props {
    operators?: OperatorOption[];
    fixedOperatorId?: string;
}

export function JobImportForm({ operators = [], fixedOperatorId }: Props) {
    const [operatorId, setOperatorId] = useState<string | undefined>(fixedOperatorId);
    const [file, setFile] = useState<File | null>(null);
    const [viasFile, setViasFile] = useState<File | null>(null);
    const [isPending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);

    async function handleImport() {
        if (!operatorId || !file) return;
        const formData = new FormData();
        formData.append("operatorId", operatorId);
        formData.append("file", file);
        if (viasFile) formData.append("viasFile", viasFile);
        try {
            const { queueJobImport } = await import("~/server/data-imports");
            await queueJobImport(null, formData);
            setFile(null);
            setError(null);
        } catch (err) {
            setError("Failed to queue import");
        }
    }

    function handleSubmit(event: FormEvent) {
        event.preventDefault();
        startTransition(handleImport);
    }

    function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
        const f = e.target.files?.[0];
        if (f) setFile(f);
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
                {!fixedOperatorId && (
                    <div className="flex-1">
                        <label className="mb-1 block text-sm font-medium">Operator</label>
                        <Select value={operatorId} onValueChange={setOperatorId} required>
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="Select operator" />
                            </SelectTrigger>
                            <SelectContent>
                                {operators.map(op => (
                                    <SelectItem value={op.id} key={op.id}>{op.name ?? op.id}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                )}
                <div className="flex-1">
                    <label className="mb-1 block text-sm font-medium">Upload File</label>
                    <Input type="file" accept=".csv,.xls,.xlsx" onChange={handleFileChange} required />
                </div>
                <div className="flex-1">
                    <label className="mb-1 block text-sm font-medium">Vias CSV</label>
                    <Input type="file" accept=".csv,.xls,.xlsx" onChange={(e) => setViasFile(e.target.files?.[0] || null)} />
                </div>
            </div>

            <div className="flex gap-2">
                <Button type="button" variant="secondary" disabled={!operatorId}
                    onClick={() => {
                        if (!operatorId) return;
                        window.location.href = `/admin/import/jobs-sample`;
                    }}
                >
                    <Download className="mr-2 size-4" /> Download sample
                </Button>
                <Button type="button" variant="secondary" onClick={() => window.location.href = `/admin/import/jobs-vias-sample`}>
                    <Download className="mr-2 size-4" /> Vias sample
                </Button>
                <Button type="submit" disabled={!operatorId || !file || isPending}>
                    <UploadCloud className="mr-2 size-4" /> Import
                </Button>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}
        </form>
    );
} 