import fs from 'fs';
import path from 'path';
import { C } from '@theme/index';

const html = fs.readFileSync(path.join(__dirname, '../../public/index.html'), 'utf8');

describe('public/index.html', () => {
  it('paints html and body with the app background so Safari bars do not show white', () => {
    const rule = html.match(/html,\s*body\s*\{([^}]*)\}/);
    expect(rule).not.toBeNull();
    expect(rule![1]).toMatch(new RegExp(`background-color:\\s*${C.bg}`, 'i'));
  });

  it('tints the browser chrome with the app background', () => {
    expect(html).toMatch(new RegExp(`<meta name="theme-color" content="${C.bg}"`, 'i'));
  });
});
