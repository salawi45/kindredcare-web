import { useParams } from 'react-router'
import { getRequirement, updateRequirement } from '@/api/requirements'
import { Loaded } from '@/components/CardSection'
import { ConfirmAction } from '@/components/ConfirmAction'
import { Detail, Details } from '@/components/Details'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { Tag } from '@/components/Tag'
import {
  AREAS,
  ITEM_MESSAGES,
  labelOf,
  SOURCES,
  timingText,
  validationText,
  whoText,
} from '@/features/compliance/words'
import { useLoad } from '@/hooks/useLoad'
import { listOf } from '@/lib/words'

export function ItemPage() {
  const { id = '' } = useParams()
  const load = useLoad(getRequirement(id))
  const loaded = load.result?.ok ? load.result.data : null

  return (
    <>
      <PageTop
        title="Compliance item"
        heading={loaded?.name}
        tags={
          loaded && (
            <>
              {!loaded.active && <Tag>Retired</Tag>}
              {loaded.validatedBy === null && <Tag tone="strong">Not validated yet</Tag>}
            </>
          )
        }
      >
        <ButtonLink to="/compliance/items">All items</ButtonLink>
        <ButtonLink to={`/compliance/items/${id}/edit`}>Edit</ButtonLink>
      </PageTop>
      <Loaded load={load} messages={ITEM_MESSAGES}>
        {(item) => (
          <>
            <Details>
              <Detail label="What is asked">{item.description}</Detail>
              <Detail label="Area">{labelOf(AREAS, item.area)}</Detail>
              <Detail label="For">{whoText(item)}</Detail>
              <Detail label="How often">{timingText(item)}</Detail>
              <Detail label="Files expected">
                {listOf(item.documentTypes.map(({ name }) => name)) || 'None'}
              </Detail>
              <Detail label="Comes from">
                {[labelOf(SOURCES, item.sourceClass), item.citation].filter(Boolean).join(', ')}
              </Detail>
              <Detail label="Validated">{validationText(item)}</Detail>
            </Details>
            <ConfirmAction
              label={item.active ? 'Retire this item' : 'Use this item again'}
              question={item.active ? 'Retire this item?' : 'Use this item again?'}
              consequence={
                item.active
                  ? 'It opens no new entries, and the open ones leave the lists. What was done is kept.'
                  : 'It opens entries again.'
              }
              confirmLabel={item.active ? 'Retire' : 'Use it again'}
              request={() => updateRequirement(item.id, { active: !item.active })}
              onDone={load.replace}
            />
          </>
        )}
      </Loaded>
    </>
  )
}
