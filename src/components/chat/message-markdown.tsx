'use client'

import { defaultComponents, defaultRemarkPlugins } from 'streamdown'
import { Markdown } from '@/components/markdown'
import type { AgentFileReferencePart } from '@/types/agent'

interface MarkdownNode {
  type: string
  url?: string
  alt?: string
  value?: string
  children?: MarkdownNode[]
}

function remarkMessageFiles(files: AgentFileReferencePart[]) {
  const byHref = new Map(files.map((file) => [file.href, file]))

  function rewrite(node: MarkdownNode, parent?: MarkdownNode) {
    if (
      node.type === 'link' ||
      node.type === 'image' ||
      node.type === 'definition'
    ) {
      const file = node.url && byHref.get(node.url)
      if (file) {
        node.url = `#bf-${file.id}`
        if (node.type === 'image') {
          const value = node.alt || file.label || file.filename
          if (parent?.type === 'link') {
            node.type = 'text'
            node.value = value
          } else {
            node.type = 'link'
            node.children = [{ type: 'text', value }]
          }
        }
      }
    }
    for (const child of node.children ?? []) rewrite(child, node)
  }
  return (tree: MarkdownNode) => rewrite(tree)
}

export function MessageMarkdown({
  text,
  files,
  onOpen,
}: {
  text: string
  files: AgentFileReferencePart[]
  onOpen: (file: AgentFileReferencePart) => void
}) {
  const byAnchor = new Map(files.map((file) => [`#bf-${file.id}`, file]))
  return (
    <Markdown
      key={JSON.stringify(files)}
      className='leading-relaxed'
      // Streamdown caches processors by plugin name and serialized options.
      remarkPlugins={[
        ...Object.values(defaultRemarkPlugins),
        [remarkMessageFiles, files],
      ]}
      components={{
        a: (props) => {
          const file = props.href && byAnchor.get(props.href)
          if (!file) return <defaultComponents.a {...props} />
          return (
            <button
              type='button'
              className='cursor-pointer wrap-anywhere text-left font-medium text-primary underline underline-offset-4 hover:decoration-2'
              title={file.filename}
              onClick={() => onOpen(file)}
            >
              {props.children || file.label || file.filename}
            </button>
          )
        },
      }}
    >
      {text}
    </Markdown>
  )
}
