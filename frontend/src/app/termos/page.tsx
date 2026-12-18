import type { Metadata } from 'next';

import { Prose, SiteShell } from '@/components/SiteShell';
import { CONTACT_EMAIL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Termos de Uso | ClubMy Ofertas',
  description: 'Condições de uso do ClubMy Ofertas.',
  alternates: { canonical: '/termos' }
};

export default function TermsPage() {
  return (
    <SiteShell>
      <Prose title="Termos de Uso">
        <p className="text-sm text-slate-500">Última atualização: 17 de dezembro de 2026</p>
        <h2>1. O serviço</h2>
        <p>
          O ClubMy Ofertas reúne, de forma gratuita, ofertas publicadas nos encartes de supermercados de Santa
          Catarina. Não vendemos produtos e não somos responsáveis pelas vendas feitas nos supermercados.
        </p>
        <h2>2. Preços e disponibilidade</h2>
        <p>
          Os preços são extraídos automaticamente dos encartes e podem conter erros de leitura. Validade, estoque,
          limites por cliente e condições são definidos por cada supermercado. Sempre confira no encarte original ou
          na loja antes de comprar.
        </p>
        <h2>3. Marcas</h2>
        <p>
          Nomes e marcas de supermercados e produtos pertencem aos seus donos e são usados apenas para identificar as
          ofertas. O ClubMy não é afiliado oficialmente a essas redes, salvo quando indicado.
        </p>
        <h2>4. Publicidade e links de parceiros</h2>
        <p>
          O site exibe anúncios identificados como &quot;Publicidade&quot; e pode conter links de parceiros que nos
          pagam comissão. Isso não altera o preço para você nem a ordem das ofertas, que por padrão é do menor para o maior preço.
        </p>
        <h2>5. Uso adequado</h2>
        <p>Não é permitido copiar o conteúdo do site em massa nem usá-lo de forma que prejudique o serviço.</p>
        <h2>6. Contato</h2>
        <p>
          Dúvidas: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
      </Prose>
    </SiteShell>
  );
}
