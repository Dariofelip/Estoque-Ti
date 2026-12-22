export type PerfilUsuario = 'ADMIN' | 'TECNICO';

export interface UsuarioAutorizado {
  email: string;
  nome: string | null;
  perfil: PerfilUsuario;
  criado_em: string;
}

export interface ItemEstoque {
  id: string;
  nome: string;
  quantidade: number;
  estoque_minimo: number;
  atualizado_em: string;
}

export type TipoMovimentacao =
  | 'ENTRADA'
  | 'SAIDA'
  | 'EMPRESTIMO'
  | 'DEVOLUCAO'
  | 'EDICAO'
  | 'EXCLUSAO';

export type CondicaoDevolucao = 'BOAS_CONDICOES' | 'COM_DEFEITO';

export interface Movimentacao {
  id: number;
  tipo: TipoMovimentacao;
  item_id: string | null;
  item_nome: string;
  quantidade: number;
  quantidade_devolvida: number;
  secretaria: string | null;
  recebedor: string | null;
  usuario_ti: string | null;
  observacao: string | null;
  previsao_devolucao: string | null;
  devolvido_em: string | null;
  movimentacao_origem_id: number | null;
  condicao_devolucao: CondicaoDevolucao | null;
  retornou_estoque: boolean | null;
  lote_id: number | null;
  criado_em: string;
}

export type TipoComprovante = 'SAIDA' | 'EMPRESTIMO' | 'DEVOLUCAO';

export interface ItemComprovante {
  item_nome: string;
  quantidade: number;
}

export interface DadosComprovante {
  id: number;
  tipo?: TipoComprovante;
  criado_em: string;
  item_nome: string;
  quantidade: number;
  itens?: ItemComprovante[];
  secretaria: string;
  recebedor: string;
  usuario_ti: string;
  observacao: string | null;
  previsao_devolucao?: string | null;
  movimentacao_origem_id?: number | null;
  condicao_devolucao?: CondicaoDevolucao | null;
  retornou_estoque?: boolean | null;
}

export type AbaAtiva = 'saida' | 'estoque' | 'historico';
