import { useNavigate, useParams } from 'react-router'
import { getStaffMember } from '@/api/staff'
import { useLoad } from '@/hooks/useLoad'

/** The staff member of an address, and the way back to their page. */
export function useStaffMember() {
  const { id = '', entryId = '' } = useParams()
  const navigate = useNavigate()
  const load = useLoad(getStaffMember(id))
  const backTo = `/staff/${id}`

  return {
    id,
    entryId,
    load,
    person: load.result?.ok ? load.result.data : null,
    backTo,
    goBack: () => void navigate(backTo, { replace: true }),
  }
}
