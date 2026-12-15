import { describe, expect, it } from 'vitest';
import { htmlTablesToStructuredText } from './word.js';

describe('word preprocessor CR-02 table extraction', () => {
  it('Test 3.3 — preserves AWB↔pieces/kg linkage from HTML table', () => {
    const html = `
      <p>Báo hàng</p>
      <table>
        <tr><th>Số vận đơn</th><th>Số kiện</th><th>Kg</th></tr>
        <tr><td>809-2012 5081</td><td>9</td><td>106</td></tr>
        <tr><td>738-4455 1122</td><td>15</td><td>230.5</td></tr>
      </table>
    `;
    const text = htmlTablesToStructuredText(html);
    expect(text).toContain('Số vận đơn: 809-2012 5081');
    expect(text).toContain('Số kiện: 9');
    expect(text).toContain('Kg: 106');
    expect(text).toContain('Số vận đơn: 738-4455 1122');
    expect(text).toContain('Kg: 230.5');
  });

  it('flattens plain HTML without tables and skips empty tables', () => {
    expect(htmlTablesToStructuredText('<p>Hello<br/>World</p>')).toContain('Hello');
    expect(htmlTablesToStructuredText('<table><tr><td></td></tr></table>')).toBe('');
  });
});
