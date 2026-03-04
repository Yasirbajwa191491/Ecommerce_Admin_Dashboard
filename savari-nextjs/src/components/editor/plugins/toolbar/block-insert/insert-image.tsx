"use client"

import { ImageIcon } from "lucide-react"
import { useToolbarContext } from "~/components/editor/context/toolbar-context"
import { InsertImageDialog } from "~/components/editor/plugins/images-plugin"

export function InsertImage() {
  const { activeEditor, showModal } = useToolbarContext()

  const handleClick = () => {
    showModal("Insert Image", (onClose) => (
      <InsertImageDialog activeEditor={activeEditor} onClose={onClose} />
    ))
  }

  return (
    <div
      className="flex cursor-pointer items-center gap-2 px-2 py-1 text-sm hover:bg-muted"
      onClick={handleClick}
    >
      <ImageIcon className="size-4" />
      <span>Image</span>
    </div>
  )
}
