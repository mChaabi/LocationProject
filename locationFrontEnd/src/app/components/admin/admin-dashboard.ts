import { Component, OnInit, computed, effect, inject, output, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Debt, DocAlert, Due, Msg, Ops, Rental, Summary } from '../../models/admin';
import { AgencyService } from '../../services/agency-service';
import { AuthService } from '../../services/auth-service';
import { CarService } from '../../services/car-service';
import { READY_TABS } from '../../shared/admin-tabs';
import { CineDirective, CountDirective, TiltDirective } from '../../shared/cinematic';
import { ago, fmtDate, iso, money, num, pct } from '../../shared/format';
import { can } from '../../shared/perm';
import { whatsappLink } from '../../shared/whatsapp';
import { ExtendDialogComponent } from './extend-dialog';
import { Bars3dComponent } from '../../shared/bars3d';

type Period = 'month' | 'quarter' | 'year';
const COLORS = [
  '#6366f1',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#06b6d4',
  '#a855f7',
  '#ec4899',
  '#64748b',
  '#84cc16',
  '#f97316',
];

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [
    RouterLink,
    TiltDirective,
    CineDirective,
    CountDirective,
    ExtendDialogComponent,
    Bars3dComponent,
  ],
  template: ` <section class="dash">
      <header class="top" appCine="up">
        <div>
          <h2>Bonjour {{ user()?.prenom }} 👋</h2>
          <p>{{ today }}</p>
        </div>
        <div class="tools">
          <div class="seg" [style.--idx]="periods.indexOf(period())">
            <i></i>@for (p of periods; track p) {
            <button type="button" [class.on]="period() === p" (click)="period.set(p)">
              {{ labels[p] }}
            </button>
            }
          </div>
          <button type="button" class="refresh" (click)="reload()" aria-label="Actualiser">
            ↻
          </button>
        </div>
      </header>

      <div class="quick" appCine="up" [cineDelay]="100">
        <a routerLink="/reservation" class="qa"><span>📅</span>Nouvelle réservation</a>
        @if (canCars()) {
        <button type="button" class="qa" (click)="go.emit('cars')">
          <span>🚗</span>Ajouter une voiture</button
        ><button type="button" class="qa" (click)="go.emit('fiches')">
          <span>📋</span>Fiches voitures
        </button>
        } @if (ready('depenses') && canMaint()) {
        <button type="button" class="qa" (click)="go.emit('depenses')">
          <span>🔧</span>Saisir une dépense
        </button>
        } @if (ready('impayes') && canPay()) {
        <button type="button" class="qa" (click)="go.emit('impayes')">
          <span>💳</span>Encaisser
        </button>
        }
      </div>

      @if (canFin()) {
      <div class="kpis">
        @if (summary(); as s) { @for (k of kpis(); track k.label; let i = $index) {
        <article class="kpi" [appTilt]="7" [attr.data-tone]="k.tone" [style.--i]="i">
          <span class="ki">{{ k.icon }}</span
          ><small>{{ k.label }}</small> <b [appCount]="k.value" [countFmt]="k.fmt">0</b
          ><em>{{ k.sub }}</em>
        </article>
        } } @else { @for (n of [1, 2, 3, 4, 5, 6]; track n) {
        <div class="skeleton" style="height:140px"></div>
        } }
      </div>

      <div class="grid2">
        <article class="card" appCine="up">
          <header>
            <h3>Encaissé vs dépenses</h3>
            <div class="lg"><span class="in">Encaissé</span><span class="out">Dépenses</span></div>
          </header>
          @if (summary(); as s) {
          <div class="chart">
            @for (m of s.months; track m.month; let i = $index) {
            <div class="col" [style.--i]="i">
              <div class="bars">
                <span
                  class="b in"
                  [style.height.%]="h(m.collected)"
                  [attr.data-v]="money(m.collected)"
                ></span
                ><span
                  class="b out"
                  [style.height.%]="h(m.expenses)"
                  [attr.data-v]="money(m.expenses)"
                ></span>
              </div>
              <small>{{ monthLabel(m.month) }}</small>
            </div>
            }
          </div>
          } @else {
          <div class="skeleton" style="height:220px"></div>
          }
        </article>

        <article class="card" appCine="up" [cineDelay]="100">
          <header><h3>Répartition des dépenses</h3></header>
          @if (summary(); as s) { @if (cats().length) {
          <div class="donut-wrap">
            <div class="donut" [style.background]="donut()">
              <span
                ><b>{{ money(s.expenses) }}</b
                ><small>au total</small></span
              >
            </div>
            <ul class="leg">
              @for (c of cats(); track c.name; let i = $index) {
              <li>
                <i [style.background]="c.color"></i>{{ c.name }}<b>{{ money(c.v) }}</b>
              </li>
              }
            </ul>
          </div>
          } @else {
          <p class="muted">Aucune dépense sur cette période.</p>
          } }
        </article>
      </div>
      }

      <div class="grid2 wide">
        @if (canRes()) {
        <article class="card" appCine="up">
          <header>
            <h3>Retours et locations en cours</h3>
            @if (ops(); as o) { <em class="cnt">{{ o.returns.length }}</em> }
          </header>
          @if (ops(); as o) { @for (r of o.returns; track r.id; let i = $index) {
          <div class="rental" [attr.data-s]="r.state" [style.--i]="i">
            <div class="rt">
              <b>{{ r.car }}</b
              ><small>{{ r.client }} · retour {{ fd(r.dateFin) }}</small>
            </div>
            <span class="pill">{{ label(r) }}</span>
            <div class="ra">
              <button type="button" (click)="extend.set(r)">⏱️ Prolonger</button>
              <button type="button" (click)="returned(r)">✓ Restitué</button>
              @if (wa(r); as w) { <a [href]="w" target="_blank" rel="noopener" class="w">💬</a> }
            </div>
          </div>
          } @empty {
          <p class="muted">Aucune location en cours 🎉</p>
          } @if (o.departures.length) {
          <h4>Départs (48 h)</h4>
          @for (r of o.departures; track r.id) {
          <div class="dep">
            <span>🚗 {{ r.car }}</span
            ><small
              >{{ r.client }} ·
              {{ r.state === 'DEPARTURE_TODAY' ? 'aujourd’hui' : fd(r.dateDebut) }}</small
            >
          </div>
          } } } @else {
          <div class="skeleton" style="height:160px"></div>
          }
        </article>
        }

        <article class="card" appCine="up" [cineDelay]="100">
          <header>
            <h3>Alertes</h3>
            @if (alertList().length) { <em class="cnt red">{{ alertList().length }}</em> }
          </header>
          @if (alertList().length) { @for (a of alertList(); track $index; let i = $index) {
          <div class="al" [attr.data-l]="a.level" [style.--i]="i">
            <span>{{ a.icon }}</span>
            <div>
              <b>{{ a.title }}</b
              ><small>{{ a.sub }}</small>
            </div>
          </div>
          } } @else if (alertsLoaded()) {
          <p class="ok">✅ Assurances, visites techniques et entretiens à jour.</p>
          } @else {
          <div class="skeleton" style="height:100px"></div>
          }
        </article>
      </div>

      <div class="grid3">
        @if (canPay()) {
        <article class="card" appCine="up">
          <header>
            <h3>Impayés</h3>
            @if (unpaid(); as u) { <em class="cnt amber">{{ u.length }}</em> }
          </header>
          @if (unpaid(); as u) { @for (d of u.slice(0, 5); track d.reservationId) {
          <div class="debt">
            <div>
              <b>{{ d.client }}</b
              ><small
                >{{ d.car }} ·
                {{ d.late ? d.lateDays + ' j de retard' : 'échéance ' + fd(d.dueDate) }}</small
              >
            </div>
            <strong>{{ money(d.remaining) }}</strong
            >@if (wad(d); as w) { <a [href]="w" target="_blank" rel="noopener" class="w">💬</a> }
          </div>
          } @empty {
          <p class="ok">✅ Aucun impayé.</p>
          } @if (u.length > 5 && ready('impayes')) {
          <button type="button" class="more" (click)="go.emit('impayes')">
            Voir les {{ u.length }} →
          </button>
          } } @else {
          <div class="skeleton" style="height:120px"></div>
          }
        </article>
        } @if (canMsg()) {
        <article class="card" appCine="up" [cineDelay]="100">
          <header>
            <h3>Messages</h3>
            @if (unreadMsgs() > 0) { <em class="cnt">{{ unreadMsgs() }}</em> }
          </header>
          @if (messages(); as m) { @for (x of m.slice(0, 5); track x.id) {
          <div class="msg" [class.new]="x.statut === 'NEW'">
            <div>
              <b>{{ x.nomComplet }}</b
              ><small>{{ x.sujet }} · {{ ago(x.dateEnvoi) }}</small>
            </div>
            @if (waMsg(x); as w) { <a [href]="w" target="_blank" rel="noopener" class="w">💬</a> }
          </div>
          } @empty {
          <p class="muted">Aucun message.</p>
          } } @else {
          <div class="skeleton" style="height:120px"></div>
          }
        </article>
        } @if (canFin()) {
        <article class="card" appCine="up" [cineDelay]="200">
          <app-bars3d [items]="bars3()" [fmt]="money" />
          @if (summary(); as s) { @for (c of s.topCars; track c.carId; let i = $index) {
          <div class="top1" [style.--i]="i">
            <div class="tl">
              <b>{{ c.car }}</b
              ><small>{{ c.rentals }} loc.</small>
            </div>
            <div class="bar"><i [style.width.%]="top(c.billed)"></i></div>
            <strong>{{ money(c.billed) }}</strong>
          </div>
          } @empty {
          <p class="muted">Pas encore de données.</p>
          } }
        </article>
        }
      </div>
    </section>

    @if (extend(); as r) {
    <app-extend-dialog
      [rental]="r"
      (closed)="extend.set(null)"
      (done)="extend.set(null); loadOps(); loadSummary()"
    />
    }`,
  styles: [
    `
      .dash {
        display: grid;
        gap: 22px;
      }
      .top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 14px;
        flex-wrap: wrap;
      }
      h2 {
        margin: 0;
        font-size: 1.7rem;
      }
      .top p {
        margin: 2px 0 0;
        color: var(--muted);
        text-transform: capitalize;
      }
      .tools {
        display: flex;
        gap: 10px;
        align-items: center;
      }
      .seg {
        position: relative;
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        padding: 4px;
        border-radius: 99px;
        background: #e8ebf3;
      }
      .seg i {
        position: absolute;
        top: 4px;
        bottom: 4px;
        left: 4px;
        width: calc((100% - 8px) / 3);
        border-radius: 99px;
        background: #fff;
        box-shadow: var(--shadow);
        transform: translateX(calc(var(--idx, 0) * 100%));
        transition: transform 0.5s var(--ease);
      }
      .seg button {
        position: relative;
        padding: 9px 18px;
        border: 0;
        background: none;
        cursor: pointer;
        color: var(--muted);
        font: 600 0.8rem 'Inter';
        white-space: nowrap;
      }
      .seg button.on {
        color: var(--ink);
      }
      .refresh {
        width: 40px;
        height: 40px;
        border: 0;
        border-radius: 50%;
        background: #e8ebf3;
        cursor: pointer;
        font-size: 1.1rem;
        transition: transform 0.5s var(--ease);
      }
      .refresh:hover {
        transform: rotate(180deg);
      }
      .quick {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
      }
      .qa {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        padding: 11px 18px;
        border: 1.5px solid var(--line);
        border-radius: 99px;
        background: #fff;
        cursor: pointer;
        color: var(--ink);
        font: 600 0.85rem 'Inter';
        transition: transform 0.3s var(--ease), box-shadow 0.3s, border-color 0.3s;
      }
      .qa:hover {
        transform: translateY(-3px);
        border-color: #c7d2fe;
        box-shadow: 0 14px 28px rgba(79, 70, 229, 0.16);
      }
      .qa span {
        transition: transform 0.4s var(--ease);
      }
      .qa:hover span {
        transform: scale(1.3) rotate(-10deg);
      }
      .kpis {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
        gap: 16px;
      }
      .kpi {
        position: relative;
        display: grid;
        gap: 4px;
        padding: 20px;
        overflow: hidden;
        border-radius: 22px;
        color: #fff;
        background: linear-gradient(135deg, var(--a), var(--b));
        box-shadow: 0 20px 44px var(--s);
        animation: fadeUp 0.6s var(--ease) backwards;
        animation-delay: calc(var(--i) * 80ms);
      }
      .kpi::before {
        content: '';
        position: absolute;
        right: -30px;
        top: -30px;
        width: 120px;
        height: 120px;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.14);
      }
      .kpi small {
        opacity: 0.85;
        font-weight: 600;
      }
      .kpi b {
        font-size: 1.9rem;
        letter-spacing: -0.02em;
      }
      .kpi em {
        opacity: 0.8;
        font-size: 0.75rem;
        font-style: normal;
      }
      .ki {
        font-size: 1.5rem;
      }
      [data-tone='green'] {
        --a: #059669;
        --b: #10b981;
        --s: rgba(16, 185, 129, 0.35);
      }
      [data-tone='indigo'] {
        --a: #4f46e5;
        --b: #7c3aed;
        --s: rgba(99, 102, 241, 0.4);
      }
      [data-tone='red'] {
        --a: #dc2626;
        --b: #f97316;
        --s: rgba(239, 68, 68, 0.35);
      }
      [data-tone='amber'] {
        --a: #d97706;
        --b: #f59e0b;
        --s: rgba(245, 158, 11, 0.35);
      }
      [data-tone='blue'] {
        --a: #0284c7;
        --b: #06b6d4;
        --s: rgba(6, 182, 212, 0.35);
      }
      [data-tone='slate'] {
        --a: #334155;
        --b: #475569;
        --s: rgba(51, 65, 85, 0.35);
      }
      .grid2 {
        display: grid;
        grid-template-columns: 1.6fr 1fr;
        gap: 18px;
      }
      .grid2.wide {
        grid-template-columns: 1.3fr 1fr;
      }
      .grid3 {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 18px;
      }
      .card {
        padding: 22px;
        background: var(--card);
        border: 1px solid var(--line);
        border-radius: 24px;
        box-shadow: var(--shadow);
        transition: box-shadow 0.4s, transform 0.4s var(--ease);
      }
      @media (hover: hover) {
        .card:hover {
          transform: translateY(-4px);
          box-shadow: 0 24px 54px rgba(79, 70, 229, 0.13);
        }
      }
      .card header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 14px;
      }
      h3 {
        margin: 0;
        font-size: 1.05rem;
      }
      h4 {
        margin: 16px 0 8px;
        font-size: 0.85rem;
        color: var(--muted);
      }
      .muted {
        color: var(--muted);
      }
      .ok {
        margin: 0;
        color: #047857;
        font-weight: 600;
      }
      .cnt {
        padding: 3px 10px;
        border-radius: 99px;
        background: #eef2ff;
        color: #3730a3;
        font: 700 0.72rem 'Inter';
        font-style: normal;
      }
      .cnt.red {
        background: #fee2e2;
        color: #b91c1c;
      }
      .cnt.amber {
        background: #fef3c7;
        color: #b45309;
      }
      .lg {
        display: flex;
        gap: 14px;
        font-size: 0.72rem;
        color: var(--muted);
      }
      .lg span::before {
        content: '';
        display: inline-block;
        width: 10px;
        height: 10px;
        margin-right: 6px;
        border-radius: 3px;
        background: #6366f1;
      }
      .lg .out::before {
        background: #f59e0b;
      }
      .chart {
        display: flex;
        align-items: flex-end;
        gap: 10px;
        height: 240px;
        padding-top: 20px;
      }
      .col {
        flex: 1;
        min-width: 0;
        display: grid;
        gap: 8px;
        justify-items: center;
        height: 100%;
        align-content: end;
      }
      .col small {
        color: var(--muted);
        font-size: 0.68rem;
        text-transform: capitalize;
      }
      .bars {
        width: 100%;
        flex: 1;
        display: flex;
        align-items: flex-end;
        justify-content: center;
        gap: 4px;
        min-height: 0;
        height: 200px;
      }
      .b {
        position: relative;
        width: 42%;
        max-width: 26px;
        min-height: 3px;
        border-radius: 8px 8px 3px 3px;
        transform-origin: bottom;
        animation: grow 0.9s var(--ease-cine) backwards;
        animation-delay: calc(var(--i) * 90ms);
        transition: filter 0.3s, transform 0.3s var(--ease);
      }
      .b.in {
        background: linear-gradient(#818cf8, #4f46e5);
      }
      .b.out {
        background: linear-gradient(#fbbf24, #d97706);
      }
      .b:hover {
        filter: brightness(1.15);
        transform: scaleY(1.04);
      }
      .b::after {
        content: attr(data-v);
        position: absolute;
        bottom: calc(100% + 6px);
        left: 50%;
        transform: translateX(-50%) translateY(4px);
        padding: 3px 8px;
        border-radius: 8px;
        background: #0b1220;
        color: #fff;
        font: 600 0.65rem 'Inter';
        white-space: nowrap;
        opacity: 0;
        pointer-events: none;
        transition: all 0.25s;
      }
      .b:hover::after {
        opacity: 1;
        transform: translateX(-50%);
      }
      @keyframes grow {
        from {
          transform: scaleY(0);
        }
      }
      .donut-wrap {
        display: grid;
        gap: 16px;
        justify-items: center;
      }
      .donut {
        width: 170px;
        height: 170px;
        display: grid;
        place-items: center;
        border-radius: 50%;
        animation: spinIn 1.2s var(--ease-cine) backwards;
      }
      .donut span {
        width: 110px;
        height: 110px;
        display: grid;
        place-content: center;
        text-align: center;
        border-radius: 50%;
        background: #fff;
      }
      .donut small {
        color: var(--muted);
        font-size: 0.68rem;
      }
      @keyframes spinIn {
        from {
          transform: rotate(-120deg) scale(0.7);
          opacity: 0;
        }
      }
      .leg {
        list-style: none;
        margin: 0;
        padding: 0;
        width: 100%;
        display: grid;
        gap: 6px;
      }
      .leg li {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 0.8rem;
      }
      .leg li b {
        margin-left: auto;
      }
      .leg i {
        width: 10px;
        height: 10px;
        border-radius: 3px;
      }
      .rental {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 8px 12px;
        align-items: center;
        padding: 12px;
        margin-bottom: 8px;
        border-radius: 16px;
        background: #f8fafc;
        animation: fadeUp 0.4s var(--ease) backwards;
        animation-delay: calc(var(--i) * 60ms);
        transition: transform 0.3s var(--ease), box-shadow 0.3s;
      }
      .rental:hover {
        transform: translateX(5px);
        box-shadow: 0 10px 24px rgba(15, 23, 42, 0.08);
      }
      .rt b {
        display: block;
      }
      .rt small {
        color: var(--muted);
      }
      .pill {
        padding: 4px 12px;
        border-radius: 99px;
        font: 700 0.7rem 'Inter';
        background: #dbeafe;
        color: #1d4ed8;
        white-space: nowrap;
      }
      [data-s='LATE'] {
        background: #fef2f2;
      }
      [data-s='LATE'] .pill {
        background: #fee2e2;
        color: #b91c1c;
        animation: blink 1.6s infinite;
      }
      [data-s='TODAY'] {
        background: #fffbeb;
      }
      [data-s='TODAY'] .pill {
        background: #fef3c7;
        color: #b45309;
      }
      @keyframes blink {
        50% {
          opacity: 0.55;
        }
      }
      .ra {
        grid-column: 1 / -1;
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .ra button,
      .w {
        padding: 7px 12px;
        border: 1.5px solid var(--line);
        border-radius: 10px;
        background: #fff;
        cursor: pointer;
        color: var(--ink);
        font: 600 0.75rem 'Inter';
        text-decoration: none;
        transition: transform 0.25s var(--ease), border-color 0.25s, background 0.25s;
      }
      .ra button:hover,
      .w:hover {
        transform: translateY(-2px);
        border-color: #c7d2fe;
        background: #eef2ff;
      }
      .w {
        color: #fff;
        border: 0;
        background: linear-gradient(135deg, #25d366, #128c7e);
      }
      .dep {
        display: flex;
        justify-content: space-between;
        gap: 10px;
        padding: 8px 12px;
        border-radius: 12px;
        font-size: 0.82rem;
      }
      .dep small {
        color: var(--muted);
      }
      .al {
        display: flex;
        gap: 12px;
        align-items: center;
        padding: 10px 12px;
        margin-bottom: 8px;
        border-radius: 14px;
        background: #fffbeb;
        animation: fadeUp 0.4s var(--ease) backwards;
        animation-delay: calc(var(--i) * 50ms);
      }
      .al[data-l='LATE'] {
        background: #fef2f2;
      }
      .al span {
        font-size: 1.3rem;
      }
      .al small {
        display: block;
        color: var(--muted);
      }
      .debt,
      .msg {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px 6px;
        border-bottom: 1px solid #f1f5f9;
      }
      .debt > div,
      .msg > div {
        flex: 1;
        min-width: 0;
      }
      small {
        color: var(--muted);
        display: block;
      }
      .debt strong {
        color: #b91c1c;
      }
      .msg.new b::before {
        content: '● ';
        color: var(--primary);
        font-size: 0.7rem;
      }
      .more {
        margin-top: 10px;
        border: 0;
        background: none;
        cursor: pointer;
        color: var(--primary);
        font: 600 0.82rem 'Inter';
      }
      .top1 {
        display: grid;
        grid-template-columns: 100px 1fr auto;
        align-items: center;
        gap: 10px;
        padding: 7px 0;
      }
      .tl b {
        display: block;
        font-size: 0.82rem;
      }
      .bar {
        height: 9px;
        border-radius: 99px;
        background: #eef2ff;
        overflow: hidden;
      }
      .bar i {
        display: block;
        height: 100%;
        border-radius: 99px;
        background: linear-gradient(90deg, #6366f1, #a855f7);
        animation: fillx 1s var(--ease-cine) backwards;
        animation-delay: calc(var(--i) * 100ms);
        transform-origin: left;
      }
      @keyframes fillx {
        from {
          transform: scaleX(0);
        }
      }
      @media (max-width: 1100px) {
        .grid2,
        .grid2.wide {
          grid-template-columns: minmax(0, 1fr);
        }
      }
      @media (max-width: 640px) {
        .seg button {
          padding: 8px 10px;
        }
        .top1 {
          grid-template-columns: 80px 1fr auto;
        }
      }
      .kpi small,
      .kpi em,
      .kpi .ki {
        color: rgba(255, 255, 255, 0.92) !important;
        opacity: 1;
      }
    `,
  ],
})
export class AdminDashboardComponent implements OnInit {
  go = output<string>();
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private cars = inject(CarService);
  private agency = inject(AgencyService);
  private api = environment.apiUrl;

