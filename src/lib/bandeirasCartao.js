// Identidade visual única por bandeira/instituição — usada no card do cartão e na lista de importações.
export const BANDEIRAS = {
  Sicoob: { gradient: 'from-teal-600 to-teal-800', logo: 'https://logo.clearbit.com/sicoob.com.br', text: 'text-teal-700', dot: 'bg-teal-600', borda: 'border-l-teal-600' },
  Sicredi: { gradient: 'from-green-500 to-green-700', logo: 'https://logo.clearbit.com/sicredi.com.br', text: 'text-green-700', dot: 'bg-green-600', borda: 'border-l-green-600' },
  Acentra: { gradient: 'from-orange-400 to-orange-600', logo: 'https://logo.clearbit.com/acentra.coop.br', text: 'text-orange-600', dot: 'bg-orange-500', borda: 'border-l-orange-500' },
  Magalu: { gradient: 'from-blue-500 to-blue-700', logo: 'https://logo.clearbit.com/magazineluiza.com.br', text: 'text-blue-700', dot: 'bg-blue-600', borda: 'border-l-blue-600' },
  default: { gradient: 'from-slate-500 to-slate-700', logo: null, text: 'text-slate-700', dot: 'bg-slate-500', borda: 'border-l-slate-500' },
};

export function bandeiraCartao(bandeira) {
  return BANDEIRAS[bandeira] || BANDEIRAS.default;
}