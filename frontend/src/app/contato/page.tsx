import type { Metadata } from 'next';

import { Prose, SiteShell } from '@/components/SiteShell';
import { CONTACT_EMAIL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Contato | ClubMy Ofertas',
  description: 'Fale com o ClubMy Ofertas: correções de preço, sugestões de supermercados e parcerias.',
  alternates: { canonical: '/contato' }
};

export default function ContactPage() {
  return (
    <SiteShell>
      <Prose title="Contato">
        <p>
          Fale com a equipe do ClubMy pelo e-mail <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
        <h2>Sobre o que você pode escrever</h2>
        <ul>
          <li><strong>Correção de preço:</strong> diga o produto, o supermercado e a cidade.</li>
          <li><strong>Sugestão de supermercado:</strong> envie o nome e, se souber, onde o mercado publica o encarte.</li>
          <li><strong>Supermercados e anunciantes:</strong> fale sobre destaque de ofertas e parcerias.</li>
          <li><strong>Privacidade:</strong> pedidos sobre seus dados, conforme a nossa <a href="/privacidade">Política de Privacidade</a>.</li>
        </ul>
      </Prose>
    </SiteShell>
  );
}
