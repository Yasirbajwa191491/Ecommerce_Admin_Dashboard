'use client'
export function isEditorEmpty(html: string): boolean {
    const doc = new DOMParser().parseFromString(html, "text/html")
    const text = doc.body.textContent?.trim() || ""
    return text.length === 0
}