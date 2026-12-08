import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { Document } from './Document'
import { fixture } from './prototype/fixtures'

test('real Markdown renders headings, tables, source-mapped diagnostics and relative links', async () => {
  const data = fixture('drifted'); const onSelect = vi.fn(); const onFile = vi.fn()
  render(<Document file={data.files[1]!} findings={data.findings} resolved={[]} selected={null} onSelect={onSelect} onFile={onFile}/>)
  expect(screen.getByRole('heading', { name: 'Retrieve a widget' })).toBeVisible()
  expect(screen.getByRole('table')).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: /Inspect DD001/ }))
  expect(onSelect).toHaveBeenCalledWith(data.findings[0])
  await userEvent.click(screen.getByRole('button', { name: 'project overview' }))
  expect(onFile).toHaveBeenCalledWith('README.md')
})
test('untrusted raw HTML, unsafe links and external images are not activated', () => {
  const file = { path: 'README.md', kind: 'markdown' as const, content: '# Safety\n\n<script>alert(1)</script>\n\n[bad](javascript:alert(1))\n\n![tracking](https://example.com/pixel.png)\n\n[Docs](https://example.com/docs)' }
  const { container } = render(<Document file={file} findings={[]} resolved={[]} selected={null} onSelect={vi.fn()} onFile={vi.fn()}/>)
  expect(container.querySelector('script')).toBeNull(); expect(container.querySelector('img')).toBeNull()
  expect(screen.queryByRole('link', { name: 'bad' })).toBeNull()
  expect(screen.getByRole('link', { name: /Docs/ })).toHaveAttribute('rel', 'noopener noreferrer')
})

test('unmapped backend span shows its exact source and selectable warning', () => {
  const data = fixture('drifted')
  const file = {...data.files[1]!, content: '# Guide\n\nPlain source'}
  const finding = {...data.findings[0]!, fence:[3,3] as [number,number], line:3}
  render(<Document file={file} findings={[finding]} resolved={[]} selected={null} onSelect={vi.fn()} onFile={vi.fn()}/>)
  expect(screen.getByRole('status')).toHaveTextContent('Showing exact source lines')
  expect(document.querySelector('.annotated pre')).toHaveTextContent('Plain source')
})
