import { PageHeading } from '@/components/PageHeading'
import { LocationForm } from '@/features/facilities/LocationForm'

export function NewLocationPage() {
  return (
    <>
      <PageHeading title="Add location" />
      <LocationForm />
    </>
  )
}
