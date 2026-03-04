import { TextNode, type EditorConfig, type LexicalEditor } from "lexical"

export class StyleTextNode extends TextNode {
    __style: string

    static getType(): string {
        return "style-text"
    }

    static clone(node: StyleTextNode): StyleTextNode {
        return new StyleTextNode(node.__text, node.__key, node.__style)
    }

    constructor(text: string, key?: string, style: string = "") {
        super(text, key)
        this.__style = style
    }

    createDOM(config: EditorConfig, editor: LexicalEditor): HTMLElement {
        const dom = super.createDOM(config, editor)
        dom.setAttribute("style", this.__style)
        return dom
    }

    exportJSON() {
        return {
            ...super.exportJSON(),
            style: this.__style,
            type: "style-text",
            version: 1,
        }
    }

    static importJSON(serializedNode: any) {
        const node = new StyleTextNode(
            serializedNode.text,
            undefined,
            serializedNode.style || ""
        )
        node.setFormat(serializedNode.format)
        return node
    }

    static importDOM(): any {
        return {
            span: (domNode: HTMLElement) => {
                const style = domNode.getAttribute("style") || ""
                return {
                    conversion: () => ({
                        node: new StyleTextNode(domNode.textContent || "", undefined, style),
                    }),
                    priority: 1,
                }
            },
        }
    }
}
