import { createContext, useContext } from 'react'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { DocFile, Finding } from './prototype/types'
import { Icon } from './ui'

type DocumentProps = {
  file: DocFile; findings: Finding[]; resolved: string[]; selected: string | null
  onSelect: (finding: Finding) => void; onFile: (path: string) => void; source?: boolean
}
const DocumentContext = createContext<DocumentProps | null>(null)

// Stable component identities preserve focused links/annotations across UI updates.
const components: Components = {
  img: ({ alt }) => <span className="muted">[External image omitted: {alt}]</span>,
  a: function DocumentLink({ href, children }) {
    const context = useContext(DocumentContext)
    if (!href || !context) return <span>{children}</span>
    if (/^https?:\/\//.test(href)) return <a href={href} target="_blank" rel="noopener noreferrer">{children} (external)</a>
    // Only relative paths into our loaded file collection can be activated.
    if (/^[a-z][a-z\d+.-]*:/i.test(href) || href.startsWith('//')) return <span>{children}</span>
    const path = new URL(href, `https://local.invalid/${context.file.path}`).pathname.slice(1)
    return <button className="inline-link" onClick={() => context.onFile(path)}>{children}</button>
  },
  pre: function RequestBlock({ children, node }) {
    const context = useContext(DocumentContext)
    const finding = context?.findings.find((item) => item.file === context.file.path && item.line === (node?.position?.start.line ?? 0) + 1)
    if (!finding || !context) return <pre tabIndex={0}>{children}</pre>
    const fixed = context.resolved.includes(finding.id)
    return <div id={`finding-${finding.id}`} className={`annotated ${context.selected === finding.id ? 'selected' : ''} ${fixed ? 'resolved' : ''}`}>
      <div className="code-heading"><span>HTTP request</span><span>Line {finding.line}</span></div>
      <pre tabIndex={0}>{children}</pre>
      <button className="annotation" aria-label={`Inspect ${finding.rule}: ${finding.title}`} onClick={() => context.onSelect(finding)}>
        <Icon name={fixed ? 'check' : 'alert'} size={16}/><span><strong>{finding.rule}</strong> {fixed ? 'Repaired in simulation' : finding.title}</span><Icon name="arrow" size={16}/>
      </button>
    </div>
  },
}

export function Document(props: DocumentProps) {
  const { file, source = false } = props
  if (source || file.kind === 'json') return <pre className="source-view" tabIndex={0} aria-label={`${file.path} source`}>{file.content.split('\n').map((line, index) => <span key={index}><i aria-hidden="true">{index + 1}</i>{line || ' '}<br/></span>)}</pre>
  return <DocumentContext.Provider value={props}><article className="markdown"><Markdown remarkPlugins={[remarkGfm]} skipHtml components={components}>{file.content}</Markdown></article></DocumentContext.Provider>
}
