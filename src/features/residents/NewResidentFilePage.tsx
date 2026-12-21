import { useParams } from 'react-router'
import { addDocument } from '@/api/documents'
import { getResident } from '@/api/residents'
import { Loaded } from '@/components/CardSection'
import { NewFileForm } from '@/components/NewFileForm'
import { PageTop } from '@/components/PageTop'
import { RESIDENT_MESSAGES } from '@/features/residents/words'
import { useLoad } from '@/hooks/useLoad'
import { typesByClass } from '@/lib/files'
import { nameOf } from '@/lib/people'

export function NewResidentFilePage() {
  const { id = '' } = useParams()
  const load = useLoad(getResident(id))

  return (
    <>
      <PageTop
        title="Add file"
        detail={load.result?.ok ? `For ${nameOf(load.result.data)}` : undefined}
      />
      <Loaded load={load} messages={RESIDENT_MESSAGES}>
        {() => (
          <NewFileForm
            offer={(types) =>
              typesByClass(types, 'resident', [
                { label: 'Agreements and records', accessClass: 'resident' },
                { label: 'Health', accessClass: 'resident_health' },
              ])
            }
            request={(document) => addDocument('residents', id, document)}
            backTo={`/residents/${id}`}
          />
        )}
      </Loaded>
    </>
  )
}
