import type { Metadata } from 'next';

import { Prose, SiteShell } from '@/components/SiteShell';
import { CONTACT_EMAIL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Política de Privacidade e Cookies | ClubMy Ofertas',
  description: 'Como o ClubMy Ofertas trata dados pessoais e usa cookies, conforme a LGPD.',
  alternates: { canonical: '/privacidade' }
};

const UPDATED_AT = '17 de dezembro de 2026';

export default function PrivacyPage() {
  return (
    <SiteShell>
      <Prose title="Política de Privacidade e Cookies">
        <p className="text-sm text-slate-500">Última atualização: {UPDATED_AT}</p>
        <p>
          Esta política explica quais dados o ClubMy Ofertas (&quot;ClubMy&quot;, www.clubmy.com.br) coleta, por que coleta
          e quais são os seus direitos, conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018, LGPD).
        </p>

        <h2>1. Dados que coletamos</h2>
        <ul>
          <li>
            <strong>Você não precisa criar conta.</strong> Não pedimos nome, CPF, telefone ou endereço para usar o site.
          </li>
          <li>
            <strong>Dados de navegação:</strong> páginas visitadas, cliques em ofertas, tipo de dispositivo e navegador,
            cidade aproximada e endereço IP, coletados por ferramentas de análise e publicidade.
          </li>
          <li><strong>Mensagens:</strong> se você nos escrever por e-mail, guardamos a mensagem para responder.</li>
        </ul>

        <h2>2. Para que usamos</h2>
        <ul>
          <li>Medir o uso do site e saber quais ofertas e supermercados interessam mais (legítimo interesse).</li>
          <li>Exibir publicidade que mantém o site gratuito (legítimo interesse e, quando exigido, consentimento).</li>
          <li>Responder seus contatos e cumprir obrigações legais.</li>
        </ul>

        <h2>3. Cookies e publicidade do Google</h2>
        <p>
          Usamos o Google AdSense para exibir anúncios. Fornecedores terceiros, incluindo o Google, usam cookies para
          veicular anúncios com base em visitas anteriores do usuário a este e a outros sites. O uso de cookies de
          publicidade permite que o Google e seus parceiros veiculem anúncios com base nas suas visitas a este site
          e/ou a outros sites na Internet.
        </p>
        <p>
          Você pode desativar a publicidade personalizada nas{' '}
          <a href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer">Configurações de anúncios do Google</a>{' '}
          ou, para fornecedores terceiros, em{' '}
          <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener noreferrer">www.aboutads.info</a>. Saiba{' '}
          <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">
            como o Google usa dados de sites parceiros
          </a>
          .
        </p>
        <p>
          Também usamos o Vercel Web Analytics (sem cookies) e, quando ativo, o Google Analytics para estatísticas de
          uso. Você pode bloquear ou apagar cookies nas configurações do seu navegador; o site continua funcionando.
        </p>

        <h2>4. Links para supermercados e lojas</h2>
        <p>
          Ao clicar em uma oferta, você é levado ao encarte ou site do supermercado. Registramos o clique (oferta,
          supermercado e horário) para estatística. Alguns links podem ser de parceiros que nos pagam uma comissão,
          sem custo extra para você. O que acontece no site do supermercado segue a política de privacidade dele.
        </p>

        <h2>5. Compartilhamento</h2>
        <p>
          Não vendemos dados pessoais. Os dados de navegação são tratados pelos fornecedores acima (Google e Vercel),
          que podem armazená-los fora do Brasil com as garantias previstas na LGPD.
        </p>

        <h2>6. Seus direitos</h2>
        <p>
          Você pode pedir confirmação, acesso, correção, anonimização ou exclusão dos seus dados, e revogar
          consentimentos, escrevendo para <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. Também pode
          reclamar à Autoridade Nacional de Proteção de Dados (ANPD).
        </p>

        <h2>7. Alterações</h2>
        <p>Podemos atualizar esta política. A data no topo indica a versão em vigor.</p>
      </Prose>
    </SiteShell>
  );
}
