import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Row, Col } from 'react-bootstrap'
import moment from 'moment'
import { deleteJSON, getJSON } from '@/infrastructure/fetch-json'
import EmailCell from '@/features/settings/components/emails/cell'
import OLButton from '@/shared/components/ol/ol-button'
import useInstanceFeatures from '@modules/instance-features/frontend/js/use-instance-features'
import McpLogo from './mcp-logo'

type Connection = { clientId: string; name: string; lastUsedAt: string }

// The MCP clients the user connected with OAuth, under the Git tokens: only
// there once a client is connected
function McpConnectionsSetting() {
  const { t } = useTranslation()
  const { gitBridge } = useInstanceFeatures()
  const [connections, setConnections] = useState<Connection[]>([])

  const load = useCallback(() => {
    getJSON('/oauth/mcp/connections')
      .then(setConnections)
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (gitBridge) load()
  }, [gitBridge, load])

  if (connections.length === 0) {
    return null
  }

  return (
    <div className="settings-widget-container">
      <div className="linking-icon-fixed-position">
        <McpLogo />
      </div>
      <div className="description-container small">
        <div className="title-row">
          <h4>{t('mcp_connections')}</h4>
        </div>
        <p className="small">{t('mcp_connections_info')}</p>
        {connections.map(connection => (
          <Row key={connection.clientId} className="small">
            <Col xs={5}>
              <EmailCell>{connection.name}</EmailCell>
            </Col>
            <Col xs={5}>
              <EmailCell>
                {t('last_used')}:{' '}
                {moment(connection.lastUsedAt).format('Do MMM YYYY')}
              </EmailCell>
            </Col>
            <Col xs={2}>
              <EmailCell>
                <OLButton
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    deleteJSON(
                      `/oauth/mcp/connections/${encodeURIComponent(connection.clientId)}`
                    ).finally(load)
                  }
                >
                  {t('unlink')}
                </OLButton>
              </EmailCell>
            </Col>
          </Row>
        ))}
      </div>
    </div>
  )
}

export default McpConnectionsSetting