  money = money;
  ago = ago;
  fd = fmtDate;
  user = this.auth.currentUser;
  today = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  periods: Period[] = ['month', 'quarter', 'year'];
  labels: Record<Period, string> = { month: 'Ce mois', quarter: '3 mois', year: 'Année' };
  period = signal<Period>('month');

  canFin = computed(() => can(this.user(), 'VIEW_FINANCES'));
  canRes = computed(() => can(this.user(), 'MANAGE_RESERVATIONS'));
  canPay = computed(() => can(this.user(), 'MANAGE_PAYMENTS'));
  canMsg = computed(() => can(this.user(), 'MANAGE_MESSAGES'));
  canCars = computed(() => can(this.user(), 'MANAGE_CARS'));
  canMaint = computed(() => can(this.user(), 'MANAGE_MAINTENANCE'));
  ready = (k: string) => READY_TABS.has(k);

  summary = signal<Summary | null>(null);
  ops = signal<Ops | null>(null);
  unpaid = signal<Debt[] | null>(null);
  messages = signal<Msg[] | null>(null);
  docAlerts = signal<DocAlert[]>([]);
  dues = signal<Due[]>([]);
  alertsLoaded = signal(false);
  extend = signal<Rental | null>(null);

  constructor() {
    effect(() => {
      this.period();
      this.loadSummary();
    });
  }
  ngOnInit() {
    this.agency.load();
    if (!this.cars.cars().length) this.cars.getAllCars();
    this.reload(false);
  }
  reload(withSummary = true) {
    if (withSummary) this.loadSummary();
    this.loadOps();
    this.loadAlerts();
    this.loadUnpaid();
    this.loadMessages();
  }

