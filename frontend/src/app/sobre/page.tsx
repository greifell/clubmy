import type { Metadata } from 'next';
import Link from 'next/link';

import { Prose, SiteShell } from '@/components/SiteShell';
import { CONTACT_EMAIL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Sobre o ClubMy Ofertas',
  description: 'Como o ClubMy reúne as ofertas dos encartes dos supermercados de Santa Catarina para você economizar.',
  alternates: { canonical: '/sobre' }
};

export default function AboutPage() {
  return (
    <SiteShell>
      <Prose title="Sobre o ClubMy Ofertas">
        <p>
          O ClubMy nasceu de uma pergunta simples: <em>em qual mercado está mais barato esta semana?</em> Responder
          isso exigia abrir encarte por encarte, em PDFs, sites e redes sociais diferentes. O ClubMy faz esse trabalho
          por você e reúne as ofertas num só lugar.
        </p>

        <h2>Como funciona</h2>
        <ul>
          <li>Várias vezes por dia, lemos os encartes publicados pelos supermercados da região de Santa Catarina.</li>
          <li>Extraímos produto, preço e validade de cada oferta e organizamos por categoria.</li>
          <li>Você compara o mesmo produto entre mercados e vê qual tem o menor preço na sua cidade.</li>
          <li>Cada oferta tem um link para o encarte original, para você conferir antes de ir à loja.</li>
        </ul>

        <h2>Supermercados acompanhados</h2>
        <p>
          Hoje acompanhamos redes como Angeloni, Giassi, Bistek, Cooper, Atacadão, Koch, MM Rosso e Super Moniari. Veja a lista completa
          em <Link href="/ofertas">ofertas por cidade e supermercado</Link>.
        </p>

        <h2>Independência</h2>
        <p>
          O ClubMy é independente e não é afiliado oficialmente às redes listadas. Os preços são os divulgados pelos
          próprios supermercados e podem mudar sem aviso; a informação que vale é sempre a da loja. O site é mantido
          com publicidade, que aparece identificada como tal.
        </p>

        <h2>Fale com a gente</h2>
        <p>
          Encontrou um preço errado ou quer que acompanhemos um mercado da sua cidade? Escreva para{' '}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> ou use a página de <Link href="/contato">contato</Link>.
        </p>
      </Prose>
    </SiteShell>
  );
}
