import { EditorState, Transaction } from '@codemirror/state'
import { EditorView, ViewPlugin } from '@codemirror/view'

const translationSelector = [
  '[class*="immersive-translate"]',
  '[data-immersive-translate-translation-element-mark]',
  '[data-immersive-translate-effect]',
  'font[lang]',
  'font[class*="translate"]',
  '[class*="translate-target"]',
].join(',')

function containsTranslation(nodes: NodeList) {
  for (const node of nodes) {
    if (
      node instanceof Element &&
      (node.matches(translationSelector) ||
        node.querySelector(translationSelector))
    )
      return true
  }
  return false
}

function translationMutation(record: MutationRecord, content: HTMLElement) {
  const target = record.target
  const element = target instanceof Element ? target : target.parentElement
  const wrapper = element?.closest(translationSelector)
  return (
    (wrapper && wrapper !== content && content.contains(wrapper)) ||
    containsTranslation(record.addedNodes) ||
    containsTranslation(record.removedNodes)
  )
}

// In @codemirror/view 6.38.6, read-only mutations bypass input handlers and
// transaction filters. DOMObserver.flush immediately redraws dirty lines,
// allowing another observer to reinsert translations in the same microtask
// checkpoint. Intercept the batch on this view only, before CM reads its text.
type DOMObserver = {
  pendingRecords(): MutationRecord[]
  readChange(): unknown
  clear(): void
}

function guardDOM(view: EditorView) {
  const { observer } = view as EditorView & { observer?: DOMObserver }
  if (!observer?.pendingRecords || !observer.readChange || !observer.clear)
    return
  const readChange = observer.readChange
  let redraw: number | undefined
  observer.readChange = function () {
    if (
      !this.pendingRecords().some(record =>
        translationMutation(record, view.contentDOM)
      )
    ) {
      return readChange.call(this)
    }
    // clear() marks affected lines dirty without applying a DOM edit. Let
    // CodeMirror restore them from state, including replaced source nodes.
    this.clear()
    if (redraw === undefined) {
      redraw = window.setTimeout(() => {
        redraw = undefined
        view.update([])
      }, 32)
    }
    return null
  }
  return () => {
    window.clearTimeout(redraw)
    observer.readChange = readChange
  }
}

export function preventTranslationInjection() {
  const attributes = { translate: 'no', class: 'notranslate' }
  let content: HTMLElement | undefined
  let dispose: (() => void) | undefined
  return [
    // CodeMirror creates the observer after view plugins but before it
    // computes attributes. Install synchronously even on the first mount.
    EditorView.editorAttributes.of(view => {
      dispose ??= guardDOM(view)
      return attributes
    }),
    EditorView.contentAttributes.of(attributes),
    ViewPlugin.define(view => {
      content = view.contentDOM
      view.scrollDOM.setAttribute('translate', 'no')
      view.scrollDOM.classList.add('notranslate')
      return {
        destroy() {
          content = undefined
          dispose?.()
          dispose = undefined
        },
      }
    }),
    // CM tags DOM edits (including composition) as input.type. Workbench
    // uses input, paste uses input.paste, and ShareJS marks remote changes.
    EditorState.transactionFilter.of(tr => {
      if (
        tr.docChanged &&
        tr.isUserEvent('input.type') &&
        !tr.annotation(Transaction.remote) &&
        content?.querySelector(translationSelector)
      )
        return []
      return tr
    }),
  ]
}
