import { useParams } from 'react-router'
import { getFacility } from '@/api/facilities'
import { FailureNotice } from '@/components/FailureNotice'
import { Loading } from '@/components/Loading'
import { PageHeading } from '@/components/PageHeading'
import { LocationForm } from '@/features/facilities/LocationForm'
import { LOCATION_MESSAGES } from '@/features/facilities/messages'
import { useLoad } from '@/hooks/useLoad'

export function EditLocationPage() {
  const { id = '' } = useParams()
  const { result, retry } = useLoad(getFacility(id))

  return (
    <>
      <PageHeading title="Edit location">
        {result?.ok ? `Edit ${result.data.name}` : undefined}
      </PageHeading>
      {result === null && <Loading />}
      {result?.ok === false && (
        <FailureNotice failure={result.failure} onRetry={retry} messages={LOCATION_MESSAGES} />
      )}
      {result?.ok && <LocationForm key={result.data.id} facility={result.data} />}
    </>
  )
}
