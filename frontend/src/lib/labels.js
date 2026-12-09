// Os valores da API ficam em inglês; estes mapas são o único sítio
// onde passam a português (para mostrar no ecrã).
export const CATEGORY_LABELS = {
  hardware: 'Equipamentos e periféricos',
  software: 'Software',
  access: 'Contas e acessos',
  network: 'Rede e conectividade',
}

// Exemplos mostrados por baixo da categoria escolhida no formulário.
export const CATEGORY_EXAMPLES = {
  hardware: 'Computador que não liga, monitor sem imagem, impressora que não imprime.',
  software: 'Aplicação com erro, instalação ou atualização de software para o trabalho.',
  access: 'Não consegue entrar na conta, recuperar acesso, pedir acesso a pasta ou aplicação.',
  network: 'Sem ligação à rede, problemas com VPN ou serviços internos.',
}

export const PRIORITY_LABELS = { low: 'Baixa', medium: 'Média', high: 'Alta' }

export const STATUS_LABELS = { open: 'Aberto', in_progress: 'Em curso', closed: 'Fechado' }

// Formato de data português, ex.: 21/10/2026, 10:05
const dateFormat = new Intl.DateTimeFormat('pt-PT', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
})

// Converte a data da API (formato ISO) para o formato português.
export function formatDate(iso) {
  return dateFormat.format(new Date(iso))
}
