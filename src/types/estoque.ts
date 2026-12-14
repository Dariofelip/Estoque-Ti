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

export type TipoMovimentacao = 'ENTRADA' | 'SAIDA' | 'EDICAO' | 'EXCLUSAO';

export interface Movimentacao {
  id: number;
  tipo: TipoMovimentacao;
  item_id: string | null;
  item_nome: string;
  quantidade: number;
  secretaria: string | null;
  recebedor: string | null;
  usuario_ti: string | null;
  observacao: string | null;
  criado_em: string;
}

export interface DadosComprovante {
  id: number;
  criado_em: string;
  item_nome: string;
  quantidade: number;
  secretaria: string;
  recebedor: string;
  usuario_ti: string;
  observacao: string | null;
}

export type AbaAtiva = 'saida' | 'estoque' | 'historico';
