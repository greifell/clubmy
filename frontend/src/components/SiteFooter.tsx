import Link from 'next/link';

const LINKS = [
  { href: '/ofertas', label: 'Ofertas por cidade' },
  { href: '/sobre', label: 'Sobre' },
  { href: '/contato', label: 'Contato' },
  { href: '/privacidade', label: 'Privacidade' },
  { href: '/termos', label: 'Termos de uso' }
];

export function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-slate-200 py-8 text-center text-xs text-slate-500">
      <nav aria-label="Rodapé" className="mb-3 flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm font-medium text-slate-600">
        {LINKS.map((link) => (
          <Link key={link.href} href={link.href} className="hover:text-brand hover:underline">
            {link.label}
          </Link>
        ))}
      </nav>
      <p>Preços conforme os encartes divulgados por cada supermercado. Confira a validade e as condições na loja.</p>
      <p className="mt-1">Alguns links levam a lojas parceiras e podem gerar comissão para o ClubMy, sem custo extra para você.</p>
      <p className="mt-1">© {new Date().getFullYear()} ClubMy Ofertas</p>
    </footer>
  );
}
