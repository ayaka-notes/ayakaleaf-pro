import { expect } from 'chai'
import { EditorState, Transaction } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { history, redo, undo } from '@codemirror/commands'
import {
  editable,
  setEditable,
} from '../../../../../frontend/js/features/source-editor/extensions/editable'
import { preventTranslationInjection } from '../../../../../frontend/js/features/source-editor/extensions/prevent-translation-injection'

const source = 'Original source'
const wait = (ms: number) =>
  new Promise(resolve => window.setTimeout(resolve, ms))

describe('preventTranslationInjection', function () {
  let view: EditorView
  let changes: string[]

  function mount(mode: 'visual' | 'code' | 'html') {
    changes = []
    const hidden = mode === 'html'
    view = new EditorView({
      parent: document.body,
      doc: source,
      extensions: [
        preventTranslationInjection(),
        editable(),
        history(),
        EditorView.contentAttributes.of({
          'aria-label':
            mode === 'visual'
              ? 'Visual Editor editing'
              : 'Source Editor editing',
        }),
        EditorView.updateListener.of(update => {
          if (update.docChanged) changes.push(update.state.doc.toString())
        }),
      ],
    })
    view.dispatch(setEditable(!hidden))
    view.scrollDOM.hidden = view.scrollDOM.inert = hidden
  }

  afterEach(function () {
    view.destroy()
  })

  function inject() {
    const target = document.createElement('font')
    target.className = 'immersive-translate-target-wrapper'
    target.textContent = '中文翻译'
    view.contentDOM.querySelector('.cm-line')!.append(target)
    return target
  }

  for (const mode of ['visual', 'code', 'html'] as const) {
    it(
      'restores the ' + mode + ' DOM and yields during repeated injections',
      async function () {
        mount(mode)
        for (const element of [view.dom, view.scrollDOM, view.contentDOM]) {
          expect(element.getAttribute('translate')).to.equal('no')
          expect(element.classList.contains('notranslate')).to.equal(true)
        }
        let injections = 0
        function translate() {
          if (view.contentDOM.querySelector('font') || injections >= 50) return
          injections++
          inject()
        }
        const observer = new MutationObserver(translate)
        observer.observe(view.contentDOM, { childList: true, subtree: true })
        translate()
        await wait(85)
        observer.disconnect()
        await wait(55)
        expect(injections).to.be.within(2, 6)
        expect(view.contentDOM.textContent).to.equal(source)
        expect(view.state.doc.toString()).to.equal(source)
        expect(changes).to.deep.equal([])
      }
    )
  }

  it('rejects marked DOM edits even when translation wrappers are unwrapped before flush', async function () {
    mount('code')
    const target = inject()
    target.replaceWith(...target.childNodes)
    await wait(55)
    expect(changes).to.deep.equal([])
    expect(view.contentDOM.textContent).to.equal(source)
  })

  it('restores replaced source nodes after switching documents', async function () {
    mount('visual')
    view.setState(
      EditorState.create({
        doc: source,
        extensions: preventTranslationInjection(),
      })
    )
    const replacement = document.createElement('span')
    replacement.setAttribute('data-immersive-translate-effect', '1')
    replacement.textContent = '中文翻译'
    view.contentDOM.firstElementChild!.replaceChildren(replacement)
    await wait(55)
    expect(view.contentDOM.textContent).to.equal(source)
    expect(view.state.doc.toString()).to.equal(source)
  })

  it('filters input.type while a wrapper is present and preserves Workbench and OT edits', function () {
    mount('code')
    inject()
    view.dispatch({
      changes: { from: 0, insert: '中文翻译' },
      userEvent: 'input.type',
    })
    expect(changes).to.deep.equal([])
    inject()
    view.dispatch({ changes: { from: 0, insert: 'AI ' }, userEvent: 'input' })
    inject()
    view.dispatch({
      changes: { from: 0, insert: '远程 ' },
      annotations: Transaction.remote.of(true),
    })
    expect(view.state.doc.toString()).to.equal('远程 AI ' + source)
  })

  for (const mode of ['visual', 'code'] as const) {
    it(
      'accepts Chinese composition, paste, undo and redo in ' + mode,
      async function () {
        mount(mode)
        view.dom.setAttribute('data-immersive-translate-effect', 'bilingual')
        view.contentDOM.dispatchEvent(
          new window.CompositionEvent('compositionstart')
        )
        view.contentDOM.firstElementChild!.firstChild!.textContent =
          source + '中文'
        await wait(0)
        view.contentDOM.dispatchEvent(
          new window.CompositionEvent('compositionend')
        )
        expect(view.state.doc.toString()).to.equal(source + '中文')
        view.dispatch({ selection: { anchor: view.state.doc.length } })
        const paste = new window.Event('paste', {
          bubbles: true,
          cancelable: true,
        })
        Object.defineProperty(paste, 'clipboardData', {
          value: { getData: () => '粘贴 English' },
        })
        view.contentDOM.dispatchEvent(paste)
        expect(view.state.doc.toString()).to.equal(source + '中文粘贴 English')
        expect(undo(view)).to.equal(true)
        expect(view.state.doc.toString()).to.equal(source + '中文')
        expect(redo(view)).to.equal(true)
        expect(view.state.doc.toString()).to.equal(source + '中文粘贴 English')
      }
    )
  }
})
