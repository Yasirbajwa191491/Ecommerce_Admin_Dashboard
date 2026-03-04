
import { AutoLinkNode, LinkNode } from "@lexical/link"
import { ListItemNode, ListNode } from "@lexical/list"
import { HeadingNode, QuoteNode } from "@lexical/rich-text"
import {
  type Klass,
  type LexicalNode,
  type LexicalNodeReplacement,
  ParagraphNode,
  TextNode,
} from "lexical"
import { ImageNode } from "~/components/editor/nodes/image-node"
import { StyleTextNode } from "~/components/editor/nodes/style-text-node"

export const nodes: ReadonlyArray<Klass<LexicalNode> | LexicalNodeReplacement> = [
  HeadingNode,
  ParagraphNode,
  TextNode,
  QuoteNode,
  ImageNode,
  ListNode,
  ListItemNode,
  LinkNode,
  AutoLinkNode,
  StyleTextNode
]
