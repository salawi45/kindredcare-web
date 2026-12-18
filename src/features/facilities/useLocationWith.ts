import type { ApiRequest, Result } from '@/api/client'
import { getFacility, type Facility } from '@/api/facilities'
import { useLoad } from '@/hooks/useLoad'

/**
 * A location and one of its lists, loaded side by side and shown as one answer: null while
 * either is loading, the first failure if one failed. The API has no endpoint for a single
 * room or shift, so an edit page finds its own in the list.
 */
export function useLocationWith<Item>(id: string, list: ApiRequest<Item[]>) {
  const location = useLoad(getFacility(id))
  const items = useLoad(list)
  const { result: facility } = location
  const { result: listed } = items

  let result: Result<{ facility: Facility; items: Item[] }> | null = null
  if (facility?.ok === false) {
    result = facility
  } else if (listed?.ok === false) {
    result = listed
  } else if (facility?.ok && listed?.ok) {
    result = { ok: true, data: { facility: facility.data, items: listed.data } }
  }

  function retry() {
    if (facility?.ok === false) location.retry()
    if (listed?.ok === false) items.retry()
  }

  return { result, retry }
}
