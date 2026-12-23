/** What every input, select and text area shares: full height, body text, strong border. */
export const controlClassName =
  "min-h-touch w-full min-w-0 rounded-lg border border-input bg-card px-4 py-2 text-base text-foreground transition-colors focus-visible:border-ring focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-ring aria-invalid:border-destructive aria-invalid:ring-1 aria-invalid:ring-destructive"

/**
 * A link inside a line of text, such as a name or a phone number. Its touch area is as tall
 * as a control, centered on the text, and the line keeps its height.
 *
 * Only for a link alone on its line. The touch area reaches over the lines above and below,
 * so with links on two lines in a row, a tap on one can open the other.
 */
export const inlineLinkClassName =
  "relative inline-block underline underline-offset-2 before:absolute before:inset-x-0 before:top-1/2 before:h-touch before:-translate-y-1/2 focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-ring"
