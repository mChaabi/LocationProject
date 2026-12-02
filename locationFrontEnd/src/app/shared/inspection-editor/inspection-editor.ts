import { Component, OnInit, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpEventType } from '@angular/common/http';
import { CarDiagramComponent } from '../car-diagram';
import { FuelGaugeComponent } from '../fuel-gauge';
import { SecureImgComponent } from '../secure-img';
import { UploaderComponent } from '../uploader';
import { InspectionService } from '../../services/inspection-service';
import { MediaService } from '../../services/media-service';
import { ViewerService } from '../viewer-service';
import { SEVERITIES, sevLabel, SLOTS, zoneLabel, ZONES } from '../inspection-constants';
import { Damage, Inspection, InspectionOverview, InspectionType, MediaRef, Severity } from '../../models/inspection';
import { MediaItem } from '../../models/media';


@Component({
  selector: 'app-inspection-editor', standalone: true, imports: [DatePipe, CarDiagramComponent, FuelGaugeComponent, SecureImgComponent, UploaderComponent],
  templateUrl: './inspection-editor.html', styleUrl: './inspection-editor.css'
})
export class InspectionEditorComponent implements OnInit {
  private api = inject(InspectionService);
  readonly media = inject(MediaService);
  private viewer = inject(ViewerService);

  reservationId = input.required<number>();
  finalized = output<string>();                 // emits the public token once an inspection is finalized

  readonly SLOTS = SLOTS; readonly ZONES = ZONES; readonly SEVERITIES = SEVERITIES;
  readonly zoneLabel = zoneLabel; readonly sevLabel = sevLabel;

  overview = signal<InspectionOverview | null>(null);
  type = signal<InspectionType>('DEPARTURE');
  loadError = signal('');
  km = signal<number | null>(null);
  fuel = signal<number | null>(null);
  notes = signal('');
  damages = signal<Damage[]>([]);
  zone = signal<string | null>(null);
  severity = signal<Severity>('LIGHT');
  desc = signal('');
  progress = signal<Record<string, number>>({});
  busy = signal(false);
  error = signal('');
  savedFlash = signal(false);
  confirming = signal(false);

  current = computed<Inspection | null>(() => { const o = this.overview(); return (this.type() === 'DEPARTURE' ? o?.departure : o?.returned) ?? null; });
  canReturn = computed(() => this.overview()?.departure?.status === 'FINALIZED');
  locked = computed(() => this.current()?.status === 'FINALIZED');
  needVideo = computed(() => this.type() === 'DEPARTURE');
  refs = computed(() => this.current()?.media ?? []);
  slotRefs = computed(() => Object.fromEntries(this.refs().filter(r => r.tag !== 'extra').map(r => [r.tag, r])) as Record<string, MediaRef>);
  extras = computed(() => this.refs().filter(r => r.tag === 'extra'));
  nextSlot = computed(() => SLOTS.find(s => !this.slotRefs()[s.key])?.key ?? null);
  photoCount = computed(() => SLOTS.filter(s => !!this.slotRefs()[s.key]).length);
  damageZones = computed(() => this.damages().map(d => d.zone));

  checklist = computed(() => [
    ...SLOTS.map(s => ({ label: s.label, ok: !!this.slotRefs()[s.key] })),
    ...(this.needVideo() ? [{ label: 'Vidéo', ok: !!this.slotRefs()['video'] }] : []),
    { label: 'Kilométrage', ok: this.km() !== null },
    { label: 'Carburant', ok: this.fuel() !== null }
  ]);
  pct = computed(() => { const c = this.checklist(); return Math.round(100 * c.filter(i => i.ok).length / c.length); });
  missing = computed(() => this.checklist().filter(i => !i.ok).map(i => i.label));
  ready = computed(() => this.missing().length === 0);
  videoSrc = signal<string | null>(null);

  /** The form is refilled only when the inspection changes, never after a simple upload */
  private key = computed(() => this.type() + ':' + (this.current()?.id ?? 'none'));

  
  constructor() {
    effect(() => {
  const v = this.slotRefs()['video'];
  untracked(() => { this.videoSrc.set(null); if (v) this.media.signedUrl(v.id).subscribe(u => this.videoSrc.set(u)); });
});
  }

  ngOnInit() { this.load(); }

  load() {
    this.loadError.set('');
    this.api.overview(this.reservationId()).subscribe({
      next: o => this.overview.set(o),
      error: () => this.loadError.set('Impossible de charger l’état des lieux.')
    });
  }

