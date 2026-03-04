"use client"

import { ContentEditable as LexicalContentEditable } from "@lexical/react/LexicalContentEditable"
import { type JSX, forwardRef } from "react"

type Props = {
  placeholder: string
  className?: string
  placeholderClassName?: string
}

// ✅ forwardRef added here
export const ContentEditable = forwardRef<HTMLDivElement, Props>(
  ({ placeholder, className, placeholderClassName }, ref): JSX.Element => {
    return (
      <LexicalContentEditable
        ref={ref} // ✅ forward the ref here
        className={
          className ??
          `ContentEditable__root relative block min-h-72 min-h-full overflow-auto px-8 py-4 focus:outline-none`
        }
        aria-placeholder={placeholder}
        placeholder={
          <div
            className={
              placeholderClassName ??
              `text-muted-foreground pointer-events-none absolute top-0 left-0 overflow-hidden px-8 py-[18px] text-ellipsis select-none`
            }
          >
            {placeholder}
          </div>
        }
      />
    )
  }
)

ContentEditable.displayName = "ContentEditable"
