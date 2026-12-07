import { useEffect, useRef, type ReactNode } from 'react'

export function Icon({ name, size = 18 }: { name: 'arrow' | 'file' | 'folder' | 'check' | 'close' | 'search' | 'branch' | 'alert' | 'play' | 'back' | 'shield'; size?: number }) {
  const paths = { arrow: 'M5 12h14m-6-6 6 6-6 6', back: 'M19 12H5m6-6-6 6 6 6', file: 'M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6', folder: 'M3 6h7l2 3h9v11H3z', check: 'm5 12 4 4 10-10', close: 'm6 6 12 12M6 18 18 6', search: 'm16 16 5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0', branch: 'M6 6v12M6 12h8a4 4 0 0 0 4-4V6M4 2h4v4H4zM4 18h4v4H4zM16 2h4v4h-4z', alert: 'M12 3 2 21h20zM12 9v5M12 17v1', play: 'm8 4 12 8-12 8z', shield: 'm12 2 8 4v6c0 5-8 10-8 10S4 17 4 12V6zM8 12l3 3 5-6' }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}
export function Mark({ large = false }: { large?: boolean }) {
  return <svg className="brand-mark" width={large ? 56 : 30} height={large ? 56 : 30} viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M7 3h12l6 6v20H7z" stroke="currentColor" strokeWidth="1.5"/><path d="M19 3v7h6M11 14h9M11 18h5" stroke="currentColor" strokeWidth="1.5"/><path d="m17 23 3 3 7-8" stroke="var(--accent)" strokeWidth="2"/></svg>
}
export function Modal({ title, children, onClose, wide = false, returnFocus }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean; returnFocus?: () => HTMLElement | null }) {
  const ref = useRef<HTMLDialogElement>(null)
  const restore = useRef(returnFocus)
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const dialog = ref.current
    const restoreFocus = restore.current
    dialog?.showModal()
    return () => { dialog?.close(); requestAnimationFrame(() => (restoreFocus?.() ?? previous)?.focus()) }
  }, [])
  return <dialog ref={ref} className={wide ? 'modal wide' : 'modal'} aria-labelledby="dialog-title" onCancel={(event) => { event.preventDefault(); onClose() }}>
    <div className="modal-head"><h2 id="dialog-title">{title}</h2><button className="icon-button" aria-label="Close dialog" onClick={onClose}><Icon name="close" /></button></div>
    {children}
  </dialog>
}
