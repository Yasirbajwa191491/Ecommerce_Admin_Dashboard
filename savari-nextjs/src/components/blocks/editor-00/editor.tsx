"use client"

import {
  type InitialConfigType,
  LexicalComposer,
} from "@lexical/react/LexicalComposer"
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin"
import { type EditorState, type SerializedEditorState } from "lexical"
import { FloatingLinkContext } from "~/components/editor/context/floating-link-context"
import { editorTheme } from "~/components/editor/themes/editor-theme"
import { TooltipProvider } from "~/components/ui/tooltip"
import { HtmlInitializer, HtmlSync } from "./html-sync"
import { nodes } from "./nodes"
import { Plugins } from "./plugins"

const editorConfig: InitialConfigType = {
  namespace: "Editor",
  theme: editorTheme,
  nodes,
  onError: (error: Error) => {
  },
}

export function Editor({
  editorState,
  editorSerializedState,
  initialHtml,
  onChange,
  onSerializedChange,
  onHtmlChange,
  editingId,
}: {
  editingId?: string | null
  editorState?: EditorState
  editorSerializedState?: SerializedEditorState
  initialHtml?: string
  onChange?: (editorState: EditorState) => void
  onSerializedChange?: (editorSerializedState: SerializedEditorState) => void
  onHtmlChange?: (html: string) => void
}) {
  return (
    <div className="bg-background overflow-hidden rounded-lg border shadow">
      <LexicalComposer
        initialConfig={{
          ...editorConfig,
          ...(editorState
            ? { editorState }
            : editorSerializedState
              ? {
                editorState: (editor) => {
                  const parsed = editor.parseEditorState(editorSerializedState)
                  editor.setEditorState(parsed)
                },
              }
              : {}),
        }}
      >
        <TooltipProvider>
          <FloatingLinkContext>
            <Plugins />
          </FloatingLinkContext>

          {initialHtml && (
            <HtmlInitializer key={editingId ?? "new"} initialHtml={initialHtml} />
          )}
          {onHtmlChange && <HtmlSync onHtmlChange={onHtmlChange} />}

          <OnChangePlugin
            ignoreSelectionChange={true}
            onChange={(editorState) => {
              onChange?.(editorState)
              onSerializedChange?.(editorState.toJSON())
            }}
          />
        </TooltipProvider>
      </LexicalComposer>
    </div>
  )
}
