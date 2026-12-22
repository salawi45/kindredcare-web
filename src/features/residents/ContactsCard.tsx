import type { ResidentContact } from '@/api/planned'
import { CardRow, CardRows, CardSection, CardText, Loaded } from '@/components/CardSection'
import { ButtonLink } from '@/components/PageTop'
import { Tag } from '@/components/Tag'
import { inlineLinkClassName } from '@/components/ui/control'
import { AUTHORITIES, labelOf } from '@/features/residents/words'
import type { Load } from '@/hooks/useLoad'
import { cn } from '@/lib/utils'

interface ContactsCardProps {
  residentId: string
  load: Load<ResidentContact[]>
}

/** Family and representatives, in the order they are called. */
export function ContactsCard({ residentId, load }: ContactsCardProps) {
  const base = `/residents/${residentId}/contacts`

  return (
    <CardSection title="Contacts" action={<ButtonLink to={`${base}/new`}>Add contact</ButtonLink>}>
      <Loaded load={load} inCard>
        {(contacts) =>
          contacts.length === 0 ? (
            <CardText>No contacts yet.</CardText>
          ) : (
            <CardRows>
              {contacts.map((contact) => (
                <CardRow
                  key={contact.id}
                  title={contact.name}
                  detail={<ContactDetail contact={contact} />}
                  tags={
                    contact.emergencyOrder !== null && (
                      <Tag tone={contact.emergencyOrder === 1 ? 'done' : 'neutral'}>
                        {`Call ${ORDER[contact.emergencyOrder] ?? `number ${contact.emergencyOrder}`}`}
                      </Tag>
                    )
                  }
                  action={
                    <ButtonLink to={`${base}/${contact.id}/edit`} about={contact.name}>
                      Edit
                    </ButtonLink>
                  }
                />
              ))}
            </CardRows>
          )
        }
      </Loaded>
    </CardSection>
  )
}

const ORDER: Record<number, string> = { 1: 'first', 2: 'second', 3: 'third' }

function ContactDetail({ contact }: { contact: ResidentContact }) {
  return (
    <>
      <span className="block">{contact.relationship}</span>
      <span className="block">
        <a
          href={`tel:${contact.phone}`}
          className={cn(inlineLinkClassName, 'font-semibold text-foreground')}
        >
          {contact.phone}
        </a>
      </span>
      {contact.email && <span className="block">{contact.email}</span>}
      {contact.authority && (
        <span className="block">{`May sign for: ${labelOf(AUTHORITIES, contact.authority)}`}</span>
      )}
    </>
  )
}
