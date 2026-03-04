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
import { useStripeManualConnect } from "~/hooks/queries/use-integration-settings"

interface StripeConfigModalProps {
    open: boolean
    onOpenChange: (open: boolean) => void
}

export function StripeConfigModal({ open, onOpenChange }: StripeConfigModalProps) {
    const [publishableKey, setPublishableKey] = useState("")
    const [secretKey, setSecretKey] = useState("")
    const connectMutation = useStripeManualConnect()

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        if (!publishableKey.trim() || !secretKey.trim()) {
            toast.error("Please fill in both publishable key and secret key")
            return
        }

        if (!publishableKey.trim().startsWith("pk_")) {
            toast.error("Publishable key must start with 'pk_'")
            return
        }

        if (!secretKey.trim().startsWith("sk_")) {
            toast.error("Secret key must start with 'sk_'")
            return
        }

        try {
            await connectMutation.mutateAsync({
                publishableKey: publishableKey.trim(),
                secretKey: secretKey.trim()
            })
            setPublishableKey("")
            setSecretKey("")
            onOpenChange(false)
        } catch (error) {
            // Error handling is done in the mutation
        }
    }

    const handleCancel = () => {
        setPublishableKey("")
        setSecretKey("")
        onOpenChange(false)
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>Configure Stripe</DialogTitle>
                    <DialogDescription>
                        Enter your Stripe publishable key and secret key to configure your payment processing. 
                        You can find these in your Stripe dashboard under Developers → API keys.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit}>
                    <div className="grid gap-4 py-4">
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="publishable-key" className="text-right">
                                Publishable Key
                            </Label>
                            <Input
                                id="publishable-key"
                                type="text"
                                placeholder="pk_test_..."
                                value={publishableKey}
                                onChange={(e) => setPublishableKey(e.target.value)}
                                className="col-span-3"
                                required
                                disabled={connectMutation.isPending}
                            />
                        </div>
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="secret-key" className="text-right">
                                Secret Key
                            </Label>
                            <Input
                                id="secret-key"
                                type="password"
                                placeholder="sk_test_..."
                                value={secretKey}
                                onChange={(e) => setSecretKey(e.target.value)}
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
                            disabled={connectMutation.isPending || !publishableKey.trim() || !secretKey.trim()}
                        >
                            {connectMutation.isPending ? "Connecting..." : "Connect"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
} 