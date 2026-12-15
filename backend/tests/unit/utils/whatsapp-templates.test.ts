import { rxPdfTemplate, visitTemplate, whatsappTemplateLanguage } from '../../../src/utils/whatsapp-templates';

describe('patient WhatsApp templates', () => {
  it('names only the clinic in visit_starting, because that template has one value', () => {
    expect(visitTemplate('visit_starting', 'en', 'City Clinic', 'now')).toEqual({
      templateName: 'visit_starting',
      language: 'en',
      bodyValues: ['City Clinic'],
    });
  });

  it.each(['visit_booked', 'visit_reminder', 'visit_checkin'] as const)(
    'names the clinic and the time in %s',
    (name) => {
      expect(visitTemplate(name, 'hi', 'City Clinic', 'Tue 10:00')).toEqual({
        templateName: name,
        language: 'hi',
        bodyValues: ['City Clinic', 'Tue 10:00'],
      });
    }
  );

  it('uses the name each prescription template was approved under', () => {
    expect(rxPdfTemplate('en', 'City Clinic')).toEqual({
      templateName: 'rx_ready_pdf',
      language: 'en',
      bodyValues: ['City Clinic'],
    });
    expect(rxPdfTemplate('hi', 'City Clinic').templateName).toBe('rx_ready_pdf_hindi');
    expect(rxPdfTemplate('pa', 'City Clinic').templateName).toBe('rx_ready_pdf');
  });

  it('sends English to a Punjabi patient until a Punjabi template exists', () => {
    expect(whatsappTemplateLanguage('pa')).toBe('en');
    expect(whatsappTemplateLanguage('hi')).toBe('hi');
    expect(whatsappTemplateLanguage('en')).toBe('en');
  });
});
