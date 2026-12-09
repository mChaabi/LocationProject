export interface Summary { from: string; to: string; billed: number; collected: number; outstanding: number; expenses: number; net: number; occupancyRate: number;
  months: { month: string; collected: number; expenses: number }[]; topCars: { carId: string; car: string; billed: number; rentals: number }[]; expenseByCategory: Record<string, number>; }
export interface Rental { id: number; carId: string; car: string; client: string; phone: string | null; dateDebut: string; dateFin: string; state: 'LATE' | 'TODAY' | 'ONGOING' | 'DEPARTURE_TODAY' | 'UPCOMING'; daysLeft: number; }
export interface Ops { returns: Rental[]; departures: Rental[]; }
export interface DocAlert { carId: string; car: string; kind: 'ASSURANCE' | 'CONTROLE'; date: string; daysLeft: number; }
export interface Due { carId: string; car: string; category: string; level: 'LATE' | 'SOON'; reason: string; dueDate: string | null; dueKm: number | null; currentKm: number | null; }
export interface Debt { reservationId: number; client: string; phone: string | null; car: string; remaining: number; dueDate: string; late: boolean; lateDays: number; paidStatus: 'UNPAID' | 'PARTIAL'; }
export interface Msg { id: number; nomComplet: string; email: string; telephone: string | null; sujet: string; message: string; dateEnvoi: string; statut: 'NEW' | 'READ' | 'REPLIED'; }
export interface Quote { reservationId: number; currentEnd: string; newEnd: string; extraDays: number; pricePerDay: number; extraPrice: number; newTotal: number; available: boolean; reason: string | null; }