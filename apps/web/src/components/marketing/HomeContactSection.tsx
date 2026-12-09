import { Mail, MessageCircle } from 'lucide-react';
import {
  CONTACT_EMAIL,
  CONTACT_MAILTO,
  CONTACT_WHATSAPP_DISPLAY,
  CONTACT_WHATSAPP_URL,
} from '@/utils/contact';

export function HomeContactSection() {
  return (
    <section id="contato" className="relative overflow-hidden bg-gradient-to-r from-liga-blue to-liga-blue-dark px-6 py-20 lg:px-12 lg:py-28">
      <div className="pointer-events-none absolute -right-20 top-1/2 h-64 w-64 -translate-y-1/2 rounded-full border-[20px] border-white/10 opacity-40" />
      <div className="pointer-events-none absolute right-10 top-1/2 h-48 w-48 -translate-y-1/2 rounded-full bg-white/5" />

      <div className="relative mx-auto flex max-w-7xl flex-col items-start justify-between gap-10 lg:flex-row lg:items-center">
        <div className="max-w-2xl">
          <p className="font-display text-sm font-semibold uppercase tracking-wide text-white/80">Dúvidas sobre o campeonato</p>
          <h2 className="mt-2 font-display text-3xl font-semibold text-white sm:text-4xl">
            Fale com a Liga Certa
          </h2>
          <p className="mt-3 font-display text-base text-white/90">
            WhatsApp {CONTACT_WHATSAPP_DISPLAY} · {CONTACT_EMAIL}
          </p>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <a
            href={CONTACT_WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-3 rounded-2xl bg-white px-8 py-4 font-display text-lg font-bold text-liga-blue shadow-lg transition hover:bg-white/90"
          >
            <MessageCircle className="h-6 w-6" />
            WhatsApp {CONTACT_WHATSAPP_DISPLAY}
          </a>
          <a
            href={CONTACT_MAILTO}
            className="inline-flex items-center justify-center gap-3 rounded-2xl border-2 border-white/40 bg-white/10 px-8 py-4 font-display text-lg font-bold text-white transition hover:bg-white/20"
          >
            <Mail className="h-6 w-6" />
            {CONTACT_EMAIL}
          </a>
        </div>
      </div>
    </section>
  );
}
