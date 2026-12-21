import { useNavigate, useParams } from 'react-router'
import { createContact, listContacts, updateContact } from '@/api/contacts'
import type { ContactAuthority, NewResidentContact, ResidentContact } from '@/api/planned'
import { getResident } from '@/api/residents'
import { Loaded } from '@/components/CardSection'
import { NotFoundPage } from '@/components/NotFoundPage'
import { PageTop } from '@/components/PageTop'
import { RecordForm, SelectField, TextField } from '@/components/RecordForm'
import { AUTHORITIES, RESIDENT_MESSAGES } from '@/features/residents/words'
import { together, useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { nameOf } from '@/lib/people'

const ORDERS = [
  { value: '1', label: 'Call first' },
  { value: '2', label: 'Call second' },
  { value: '3', label: 'Call third' },
]

export function NewContactPage() {
  const { id = '' } = useParams()
  const load = useLoad(getResident(id))

  return (
    <>
      <PageTop
        title="Add contact"
        detail={load.result?.ok ? `For ${nameOf(load.result.data)}` : undefined}
      />
      <Loaded load={load} messages={RESIDENT_MESSAGES}>
        {() => <ContactForm residentId={id} />}
      </Loaded>
    </>
  )
}

export function EditContactPage() {
  const { id = '', contactId = '' } = useParams()
  const load = together(useLoad(getResident(id)), useLoad(listContacts(id)))
  const loaded = load.result?.ok ? load.result.data : null
  const contact = loaded?.[1].find((item) => item.id === contactId)
  if (loaded && !contact) return <NotFoundPage />

  return (
    <>
      <PageTop title="Edit contact" detail={loaded ? `For ${nameOf(loaded[0])}` : undefined} />
      <Loaded load={load} messages={RESIDENT_MESSAGES}>
        {() => <ContactForm residentId={id} contact={contact} />}
      </Loaded>
    </>
  )
}

interface ContactFormProps {
  residentId: string
  /** The contact to edit. Without it, the form adds one. */
  contact?: ResidentContact
}

function ContactForm({ residentId, contact }: ContactFormProps) {
  const { call } = useSession()
  const navigate = useNavigate()
  const backTo = `/residents/${residentId}`
  const form = useRecordForm({
    initial: {
      name: contact?.name ?? '',
      relationship: contact?.relationship ?? '',
      phone: contact?.phone ?? '',
      email: contact?.email ?? '',
      emergencyOrder: contact?.emergencyOrder ? String(contact.emergencyOrder) : '',
      authority: contact?.authority ?? '',
    },
    check: (draft) =>
      missing(draft, {
        name: 'Enter a name.',
        relationship: 'Enter how they are related.',
        phone: 'Enter a phone number.',
      }),
    send: (draft) => {
      const values: NewResidentContact = {
        name: draft.name,
        relationship: draft.relationship,
        phone: draft.phone,
        email: draft.email.trim() || null,
        emergencyOrder: draft.emergencyOrder ? Number(draft.emergencyOrder) : null,
        authority: (draft.authority || null) as ContactAuthority | null,
      }

      return call(
        contact
          ? updateContact(residentId, contact.id, values)
          : createContact(residentId, values),
      )
    },
    onSaved: () => void navigate(backTo, { replace: true }),
  })

  return (
    <RecordForm form={form} cancelTo={backTo}>
      <TextField form={form} name="name" label="Name" />
      <TextField form={form} name="relationship" label="Relationship" hint="Such as daughter, friend or guardian." />
      <TextField form={form} name="phone" type="tel" label="Phone" />
      <TextField form={form} name="email" type="email" label="Email (optional)" />
      <SelectField
        form={form}
        name="emergencyOrder"
        label="In an emergency"
        placeholder="Don't call"
        options={ORDERS}
      />
      <SelectField
        form={form}
        name="authority"
        label="What they may sign for"
        placeholder="Nothing"
        options={AUTHORITIES}
      />
    </RecordForm>
  )
}
