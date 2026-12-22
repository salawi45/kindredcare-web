import type { FileReview, FileReviewSummary, Training, TrainingSummary } from '@/api/planned'
import { Fields } from '@/sample/fields'
import { newId } from '@/sample/ids'
import { readDocument, storeDocument } from '@/sample/routes/documents'
import { created, found, invalid, type Routes } from '@/sample/server'
import type { FileReviewRow, Store, TrainingRow } from '@/sample/store'
import {
  authorOf,
  byId,
  documentsOf,
  documentView,
  named,
  staffName,
  today,
} from '@/sample/views'

/** Training sessions, and reviews of staff files. */
export function trainingRoutes(store: Store): Routes {
  const trainings = () => store.trainings.filter(({ voided }) => !voided)
  const reviews = () => store.fileReviews.filter(({ voided }) => !voided)

  function trainingSummary(row: TrainingRow): TrainingSummary {
    const { id, name, heldOn, hours, content, delivery, participantIds } = row

    return { id, name, heldOn, hours, content, delivery, participantCount: participantIds.length }
  }

  function trainingView(row: TrainingRow, isAdministrator: boolean): Training {
    const { id, name, heldOn, hours, content, delivery, participantIds } = row

    return {
      id,
      name,
      heldOn,
      hours,
      content,
      delivery,
      participants: participantIds.map((person) => staffName(store, person)),
      documents: documentsOf(store, `training:${id}`, isAdministrator),
    }
  }

  function trainingValues(body: Record<string, unknown>) {
    const fields = new Fields(body)
    const { hours } = body
    const real = typeof hours === 'number' && hours > 0 && hours <= 100
    if (!real) fields.reject('hours', 'Enter how many hours it lasted.')
    const participantIds = fields
      .list('participantIds')
      .filter((id) => store.staff.some((person) => person.id === id))
    if (participantIds.length === 0) fields.reject('participantIds', 'Choose who completed it.')
    const read = {
      name: fields.text('name'),
      heldOn: fields.day('heldOn'),
      hours: real ? hours : 0,
      content: fields.text('content', 150),
      delivery: fields.oneOf(
        'delivery',
        ['in_person', 'online', 'hands_on'],
        'Choose how it was given.',
      ),
      participantIds,
    }
    if (read.heldOn > today()) fields.reject('heldOn', 'The date cannot be after today.')
    fields.check()

    return read
  }

  function reviewSummary(row: FileReviewRow): FileReviewSummary {
    const missing = row.lines.filter(({ onFile }) => !onFile)
    const open = missing.filter(({ followUp }) => !followUp?.closedOn)

    return {
      id: row.id,
      staffMember: staffName(store, row.staffMemberId),
      reviewedOn: row.reviewedOn,
      reviewedBy: authorOf(store, row.reviewedById),
      missingCount: missing.length,
      openCount: open.length,
      nextDueOn: open.flatMap(({ followUp }) => followUp?.dueOn ?? []).sort()[0] ?? null,
    }
  }

  function reviewView(row: FileReviewRow): FileReview {
    return {
      ...reviewSummary(row),
      lines: row.lines.map(({ typeId, onFile, followUp }) => ({
        documentType: named(store.documentTypes, typeId),
        onFile,
        followUp: followUp && {
          owner: staffName(store, followUp.ownerId),
          dueOn: followUp.dueOn,
          closedOn: followUp.closedOn,
        },
      })),
    }
  }

  return {
    'GET /api/trainings': ({ query }) => {
      const person = query.get('staffMemberId')

      return trainings()
        .filter(({ participantIds }) => person === null || participantIds.includes(person))
        .sort((a, b) => b.heldOn.localeCompare(a.heldOn))
        .map(trainingSummary)
    },
    'POST /api/trainings': ({ body, isAdministrator }) => {
      const row: TrainingRow = { id: newId(), ...trainingValues(body), voided: false }
      store.trainings.push(row)

      return created(trainingView(row, isAdministrator))
    },
    'GET /api/trainings/:id': ({ params, isAdministrator }) =>
      trainingView(byId(trainings(), params.id), isAdministrator),
    'PATCH /api/trainings/:id': ({ params, body, isAdministrator }) => {
      const row = byId(trainings(), params.id)
      if (body.voided === true) row.voided = true
      else Object.assign(row, trainingValues(body))

      return trainingView(row, isAdministrator)
    },
    'POST /api/trainings/:id/documents': ({ params, body, account }) => {
      const { id } = byId(trainings(), params.id)
      const file = readDocument(store, body)

      return created(documentView(store, storeDocument(store, `training:${id}`, file, account)))
    },

    'GET /api/file-reviews': () =>
      reviews()
        .sort((a, b) => b.reviewedOn.localeCompare(a.reviewedOn))
        .map(reviewSummary),
    'POST /api/file-reviews': ({ body, account }) => {
      const fields = new Fields(body)
      const person = store.staff.find(({ id }) => id === body.staffMemberId)
      if (!person) fields.reject('staffMemberId', 'Choose whose file it is.')
      const reviewedOn = fields.day('reviewedOn')
      if (reviewedOn > today()) fields.reject('reviewedOn', 'The date cannot be after today.')
      fields.check()
      const onFile = fields.list('onFileTypeIds')
      const row: FileReviewRow = {
        id: newId(),
        staffMemberId: person!.id,
        reviewedOn,
        reviewedById: account.id,
        // Medical papers and warnings are never one of the lines.
        lines: store.documentTypes
          .filter(({ usedFor, accessClass }) => usedFor === 'staff' && accessClass === 'staff_file')
          .map(({ id }) => ({ typeId: id, onFile: onFile.includes(id), followUp: null })),
        voided: false,
      }
      store.fileReviews.push(row)

      return created(reviewView(row))
    },
    'GET /api/file-reviews/:id': ({ params }) => reviewView(byId(reviews(), params.id)),
    'PATCH /api/file-reviews/:id': ({ params, body }) => {
      const row = byId(reviews(), params.id)
      if (body.voided === true) row.voided = true

      return reviewView(row)
    },
    'PATCH /api/file-reviews/:id/follow-ups/:typeId': ({ params, body }) => {
      const row = byId(reviews(), params.id)
      const line = found(row.lines.find(({ typeId, onFile }) => typeId === params.typeId && !onFile))
      const fields = new Fields(body)
      if ('closedOn' in body) {
        if (!line.followUp) throw invalid(['closedOn', 'Say who brings it first.'])
        const closedOn = fields.optionalDay('closedOn')
        if (closedOn && closedOn > today()) {
          fields.reject('closedOn', 'The date cannot be after today.')
        }
        fields.check()
        line.followUp.closedOn = closedOn
      } else {
        const owner = store.staff.find(({ id }) => id === body.ownerId)
        if (!owner) fields.reject('ownerId', 'Choose who brings it.')
        const dueOn = fields.day('dueOn')
        if (dueOn && dueOn < row.reviewedOn) {
          fields.reject('dueOn', 'The date cannot be before the review.')
        }
        fields.check()
        line.followUp = { ownerId: owner!.id, dueOn, closedOn: null }
      }

      return reviewView(row)
    },
  }
}
