import {
  medicineNameWithForm,
  projectMedicineForDisplay,
} from '../../../src/utils/medicine-display';
import type { PrescriptionMedicine } from '../../../src/types/prescription';

function med(overrides: Partial<PrescriptionMedicine> = {}): PrescriptionMedicine {
  return {
    id: 'm1',
    prescription_id: 'rx1',
    medicine_name: 'Pantoprazole',
    dosage: '40 mg',
    route: 'Oral',
    frequency: null,
    duration: '30 days',
    instructions: null,
    sort_order: 0,
    created_at: '2026-08-31T00:00:00.000Z',
    drug_master_id: null,
    frequency_code: 'BID',
    duration_value: 30,
    duration_unit: 'days',
    route_code: 'oral',
    dose_qty: 1,
    dose_unit: 'tab',
    form: 'tablet',
    food_timing: 'after_food',
    ...overrides,
  };
}

describe('projectMedicineForDisplay', () => {
  it('puts the form in front of the medicine name', () => {
    expect(projectMedicineForDisplay(med()).name).toBe('Tab Pantoprazole');
  });

  it('prints one dose when the saved strength is itself a dose', () => {
    const shown = (o: Partial<PrescriptionMedicine>) => projectMedicineForDisplay(med(o)).dosage;
    expect(shown({ dosage: '1tab', dose_qty: 0.5 })).toBe('½ tab');
    expect(shown({ dosage: '1tab', dose_qty: null })).toBe('1tab');
    expect(shown({ dosage: '40 mg', dose_qty: 1.5 })).toBe('1½ tabs (40 mg)');
    expect(shown({ dosage: '', dose_qty: 0.5, dose_unit: 'ml' })).toBe('0.5 ml');
  });

  it('prints the dose inside the schedule', () => {
    const shown = (o: Partial<PrescriptionMedicine>) =>
      projectMedicineForDisplay(med({ frequency: '1-0-1', ...o })).frequency;
    expect(shown({ dose_qty: 0.5 })).toBe('½-0-½');
    expect(shown({ dose_qty: 1.5 })).toBe('1½-0-1½');
    expect(shown({ dose_qty: 5, dose_unit: 'ml' })).toBe('1-0-1');
    expect(shown({ dose_qty: 0.5, frequency: '2-0-1' })).toBe('2-0-1');
  });

  it('keeps a stored 1-0-1 schedule instead of the BID prose label', () => {
    expect(projectMedicineForDisplay(med({ frequency: '1-0-1' })).frequency).toBe('1-0-1');
  });

  it('uses the structured label when frequency is prose', () => {
    expect(projectMedicineForDisplay(med({ frequency: 'Twice daily' })).frequency).toBe(
      'Twice daily'
    );
  });
});

describe('medicineNameWithForm', () => {
  it.each([
    ['Telmisartan', 'tablet', 'Tab Telmisartan'],
    ['Omeprazole', 'capsule', 'Cap Omeprazole'],
    ['Ceftriaxone', 'injection', 'Inj Ceftriaxone'],
    ['Lactulose', 'syrup', 'Syp Lactulose'],
    ['Mupirocin', 'ointment', 'Oint Mupirocin'],
    ['Ciprofloxacin (eye)', 'drops', 'Drops Ciprofloxacin (eye)'],
    ['Calamine', 'lotion', 'Lotion Calamine'],
    ['Telmisartan', 'Tab.', 'Tab Telmisartan'],
    ['Nicotine', 'lozenge', 'Lozenge Nicotine'],
    ['Capecitabine', 'tablet', 'Tab Capecitabine'],
  ])('%s + %s → %s', (name, form, expected) => {
    expect(medicineNameWithForm(name, form)).toBe(expected);
  });

  it.each([
    ['Tablet telmisartan', 'tablet'],
    ['Inj. Ceftriaxone', 'injection'],
    ['Cream Betamethasone', 'ointment'],
    ['Calamine lotion', 'lotion'],
    ['Protein Powder', 'powder'],
    ['Nicotine lozenge', 'lozenge'],
    ['Telmisartan', null],
    ['Telmisartan', '  '],
  ])('leaves "%s" as typed when the form is %s', (name, form) => {
    expect(medicineNameWithForm(name, form)).toBe(name);
  });
});
