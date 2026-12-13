export interface CarSheet {
  carburant: string | null; places: number | null; portes: number | null; bagages: number | null; puissance: number | null;
  kmInclus: number | null; description: string | null; equipements: string[]; typeAssurance: string | null; franchise: number | null;
}
export interface CarSheetFull extends CarSheet {
  assureur: string | null; numeroPolice: string | null; assuranceExpire: string | null; controleExpire: string | null;
  immatriculation: string | null; kilometrage: number | null;
}
export interface CarAlert { carId: string; car: string; kind: 'ASSURANCE' | 'CONTROLE'; date: string; daysLeft: number; }