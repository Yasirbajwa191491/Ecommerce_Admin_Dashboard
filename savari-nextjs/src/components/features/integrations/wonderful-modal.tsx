"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "~/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "~/components/ui/dialog"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { useWonderfulConnect } from "~/hooks/queries/use-integration-settings"

interface WonderfulModalProps {
    open: boolean
    onOpenChange: (open: boolean) => void
}

export function WonderfulModal({ open, onOpenChange }: WonderfulModalProps) {
    const [apiKey, setApiKey] = useState("")
    const connectMutation = useWonderfulConnect()

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        if (!apiKey.trim()) {
            toast.error("Please fill in your Wonderful API key")
            return
        }

        console.log('WonderfulModal: Submitting form with:', {
            hasApiKey: !!apiKey.trim(),
            apiKeyLength: apiKey.trim().length
        })

        try {
            await connectMutation.mutateAsync({
                apiKey: apiKey.trim()
            })
            setApiKey("")
            onOpenChange(false)
        } catch (error) {
            // Error handling is done in the mutation
        }
    }

    const handleCancel = () => {
        setApiKey("")
        onOpenChange(false)
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>Connect Wonderful</DialogTitle>
                    <DialogDescription>
                        Enter your Wonderful API key to connect your account. You can generate your API key in your Wonderful Merchant dashboard under Integrations → API.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit}>
                    <div className="grid gap-4 py-4">
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="api-key" className="text-right">
                                API Key
                            </Label>
                            <Input
                                id="api-key"
                                type="password"
                                placeholder="Enter your API key"
                                value={apiKey}
                                onChange={(e) => setApiKey(e.target.value)}
                                className="col-span-3"
                                required
                                disabled={connectMutation.isPending}
                            />
                        </div>

                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleCancel}
                            disabled={connectMutation.isPending}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            disabled={connectMutation.isPending || !apiKey.trim()}
                        >
                            {connectMutation.isPending ? "Connecting..." : "Connect"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
} 