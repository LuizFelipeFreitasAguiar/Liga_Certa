import { Link } from 'react-router-dom';
import { isAuthenticated } from '@/utils/auth';
import { LigaLogo } from '@/components/layout/LigaLogo';
import {
  CONTACT_EMAIL,
  CONTACT_MAILTO,
  CONTACT_WHATSAPP_DISPLAY,
  CONTACT_WHATSAPP_URL,
} from '@/utils/contact';

export function HomeFooterSection() {
  const loggedIn = isAuthenticated();
  return (
    <footer className="relative overflow-hidden bg-liga-navy">
      <div className="px-6 py-16 lg:px-12">
        <div className="mx-auto grid max-w-7xl gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <LigaLogo imageClassName="h-14 sm:h-16" />
            <p className="mt-4 font-display text-sm leading-relaxed text-white/60">
              Painel para organizar campeonatos: inscrições, jogos, presença e relatórios.
            </p>
          </div>

          <div>
            <p className="font-display text-sm font-bold uppercase text-white/50">Menu</p>
            <ul className="mt-4 space-y-2 font-display text-white/80">
              <li><a href="#inicio" className="hover:text-white">Início</a></li>
              <li><a href="#planos" className="hover:text-white">Planos</a></li>
              <li><a href="#contato" className="hover:text-white">Fale conosco</a></li>
              <li><Link to="/visitante" className="hover:text-white">Visitante</Link></li>
            </ul>
          </div>

          <div>
            <p className="font-display text-sm font-bold uppercase text-white/50">Utilidades</p>
            <ul className="mt-4 space-y-2 font-display text-white/80">
              {loggedIn ? (
                <li><Link to="/dashboard" className="hover:text-white">Minha conta</Link></li>
              ) : (
                <>
                  <li><Link to="/register" className="hover:text-white">Criar conta</Link></li>
                  <li><Link to="/login" className="hover:text-white">Acessar conta</Link></li>
                </>
              )}
            </ul>
          </div>

          <div>
            <p className="font-display text-sm font-bold uppercase text-white/50">Contatos</p>
            <ul className="mt-4 space-y-2 font-display text-white/80">
              <li>
                <a href={CONTACT_MAILTO} className="hover:text-white">{CONTACT_EMAIL}</a>
              </li>
              <li>
                <a href={CONTACT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                  WhatsApp {CONTACT_WHATSAPP_DISPLAY}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <p className="mx-auto mt-12 max-w-7xl border-t border-white/10 pt-8 text-center font-display text-sm text-white/50">
          © 2026 Liga Certa. Todos os direitos reservados.
        </p>
      </div>

      <div className="liga-footer-wave h-24 w-full" aria-hidden />
    </footer>
  );
}
