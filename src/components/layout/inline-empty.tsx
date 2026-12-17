/** An empty block inside a card: one muted line. The card's header holds the action. */
export function InlineEmpty({ text }: { text: string }) {
  return <p className="m-0 flex min-h-11 items-center text-body text-muted">{text}</p>
}
