export interface AppNotification {
  id: number; type: string; title: string; body: string; link: string;
  createdAt: string; readAt: string | null; emailStatus: 'NONE' | 'PENDING' | 'SENT' | 'FAILED' | 'SKIPPED'; emailError: string | null;
}