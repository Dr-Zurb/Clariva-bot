import { classifyInboundText } from '../../../src/services/whatsapp-inbound-service';
import { nextMessageStatus } from '../../../src/services/patient-message-record-service';
import { formatPatientPhone } from '../../../src/utils/patient-phone';

describe('whatsapp program helpers', () => {
  it('classifies STOP, START, and confirm without treating other text as a command', () => {
    expect(classifyInboundText('STOP')).toBe('stop');
    expect(classifyInboundText('बंद')).toBe('stop');
    expect(classifyInboundText('start')).toBe('start');
    expect(classifyInboundText('Confirm')).toBe('confirm');
    expect(classifyInboundText('hello')).toBe('other');
  });

  it('moves a message status only forward', () => {
    expect(nextMessageStatus('accepted', 'delivered')).toBe('delivered');
    expect(nextMessageStatus('delivered', 'read')).toBe('read');
    expect(nextMessageStatus('read', 'delivered')).toBeNull();
    expect(nextMessageStatus('failed', 'delivered')).toBeNull();
    expect(nextMessageStatus('accepted', 'failed')).toBe('failed');
  });

  it('keeps a 10-digit Indian mobile as +91 and rejects a short number', () => {
    expect(formatPatientPhone('98765 43210')).toEqual({ ok: true, e164: '+919876543210' });
    expect(formatPatientPhone('12345')).toEqual({ ok: false });
  });
});
