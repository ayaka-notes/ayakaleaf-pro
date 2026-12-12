import { useTranslation } from 'react-i18next'
import { useProjectContext } from '@/shared/context/project-context'
import RailPanelHeader from '@/features/ide-react/components/rail/rail-panel-header'
import OLIconButton from '@/shared/components/ol/ol-icon-button'
import OLTooltip from '@/shared/components/ol/ol-tooltip'
import { useEditorViewContext } from '@/features/ide-react/context/editor-view-context'
import { useRailContext } from '@/features/ide-react/context/rail-context'
import { useAssistantDock } from '../assistant-dock-context'
import ChatView from './chat-view'
import SessionList from './session-list'
import useSessions from './use-sessions'
import { link } from './themed'

function HeaderButton({
  id,
  label,
  icon,
  unfilled = false,
  onClick,
}: {
  id: string
  label: string
  icon: string
  unfilled?: boolean
  onClick: () => void
}) {
  return (
    <OLTooltip id={id} description={label} overlayProps={{ placement: 'bottom' }}>
      <OLIconButton
        className="rail-panel-header-button-subdued"
        size="sm"
        icon={icon}
        unfilled={unfilled as any}
        accessibilityLabel={label}
        onClick={onClick}
      />
    </OLTooltip>
  )
}

export default function AssistantPanel() {
  const { projectId } = useProjectContext()
  return <ProjectAssistant key={projectId} projectId={projectId} />
}

function ProjectAssistant({ projectId }: { projectId: string }) {
  const { t } = useTranslation()
  const { view } = useEditorViewContext()
  const { side, moveTo, setOpen } = useAssistantDock()
  const { isOpen, setIsOpen } = useRailContext()
  const sessions = useSessions(projectId)
  const { active, chats, drawer, opening, error, mutating } = sessions

  if (!view) return null

  const close = () => {
    setOpen(false)
    // The shared rail header also closes the rail; only right for a left dock
    if (side === 'left') setIsOpen(false)
    else setIsOpen(isOpen)
  }

  return (
    <div className="d-flex flex-column h-100" data-assistant-panel="">
      <RailPanelHeader
        title={drawer ? 'AI sessions' : 'AI assistant'}
        actions={
          <>
            <HeaderButton
              id="assistant-sessions"
              label={drawer ? 'Back to chat' : 'AI sessions'}
              icon={drawer ? 'arrow_back' : 'history'}
              onClick={() => !mutating && sessions.toggle()}
            />
            <HeaderButton
              id="assistant-new-chat"
              label={t('start_new_chat')}
              icon="edit_square"
              unfilled
              onClick={() => !mutating && sessions.start()}
            />
            <HeaderButton
              id="assistant-dock-side"
              label={side === 'left' ? t('move_to_the_right') : t('move_to_the_left')}
              icon={side === 'left' ? 'dock_to_left' : 'dock_to_right'}
              onClick={() => moveTo(side === 'left' ? 'right' : 'left')}
            />
          </>
        }
        onClose={close}
      />
      <div className="flex-grow-1 overflow-hidden" style={{ minHeight: 0 }}>
        {drawer && <SessionList {...sessions} />}
        {!drawer && opening && (
          <div role="status" className="p-3">
            Restoring session…
          </div>
        )}
        {chats.map((chat) => {
          const visible = chat === active && !drawer && !opening
          return (
            <div key={chat.key} hidden={!visible} className="h-100">
              <div className="d-flex flex-column h-100">
                {(chat.error || error) && (
                  <div role="alert" className="p-2">
                    {chat.error || error}{' '}
                    {chat.error && !chat.busy && (
                      <button
                        type="button"
                        className="btn-reset"
                        style={link}
                        onClick={() => sessions.open(chat.id, true)}
                      >
                        Reload saved chat
                      </button>
                    )}
                  </div>
                )}
                <div className="flex-grow-1" style={{ minHeight: 0 }}>
                  <ChatView session={chat} view={view} visible={visible} />
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
