// Escapa uma célula de CSV e neutraliza injeção de fórmula (=, +, @, tab, CR/LF e
// "-" seguido de texto). Números negativos continuam numéricos.
const PREFIXO_PERIGOSO = /^[=+@\t\r\n]/;
const NUMERO = /^-?\d+(?:[.,]\d+)?$/;

export function protegerCelula(valor) {
  let texto = String(valor ?? '');
  if (PREFIXO_PERIGOSO.test(texto) || (texto.startsWith('-') && !NUMERO.test(texto))) {
    texto = `'${texto}`;
  }
  return `"${texto.replace(/"/g, '""')}"`;
}