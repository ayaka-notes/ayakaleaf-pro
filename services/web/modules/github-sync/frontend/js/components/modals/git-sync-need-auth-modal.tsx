import { useTranslation } from 'react-i18next'
import getMeta from '@/utils/meta'
import {
  OLModalBody,
  OLModalFooter,
} from '@/shared/components/ol/ol-modal'
import OLButton from '@/shared/components/ol/ol-button'
import useInstanceFeatures from '@modules/instance-features/frontend/js/use-instance-features'

const GitSyncNeedAuthModal = ({ handleHide }: { handleHide: () => void }) => {
  const { t } = useTranslation()
  const { appName } = getMeta('ol-ExposedSettings')
  const { githubSyncOAuthLink } = useInstanceFeatures()
  return (
    <>
      <OLModalBody>
        <p>{t('link_to_github_description', { appName })}</p>
      </OLModalBody>
      <OLModalFooter>
        <OLButton
          variant="secondary"
          onClick={handleHide}
        >
          {t('close')}
        </OLButton>

        {githubSyncOAuthLink ? (
          <OLButton
            variant="primary"
            onClick={() => {
              handleHide()
              window.open(
                '/user/github-sync/oauth2',
                'githubAuth',
                'width=600,height=700'
              )
            }}
          >
            {t('link_to_github')}
          </OLButton>
        ) : null}
      </OLModalFooter>
    </>
  )
}

export default GitSyncNeedAuthModal
