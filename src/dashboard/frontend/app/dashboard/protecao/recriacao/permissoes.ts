import type { CanalBackup, CargoBackup } from "./tipos";

export const GRUPOS_PERMISSOES: { titulo: string; itens: [number, string][] }[] = [
	{
		titulo: "Geral",
		itens: [
			[3, "Administrador"],
			[10, "Ver canais"],
			[4, "Gerenciar canais"],
			[28, "Gerenciar cargos"],
			[5, "Gerenciar servidor"],
			[7, "Ver registro de auditoria"],
			[19, "Ver análises do servidor"],
			[29, "Gerenciar webhooks"],
			[43, "Criar expressões"],
			[30, "Gerenciar expressões"],
			[44, "Criar eventos"],
			[33, "Gerenciar eventos"],
		],
	},
	{
		titulo: "Membros",
		itens: [
			[0, "Criar convite"],
			[26, "Mudar apelido"],
			[27, "Gerenciar apelidos"],
			[1, "Expulsar membros"],
			[2, "Banir membros"],
			[40, "Colocar de castigo"],
		],
	},
	{
		titulo: "Texto",
		itens: [
			[11, "Enviar mensagens"],
			[38, "Enviar mensagens em tópicos"],
			[35, "Criar tópicos públicos"],
			[36, "Criar tópicos privados"],
			[14, "Inserir links"],
			[15, "Anexar arquivos"],
			[6, "Adicionar reações"],
			[18, "Usar emojis externos"],
			[37, "Usar figurinhas externas"],
			[17, "Mencionar @everyone e cargos"],
			[13, "Gerenciar mensagens"],
			[51, "Fixar mensagens"],
			[52, "Ignorar modo lento"],
			[34, "Gerenciar tópicos"],
			[16, "Ver histórico de mensagens"],
			[12, "Enviar mensagens em TTS"],
			[46, "Enviar mensagens de voz"],
			[49, "Criar enquetes"],
			[31, "Usar comandos de aplicativo"],
			[50, "Usar aplicativos externos"],
		],
	},
	{
		titulo: "Voz",
		itens: [
			[20, "Conectar"],
			[21, "Falar"],
			[9, "Vídeo"],
			[42, "Usar efeitos sonoros"],
			[45, "Usar sons externos"],
			[39, "Usar atividades"],
			[25, "Usar detecção de voz"],
			[8, "Voz prioritária"],
			[22, "Silenciar membros"],
			[23, "Ensurdecer membros"],
			[24, "Mover membros"],
			[32, "Pedir para falar"],
			[48, "Definir status do canal de voz"],
		],
	},
];

const bit = (n: number) => BigInt(1) << BigInt(n);
const ADMINISTRADOR = bit(3);
const VER_CANAL = bit(10);

export const temPermissao = (bits: string, n: number) => (BigInt(bits || "0") & bit(n)) !== BigInt(0);
export const ehAdministrador = (cargo: CargoBackup) => temPermissao(cargo.permissoes, 3);

export const listarPermissoes = (bits: string) =>
	GRUPOS_PERMISSOES.map((g) => ({ titulo: g.titulo, itens: g.itens.filter(([n]) => temPermissao(bits, n)).map(([, nome]) => nome) })).filter(
		(g) => g.itens.length > 0
	);

export const permissoesDoCanal = (bits: string) =>
	GRUPOS_PERMISSOES.flatMap((g) => g.itens)
		.filter(([n]) => temPermissao(bits, n))
		.map(([n, nome]) => (n === 28 ? "Gerenciar permissões" : nome));

export const ehPrivado = (canal: CanalBackup, everyoneId: string) =>
	canal.overwrites.some((o) => o.id === everyoneId && temPermissao(o.deny, 10));

export function cargoVeCanal(canal: CanalBackup, cargo: CargoBackup, everyone?: CargoBackup) {
	let bits = BigInt(cargo.permissoes || "0") | BigInt(everyone?.permissoes || "0");
	if (bits & ADMINISTRADOR) return true;
	for (const id of [everyone?.id, cargo.id]) {
		const o = canal.overwrites.find((x) => x.id === id);
		if (o) bits = (bits & ~BigInt(o.deny)) | BigInt(o.allow);
	}
	return (bits & VER_CANAL) !== BigInt(0);
}
