import { ChangeEvent, FC, memo, useCallback, useId } from 'react'
import OLTooltip from '@/shared/components/ol/ol-tooltip'
import { sendMB } from '../../../infrastructure/event-tracking'
import { useTranslation } from 'react-i18next'
import { useEditorOpenDocContext } from '@/features/ide-react/context/editor-open-doc-context'
import { useEditorPropertiesContext } from '@/features/ide-react/context/editor-properties-context'
import { getFileExtension } from '../utils/file'
import {
  isHtmlEditorAvailable,
  isVisualEditorAvailable,
} from '../utils/visual-editor'

function EditorSwitch() {
  const { t } = useTranslation()
  const { editorMode, setEditorMode } = useEditorPropertiesContext()
  const { openDocName } = useEditorOpenDocContext()
  const inputId = useId()

  const richTextAvailable = openDocName
    ? isVisualEditorAvailable(openDocName)
    : false
  const extension = getFileExtension(openDocName || '') ?? ''

  const htmlAvailable =
    openDocName != null && isHtmlEditorAvailable(openDocName)

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const editorType = event.target.value

      switch (editorType) {
        case 'cm6':
          setEditorMode('code')
          break

        case 'rich-text':
          setEditorMode('visual')
          break

        case 'html':
          setEditorMode('html')
          break
      }

      sendMB('editor-switch-change', { editorType, extension })
    },
    [extension, setEditorMode]
  )

  return (
    <div
      className="editor-toggle-switch"
      aria-label={t('toolbar_code_visual_editor_switch')}
    >
      <form>
        <fieldset className="toggle-switch">
          <legend className="visually-hidden">
            {t('toolbar_code_visual_editor_switch')}
          </legend>

          <input
            type="radio"
            name="editor"
            value="cm6"
            id={inputId}
            className="toggle-switch-input"
            checked={!richTextAvailable || editorMode === 'code'}
            onChange={handleChange}
          />
          <label htmlFor={inputId} className="toggle-switch-label">
            <span>{t('code', 'Code')}</span>
          </label>

          <ModeToggle
            value="rich-text"
            label={t('visual', 'Visual')}
            tooltip={
              richTextAvailable
                ? t('toolbar_change_editor_mode')
                : t('visual_editor_does_not_support_this_file_type')
            }
            checked={richTextAvailable && editorMode === 'visual'}
            disabled={!richTextAvailable}
            handleChange={handleChange}
          />
          <ModeToggle
            value="html"
            label={t('html', 'HTML')}
            tooltip={
              htmlAvailable
                ? t(
                    'toolbar_change_editor_mode_html',
                    'Read as translatable HTML'
                  )
                : t(
                    'html_view_does_not_support_this_file_type',
                    'HTML reading view is available for LaTeX files only'
                  )
            }
            checked={htmlAvailable && editorMode === 'html'}
            disabled={!htmlAvailable}
            handleChange={handleChange}
          />
        </fieldset>
      </form>
    </div>
  )
}

const ModeToggle: FC<{
  value: 'rich-text' | 'html'
  label: string
  tooltip: string
  checked: boolean
  disabled: boolean
  handleChange: (event: ChangeEvent<HTMLInputElement>) => void
}> = ({ value, label, tooltip, checked, disabled, handleChange }) => {
  const inputId = useId()

  const toggle = (
    <span>
      <input
        type="radio"
        name="editor"
        value={value}
        id={inputId}
        className="toggle-switch-input"
        checked={checked}
        onChange={handleChange}
        disabled={disabled}
      />
      <label htmlFor={inputId} className="toggle-switch-label">
        <span>{label}</span>
      </label>
    </span>
  )

  return (
    <OLTooltip
      id={`${value}-toggle-tooltip`}
      description={tooltip}
      overlayProps={{ placement: 'bottom' }}
      tooltipProps={{ className: 'tooltip-wide' }}
    >
      {toggle}
    </OLTooltip>
  )
}

export default memo(EditorSwitch)
