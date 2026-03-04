"use client"

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext"
import { $createTextNode, $getSelection, $isRangeSelection } from "lexical"
import { Button } from "~/components/ui/button"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"

const SHORTCODES = [
    { label: "First Name", value: "{customer_first_name}" },
    { label: "Last Name", value: "{customer_last_name}" },
    { label: "Job ID", value: "{job_id}" },
    { label: "Online Customer URL", value: "{online_customer_url}" },
    { label: "Invoice Payment URL", value: "{invoice_payment_url}" },
    { label: "Driver Details", value: "{driver_details}" },
]

export function InsertShortcodePlugin() {
    const [editor] = useLexicalComposerContext()

    const insertShortcode = (shortcode: string) => {
        editor.update(() => {
            const selection = $getSelection()
            if ($isRangeSelection(selection)) {
                const node = $createTextNode(shortcode)
                node.setStyle("color: #2563eb")  // apply inline style
                selection.insertNodes([node])
            }
        })
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                    Shortcode
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
                {SHORTCODES.map((code) => (
                    <DropdownMenuItem
                        key={code.value}
                        onClick={() => insertShortcode(code.value)}
                    >
                        {code.label} <span className="ml-2 text-muted-foreground">{code.value}</span>
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    )
}