  private range() {
    const n = new Date(),
      y = n.getFullYear(),
      m = n.getMonth();
    return {
      from: iso(
        this.period() === 'month'
          ? new Date(y, m, 1)
          : this.period() === 'quarter'
          ? new Date(y, m - 2, 1)
          : new Date(y, 0, 1)
      ),
      to: iso(n),
    };
  }

  bars3 = computed(() =>
    (this.summary()?.topCars ?? []).map((c, i) => ({
      k: c.carId,
      label: c.car,
      icon: '🚗',
      v: c.billed,
      color: COLORS[i % COLORS.length],
    }))
  );
  loadSummary() {
    if (!this.canFin()) return;
    this.summary.set(null);
    this.http
      .get<Summary>(`${this.api}/finance/summary`, { params: this.range() })
      .subscribe({ next: (s) => this.summary.set(s), error: () => {} });
  }
  loadOps() {
    if (this.canRes())
      this.http
        .get<Ops>(`${this.api}/rentals/ops`)
        .subscribe({
          next: (o) => this.ops.set(o),
          error: () => this.ops.set({ returns: [], departures: [] }),
        });
  }
  loadUnpaid() {
    if (this.canPay())
      this.http
        .get<Debt[]>(`${this.api}/payments/unpaid`)
        .subscribe({ next: (l) => this.unpaid.set(l), error: () => this.unpaid.set([]) });
  }
  loadMessages() {
    if (this.canMsg())
      this.http
        .get<Msg[]>(`${this.api}/contacts`)
        .subscribe({ next: (l) => this.messages.set(l), error: () => this.messages.set([]) });
  }
  loadAlerts() {
    let pending = 0;
    const done = () => {
      if (--pending <= 0) this.alertsLoaded.set(true);
    };
    if (this.canCars()) {
      pending++;
      this.http.get<DocAlert[]>(`${this.api}/car-papers/alerts`).subscribe({
        next: (l) => {
          this.docAlerts.set(l);
          done();
        },
        error: done,
      });
    }
    if (this.canMaint()) {
      pending++;
      this.http.get<Due[]>(`${this.api}/expenses/due`).subscribe({
        next: (l) => {
          this.dues.set(l);
          done();
        },
        error: done,
      });
    }
    if (!pending) this.alertsLoaded.set(true);
  }

