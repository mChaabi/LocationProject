export type InspectionType = 'DEPARTURE' | 'RETURN';
export type Severity = 'LIGHT' | 'MEDIUM' | 'HIGH';
export interface Damage { zone: string; description: string; severity: Severity; }
export interface MediaRef { id: string; tag: string; kind: string; contentType: string; }
export interface Inspection {
  id: number; type: InspectionType; status: 'DRAFT' | 'FINALIZED';
  odometer: number | null; fuelPercent: number | null; notes: string | null;
  finalizedAt: string | null; acknowledgedAt: string | null; damages: Damage[]; media: MediaRef[];
}
export interface InspectionOverview { token: string; departure: Inspection | null; returned: Inspection | null; }
export interface PublicInspection {
  agencyName: string; carName: string; carImage: string | null; clientFirstName: string;
  dateDebut: string; dateFin: string; deposit: number; departure: Inspection | null; returned: Inspection | null;
}