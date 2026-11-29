import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ActivatedRoute } from '@angular/router';
import { CarDiagramComponent } from '../../../shared/car-diagram';
import { FuelGaugeComponent } from '../../../shared/fuel-gauge';
import { RevealDirective } from '../../../shared/reveal';
import { CounterDirective } from '../../../shared/counter';
import { InspectionService } from '../../../services/inspection-service';
import { sevLabel, SLOTS, zoneLabel } from '../../../shared/inspection-constants';
import { InspectionType, PublicInspection } from '../../../models/inspection';


@Component({
  selector: 'app-vehicle-state', standalone: true,
  imports: [DatePipe, RouterLink, CarDiagramComponent, FuelGaugeComponent, RevealDirective, CounterDirective],
  templateUrl: './vehicle-state.html', styleUrl: './vehicle-state.css'
})
export class VehicleStateComponent implements OnInit {
  private api = inject(InspectionService);
  private route = inject(ActivatedRoute);
  private token = this.route.snapshot.paramMap.get('token')!;

  readonly zoneLabel = zoneLabel; readonly sevLabel = sevLabel;

  state = signal<'loading' | 'ready' | 'notfound' | 'error'>('loading');
  data = signal<PublicInspection | null>(null);
  tab = signal<InspectionType>('DEPARTURE');
  playing = signal(false);
  light = signal<number | null>(null);
  acking = signal(false);
  err = signal('');
  private startX = 0;

  current = computed(() => { const d = this.data(); return (this.tab() === 'DEPARTURE' ? d?.departure : d?.returned) ?? null; });
  video = computed(() => this.current()?.media.find(m => m.tag === 'video') ?? null);
  photos = computed(() => SLOTS.map(s => ({ ...s, ref: this.current()?.media.find(m => m.tag === s.key) ?? null })).filter(p => !!p.ref));
  extras = computed(() => this.current()?.media.filter(m => m.tag === 'extra') ?? []);
  gallery = computed(() => [
    ...this.photos().map(p => ({ id: p.ref!.id, label: p.label })),
    ...this.extras().map((x, i) => ({ id: x.id, label: 'Photo supplémentaire ' + (i + 1) }))
  ]);
  zones = computed(() => (this.current()?.damages ?? []).map(d => d.zone));
  poster = computed(() => { const f = this.photos()[0]; return f?.ref ? this.url(f.ref.id) : null; });

  compare = computed(() => {
    const d = this.data();
    if (!d?.departure || !d.returned) return null;
    const dep = d.departure, ret = d.returned;
    return {
      driven: (ret.odometer ?? 0) - (dep.odometer ?? 0),
      fuel: (ret.fuelPercent ?? 0) - (dep.fuelPercent ?? 0),
      fresh: ret.damages.filter(x => !dep.damages.some(y => y.zone === x.zone && y.description === x.description))
    };
  });

  url(id: string) { return this.api.mediaUrl(this.token, id); }

  ngOnInit() { this.load(); }

  load() {
    this.state.set('loading');
    this.api.publicView(this.token).subscribe({
      next: d => { this.data.set(d); this.tab.set(d.departure ? 'DEPARTURE' : 'RETURN'); this.state.set('ready'); },
      error: e => this.state.set(e.status === 404 ? 'notfound' : 'error')
    });
  }

  setTab(t: InspectionType) { this.tab.set(t); this.playing.set(false); this.light.set(null); }
  play(v: HTMLVideoElement) { this.playing.set(true); v.play().catch(() => { /* the user can press play */ }); }

  open(i: number) { this.light.set(i); }
  close() { this.light.set(null); }
  step(d: number) {
    const n = this.gallery().length, i = this.light();
    if (i !== null && n) this.light.set((i + d + n) % n);
  }
  down(e: PointerEvent) { this.startX = e.clientX; }
  up(e: PointerEvent) { const dx = e.clientX - this.startX; if (Math.abs(dx) > 50) this.step(dx < 0 ? 1 : -1); }
  @HostListener('document:keydown', ['$event']) onKey(e: KeyboardEvent) {
    if (this.light() === null) return;
    if (e.key === 'Escape') this.close(); else if (e.key === 'ArrowRight') this.step(1); else if (e.key === 'ArrowLeft') this.step(-1);
  }

  acknowledge() {
    this.acking.set(true); this.err.set('');
    this.api.acknowledge(this.token).subscribe({
      next: i => { this.data.update(d => d && ({ ...d, departure: i })); this.acking.set(false); },
      error: e => { this.acking.set(false); this.err.set(typeof e.error === 'string' ? e.error : 'Confirmation impossible, réessayez.'); }
    });
  }
}