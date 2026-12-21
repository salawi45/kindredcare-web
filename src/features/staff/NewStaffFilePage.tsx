import { addDocument } from '@/api/documents'
import { Loaded } from '@/components/CardSection'
import { NewFileForm } from '@/components/NewFileForm'
import { PageTop } from '@/components/PageTop'
import { useStaffMember } from '@/features/staff/useStaffMember'
import { STAFF_MESSAGES } from '@/features/staff/words'
import { typesByClass } from '@/lib/files'
import { nameOf } from '@/lib/people'

export function NewStaffFilePage() {
  const { id, load, person, backTo } = useStaffMember()

  return (
    <>
      <PageTop title="Add file" detail={person ? `For ${nameOf(person)}` : undefined} />
      <Loaded load={load} messages={STAFF_MESSAGES}>
        {() => (
          <NewFileForm
            // The API offers the second group to administrators only (D-061).
            offer={(types) =>
              typesByClass(types, 'staff', [
                { label: 'Personnel file', accessClass: 'staff_file' },
                { label: 'Medical papers, for administrators only', accessClass: 'staff_health' },
              ])
            }
            request={(document) => addDocument('staff-members', id, document)}
            backTo={backTo}
          />
        )}
      </Loaded>
    </>
  )
}
