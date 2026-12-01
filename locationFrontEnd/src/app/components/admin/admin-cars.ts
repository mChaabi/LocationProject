import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Car } from '../../models/car';
import { CarService } from '../../services/car-service';
import { apiError } from '../../shared/api-error';
import { CarMediaComponent } from './car-media/car-media';


@Component({
  selector: 'app-admin-cars', standalone: true, imports: [ReactiveFormsModule, CarMediaComponent],
  template: `
    <div class="bar">
      <h2>Voitures <small>{{ cars().length }}</small></h2>
      <div class="tools">
        <input class="search" placeholder="🔍 Rechercher…" (input)="q.set($any($event.target).value)">
        <button class="btn" (click)="openForm()">+ Ajouter</button>
      </div>
    </div>

    @if (!loaded()) { <div class="sk"></div><div class="sk"></div> }
    @else {
      <div class="table">
        @for (c of filtered(); track c.id; let i = $index) {
          <div class="row" [style.--i]="i">
            <div class="thumb">@if (c.imageUrL) { <img [src]="c.imageUrL" alt=""> } @else { {{ c.marque[0] }} }</div>
            <div class="grow"><b>{{ c.marque }} {{ c.modele }}</b><small>{{ c.typeBoite }} · {{ c.annee }} · {{ c.couleur }}</small></div>
            <b>{{ c.prixJournalier }}€</b>
            <button type="button" [class]="'st pillbtn ' + (c.disponible ? 'VERIFIED' : 'REJECTED')" (click)="toggle(c)">{{ c.disponible ? 'Disponible' : 'Indisponible' }}</button>
            <button type="button" class="soft" (click)="photos.set(c)">📷 Photos</button>
            <button type="button" class="soft" (click)="openForm(c)" title="Modifier">✏️</button>
            <button type="button" class="soft red" (click)="askDelete.set(c)" title="Supprimer">🗑️</button>
          </div>
        } @empty { <p class="empty">Aucune voiture. Cliquez sur « Ajouter ».</p> }
      </div>
    }

    @if (photos(); as pc) { <app-car-media [car]="pc" (closed)="photos.set(null)" /> }

    @if (showForm()) {
      <div class="drawer-overlay center" (click)="showForm.set(false)">
        <form class="modal" [formGroup]="form" (ngSubmit)="save()" (click)="$event.stopPropagation()">
          <h3>{{ editing() ? 'Modifier la voiture' : 'Ajouter une voiture' }}</h3>
          <div class="two"><input formControlName="marque" placeholder="Marque"><input formControlName="modele" placeholder="Modèle"></div>
          <div class="two">
            <select formControlName="typeBoite"><option value="automatique">Automatique</option><option value="manuelle">Manuelle</option></select>
            <input formControlName="couleur" placeholder="Couleur">
          </div>
          <div class="two"><input type="number" formControlName="annee" placeholder="Année"><input type="number" formControlName="prixJournalier" placeholder="Prix par jour (€)"></div>
          <label class="chk"><input type="checkbox" formControlName="disponible"> Disponible à la location</label>
          @if (error()) { <p class="err">{{ error() }}</p> }
          <div class="acts">
            <button class="btn" [disabled]="form.invalid || saving()">{{ saving() ? 'Enregistrement…' : 'Enregistrer' }}</button>
            <button type="button" class="soft" (click)="showForm.set(false)">Annuler</button>
          </div>
          @if (!editing()) { <small class="tip">💡 Après l’ajout, utilisez 📷 Photos pour ajouter les images.</small> }
        </form>
      </div>
    }

    @if (askDelete(); as dc) {
      <div class="drawer-overlay center" (click)="askDelete.set(null)">
        <div class="modal small" (click)="$event.stopPropagation()">
          <div class="big">🗑️</div><h3>Supprimer {{ dc.marque }} {{ dc.modele }} ?</h3>
          <p>La voiture disparaît du catalogue. Les anciennes réservations restent conservées.</p>
          <div class="acts"><button class="btn danger" (click)="confirmDelete()">Oui, supprimer</button><button class="soft" (click)="askDelete.set(null)">Non</button></div>
        </div>
      </div>
    }`,
  styles: [`
    .bar h2 small { margin-left:8px; color:var(--muted); font-weight:500; } .tools { display:flex; gap:10px; flex-wrap:wrap; }
    .search { padding:12px 18px; border:2px solid var(--line); border-radius:99px; font:inherit; min-width:220px; } .search:focus { border-color:var(--primary); outline:0; }
    .sk { height:76px; margin-bottom:12px; border-radius:16px; background:linear-gradient(90deg,#eceef6 25%,#f6f7fb 50%,#eceef6 75%); background-size:200% 100%; animation:sh 1.4s infinite; } @keyframes sh { to { background-position:-200% 0; } }
    .thumb { flex:none; width:84px; height:56px; border-radius:10px; overflow:hidden; display:grid; place-items:center; font:800 1.4rem 'Inter'; color:#fff; background:linear-gradient(135deg,var(--primary),var(--primary-2)); }
    .thumb img { width:100%; height:100%; object-fit:cover; }
    .pillbtn { border:0; cursor:pointer; transition:transform .25s var(--ease); } .pillbtn:hover { transform:scale(1.06); } .red:hover { background:#fee2e2; }
    .center { display:grid; place-items:center; padding:20px; }
    .modal { width:min(540px,100%); display:grid; gap:12px; padding:28px; background:#fff; border-radius:22px; animation:fadeUp .4s var(--ease) backwards; } .modal.small { text-align:center; } .big { font-size:2.6rem; }
    .two { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
    .modal input:not([type=checkbox]), .modal select { width:100%; padding:13px; border:2px solid var(--line); border-radius:12px; font:inherit; } .modal input:focus, .modal select:focus { border-color:var(--primary); outline:0; }
    .chk { display:flex; gap:8px; align-items:center; } .acts { display:flex; gap:10px; justify-content:center; } .err { color:var(--danger); margin:0; } .tip { color:var(--muted); }
    .danger { background:#ef4444; } .modal.small p { color:var(--muted); margin:0; }
    @media (max-width:700px) { .row { flex-wrap:wrap; } .two { grid-template-columns:1fr; } }
  `]
})
export class AdminCarsComponent implements OnInit {
  private svc = inject(CarService);
  cars = this.svc.cars;
  loaded = this.svc.loaded;
  q = signal('');
  photos = signal<Car | null>(null);
  showForm = signal(false);
  editing = signal<Car | null>(null);
  askDelete = signal<Car | null>(null);
  saving = signal(false);
  error = signal('');

