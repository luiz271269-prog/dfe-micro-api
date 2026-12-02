// Seletor compacto da revisão de fatura; destaca o campo que ainda impede salvar.
export default function CampoSelectFatura({ label, value, opcoes, onChange, pendente, disabled }) {
  const desconhecido = value && !opcoes[value];
  return (
    <select
      aria-label={label}
      aria-invalid={pendente || undefined}
      value={value || ''}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className={`h-7 w-full min-w-[120px] rounded border bg-background px-1 text-xs disabled:opacity-40 ${pendente ? 'border-destructive ring-1 ring-destructive/40' : 'border-input'}`}>
      <option value="" disabled>Selecione…</option>
      {desconhecido && <option value={value} disabled>{value} (não cadastrado)</option>}
      {Object.entries(opcoes).map(([chave, rotulo]) => <option key={chave} value={chave}>{rotulo}</option>)}
    </select>
  );
}