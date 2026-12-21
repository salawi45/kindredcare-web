interface Named {
  firstName: string
  lastName: string
  preferredName?: string | null
}

/** "Ada Sample", or `Adeline "Ada" Sample` for someone who goes by another name. */
export function nameOf({ firstName, lastName, preferredName }: Named): string {
  return preferredName && preferredName !== firstName
    ? `${firstName} "${preferredName}" ${lastName}`
    : `${firstName} ${lastName}`
}

/** What people call them, for places with little room: "Ada Sample". */
export function calledName({ firstName, lastName, preferredName }: Named): string {
  return `${preferredName ?? firstName} ${lastName}`
}

export function byLastName(a: Named, b: Named): number {
  return a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName)
}

/** Whether what was typed is part of the name, in any case and either order. */
export function nameMatches(person: Named, search: string): boolean {
  const name = `${person.firstName} ${person.preferredName ?? ''} ${person.lastName}`.toLowerCase()

  return search
    .toLowerCase()
    .split(/\s+/)
    .every((word) => name.includes(word))
}
