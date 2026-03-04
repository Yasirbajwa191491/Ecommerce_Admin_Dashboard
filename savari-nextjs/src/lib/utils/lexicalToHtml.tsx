import type { SerializedEditorState } from "lexical";

// utils/lexicalToHtml.ts
export function lexicalToHtml(editorState: SerializedEditorState): string {
    if (!editorState?.root?.children) return '';

    const processNode = (node: any): string => {
        switch (node.type) {
            case 'text':
                let text = node.text;
                if (node.format & 1) { // Bold
                    text = `<strong>${text}</strong>`;
                }
                if (node.format & 2) { // Italic
                    text = `<em>${text}</em>`;
                }
                if (node.format & 4) { // Underline
                    text = `<u>${text}</u>`;
                }
                if (node.style) {
                    text = `<span style="${node.style}">${text}</span>`;
                }
                return text;

            case 'paragraph':
                const children = node.children.map(processNode).join('');
                return `<p>${children}</p>`;

            case 'heading':
                const headingTag = node.tag || 'h1';
                const headingChildren = node.children.map(processNode).join('');
                return `<${headingTag}>${headingChildren}</${headingTag}>`;

            case 'linebreak':
                return '<br>';

            // Add more cases for other node types as needed
            default:
                if (node.children) {
                    return node.children.map(processNode).join('');
                }
                return '';
        }
    };

    return editorState.root.children.map(processNode).join('');
}