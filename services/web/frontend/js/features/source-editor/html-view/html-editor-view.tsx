import {
  createContext,
  Fragment,
  memo,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react'
import { useTranslation } from 'react-i18next'
import { EditorView } from '@codemirror/view'
import type { Text } from '@codemirror/state'
import { useFileTreePathContext } from '@/features/file-tree/contexts/file-tree-path'
import { useEditorPropertiesContext } from '@/features/ide-react/context/editor-properties-context'
import type { GotoLineOptions } from '@/features/ide-react/types/goto-line-options'
import type { GotoOffsetOptions } from '@/features/ide-react/context/editor-manager-context'
import { loadMathJax } from '@/features/mathjax/load-mathjax'
import MaterialIcon from '@/shared/components/material-icon'
import useDebounce from '@/shared/hooks/use-debounce'
import {
  useCodeMirrorStateContext,
  useCodeMirrorViewContext,
} from '../components/codemirror-context'
import { editorDocumentId } from '../extensions/doc-name'
import { docFolderFacet } from '../extensions/doc-folder'
import { centerSelectionAfterParsing } from '../extensions/scroll-position'
import { pdfDestroyLock } from '../extensions/visual/utils/pdf-destroy-lock'
import { findValidPosition } from '../utils/position'
import {
  parseLatexToHtml,
  type Graphic,
  type HtmlBlock,
  type Inline,
  type SourceSpan,
  type TableRow,
} from './latex-to-html'
import './html-editor-view.scss'

function sourceAttributes(block: SourceSpan) {
  return {
    'data-source-from': block.from,
    'data-source-to': block.to,
    'data-source-line': block.startLine,
    'data-source-end-line': block.endLine,
  }
}

type MathSettings = { preamble: string; metrics: Map<string, object> }
const MathPreamble = createContext<MathSettings>({
  preamble: '',
  metrics: new Map(),
})
const DocFolder = createContext<string | null>(null)

// MathJax shares a TeX input processor. Resetting and defining commands must
// stay in the same queue entry as the conversion that consumes them.
let mathQueue = Promise.resolve()
let appliedPreamble: string | undefined
let batchSize = 0
const HtmlMath = memo(function HtmlMath({
  tex,
  display = false,
}: {
  tex: string
  display?: boolean
}) {
  const { preamble, metrics } = useContext(MathPreamble)
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    let cancelled = false
    const fallback = document.createElement('code')
    fallback.className = 'ol-html-math-fallback notranslate'
    fallback.setAttribute('translate', 'no')
    fallback.textContent = tex
    element.replaceChildren(fallback)
    mathQueue = mathQueue
      .then(async () => {
        if (cancelled) return
        if (++batchSize > 6) {
          batchSize = 1
          await new Promise(resolve => window.setTimeout(resolve, 0))
        }
        const math = await loadMathJax()
        if (cancelled) return
        if (appliedPreamble !== preamble) {
          math.texReset([0])
          try {
            if (preamble) await math.tex2svgPromise(preamble)
          } catch {
            // A package-specific definition need not prevent ordinary equations.
          }
          appliedPreamble = preamble
        }
        if (cancelled) return
        // MathJax inserts measurement nodes and forces layout. Reuse each
        // paragraph/heading/display style's metrics within this article.
        const style = display ? 'display' : element.parentElement!.tagName
        if (!metrics.has(style))
          metrics.set(style, math.getMetricsFor(element, display))
        const result = await math.tex2svgPromise(tex, {
          ...metrics.get(style),
          display,
        })
        if (!cancelled && !result.querySelector('[data-mml-node="merror"]'))
          element.replaceChildren(result)
      })
      .catch(() => {
        appliedPreamble = undefined
      })
    return () => {
      cancelled = true
    }
  }, [tex, display, preamble, metrics])

  return (
    <span
      ref={ref}
      translate="no"
      className={
        display
          ? 'ol-html-math ol-html-math-display notranslate'
          : 'ol-html-math ol-html-math-inline notranslate'
      }
    />
  )
})

