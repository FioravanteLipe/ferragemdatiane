import { FORMAS_PAGAMENTO, type FormaPagamento } from "@/lib/formato";

/** Dados da loja impressos no topo do comprovante. */
export const LOJA = {
  nome: "FERRAGEM DA TIANE",
  endereco: "Rua Osvaldo Guedes, 170 - Centro",
  cidade: "Arroio dos Ratos/RS",
  telefone: "(51) 9896-6560",
};

/** Colunas da bobina (58 mm ≈ 32 caracteres). */
const LARGURA = 32;

export type ItemComprovante = { nome: string; quantidade: number; preco: number };

export type DadosComprovante = {
  numero: number;
  data: Date;
  itens: ItemComprovante[];
  total: number;
  forma: FormaPagamento;
  recebido: number | null;
  troco: number;
};

const num = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const centro = (s: string) => " ".repeat(Math.max(0, Math.floor((LARGURA - s.length) / 2))) + s;
const lados = (esq: string, dir: string) => esq + " ".repeat(Math.max(1, LARGURA - esq.length - dir.length)) + dir;
const linha = "-".repeat(LARGURA);

/** Quebra o nome em pedaços que cabem na coluna, sem cortar palavras quando possível. */
function quebrar(texto: string, largura: number): string[] {
  const partes: string[] = [];
  let atual = "";
  for (const palavra of texto.trim().split(/\s+/)) {
    if (!atual) atual = palavra;
    else if (atual.length + 1 + palavra.length <= largura) atual += " " + palavra;
    else {
      partes.push(atual);
      atual = palavra;
    }
    while (atual.length > largura) {
      partes.push(atual.slice(0, largura));
      atual = atual.slice(largura);
    }
  }
  if (atual) partes.push(atual);
  return partes.length ? partes : [""];
}

/** Monta o texto do comprovante, linha a linha, em largura fixa. */
export function textoComprovante(d: DadosComprovante): string {
  const data = d.data.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const hora = d.data.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
  const formaNome = FORMAS_PAGAMENTO.find((f) => f.id === d.forma)?.nome ?? d.forma;

  const l: string[] = [
    centro(LOJA.nome),
    centro(LOJA.endereco),
    centro(LOJA.cidade),
    centro(LOJA.telefone),
    linha,
    lados("COMPROVANTE DE VENDA", `Nº ${String(d.numero).padStart(6, "0")}`),
    `${data}  ${hora}`,
    linha,
    "PRODUTO",
    lados("QTD x UN", "TOTAL"),
  ];

  // Cada item: nome (quebrado se for longo) e, abaixo, "2 x 18,90" com o total à direita.
  for (const i of d.itens) {
    l.push(...quebrar(i.nome, LARGURA));
    l.push(lados(`  ${i.quantidade} x ${num(i.preco)}`, num(i.preco * i.quantidade)));
  }

  const unidades = d.itens.reduce((s, i) => s + i.quantidade, 0);
  l.push(linha, lados(`Itens: ${unidades}`, `TOTAL R$ ${num(d.total)}`), lados("Forma de pagamento:", formaNome));

  if (d.forma === "dinheiro" && d.recebido !== null) {
    const w = Math.max(num(d.recebido).length, num(d.troco).length);
    l.push(lados("Valor recebido:", `R$ ${num(d.recebido).padStart(w)}`), lados("Troco:", `R$ ${num(d.troco).padStart(w)}`));
  }

  l.push(linha, centro("NÃO É DOCUMENTO FISCAL"), centro("Obrigado pela preferência!"));
  return l.join("\n");
}

const escapar = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Imprime o comprovante na impressora padrão.
 * O navegador só imprime sem abrir a janela de impressão se o Chrome/Edge
 * for aberto com a opção --kiosk-printing (ver LEIA-ME.md).
 */
export function imprimirComprovante(d: DadosComprovante) {
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Venda ${d.numero}</title><style>
    @page { size: 58mm auto; margin: 0; }
    html, body { margin: 0; padding: 0; background: #fff; }
    pre { margin: 0; padding: 2mm 3mm 8mm; width: 48mm; color: #000;
      font: bold 2.5mm/1.35 "Courier New", Consolas, monospace; white-space: pre; }
  </style></head><body><pre>${escapar(textoComprovante(d))}</pre></body></html>`;

  document.getElementById("frame-comprovante")?.remove();
  const frame = document.createElement("iframe");
  frame.id = "frame-comprovante";
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  document.body.appendChild(frame);

  const doc = frame.contentDocument!;
  doc.open();
  doc.write(html);
  doc.close();

  // Espera a fonte e o layout ficarem prontos antes de mandar imprimir.
  setTimeout(() => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
  }, 150);
}
