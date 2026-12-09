import { useTranslation } from 'react-i18next'
import { useState, useEffect } from 'react'
import useAsync from '@/shared/hooks/use-async'
import { debugConsole } from '@/utils/debugging'
import {
  getJSON,
  postJSON
} from '@/infrastructure/fetch-json'
import {
  OLModalBody,
  OLModalFooter,
} from '@/shared/components/ol/ol-modal'
import Notification from '@/shared/components/notification'
import OLButton from '@/shared/components/ol/ol-button'
import OLForm from '@/shared/components/ol/ol-form'
import OLFormGroup from '@/shared/components/ol/ol-form-group'
import OLFormControl from '@/shared/components/ol/ol-form-control'
import OLFormLabel from '@/shared/components/ol/ol-form-label'
import OLFormCheckbox from '@/shared/components/ol/ol-form-checkbox'
import OLFormSelect from '@/shared/components/ol/ol-form-select'
import OLRow from '@/shared/components/ol/ol-row'
import OLCol from '@/shared/components/ol/ol-col'
import { GitSyncModalStatus } from '../../types/git-sync-types'

type OrgsResponse = {
  user: string
  orgs: string[]
}

type GitServer = {
  id: string
  url: string
  username: string | null
}

type GitSyncExportModalProps = {
  projectId: string
  projectName: string
  handleHide: () => void
  setModalStatus: (modalStatus: GitSyncModalStatus) => void
}

