import * as React from 'react';
import {
  Header,
  bannerBandBoxStyle,
} from '../../../src/templates/prescription-pdf/Header';
import type {
  PrescriptionPdfHeaderData,
  PrescriptionPdfLayout,
} from '../../../src/templates/prescription-pdf/types';

jest.mock('@react-pdf/renderer', () => ({
  StyleSheet: { create: (s: unknown) => s },
  View: ({
    children,
    style,
  }: {
    children?: React.ReactNode;
    style?: Record<string, unknown>;
  }) => React.createElement('view', { style }, children),
  Text: ({ children }: { children?: React.ReactNode }) =>
    React.createElement('text', null, children),
  Image: ({ src }: { src?: unknown }) =>
    React.createElement('image', { src }),
}));

const bannerData: PrescriptionPdfHeaderData = {
  doctorName: 'Dr. Test',
  headerSrc: 'https://example.test/header.png',
};

const bannerLayout: PrescriptionPdfLayout = {
  preset: 'banner',
  pageSize: 'a4',
  accentColor: '#000000',
  preprintMarginTopMm: 40,
  preprintMarginBottomMm: 30,
};

function collectStyles(node: React.ReactNode): Array<Record<string, unknown>> {
  const styles: Array<Record<string, unknown>> = [];
  const walk = (n: React.ReactNode): void => {
    if (n == null || typeof n === 'boolean') return;
    if (Array.isArray(n)) {
      n.forEach(walk);
      return;
    }
    if (!React.isValidElement(n)) return;
    const props = n.props as {
      style?: Record<string, unknown>;
      children?: React.ReactNode;
    };
    if (props.style && typeof props.style === 'object') {
      styles.push(props.style);
    }
    if (props.children != null) walk(props.children);
  };
  walk(node);
  return styles;
}

describe('bannerBandBoxStyle', () => {
  it('does not pull the band into the printer unprintable edge', () => {
    const style = bannerBandBoxStyle();
    expect(style.marginBottom).toBe(10);
    expect(style).not.toHaveProperty('marginTop');
    expect(style).not.toHaveProperty('marginHorizontal');
  });
});

describe('Header banner', () => {
  it('keeps the header photo inside page padding', () => {
    const tree = Header({ data: bannerData, layout: bannerLayout });
    const styles = collectStyles(tree);
    expect(styles.some((s) => Number(s.marginTop) < 0)).toBe(false);
    expect(styles.some((s) => Number(s.marginHorizontal) < 0)).toBe(false);
  });
});

/** The words the header prints, top to bottom. */
function printedLines(node: React.ReactNode): string[] {
  if (typeof node === 'string') return [node];
  if (Array.isArray(node)) return node.flatMap(printedLines);
  if (!React.isValidElement(node)) return [];
  if (typeof node.type === 'function') {
    return printedLines((node.type as (props: unknown) => React.ReactNode)(node.props));
  }
  return printedLines((node.props as { children?: React.ReactNode }).children);
}

describe('Header names', () => {
  it.each(['classic', 'centred'] as const)('prints the doctor under the clinic: %s', (preset) => {
    const layout = { ...bannerLayout, preset };
    const data = { doctorName: 'Dr. Asha Sharma', clinicName: 'City Clinic', qualifications: 'MBBS' };
    expect(printedLines(Header({ data, layout }))).toEqual([
      'City Clinic',
      'Dr. Asha Sharma',
      'MBBS',
    ]);
    expect(
      printedLines(Header({ data: { ...data, clinicName: 'Dr Asha Sharma' }, layout }))
    ).toEqual(['Dr Asha Sharma', 'MBBS']);
  });
});
