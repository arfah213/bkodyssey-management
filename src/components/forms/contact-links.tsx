import { MessageCircle, Phone } from 'lucide-react'
import { telLink, whatsappLink } from '../../lib/format'
import { IconLink, LinkButton } from '../ui'

type Contact = { name: string | null; phone: string | null; whatsapp: string | null }

/** WhatsApp falls back to the phone number. Nothing shows without a number. */
export const contactLinks = (c: Contact) => ({ call: telLink(c.phone ?? ''), whatsapp: whatsappLink(c.whatsapp || c.phone || '') })

export function ContactIcons({ client }: { client: Contact }) {
  const { call, whatsapp } = contactLinks(client)
  return (
    <>
      {whatsapp && <IconLink icon={MessageCircle} label={`WhatsApp ${client.name}`} href={whatsapp} />}
      {call && <IconLink icon={Phone} label={`Call ${client.name}`} href={call} />}
    </>
  )
}

export function ContactButtons({ client }: { client: Contact }) {
  const { call, whatsapp } = contactLinks(client)
  return (
    <>
      {call && (
        <LinkButton icon={Phone} href={call}>
          Call
        </LinkButton>
      )}
      {whatsapp && (
        <LinkButton icon={MessageCircle} href={whatsapp}>
          WhatsApp
        </LinkButton>
      )}
    </>
  )
}