  kpis = computed(() => {
    const s = this.summary();
    if (!s) return [];
    return [
      {
        icon: '💰',
        label: 'Encaissé',
        value: s.collected,
        fmt: money,
        tone: 'green',
        sub: `Facturé ${money(s.billed)}`,
      },
      {
        icon: '🧾',
        label: 'Dépenses',
        value: s.expenses,
        fmt: money,
        tone: 'red',
        sub: 'Entretien et frais',
      },
      {
        icon: '📈',
        label: 'Bénéfice net',
        value: s.net,
        fmt: money,
        tone: s.net >= 0 ? 'indigo' : 'red',
        sub: 'Encaissé − dépenses',
      },
      {
        icon: '⏳',
        label: 'Reste à encaisser',
        value: s.outstanding,
        fmt: money,
        tone: 'amber',
        sub: 'Sur les locations de la période',
      },
      {
        icon: '🚗',
        label: 'Taux d’occupation',
        value: s.occupancyRate,
        fmt: pct,
        tone: 'blue',
        sub: `${this.cars.cars().length} voiture(s)`,
      },
      {
        icon: '🔑',
        label: 'En location',
        value: this.ops()?.returns.length ?? 0,
        fmt: num,
        tone: 'slate',
        sub: `${this.ops()?.departures.length ?? 0} départ(s) proche(s)`,
      },
    ];
  });