  filtered = computed(() => this.cars().filter(c => `${c.marque} ${c.modele}`.toLowerCase().includes(this.q().toLowerCase())));
  form = inject(FormBuilder).nonNullable.group({
    marque: ['', Validators.required], modele: ['', Validators.required], typeBoite: 'automatique', couleur: '',
    annee: [2024, Validators.min(1990)], prixJournalier: [50, Validators.min(1)], disponible: true
  });

  ngOnInit() { this.svc.getAllCars(); }

  openForm(c?: Car) {
    this.editing.set(c ?? null); this.error.set('');
    this.form.reset(c ? { marque: c.marque, modele: c.modele, typeBoite: c.typeBoite, couleur: c.couleur, annee: c.annee, prixJournalier: c.prixJournalier, disponible: c.disponible }
      : { marque: '', modele: '', typeBoite: 'automatique', couleur: '', annee: 2024, prixJournalier: 50, disponible: true });
    this.showForm.set(true);
  }

  save() {
    this.saving.set(true); this.error.set('');
    const id = this.editing()?.id, body = { ...(this.editing() ?? {}), ...this.form.getRawValue() };
    (id ? this.svc.update(String(id), body) : this.svc.create(body)).subscribe({
      next: () => { this.saving.set(false); this.showForm.set(false); },
      error: e => { this.saving.set(false); this.error.set(apiError(e, 'Enregistrement impossible')); }
    });
  }

  toggle(c: Car) { this.svc.update(String(c.id!), { ...c, disponible: !c.disponible }).subscribe(); }
  confirmDelete() { const c = this.askDelete(); if (c) this.svc.remove(String(c.id!)).subscribe(() => this.askDelete.set(null)); }
}