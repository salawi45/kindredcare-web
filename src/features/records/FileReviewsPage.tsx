import { listFileReviews } from '@/api/fileReviews'
import type { FileReviewSummary } from '@/api/planned'
import { Loaded } from '@/components/CardSection'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { RowLink, RowList } from '@/components/RowLink'
import { Tag } from '@/components/Tag'
import { useLoad } from '@/hooks/useLoad'
import { shortDay, today } from '@/lib/days'
import { nameOf } from '@/lib/people'

export function FileReviewsPage() {
  const load = useLoad(listFileReviews())

  return (
    <>
      <PageTop title="File reviews" detail="Someone goes through a staff file, paper by paper.">
        <ButtonLink to="/records">Records</ButtonLink>
        <ButtonLink to="/records/file-reviews/new" variant="default">
          Review a file
        </ButtonLink>
      </PageTop>
      <Loaded load={load}>
        {(reviews) =>
          reviews.length === 0 ? (
            <p>No file is reviewed yet.</p>
          ) : (
            <RowList>
              {reviews.map((review) => (
                <li key={review.id}>
                  <RowLink
                    to={`/records/file-reviews/${review.id}`}
                    title={nameOf(review.staffMember)}
                    detail={`Reviewed ${shortDay(review.reviewedOn)} · ${review.reviewedBy.email}`}
                    tags={<ReviewTag review={review} />}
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

/** How many papers are still to come. It counts papers, and says nothing about the person. */
function ReviewTag({ review: { missingCount, openCount, nextDueOn } }: { review: FileReviewSummary }) {
  if (missingCount === 0) return <Tag tone="done">Nothing missing</Tag>
  if (openCount === 0) return <Tag tone="done">All came in</Tag>
  const late = nextDueOn !== null && nextDueOn < today()

  return <Tag tone={late ? 'alert' : 'strong'}>{`${openCount} missing${late ? ', late' : ''}`}</Tag>
}
