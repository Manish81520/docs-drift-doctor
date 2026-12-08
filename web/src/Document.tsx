import { createContext, useContext } from 'react'
import type { Root } from 'hast'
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
    const finding = context?.findings.find(item => item.file === context.file.path && (item.fence
      ? node?.properties.finding === item.id
      : item.line === (node?.position?.start.line ?? 0) + 1))
    if (!finding || !context) return <pre tabIndex={0}>{children}</pre>
    const fixed = context.resolved.includes(finding.id)
    return <div id={`finding-${finding.id}`} className={`annotated ${context.selected === finding.id ? 'selected' : ''} ${fixed ? 'resolved' : ''}`}>
      {node?.properties.fallback && <p role="status">Fence mapping differs. Showing exact source lines.</p>}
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
  const lines = file.content.split(/\r\n|\r|\n/)
  const targets = props.findings.filter(f => f.file === file.path && f.fence)
  function mapFences() {
    return (tree: Root) => {
      const matched = new Set<string>()
      for (const node of tree.children) {
        if (node.type !== 'element' || node.tagName !== 'pre') continue
        const code = node.children[0]
        const text = code?.type === 'element' ? code.children[0] : undefined
        const finding = targets.find(f => f.fence?.[0] === node.position?.start.line &&
          f.fence?.[1] === node.position?.end.line && text?.type === 'text' &&
          text.value.split('\n').filter(line => line.trim()).join('\n') === f.before)
        if (finding) { node.properties.finding = finding.id; matched.add(finding.id) }
      }
      for (const f of targets) {
        if (!matched.has(f.id) && f.fence) tree.children.push({type:'element', tagName:'pre',
          properties:{finding:f.id, fallback:true}, children:[{type:'text',
            value:lines.slice(f.fence[0]-1, f.fence[1]).join('\n')}]})
      }
    }
  }
  if (source || file.kind === 'json') return <pre className="source-view" tabIndex={0} aria-label={`${file.path} source`}>{lines.map((line,index) => {
    const f = targets.find(item => item.line === index+1)
    return <span key={index} id={f && `finding-${f.id}`}><i aria-hidden="true">{index+1}</i>{line || ' '}{f && <button className="annotation" aria-pressed={props.selected===f.id} onClick={() => props.onSelect(f)}>Inspect {f.rule}</button>}<br/></span>
  })}</pre>
  return <DocumentContext.Provider value={props}><article className="markdown"><Markdown remarkPlugins={[remarkGfm]} rehypePlugins={[mapFences]} skipHtml components={components}>{file.content}</Markdown></article></DocumentContext.Provider>
}
