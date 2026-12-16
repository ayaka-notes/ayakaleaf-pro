import {
  createContext,
  Dispatch,
  FC,
  PropsWithChildren,
  SetStateAction,
  useCallback,
  useContext,
  useState,
} from 'react'
import customLocalStorage from '@/infrastructure/local-storage'
import getMeta from '@/utils/meta'
import { useUnstableStoreSync } from '@/shared/hooks/use-unstable-store-sync'
import { sendMB } from '@/infrastructure/event-tracking'
import { useEditorOpenDocContext } from '@/features/ide-react/context/editor-open-doc-context'
import {
  getVisualEditorDefault,
  getVisualEditorStorageKey,
  isHtmlEditorAvailable,
} from '@/features/source-editor/utils/visual-editor'

export type EditorMode = 'code' | 'visual' | 'html'

export type EditorPropertiesContextValue = {
  editorMode: EditorMode
  setEditorMode: Dispatch<SetStateAction<EditorMode>>
  editorModeForFile: (filename: string) => EditorMode
  lastEditableMode: 'code' | 'visual'
  showVisual: boolean
  setShowVisual: Dispatch<SetStateAction<boolean>>
  showVisualForFile: (filename: string) => boolean
  showSymbolPalette: boolean
  setShowSymbolPalette: Dispatch<SetStateAction<boolean>>
  toggleSymbolPalette: () => void
  opening: boolean
  setOpening: Dispatch<SetStateAction<boolean>>
  trackChanges: boolean
  setTrackChanges: Dispatch<SetStateAction<boolean>>
  wantTrackChanges: boolean
  setWantTrackChanges: Dispatch<SetStateAction<boolean>>
  errorState: boolean
  setErrorState: Dispatch<SetStateAction<boolean>>
}

export const EditorPropertiesContext = createContext<
  EditorPropertiesContextValue | undefined
>(undefined)

function migrateTexVisualMode(): boolean {
  const projectId = getMeta('ol-project_id')
  const editorModeKey = `editor.mode.${projectId}`
  const editorModeVal = customLocalStorage.getItem(editorModeKey)

  if (editorModeVal) {
    customLocalStorage.setItem(
      'editor.lastUsedMode',
      editorModeVal === 'rich-text' ? 'visual' : 'code'
    )
    customLocalStorage.removeItem(editorModeKey)
    return editorModeVal === 'rich-text'
  }

  return false
}

export function editorModeForFile(filename: string): EditorMode {
  const key = getVisualEditorStorageKey(filename)
  const stored = customLocalStorage.getItem(key)
  if (stored === 'html' && isHtmlEditorAvailable(filename)) {
    return 'html'
  }
  if (stored !== null) {
    return stored === 'visual' ? 'visual' : 'code'
  }
  const visual =
    key === 'editor.lastUsedMode'
      ? migrateTexVisualMode()
      : getVisualEditorDefault(filename)
  return visual ? 'visual' : 'code'
}

export function showVisualForFile(filename: string): boolean {
  return editorModeForFile(filename) === 'visual'
}

function modeForDocument(
  filename: string | null | undefined,
  previous: 'code' | 'visual' = 'visual'
) {
  const editorMode = filename == null ? 'code' : editorModeForFile(filename)
  const lastEditableMode =
    filename == null || editorMode === 'html' ? previous : editorMode
  return { filename, editorMode, lastEditableMode }
}

export const EditorPropertiesProvider: FC<PropsWithChildren> = ({
  children,
}) => {
  const { openDocName } = useEditorOpenDocContext()

  const [mode, setMode] = useState(() => modeForDocument(openDocName))
  const { editorMode, lastEditableMode } = mode
  // Select the mode before the new document's CodeMirror effects run.
  if (mode.filename !== openDocName) {
    setMode(modeForDocument(openDocName, lastEditableMode))
  }

  const setEditorMode: Dispatch<SetStateAction<EditorMode>> = useCallback(
    value => {
      setMode(prev => {
        const requested =
          typeof value === 'function' ? value(prev.editorMode) : value
        const next =
          requested === 'html' &&
          (openDocName == null || !isHtmlEditorAvailable(openDocName))
            ? 'code'
            : requested
        if (openDocName != null) {
          customLocalStorage.setItem(
            getVisualEditorStorageKey(openDocName),
            next
          )
        }
        return {
          filename: openDocName,
          editorMode: next,
          lastEditableMode: next === 'html' ? prev.lastEditableMode : next,
        }
      })
    },
    [openDocName]
  )

  const showVisual = editorMode === 'visual'
  const setShowVisual: Dispatch<SetStateAction<boolean>> = useCallback(
    value =>
      setEditorMode(prev => {
        const visual =
          typeof value === 'function' ? value(prev === 'visual') : value
        return visual ? 'visual' : 'code'
      }),
    [setEditorMode]
  )

  useUnstableStoreSync('editor.editorMode', editorMode)
  useUnstableStoreSync('editor.showVisual', showVisual)

  const [showSymbolPalette, setShowSymbolPalette] = useState(false)

  const toggleSymbolPalette = useCallback(() => {
    setShowSymbolPalette(show => {
      const newValue = !show
      sendMB(newValue ? 'symbol-palette-show' : 'symbol-palette-hide')
      return newValue
    })
  }, [setShowSymbolPalette])

  const [opening, setOpening] = useState(true)
  const [trackChanges, setTrackChanges] = useState(false)
  const [wantTrackChanges, setWantTrackChanges] = useState(false)
  const [errorState, setErrorState] = useState(false)

  const value = {
    editorMode,
    setEditorMode,
    editorModeForFile,
    lastEditableMode,
    showVisual,
    setShowVisual,
    showVisualForFile,
    showSymbolPalette,
    setShowSymbolPalette,
    toggleSymbolPalette,
    opening,
    setOpening,
    trackChanges,
    setTrackChanges,
    wantTrackChanges,
    setWantTrackChanges,
    errorState,
    setErrorState,
  }

  return (
    <EditorPropertiesContext.Provider value={value}>
      {children}
    </EditorPropertiesContext.Provider>
  )
}

export const useEditorPropertiesContext = (): EditorPropertiesContextValue => {
  const context = useContext(EditorPropertiesContext)
  if (!context) {
    throw new Error(
      'useEditorPropertiesContext is only available inside EditorPropertiesContext.Provider'
    )
  }
  return context
}
