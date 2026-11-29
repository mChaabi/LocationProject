import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VehicleState } from './vehicle-state';

describe('VehicleState', () => {
  let component: VehicleState;
  let fixture: ComponentFixture<VehicleState>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VehicleState]
    })
    .compileComponents();

    fixture = TestBed.createComponent(VehicleState);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
