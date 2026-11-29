export interface User {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  role: 'admin' | 'client';
  dateInscription: Date;
  adresse?: string;
  numeroPermis?: string;
  dateNaissance?: string;
}
