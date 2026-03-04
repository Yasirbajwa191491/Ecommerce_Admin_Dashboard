"use client"

import { CheckListPlugin } from "@lexical/react/LexicalCheckListPlugin"
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary"
import { ListPlugin } from "@lexical/react/LexicalListPlugin"
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin"
import { useState } from "react"
import { ContentEditable } from "~/components/editor/editor-ui/content-editable"

// Toolbar Plugins
import { BlockInsertPlugin } from "~/components/editor/plugins/toolbar/block-insert-plugin"
import { InsertImage } from "~/components/editor/plugins/toolbar/block-insert/insert-image"
import { ToolbarPlugin } from "~/components/editor/plugins/toolbar/toolbar-plugin"

import { BlockFormatDropDown } from "~/components/editor/plugins/toolbar/block-format-toolbar-plugin"
import { FormatBulletedList } from "~/components/editor/plugins/toolbar/block-format/format-bulleted-list"
import { FormatCheckList } from "~/components/editor/plugins/toolbar/block-format/format-check-list"
import { FormatHeading } from "~/components/editor/plugins/toolbar/block-format/format-heading"
import { FormatNumberedList } from "~/components/editor/plugins/toolbar/block-format/format-numbered-list"
import { FormatParagraph } from "~/components/editor/plugins/toolbar/block-format/format-paragraph"
import { FormatQuote } from "~/components/editor/plugins/toolbar/block-format/format-quote"

import { ClickableLinkPlugin } from "@lexical/react/LexicalClickableLinkPlugin"
import { AutoLinkPlugin } from "~/components/editor/plugins/auto-link-plugin"
import { FloatingLinkEditorPlugin } from "~/components/editor/plugins/floating-link-editor-plugin"
import { LinkPlugin } from "~/components/editor/plugins/link-plugin"
import { ClearFormattingToolbarPlugin } from "~/components/editor/plugins/toolbar/clear-formatting-toolbar-plugin"
import { ElementFormatToolbarPlugin } from "~/components/editor/plugins/toolbar/element-format-toolbar-plugin"
import { FontBackgroundToolbarPlugin } from "~/components/editor/plugins/toolbar/font-background-toolbar-plugin"
import { FontColorToolbarPlugin } from "~/components/editor/plugins/toolbar/font-color-toolbar-plugin"
import { FontFamilyToolbarPlugin } from "~/components/editor/plugins/toolbar/font-family-toolbar-plugin"
import { FontFormatToolbarPlugin } from "~/components/editor/plugins/toolbar/font-format-toolbar-plugin"
import { FontSizeToolbarPlugin } from "~/components/editor/plugins/toolbar/font-size-toolbar-plugin"

import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin"
import { HistoryToolbarPlugin } from "~/components/editor/plugins/toolbar/history-toolbar-plugin"
import { LinkToolbarPlugin } from "~/components/editor/plugins/toolbar/link-toolbar-plugin"
import { SubSuperToolbarPlugin } from "~/components/editor/plugins/toolbar/subsuper-toolbar-plugin"

// Other Plugins
import { ImagesPlugin } from "~/components/editor/plugins/images-plugin"

// Clear Editor Plugins
import { ClearEditorPlugin } from "@lexical/react/LexicalClearEditorPlugin"
import { ActionsPlugin } from "~/components/editor/plugins/actions/actions-plugin"
import { ClearEditorActionPlugin } from "~/components/editor/plugins/actions/clear-editor-plugin"
import { CounterCharacterPlugin } from "~/components/editor/plugins/actions/counter-character-plugin"
import { InsertShortcodePlugin } from "~/components/editor/plugins/toolbar/insert-shortcode-plugin"

export function Plugins() {
  const [floatingAnchorElem, setFloatingAnchorElem] = useState<HTMLDivElement | null>(null)

  const onRef = (_floatingAnchorElem: HTMLDivElement) => {
    if (_floatingAnchorElem !== null) {
      setFloatingAnchorElem(_floatingAnchorElem)
    }
  }

  return (
    <div className="relative" ref={onRef}>
      {/* Toolbar */}
      <ToolbarPlugin>
        {({ blockType }) => (
          <div className="sticky top-0 z-10 flex flex-wrap gap-2 overflow-auto border-b bg-background p-2">
            <HistoryToolbarPlugin />
            <FontSizeToolbarPlugin />

            {/* Block Format Options */}
            <BlockFormatDropDown>
              <FormatParagraph />
              <FormatHeading levels={["h1", "h2", "h3"]} />
              <FormatNumberedList />
              <FormatBulletedList />
              <FormatCheckList />
              <FormatQuote />
            </BlockFormatDropDown>

            {/* Inline Style Plugins */}
            <FontColorToolbarPlugin />
            <FontBackgroundToolbarPlugin />
            <ClearFormattingToolbarPlugin />
            <FontFamilyToolbarPlugin />
            <FontFormatToolbarPlugin format="bold" />

            <LinkToolbarPlugin />
            <SubSuperToolbarPlugin />

            {/* Custom element formatting */}
            <ElementFormatToolbarPlugin />

            {/* Insert tools */}
            <BlockInsertPlugin>
              <InsertImage />
            </BlockInsertPlugin>

            <InsertShortcodePlugin />
          </div>
        )}
      </ToolbarPlugin>

      {/* Editor Content */}
      <div className="h-[160px] overflow-y-auto">
        <RichTextPlugin
          contentEditable={
            <ContentEditable
              className="min-h-[160px] w-full p-4 outline-none"
              placeholder="Start typing..."
            />
          }
          ErrorBoundary={LexicalErrorBoundary}
        />
        <ListPlugin />
        <CheckListPlugin />
        <ImagesPlugin />

        <LinkPlugin />
        <ClickableLinkPlugin />
        <AutoLinkPlugin />
        <HistoryPlugin />
      </div>

      {/* Floating Link Editor */}
      <FloatingLinkEditorPlugin anchorElem={floatingAnchorElem} />

      {/* Actions (Bottom Toolbar) */}
      <ActionsPlugin>
        <div className="clear-both flex items-center justify-between gap-2 overflow-auto border-t p-1">
          <div className="flex flex-1 justify-start">
            <CounterCharacterPlugin />
          </div>
          <div>{/* center action buttons (optional) */}</div>
          <div className="flex flex-1 justify-end">
            <>
              <ClearEditorActionPlugin />
              <ClearEditorPlugin />
            </>
          </div>
        </div>
      </ActionsPlugin>
    </div>
  )
}