  private max = computed(() =>
    Math.max(1, ...(this.summary()?.months.flatMap((m) => [m.collected, m.expenses]) ?? [1]))
  );
  h = (v: number) => Math.max(2, Math.round((100 * v) / this.max()));
  monthLabel(m: string) {
    return new Date(m + '-01T00:00').toLocaleDateString('fr-FR', { month: 'short' });
  }
  top(v: number) {
    const t = this.summary()?.topCars[0]?.billed || 1;
    return Math.max(4, Math.round((100 * v) / t));
  }

  cats = computed(() =>
    Object.entries(this.summary()?.expenseByCategory ?? {})
      .sort((a, b) => b[1] - a[1])
      .map(([name, v], i) => ({
        name: name.replace('_', ' ').toLowerCase(),
        v,
        color: COLORS[i % COLORS.length],
      }))
  );
  donut = computed(() => {
    const c = this.cats(),
      t = c.reduce((a, x) => a + x.v, 0) || 1;
    let acc = 0;
    return (
      'conic-gradient(' +
      c
        .map((x) => {
          const from = acc;
          acc += (100 * x.v) / t;
          return `${x.color} ${from}% ${acc}%`;
        })
        .join(',') +
      ')'
    );
  });

  alertList = computed(() =>
    [
      ...this.docAlerts().map((a) => ({
        level: a.daysLeft < 0 ? 'LATE' : 'SOON',
        icon: a.kind === 'ASSURANCE' ? '🛡️' : '🔧',
        title: `${a.kind === 'ASSURANCE' ? 'Assurance' : 'Visite technique'} · ${a.car}`,
        sub:
          a.daysLeft < 0
            ? `Expirée depuis ${-a.daysLeft} j`
            : `Expire dans ${a.daysLeft} j (${fmtDate(a.date)})`,
      })),
      ...this.dues().map((d) => ({
        level: d.level,
        icon: '🛠️',
        title: `${d.category.replace('_', ' ').toLowerCase()} · ${d.car}`,
        sub: d.reason,
      })),
    ].sort((a, b) => +(b.level === 'LATE') - +(a.level === 'LATE'))
  );

