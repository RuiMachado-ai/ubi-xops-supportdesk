import { Link } from 'react-router'

// Mostrada para qualquer endereço que não exista.
export default function NotFoundPage() {
  return (
    <section>
      <h1 className="text-2xl font-semibold">Página não encontrada</h1>
      <p className="mt-2 text-muted-foreground">O endereço não corresponde a nenhuma página do SupportDesk.</p>
      <Link to="/tickets" className="mt-4 inline-block underline">Ir para a lista de pedidos</Link>
    </section>
  )
}
