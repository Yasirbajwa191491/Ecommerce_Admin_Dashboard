"use client"

import { Editor } from "~/components/blocks/editor-00/editor"

export default function EditorTemplate({
    initialHtml = "<p></p>",
    onHtmlChange,
}: {
    initialHtml?: string
    onHtmlChange: (html: string) => void
}) {

    const handleHtmlChange = (html: string) => {
        onHtmlChange(html)
    }

    return (
        <Editor
            initialHtml={initialHtml}
            onHtmlChange={handleHtmlChange}
        />
    )
}