  unreadMsgs = computed(() => (this.messages() ?? []).filter((m) => m.statut === 'NEW').length);
  label(r: Rental) {
    return r.state === 'LATE'
      ? `En retard · ${-r.daysLeft} j`
      : r.state === 'TODAY'
      ? 'Retour aujourd’hui'
      : `En cours · J-${r.daysLeft}`;
  }
  private cc() {
    return this.agency.agency()?.countryCode ?? '';
  }
  wa(r: Rental) {
    return r.phone
      ? whatsappLink(
          r.phone,
          this.cc(),
          `Bonjour ${r.client}, rappel : le retour de ${r.car} est prévu le ${r.dateFin}. Merci !`
        )
      : null;
  }
  wad(d: Debt) {
    return d.phone
      ? whatsappLink(
          d.phone,
          this.cc(),
          `Bonjour ${d.client}, il reste ${money(d.remaining)} à régler pour votre location (${
            d.car
          }). Merci !`
        )
      : null;
  }
  waMsg(m: Msg) {
    return m.telephone
      ? whatsappLink(
          m.telephone,
          this.cc(),
          `Bonjour ${m.nomComplet}, merci pour votre message « ${m.sujet} ». `
        )
      : null;
  }
  returned(r: Rental) {
    this.http
      .post(`${this.api}/rentals/${r.id}/return`, null)
      .subscribe({ next: () => this.loadOps(), error: () => {} });
  }
}