function GraphicPreview({
  url,
  extension,
  path,
}: {
  url: string
  extension: string
  path: string
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)
  const [svg, setSvg] = useState<string>()
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    let objectUrl: string | undefined
    let destroy: (() => void) | undefined

    async function load() {
      if (extension === 'svg') {
        // Project blobs are served as application/octet-stream.
        const response = await fetch(url, { signal })
        if (!response.ok) throw new Error('Unable to load SVG')
        const content = await response.text()
        if (signal.aborted) return
        objectUrl = URL.createObjectURL(
          new Blob([content], { type: 'image/svg+xml' })
        )
        setSvg(objectUrl)
      } else if (extension === 'pdf') {
        const { loadPdfDocumentFromUrl } =
          await import('@/features/pdf-preview/util/pdf-js')
        await pdfDestroyLock.waitForPending()
        if (signal.aborted) return
        const task = loadPdfDocumentFromUrl(url)
        destroy = () =>
          pdfDestroyLock.schedule(() => task.destroy().catch(() => {}))
        const pdf = await task.promise
        if (signal.aborted) return
        const page = await pdf.getPage(1)
        const element = canvas.current
        if (!element || signal.aborted) return
        const viewport = page.getViewport({ scale: 1.5 })
        element.width = viewport.width
        element.height = viewport.height
        await page.render({
          canvasContext: element.getContext('2d')!,
          viewport,
        }).promise
      }
    }
    load().catch(() => {
      if (!signal.aborted) setFailed(true)
    })
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
      destroy?.()
    }
  }, [extension, url])

  if (failed) return <code className="ol-html-missing">{path}</code>
  if (extension === 'pdf') return <canvas ref={canvas} aria-label={path} />
  return (
    <img
      loading="lazy"
      src={extension === 'svg' ? svg : url}
      alt={path}
      onError={() => setFailed(true)}
    />
  )
}

function HtmlGraphic({ graphic }: { graphic: Graphic }) {
  const { previewByPath } = useFileTreePathContext()
  const folder = useContext(DocFolder)
  const { path, options } = graphic
  const preview =
    previewByPath(path) ?? (folder && previewByPath(folder + '/' + path))
  const fraction = options.match(
    /width\s*=\s*([\d.]+)\s*\\(?:textwidth|linewidth|columnwidth)/
  )?.[1]
  const width = fraction ? Math.min(1, Number(fraction)) * 100 + '%' : undefined
  return (
    <div
      className="ol-html-graphic notranslate"
      translate="no"
      style={{ width }}
      {...sourceAttributes(graphic)}
    >
      {preview ? (
        <GraphicPreview
          key={preview.url}
          url={preview.url}
          extension={preview.extension.toLowerCase()}
          path={path}
        />
      ) : (
        <code className="ol-html-missing">{path}</code>
      )}
    </div>
  )
}

const tags: Record<
  string,
  'strong' | 'em' | 'u' | 's' | 'mark' | 'sup' | 'sub' | 'span'
> = {
  textbf: 'strong',
  textit: 'em',
  emph: 'em',
  underline: 'u',
  sout: 's',
  hl: 'mark',
  textsuperscript: 'sup',
  textsubscript: 'sub',
}

