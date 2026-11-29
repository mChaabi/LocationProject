import { ComponentFixture, TestBed } from '@angular/core/testing';

import { InspectionEditor } from './inspection-editor';

describe('InspectionEditor', () => {
  let component: InspectionEditor;
  let fixture: ComponentFixture<InspectionEditor>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InspectionEditor]
    })
    .compileComponents();

    fixture = TestBed.createComponent(InspectionEditor);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
