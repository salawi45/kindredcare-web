import { useNavigate, useParams } from 'react-router'
import { getFacility } from '@/api/facilities'
import { getLicense, updateLicense } from '@/api/licenses'
import { Loaded } from '@/components/CardSection'
import { ConfirmAction } from '@/components/ConfirmAction'
import { Detail, Details } from '@/components/Details'
import { FilesCard } from '@/components/FilesCard'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { LicenseTag } from '@/features/facilities/licenses/LicenseTag'
import { LICENSE_MESSAGES } from '@/features/facilities/licenses/words'
import { nothing, together, useLoad } from '@/hooks/useLoad'
import { useSession } from '@/hooks/useSession'
import { longDate, momentText } from '@/lib/days'
import { todayAt } from '@/lib/houses'
import { count } from '@/lib/words'

export function LicensePage() {
  const { id = '', licenseId = '' } = useParams()
  const { isAdministrator } = useSession()
  const navigate = useNavigate()
  const load = together(useLoad(getLicense(id, licenseId)), useLoad(getFacility(id)))
  const [license, house] = load.result?.ok ? load.result.data : []
  const path = `/locations/${id}/licenses`

  return (
    <>
      <PageTop
        title="License"
        heading={license?.name}
        detail={house?.name}
        tags={license && house && <LicenseTag license={license} today={todayAt([house])} />}
      >
        <ButtonLink to={`/locations/${id}`}>Location</ButtonLink>
        {isAdministrator && <ButtonLink to={`${path}/${licenseId}/edit`}>Edit</ButtonLink>}
        {isAdministrator && license?.replaced === false && (
          <ButtonLink to={`${path}/new?renews=${licenseId}`} variant="default">
            Record the renewal
          </ButtonLink>
        )}
      </PageTop>
      <Loaded load={load} messages={LICENSE_MESSAGES}>
        {([loaded]) => (
          <>
            <Details>
              <Detail label="Effective">
                {loaded.effectiveOn ? longDate(loaded.effectiveOn) : 'No date recorded'}
              </Detail>
              <Detail label="Ends">{longDate(loaded.expiresOn)}</Detail>
              <Detail label="Start the renewal">
                {`${longDate(loaded.startOn)}, ${count(loaded.startDaysBefore, 'day')} before`}
              </Detail>
              <Detail label="Recorded">
                {`${momentText(loaded.recordedAt)}, ${loaded.recordedBy.email}`}
              </Detail>
            </Details>
            <FilesCard
              load={nothing(loaded.documents)}
              addTo={isAdministrator ? `${path}/${licenseId}/files/new` : undefined}
            />
            {isAdministrator && (
              <ConfirmAction
                label="Remove this license"
                question="Remove this license?"
                consequence="Do this only for one entered by mistake. It is kept, and leaves every list."
                confirmLabel="Remove"
                workingLabel="Removing…"
                destructive
                request={() => updateLicense(id, licenseId, { voided: true })}
                onDone={() => {
                  void navigate(`/locations/${id}`, { replace: true })
                  return 'leaving'
                }}
              />
            )}
          </>
        )}
      </Loaded>
    </>
  )
}
