import { useNavigate, useParams } from 'react-router'
import {
  createEntry,
  listEntries,
  updateEntry,
  type ListEntry,
  type StaffList,
} from '@/api/staffLists'
import { Loaded } from '@/components/CardSection'
import { ConfirmAction } from '@/components/ConfirmAction'
import { NotFoundPage } from '@/components/NotFoundPage'
import { PageHeading } from '@/components/PageHeading'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { RecordForm, TextField } from '@/components/RecordForm'
import { RowLink, RowList } from '@/components/RowLink'
import { Tag } from '@/components/Tag'
import { useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'

/** The words of the two lists. Everything else about them is the same. */
const LISTS = {
  positions: {
    title: 'Positions',
    noun: 'position',
    about: 'What someone does. It never changes what they can see in KindredCare.',
    kept: 'People who have it keep it. It is no longer offered to others.',
  },
  'certification-types': {
    title: 'Certification types',
    noun: 'certification type',
    about: 'The certifications and licenses that can be recorded for a staff member.',
    kept: 'Certifications already recorded keep it. It is no longer offered.',
  },
} as const

export const PositionsPage = () => <EntriesPage list="positions" />
export const NewPositionEntryPage = () => <NewEntryPage list="positions" />
export const EditPositionEntryPage = () => <EditEntryPage list="positions" />
export const CertificationTypesPage = () => <EntriesPage list="certification-types" />
export const NewCertificationTypePage = () => <NewEntryPage list="certification-types" />
export const EditCertificationTypePage = () => <EditEntryPage list="certification-types" />

function EntriesPage({ list }: { list: StaffList }) {
  const { title, noun, about } = LISTS[list]
  const load = useLoad(listEntries(list))

  return (
    <>
      <PageTop title={title} detail={about}>
        <ButtonLink to={`/staff/${list}/new`} variant="default">
          {`Add ${noun}`}
        </ButtonLink>
      </PageTop>
      <Loaded load={load}>
        {(entries) =>
          entries.length === 0 ? (
            <p>There are none yet.</p>
          ) : (
            <RowList>
              {[...entries]
                .sort((a, b) => Number(b.active) - Number(a.active))
                .map(({ id, name, active }) => (
                  <li key={id}>
                    <RowLink
                      to={`/staff/${list}/${id}/edit`}
                      title={name}
                      detail={null}
                      tags={!active && <Tag>Inactive</Tag>}
                    />
                  </li>
                ))}
            </RowList>
          )
        }
      </Loaded>
    </>
  )
}

function NewEntryPage({ list }: { list: StaffList }) {
  return (
    <>
      <PageHeading title={`Add ${LISTS[list].noun}`} />
      <EntryForm list={list} />
    </>
  )
}

function EditEntryPage({ list }: { list: StaffList }) {
  const { entryId = '' } = useParams()
  const navigate = useNavigate()
  const { noun, kept } = LISTS[list]
  const load = useLoad(listEntries(list))
  const entry = load.result?.ok && load.result.data.find(({ id }) => id === entryId)
  if (load.result?.ok && !entry) return <NotFoundPage />

  function goBack() {
    void navigate(`/staff/${list}`, { replace: true })
    return 'leaving' as const
  }

  return (
    <>
      <PageTop
        title={`Edit ${noun}`}
        heading={entry ? `Edit ${entry.name}` : undefined}
        tags={entry && !entry.active && <Tag>Inactive</Tag>}
      />
      <Loaded load={load}>
        {() =>
          entry && (
            <>
              <EntryForm list={list} entry={entry} />
              <ConfirmAction
                label={entry.active ? 'Make inactive' : 'Make active'}
                question={`${entry.active ? 'Make inactive' : 'Make active'}: ${entry.name}?`}
                consequence={entry.active ? kept : 'It is offered again.'}
                request={() => updateEntry(list, entry.id, { active: !entry.active })}
                onDone={goBack}
              />
            </>
          )
        }
      </Loaded>
    </>
  )
}

function EntryForm({ list, entry }: { list: StaffList; entry?: ListEntry }) {
  const { call } = useSession()
  const navigate = useNavigate()
  const backTo = `/staff/${list}`
  const form = useRecordForm({
    initial: { name: entry?.name ?? '' },
    check: (draft) => missing(draft, { name: 'Enter a name.' }),
    send: ({ name }) =>
      call(entry ? updateEntry(list, entry.id, { name }) : createEntry(list, name)),
    onSaved: () => void navigate(backTo, { replace: true }),
  })

  return (
    <RecordForm form={form} cancelTo={backTo}>
      <TextField form={form} name="name" label="Name" />
    </RecordForm>
  )
}
