import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function PlanoGrupoSelect({ grupos, value, onChange, placeholder = 'Mover para…' }) {
  return <Select value={value ? String(value) : undefined} onValueChange={v => onChange(Number(v))}>
    <SelectTrigger className="h-9"><SelectValue placeholder={placeholder} /></SelectTrigger>
    <SelectContent>{grupos.map(([numero, nome]) => <SelectItem key={numero} value={String(numero)}>{numero}. {nome}</SelectItem>)}</SelectContent>
  </Select>;
}