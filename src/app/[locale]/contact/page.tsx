import type { Metadata } from "next";
import { ContactForm } from "@/components/ContactForm";
import { SectionHeading } from "@/components/SectionHeading";
import { company, localizedHours } from "@/data/company";
import { getMessages } from "@/i18n/messages";
import { resolveLocale } from "@/lib/locale";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = await resolveLocale(params);
  return { title: getMessages(locale).contact.title };
}

export default async function ContactPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await resolveLocale(params);
  const messages = getMessages(locale);
  const hours = localizedHours(locale);

  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 pb-16 sm:px-6 md:pb-24 lg:grid-cols-2">
      <div>
        <SectionHeading
          as="h1"
          kicker={messages.nav.contact}
          title={messages.contact.title}
          subtitle={messages.contact.subtitle}
          kickerClassName="text-lime"
        />
        <dl className="mt-10 space-y-6 text-sm">
          <div>
            <dt className="text-cyan">{messages.contact.address}</dt>
            <dd className="mt-1 text-foreground">{company.contact.address}</dd>
          </div>
          <div>
            <dt className="text-cyan">{messages.contact.phone}</dt>
            <dd className="mt-1">
              <a href={`tel:${company.contact.phone.replace(/\s/g, "")}`}>
                {company.contact.phone}
              </a>
            </dd>
          </div>
          <div>
            <dt className="text-cyan">{messages.contact.email}</dt>
            <dd className="mt-1">
              <a href={`mailto:${company.contact.email}`}>
                {company.contact.email}
              </a>
            </dd>
          </div>
          <div>
            <dt className="text-cyan">{messages.contact.hours}</dt>
            <dd className="mt-2 space-y-1 text-muted">
              {hours.map((row) => (
                <p key={row.days} className="flex justify-between gap-6">
                  <span>{row.days}</span>
                  <span className="text-foreground">{row.hours}</span>
                </p>
              ))}
            </dd>
          </div>
        </dl>
      </div>
      <div className="rounded-3xl border border-line bg-background p-6 sm:p-8">
        <h2 className="text-xl font-semibold">{messages.contact.formTitle}</h2>
        <div className="mt-6">
          <ContactForm messages={messages} />
        </div>
      </div>
    </div>
  );
}
