import { useNavigate, useParams } from 'react-router'
import type { Violation } from '@/api/client'
import { getFacility } from '@/api/facilities'
import {
  addLicenseDocument,
  createLicense,
  getLicense,
  listLicenses,
  updateLicense,
} from '@/api/licenses'
import type { LicenseSummary } from '@/api/planned'
import { Loaded } from '@/components/CardSection'
import { NewFileForm } from '@/components/NewFileForm'
import { PageTop } from '@/components/PageTop'
import { RecordForm, TextField } from '@/components/RecordForm'
import { LICENSE_MESSAGES } from '@/features/facilities/licenses/words'
import { useChoices } from '@/hooks/useChoices'
import { together, useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { typesByClass } from '@/lib/files'

export function NewLicensePage() {
  const { id = '' } = useParams()
  const { chosen } = useChoices()
  const load = together(useLoad(getFacility(id)), useLoad(listLicenses(id)))
  const renewed = load.result?.ok
    ? load.result.data[1].find((license) => license.id === chosen('renews'))
    : undefined

  return (
    <>
      <PageTop
        title={chosen('renews') ? 'Record a renewal' : 'Add license'}
        detail={load.result?.ok ? load.result.data[0].name : undefined}
      />
      <Loaded load={load}>
        {() => (
          <LicenseForm
            facilityId={id}
            initial={
              renewed && {
                name: renewed.name,
                startDaysBefore: String(renewed.startDaysBefore),
                effectiveOn: '',
                expiresOn: '',
              }
            }
          />
        )}
      </Loaded>
    </>
  )
}

export function EditLicensePage() {
  const { id = '', licenseId = '' } = useParams()
  const load = useLoad(getLicense(id, licenseId))

  return (
    <>
      <PageTop
        title="Edit license"
        detail={load.result?.ok ? load.result.data.facility.name : undefined}
      />
      <Loaded load={load} messages={LICENSE_MESSAGES}>
        {(license) => (
          <LicenseForm
            facilityId={id}
            license={license}
            initial={{
              name: license.name,
              effectiveOn: license.effectiveOn ?? '',
              expiresOn: license.expiresOn,
              startDaysBefore: String(license.startDaysBefore),
            }}
          />
        )}
      </Loaded>
    </>
  )
}

const EMPTY = { name: '', effectiveOn: '', expiresOn: '', startDaysBefore: '60' }

interface LicenseFormProps {
  facilityId: string
  /** The one to edit. Without it, the form adds one. */
  license?: LicenseSummary
  initial?: typeof EMPTY
}

function LicenseForm({ facilityId, license, initial = EMPTY }: LicenseFormProps) {
  const { call } = useSession()
  const navigate = useNavigate()
  const form = useRecordForm({
    initial,
    check: (draft) => {
      const problems: Violation[] = missing(draft, {
        name: 'Enter the name of the license or permit.',
        expiresOn: 'Enter the day it ends.',
      })
      if (!/^\d{1,3}$/.test(draft.startDaysBefore.trim())) {
        problems.push({ field: 'startDaysBefore', message: 'Enter a number of days.' })
      }

      return problems
    },
    send: (draft) => {
      const change = {
        name: draft.name,
        effectiveOn: draft.effectiveOn || null,
        expiresOn: draft.expiresOn,
        startDaysBefore: Number(draft.startDaysBefore),
      }

      return call(
        license ? updateLicense(facilityId, license.id, change) : createLicense(facilityId, change),
      )
    },
    onSaved: ({ id }) =>
      void navigate(`/locations/${facilityId}/licenses/${id}`, { replace: true }),
  })

  return (
    <RecordForm
      form={form}
      cancelTo={`/locations/${facilityId}${license ? `/licenses/${license.id}` : ''}`}
    >
      <TextField
        form={form}
        name="name"
        label="License or permit"
        hint="Its name. Not its number."
      />
      <TextField form={form} name="effectiveOn" type="date" label="Effective (optional)" />
      <TextField form={form} name="expiresOn" type="date" label="Ends" />
      <TextField
        form={form}
        name="startDaysBefore"
        type="number"
        label="Start the renewal, days before"
      />
    </RecordForm>
  )
}

export function NewLicenseFilePage() {
  const { id = '', licenseId = '' } = useParams()
  const load = useLoad(getLicense(id, licenseId))
  const license = load.result?.ok ? load.result.data : null

  return (
    <>
      <PageTop title="Add file" detail={license && `${license.name}, ${license.facility.name}`} />
      <Loaded load={load} messages={LICENSE_MESSAGES}>
        {() => (
          <NewFileForm
            offer={(types) =>
              typesByClass(types, 'facility', [{ label: 'Location', accessClass: 'standard' }]).map(
                ({ label, types: ofHouse }) => ({
                  label,
                  types: ofHouse.filter(({ name }) => /license|application|inspection/i.test(name)),
                }),
              )
            }
            request={(document) => addLicenseDocument(id, licenseId, document)}
            backTo={`/locations/${id}/licenses/${licenseId}`}
          />
        )}
      </Loaded>
    </>
  )
}
