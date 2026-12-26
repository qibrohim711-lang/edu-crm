import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const messagesDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'messages');
const read = (language) => JSON.parse(fs.readFileSync(path.join(messagesDir, `${language}.json`), 'utf8'));

test('all supported languages contain the same translation keys', () => {
  const uz = read('uz');
  const keys = Object.keys(uz);
  for (const language of ['ru', 'en']) {
    const messages = read(language);
    assert.deepEqual(keys.filter((key) => !(key in messages)), [], `${language} contains every Uzbek source key`);
  }
});

test('portal and navigation translations are populated', () => {
  for (const language of ['uz', 'ru', 'en']) {
    const messages = read(language);
    for (const key of ['Bosh sahifa', 'Talaba portali', 'O‘qituvchi portali']) {
      assert.equal(typeof messages[key], 'string');
      assert.ok(messages[key].trim().length > 0, `${language}: ${key}`);
    }
  }
});