// Gitea rejects repository names outside its AlphaDashDot rule (letters,
// digits, dash, dot — no spaces), unlike GitHub and GitLab which accept
// spaces; pre-fill with a compatible name derived from the project name so
// the export modal doesn't start from a 422
function giteaSafeRepoName(name: string) {
  const safe = name.replace(/[^A-Za-z0-9.-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '')
  return safe || 'repository'
}

const GitSyncExportModal = ({
  projectId,
  projectName,
  handleHide,
  setModalStatus
}: GitSyncExportModalProps) => {
  const { t } = useTranslation()

  const [selectedOwner, setSelectedOwner] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [repoName, setRepoName] = useState(giteaSafeRepoName(projectName))
  const [description, setDescription] = useState('')
  const [visibility, setVisibility] = useState<'public' | 'private'>('private')

  // Git servers the user has registered themselves (PAT auth); the empty
  // selection means the instance's OAuth-connected server. Options carry the
  // server ID (`url` or `url:username`), so several accounts on one host stay
  // distinguishable.
  const [servers, setServers] = useState<GitServer[]>([])
  const [selectedServer, setSelectedServer] = useState<string>('')
  const [oauthLinked, setOauthLinked] = useState(false)
  const [serversLoaded, setServersLoaded] = useState(false)

  useEffect(() => {
    Promise.all([
      getJSON<{ servers?: GitServer[] }>('/user/gitea-sync/servers').catch(() => ({ servers: [] as GitServer[] })),
      getJSON<{ oauthLinked?: boolean }>('/user/gitea-sync/status').catch(() => false),
    ])
      .then(([srvRes, connected]) => {
        const list = srvRes?.servers || []
        setServers(list)
        setOauthLinked(Boolean(connected?.oauthLinked))
        // default to the OAuth server when it is linked, else the first
        // registered server: never leave the select on a value with no option
        setSelectedServer(connected?.oauthLinked ? '' : (list[0]?.id ?? ''))
      })
      .catch(err => debugConsole.error(err?.data?.message || err?.message || err))
      .finally(() => setServersLoaded(true))
  }, [])

  const {
    runAsync: runAsyncUserAndOrgs,
    data: userAndOrgs,
    error: errorUserAndOrgs
  } = useAsync<OrgsResponse>()

  useEffect(() => {
    if (!serversLoaded) return
    const url = selectedServer
      ? '/user/gitea-sync/orgs?serverId=' + encodeURIComponent(selectedServer)
      : '/user/gitea-sync/orgs'
    runAsyncUserAndOrgs(getJSON(url))
      .then(userAndOrgs => setSelectedOwner(userAndOrgs?.user))
      .catch(err => debugConsole.error(err?.data?.message || err?.message || err))
  }, [runAsyncUserAndOrgs, selectedServer, serversLoaded])

  const { isLoading, error, setError, runAsync } = useAsync<void>()

  // Static mapping of the error keys, for i18n.
  const GITEA_ERROR_MESSAGES: Record<string, string> = {
    github_validation_check: t('github_validation_check'),
  }

  const createRepo = () => {
    const isPublic = visibility === 'public'
    const org = selectedOwner === userAndOrgs?.user ? undefined : selectedOwner

    runAsync(postJSON(`/project/${projectId}/gitea-sync/export`, {
      body: {
        name: repoName,
        description,
        isPublic,
        org,
        ...(selectedServer ? { serverId: selectedServer } : {}),
      },
    }))
      .then(() => setModalStatus('loading'))
      .catch(err => {
        debugConsole.error(err?.data?.message || err?.message || err)
        setError(
          err?.data?.message
            ? `${GITEA_ERROR_MESSAGES[err?.data?.key] ?? t('something_went_wrong_server')}: ${err.data.message}`
            : (GITEA_ERROR_MESSAGES[err?.data?.key] ?? t('something_went_wrong_server'))
        )
      })
  }

  return (
    <>
      <OLModalBody>
        <h4>{t('export_project_to_x', { provider: 'Gitea' })}</h4>
        <p>{t('project_not_linked_to_x', { provider: 'Gitea' })}</p>

        {error && (
          <div className="notification-list">
            <Notification
              type="error"
              content={error}
            />
          </div>
        )}

        {errorUserAndOrgs && (
          <div className="notification-list">
            <Notification
              type="error"
              content={t('something_went_wrong_server')}
            />
          </div>
        )}

        <OLForm onSubmit={createRepo}>
          {servers.length > 0 ? (
            <OLRow>
              <OLCol xs={12}>
                <OLFormGroup>
                  <OLFormLabel htmlFor="gitea-sync-server-select">
                    {t('git_server_url_label')}
                  </OLFormLabel>
                  <OLFormSelect
                    id="gitea-sync-server-select"
                    value={selectedServer}
                    onChange={e => setSelectedServer(e.target.value)}
                  >
                    {oauthLinked ? (

                      <option value="">{t('git_server_instance_default')}</option>

                    ) : null}

                    {servers.map(server => (

                      <option key={server.id} value={server.id}>

                        {server.url}{server.username ? ` (${server.username})` : ''}

                      </option>

                    ))}
                  </OLFormSelect>
                </OLFormGroup>
              </OLCol>
            </OLRow>
          ) : null}
          <OLRow>
            <OLCol xs={4}>
              <OLFormGroup>
                <OLFormLabel htmlFor="gitea-sync-owner">
                  {selectedOwner === userAndOrgs?.user
                    ? t('owner')
                    : t('organization')}
                </OLFormLabel>
                <OLFormSelect
                  id="gitea-sync-owner"
                  name="org"
                  value={selectedOwner}
                  onChange={e => setSelectedOwner(e.target.value)}
                >
                  <option key={userAndOrgs?.user} value={userAndOrgs?.user}>
                    {userAndOrgs?.user}
                  </option>
                  {userAndOrgs?.orgs.map(org => (
                    <option key={org} value={org}>
                      {org}
                    </option>
                  ))}
                </OLFormSelect>
              </OLFormGroup>
            </OLCol>

            <OLCol xs={5}>
              <OLFormGroup>
                <OLFormLabel htmlFor="gitea-sync-name">
                  {t('repository_name')}
                </OLFormLabel>
                <OLFormControl
                  id="gitea-sync-name"
                  name="name"
                  type="text"
                  value={repoName}
                  onChange={e => setRepoName(e.target.value)}
                />
              </OLFormGroup>
            </OLCol>
          </OLRow>

          <OLRow>
            <OLCol xs={12}>
              <OLFormGroup>
                <OLFormLabel htmlFor="gitea-sync-description">
                  {t('description')} ({t('optional')})
                </OLFormLabel>
                <OLFormControl
                  id="gitea-sync-description"
                  name="description"
                  type="text"
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                />
              </OLFormGroup>
            </OLCol>
          </OLRow>

          <hr />

          <fieldset>
            <legend className="visually-hidden">
              {t('repository_visibility')}
            </legend>

            <OLFormGroup>
              <OLRow>
                <OLCol xs={12}>
                  <OLFormCheckbox
                    type="radio"
                    id="public"
                    name="repository"
                    value="public"
                    checked={visibility === 'public'}
                    onChange={() => setVisibility('public')}
                    label={t('public', { defaultValue: 'Public' })}
                    description={t('github_public_description')}
                  />
                </OLCol>
              </OLRow>

              <OLRow>
                <OLCol xs={12}>
                  <OLFormCheckbox
                    className="mr-1"
                    type="radio"
                    id="private"
                    name="repository"
                    value="private"
                    checked={visibility === 'private'}
                    onChange={() => setVisibility('private')}
                    label={t('private', { defaultValue: 'Private' })}
                    description={t('github_private_description')}
                  />
                </OLCol>
              </OLRow>
            </OLFormGroup>
          </fieldset>
        </OLForm>
      </OLModalBody>

      <OLModalFooter>
        <OLButton
          variant="secondary"
          onClick={handleHide}
        >
          {t('cancel')}
        </OLButton>

        <OLButton
          variant="primary"
          onClick={createRepo}
          disabled={!repoName.trim() || isLoading}
          isLoading={isLoading}
        >
          {t('create_project_in_x', { provider: 'Gitea' })}
        </OLButton>
      </OLModalFooter>
    </>
  )
}

export default GitSyncExportModal
