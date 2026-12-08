import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, MessageCircle } from 'lucide-react';
import {
  CONTACT_EMAIL,
  CONTACT_MAILTO,
  CONTACT_WHATSAPP_DISPLAY,
  FREE_TEAM_QUOTA,
  planWhatsAppMessage,
} from '@/utils/contact';

export function HomePricingSection() {
  return (
    <section id="planos" className="relative overflow-hidden bg-liga-navy py-20 text-white">
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background:
            'radial-gradient(ellipse at 20% 20%, rgba(37,99,235,0.35), transparent 50%), radial-gradient(ellipse at 80% 80%, rgba(14,165,233,0.2), transparent 45%)',
        }}
      />
      <div className="relative mx-auto max-w-5xl px-6 lg:px-12">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45 }}
          className="text-center"
        >
          <p className="font-display text-sm font-semibold uppercase tracking-[0.2em] text-liga-blue">Planos</p>
          <h2 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">Grátis para começar · plano sob medida</h2>
          <p className="mx-auto mt-3 max-w-2xl font-display text-white/70">
            Conta de organização começa com até {FREE_TEAM_QUOTA} times. Contas de time são livres. Para ampliar a cota, fale conosco — o admin libera o acesso no e-mail da organização.
          </p>
        </motion.div>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.45 }}
            className="rounded-3xl border border-white/15 bg-white/5 p-8 backdrop-blur"
          >
            <p className="font-display text-sm text-white/60">Versão grátis</p>
            <p className="mt-2 font-display text-4xl font-bold">R$ 0</p>
            <ul className="mt-6 space-y-3 font-display text-white/80">
              <li className="flex justify-between border-b border-white/10 pb-3">
                <span>Organização</span>
                <span className="font-semibold text-white">até {FREE_TEAM_QUOTA} times</span>
              </li>
              <li className="flex justify-between border-b border-white/10 pb-3">
                <span>Conta de time</span>
                <span className="font-semibold text-liga-blue">livre</span>
              </li>
              <li className="flex justify-between">
                <span>Campeonatos isolados</span>
                <span className="font-semibold text-white">sim</span>
              </li>
            </ul>
            <Link to="/register" className="liga-btn-primary mt-8 inline-flex w-full justify-center text-sm">
              Criar conta grátis
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="rounded-3xl border border-liga-blue/40 bg-liga-blue/10 p-8 backdrop-blur"
          >
            <p className="font-display text-sm text-liga-blue">Plano completo</p>
            <p className="mt-2 font-display text-4xl font-bold tracking-tight">
              R$ 25<span className="text-xl font-semibold text-white/70"> / participante</span>
            </p>
            <ul className="mt-6 space-y-3 font-display text-white/80">
              <li className="flex justify-between border-b border-white/10 pb-3">
                <span>360 participantes</span>
                <span className="font-semibold text-white">R$ 9.000,00</span>
              </li>
              <li className="flex justify-between border-b border-white/10 pb-3">
                <span>Validade</span>
                <span className="font-semibold text-white">60 dias</span>
              </li>
              <li className="flex justify-between">
                <span>Cota de times</span>
                <span className="font-semibold text-liga-blue">liberada pelo admin</span>
              </li>
            </ul>
            <p className="mt-6 font-display text-sm text-white/70">
              Para assinar, fale no WhatsApp ou e-mail. Depois o admin libera o e-mail da organização com a quantidade de times.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <a
                href={planWhatsAppMessage()}
                target="_blank"
                rel="noopener noreferrer"
                className="liga-btn-primary inline-flex flex-1 items-center justify-center gap-2 text-sm"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp {CONTACT_WHATSAPP_DISPLAY}
              </a>
              <a
                href={CONTACT_MAILTO}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/25 px-5 py-3 font-display text-sm font-semibold text-white hover:bg-white/10"
              >
                <Mail className="h-4 w-4" />
                {CONTACT_EMAIL}
              </a>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