function safeUrl(raw: string) {
  return /^(?:https?:\/\/|mailto:|#)/i.test(raw.trim()) ? raw.trim() : undefined
}

function Inlines({ nodes }: { nodes: Inline[] }) {
  return (
    <>
      {nodes.map((node, index) => {
        switch (node.type) {
          case 'text':
            return node.text
          case 'math':
            return <HtmlMath key={index} tex={node.tex} />
          case 'break':
            return <br key={index} />
          case 'format': {
            const Tag = tags[node.name] ?? 'span'
            const color =
              node.color && /^(?:[a-z]+|#[\da-f]{3,8})$/i.test(node.color)
                ? node.color
                : undefined
            const style =
              node.name === 'colorbox' ? { backgroundColor: color } : { color }
            return (
              <Tag key={index} className={'ol-html-' + node.name} style={style}>
                <Inlines nodes={node.children} />
              </Tag>
            )
          }
          case 'link':
            return (
              <a
                key={index}
                href={safeUrl(node.url)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Inlines nodes={node.children} />
              </a>
            )
          case 'url':
            return (
              <a
                key={index}
                href={safeUrl(node.text)}
                target="_blank"
                rel="noopener noreferrer"
                translate="no"
                className="notranslate"
              >
                {node.text}
              </a>
            )
          case 'code':
            return (
              <code key={index} translate="no" className="notranslate">
                {node.text}
              </code>
            )
          case 'footnote':
            return (
              <sup
                key={index}
                translate="no"
                className="ol-html-footnote-ref notranslate"
              >
                [{node.number}]
              </sup>
            )
          case 'citation':
          case 'reference':
            return (
              <span
                key={index}
                translate="no"
                className="ol-html-ref notranslate"
              >
                {node.text}
              </span>
            )
        }
      })}
    </>
  )
}

function EditButton() {
  const { t } = useTranslation()
  return (
    <button
      type="button"
      className="ol-html-edit notranslate"
      translate="no"
      aria-label={t('edit')}
      title={t('edit')}
    >
      <MaterialIcon type="edit" />
    </button>
  )
}

function Rows({ rows, header }: { rows: TableRow[]; header?: boolean }) {
  const Cell = header ? 'th' : 'td'
  return (
    <>
      {rows.map(row => (
        <tr key={row.from} {...sourceAttributes(row)}>
          {row.cells.map((cell, index) => (
            <Cell
              key={index}
              colSpan={cell.colSpan}
              rowSpan={cell.rowSpan}
              style={{ textAlign: cell.align }}
            >
              <Inlines nodes={cell.content} />
            </Cell>
          ))}
        </tr>
      ))}
    </>
  )
}

function BlockContent({ block }: { block: HtmlBlock }) {
  const { t } = useTranslation()
  switch (block.type) {
    case 'title':
      return (
        <div className="ol-html-header">
          <h1>
            <Inlines nodes={block.title} />
          </h1>
          {block.authors.map((author, index) => (
            <p key={index} className="ol-html-author">
              <Inlines nodes={author} />
            </p>
          ))}
          {block.date.length > 0 && (
            <p className="ol-html-date">
              <Inlines nodes={block.date} />
            </p>
          )}
        </div>
      )
    case 'section': {
      const Heading = ('h' + block.level) as 'h1' | 'h2' | 'h3' | 'h4' | 'h5'
      return (
        <Heading>
          {block.number && (
            <span translate="no" className="ol-html-number notranslate">
              {block.number}{' '}
            </span>
          )}
          <Inlines nodes={block.title} />
        </Heading>
      )
    }
    case 'paragraph':
      return (
        <p>
          <Inlines nodes={block.content} />
        </p>
      )
    case 'abstract':
      return (
        <section className="ol-html-abstract">
          <h2>{t('abstract', 'Abstract')}</h2>
          <Blocks blocks={block.blocks} />
        </section>
      )
    case 'quote':
      return (
        <blockquote>
          <Blocks blocks={block.blocks} />
        </blockquote>
      )
    case 'theorem':
      return (
        <section
          className={
            'ol-html-theorem ol-html-theorem-' +
            block.style.replace(/[^a-zA-Z-]/g, '')
          }
        >
          <h5>
            {block.name}{' '}
            {block.number && (
              <span translate="no" className="notranslate">
                {block.number}
              </span>
            )}
            {block.title.length > 0 && (
              <>
                {' '}
                (<Inlines nodes={block.title} />)
              </>
            )}
          </h5>
          <Blocks blocks={block.blocks} />
        </section>
      )
    case 'list': {
      if (block.kind === 'description') {
        return (
          <dl>
            {block.items.map(item => (
              <Fragment key={item.from}>
                <dt {...sourceAttributes(item)}>
                  <Inlines nodes={item.label} />
                </dt>
                <dd>
                  <Blocks blocks={item.blocks} />
                </dd>
              </Fragment>
            ))}
          </dl>
        )
      }
      const List = block.kind === 'itemize' ? 'ul' : 'ol'
      return (
        <List>
          {block.items.map(item => (
            <li
              key={item.from}
              {...sourceAttributes(item)}
              className={item.label.length ? 'ol-html-labeled' : undefined}
            >
              {item.label.length > 0 && (
                <strong>
                  <Inlines nodes={item.label} />
                </strong>
              )}
              <Blocks blocks={item.blocks} />
            </li>
          ))}
        </List>
      )
    }
    case 'math-block':
      return (
        <div className="ol-html-equation notranslate" translate="no">
          <HtmlMath display tex={block.tex} />
          {block.number && <span>{block.number}</span>}
        </div>
      )
    case 'table':
    case 'figure':
      return (
        <figure>
          {block.type === 'figure' ? (
            <>
              {block.graphics.map(graphic => (
                <HtmlGraphic key={graphic.from} graphic={graphic} />
              ))}
              <Blocks blocks={block.blocks} />
            </>
          ) : (
            <div className="ol-html-table-scroll">
              <table>
                {block.header.length > 0 && (
                  <thead>
                    <Rows rows={block.header} header />
                  </thead>
                )}
                <tbody>
                  <Rows rows={block.rows} />
                </tbody>
              </table>
            </div>
          )}
          {block.captions.length > 0 && (
            <figcaption>
              {block.captions.map((caption, index) => (
                <p key={caption.from} {...sourceAttributes(caption)}>
                  {index === block.captions.length - 1 && (
                    <strong translate="no" className="notranslate">
                      {block.type === 'table'
                        ? t('table', 'Table')
                        : t('figure', 'Figure')}{' '}
                      {block.number}:{' '}
                    </strong>
                  )}
                  <Inlines nodes={caption.content} />
                </p>
              ))}
            </figcaption>
          )}
        </figure>
      )
    case 'verbatim':
      return (
        <pre className="ol-html-verbatim notranslate" translate="no">
          <code>{block.code}</code>
        </pre>
      )
    case 'include':
      return (
        <code className="ol-html-include notranslate" translate="no">
          {block.command} {block.path}
        </code>
      )
  }
}

const Block = memo(function Block({ block }: { block: HtmlBlock }) {
  return (
    <div className="ol-html-block" {...sourceAttributes(block)}>
      <EditButton />
      <BlockContent block={block} />
    </div>
  )
})

function Blocks({ blocks }: { blocks: HtmlBlock[] }) {
  return (
    <>
      {blocks.map(block => (
        <Block key={block.type + '-' + block.from} block={block} />
      ))}
    </>
  )
}

function nearestBlock(root: HTMLElement, value: number, byLine: boolean) {
  let closest: HTMLElement | undefined
  let distance = Infinity
  let size = Infinity
  for (const element of root.querySelectorAll<HTMLElement>(
    '[data-source-from]'
  )) {
    const data = element.dataset
    const from = Number(byLine ? data.sourceLine : data.sourceFrom)
    const to = byLine ? Number(data.sourceEndLine) : Number(data.sourceTo) - 1
    const delta = Math.max(0, from - value, value - to)
    const length = Number(data.sourceTo) - Number(data.sourceFrom)
    if (delta < distance || (delta === distance && length < size)) {
      closest = element
      distance = delta
      size = length
    }
  }
  return closest
}

// Leave the path to the article open. A translate="yes" descendant cannot
// override a translator's closest('.notranslate') check on an ancestor.
function shieldSiblings(root: HTMLElement) {
  const previous = new Map<
    Element,
    { translate: string | null; notranslate: boolean }
  >()
  function shield(element: Element) {
    if (element.contains(root) || previous.has(element)) return
    const translate = element.getAttribute('translate')
    const notranslate = element.classList.contains('notranslate')
    if (translate === 'no' && notranslate) return
    previous.set(element, { translate, notranslate })
    element.setAttribute('translate', 'no')
    element.classList.add('notranslate')
  }
  function restore(element: Element) {
    const original = previous.get(element)
    if (!original) return
    if (original.translate === null) element.removeAttribute('translate')
    else element.setAttribute('translate', original.translate)
    element.classList.toggle('notranslate', original.notranslate)
    previous.delete(element)
  }
  const observer = new MutationObserver(records => {
    for (const { removedNodes, addedNodes } of records) {
      for (const node of removedNodes)
        if (node instanceof Element) restore(node)
      for (const node of addedNodes) if (node instanceof Element) shield(node)
    }
  })
  for (let parent = root.parentElement; parent; parent = parent.parentElement) {
    for (const sibling of parent.children) shield(sibling)
    observer.observe(parent, { childList: true })
    if (parent === document.body) break
  }
  return () => {
    observer.disconnect()
    for (const element of previous.keys()) restore(element)
  }
}

const ReadingView = memo(function ReadingView({ doc }: { doc: Text }) {
  const { t } = useTranslation()
  const view = useCodeMirrorViewContext()
  const { setEditorMode, lastEditableMode } = useEditorPropertiesContext()
  const container = useRef<HTMLDivElement>(null)
  const debouncedDoc = useDebounce(doc, 250)
  const source = useMemo(() => debouncedDoc.toString(), [debouncedDoc])
  // Translators can move React's text nodes. Replace the entire article on
  // a real text change instead of reconciling those modified descendants.
  const [revision, setRevision] = useState({ source, number: 0 })
  if (revision.source !== source) {
    setRevision({ source, number: revision.number + 1 })
  }
  const model = useMemo(() => parseLatexToHtml(source), [source])
  const mathSettings = useMemo(
    () => ({
      preamble: model.mathPreamble,
      metrics: new Map<string, object>(),
    }),
    [model]
  )

  useLayoutEffect(() => {
    if (container.current) return shieldSiblings(container.current)
  }, [])
  useEffect(
    () => () => {
      // Other editor modes also use the shared TeX processor.
      appliedPreamble = undefined
    },
    []
  )

  useEffect(() => {
    const root = container.current
    if (!root) return
    let highlighted: HTMLElement | undefined
    let timer: number
    function jump(value: number, byLine: boolean) {
      if (!root) return
      const target = nearestBlock(root, value, byLine)
      if (!target) return
      highlighted?.classList.remove('ol-html-highlight')
      window.clearTimeout(timer)
      target.scrollIntoView({ block: 'center', behavior: 'smooth' })
      target.classList.add('ol-html-highlight')
      highlighted = target
      timer = window.setTimeout(
        () => target.classList.remove('ol-html-highlight'),
        1500
      )
    }
    function gotoLine(event: Event) {
      const { gotoLine, gotoColumn, syncToPdf } = (
        event as CustomEvent<GotoLineOptions>
      ).detail
      const offset = findValidPosition(view.state.doc, gotoLine, gotoColumn)
      view.dispatch({ selection: { anchor: offset } })
      jump(gotoColumn == null ? gotoLine : offset, gotoColumn == null)
      if (syncToPdf)
        window.dispatchEvent(new CustomEvent('cursor:editor:syncToPdf'))
    }
    function gotoOffset(event: Event) {
      const { gotoOffset } = (event as CustomEvent<GotoOffsetOptions>).detail
      const anchor = Math.max(0, Math.min(view.state.doc.length, gotoOffset))
      view.dispatch({ selection: { anchor } })
      jump(anchor, false)
    }
    window.addEventListener('editor:gotoLine', gotoLine)
    window.addEventListener('editor:gotoOffset', gotoOffset)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('editor:gotoLine', gotoLine)
      window.removeEventListener('editor:gotoOffset', gotoOffset)
    }
  }, [view])

  function edit(event: MouseEvent) {
    if (!(event.target instanceof Element)) return
    if (event.type === 'dblclick' && event.target.closest('summary, a, button'))
      return
    if (event.type === 'click' && !event.target.closest('.ol-html-edit')) return
    const target = event.target.closest<HTMLElement>('[data-source-from]')
    if (!target) return
    event.preventDefault()
    const from = Number(target.dataset.sourceFrom)
    const id = view.state.facet(editorDocumentId)[0]
    if (lastEditableMode === 'visual') centerSelectionAfterParsing(view)
    setEditorMode(lastEditableMode)
    // Wait for the scroller to be visible again before measuring the selection.
    window.requestAnimationFrame(() => {
      if (!view.dom.isConnected || view.state.facet(editorDocumentId)[0] !== id)
        return
      const anchor = Math.max(0, Math.min(from, view.state.doc.length))
      view.dispatch({
        selection: { anchor },
        effects: EditorView.scrollIntoView(anchor, { y: 'center' }),
      })
      view.focus()
    })
  }

  return (
    <div
      ref={container}
      className="ol-html-editor-scroll"
      onDoubleClick={edit}
      onClick={edit}
    >
      <MathPreamble.Provider value={mathSettings}>
        <article
          key={revision.number}
          className="ol-html-article"
          translate="yes"
        >
          {model.preamble?.raw.trim() && (
            <div
              className="ol-html-block"
              {...sourceAttributes(model.preamble)}
            >
              <EditButton />
              <details className="ol-html-preamble notranslate" translate="no">
                <summary>
                  {t('html_view_preamble', 'Document preamble')}
                </summary>
                <pre>
                  <code>{model.preamble.raw}</code>
                </pre>
              </details>
            </div>
          )}
          <Blocks blocks={model.blocks} />
          {model.footnotes.length > 0 && (
            <section className="ol-html-footnotes">
              <h2>{t('footnotes', 'Footnotes')}</h2>
              <ol>
                {model.footnotes.map(note => (
                  <li
                    key={note.from}
                    className="ol-html-block"
                    {...sourceAttributes(note)}
                  >
                    <EditButton />
                    <p>
                      <Inlines nodes={note.content} />
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </article>
      </MathPreamble.Provider>
    </div>
  )
})

// Only the immutable Text and document identity cross this boundary. Cursor,
// focus and scroll transactions must leave extension-injected translations alone.
export function HtmlEditorView() {
  const state = useCodeMirrorStateContext()
  return (
    <DocFolder.Provider value={state.facet(docFolderFacet)}>
      <ReadingView key={state.facet(editorDocumentId)[0]} doc={state.doc} />
    </DocFolder.Provider>
  )
}