  private hydrate() {
    const c = this.current();
    this.km.set(c?.odometer ?? null); this.fuel.set(c?.fuelPercent ?? null);
    this.notes.set(c?.notes ?? ''); this.damages.set(c?.damages ?? []);
    this.zone.set(null); this.desc.set(''); this.confirming.set(false); this.error.set('');
  }

  setType(t: InspectionType) { if (t === 'RETURN' && !this.canReturn()) return; this.type.set(t); }
  setKm(v: string) { this.km.set(v === '' ? null : Math.max(0, Math.round(+v))); }

  // ---- photos and video ---------------------------------------------------------------
  pick(tag: string, input: HTMLInputElement, kind: 'PHOTO' | 'VIDEO') {
    const f = input.files?.[0]; input.value = '';
    if (!f || this.locked()) return;
    const max = kind === 'VIDEO' ? 250 : 10;
    if (f.size > max * 1024 * 1024) { this.error.set(`Fichier trop volumineux (max ${max} Mo)`); return; }
    this.error.set('');
    this.setProgress(tag, 1);
    this.media.upload(f, 'RESERVATION', String(this.reservationId()), kind, `${this.type()}:${tag}`).subscribe({
      next: e => {
        if (e.type === HttpEventType.UploadProgress && e.total) this.setProgress(tag, Math.max(1, Math.round(100 * e.loaded / e.total)));
        if (e.type === HttpEventType.Response) { this.addRef(e.body!); this.setProgress(tag, null); }
      },
      error: err => { this.setProgress(tag, null); this.error.set(typeof err.error === 'string' ? err.error : 'Envoi impossible.'); }
    });
  }
  private setProgress(tag: string, v: number | null) {
    this.progress.update(p => { const n = { ...p }; if (v === null) delete n[tag]; else n[tag] = v; return n; });
  }

  addRef(item: MediaItem) {
    const tag = (item.tag ?? '').split(':')[1] ?? 'extra';
    const ref: MediaRef = { id: item.id, tag, kind: item.kind, contentType: item.contentType };
    this.patch(i => ({ ...i, media: tag === 'extra' ? [...i.media, ref] : [...i.media.filter(m => m.tag !== tag), ref] }));
  }
  removeRef(ref: MediaRef) {
    this.media.remove(ref.id).subscribe({
      next: () => this.patch(i => ({ ...i, media: i.media.filter(m => m.id !== ref.id) })),
      error: e => this.error.set(typeof e.error === 'string' ? e.error : 'Suppression impossible.')
    });
  }
  preview(ref: MediaRef, label: string) {
    this.viewer.open({ id: ref.id, ownerType: 'RESERVATION', ownerId: String(this.reservationId()), kind: 'PHOTO',
      review: 'PENDING', name: label, contentType: ref.contentType, size: 0, createdAt: '' });
  }

  private patch(fn: (i: Inspection) => Inspection) {
    this.overview.update(o => {
      if (!o) return o;
      const dep = this.type() === 'DEPARTURE', cur = dep ? o.departure : o.returned;
      if (!cur) return o;
      return dep ? { ...o, departure: fn(cur) } : { ...o, returned: fn(cur) };
    });
  }

  // ---- damages ------------------------------------------------------------------------
  addDamage() {
    const z = this.zone(), d = this.desc().trim();
    if (!z || !d) return;
    this.damages.update(l => [...l, { zone: z, description: d, severity: this.severity() }]);
    this.desc.set(''); this.zone.set(null);
  }
  removeDamage(i: number) { this.damages.update(l => l.filter((_, k) => k !== i)); }

  // ---- save and finalize --------------------------------------------------------------
  private body() { return { odometer: this.km(), fuelPercent: this.fuel(), notes: this.notes(), damages: this.damages() }; }

  save(thenFinalize = false) {
    this.busy.set(true); this.error.set('');
    this.api.save(this.reservationId(), this.type(), this.body()).subscribe({
      next: i => {
        this.patch(() => i);
        if (thenFinalize) { this.finalize(); }
        else { this.busy.set(false); this.savedFlash.set(true); setTimeout(() => this.savedFlash.set(false), 2000); }
      },
      error: e => this.fail(e, 'Enregistrement impossible.')
    });
  }

  private finalize() {
    this.api.finalize(this.reservationId(), this.type()).subscribe({
      next: i => {
        this.patch(() => i);
        this.busy.set(false); this.confirming.set(false);
        this.finalized.emit(this.overview()!.token);
        this.load();                       // creates the return draft
      },
      error: e => this.fail(e, 'Finalisation impossible.')
    });
  }

  private fail(e: any, fallback: string) { this.busy.set(false); this.error.set(typeof e.error === 'string' ? e.error : fallback); }
}