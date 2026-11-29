export interface Party { name: string; address: string | null; phone: string | null; email: string | null; extra: string | null; }
export interface ContractView {
  number: string; date: string; agency: Party; client: Party;
  vehicle: { name: string; color: string; year: number; gearbox: string };
  rental: { start: string; end: string; days: number; extras: string };
  pricing: { subtotal: number; discount: number; total: number; promoCode: string | null };
  driver: { address: string | null; licenseNumber: string | null; birthDate: string | null };
  clauses: string[]; deposit: number; signed: boolean; signedAt: string | null;
}