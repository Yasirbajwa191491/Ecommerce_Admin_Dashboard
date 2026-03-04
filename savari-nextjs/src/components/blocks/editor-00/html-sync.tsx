"use client"

import {
    $generateHtmlFromNodes,
    $generateNodesFromDOM,
} from "@lexical/html"
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext"
import {
    $createParagraphNode,
    $getRoot,
    $insertNodes,
} from "lexical"
import { debounce } from "lodash"
import {
    useEffect,
    useMemo,
    useRef,
} from "react"

export function HtmlSync({
    onHtmlChange,
}: {
    onHtmlChange: (html: string) => void
}) {
    const [editor] = useLexicalComposerContext()
    const previousHtmlRef = useRef<string>("")

    const debouncedUpdate = useMemo(
        () => debounce(onHtmlChange, 300),
        [onHtmlChange]
    )

    useEffect(() => {
        return () => {
            debouncedUpdate.cancel()
        }
    }, [debouncedUpdate])

    useEffect(() => {
        return editor.registerUpdateListener(({ editorState }) => {
            editorState.read(() => {
                const html = $generateHtmlFromNodes(editor)
                if (html !== previousHtmlRef.current) {
                    previousHtmlRef.current = html
                    debouncedUpdate(html)
                }
            })
        })
    }, [editor, debouncedUpdate])

    return null
}

export function HtmlInitializer({
    initialHtml,
}: {
    initialHtml: string
}) {
    const [editor] = useLexicalComposerContext()
    const hasInitialized = useRef(false)

    useEffect(() => {
        if (!initialHtml || hasInitialized.current) return

        hasInitialized.current = true

        editor.update(() => {
            const parser = new DOMParser()
            const dom = parser.parseFromString(initialHtml, "text/html")
            const nodes = $generateNodesFromDOM(editor, dom)

            const root = $getRoot()
            root.clear()

            if (nodes.length > 0) {
                $insertNodes(nodes)
            } else {
                root.append($createParagraphNode())
            }
        })
    }, [editor, initialHtml])

    return null
}
