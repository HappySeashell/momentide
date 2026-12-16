import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import { JSDOM } from 'jsdom';
import createPurifier from 'dompurify';
import MarkdownIt from 'markdown-it';

const { window } = new JSDOM('');
const source = readFileSync(new URL('../src/core/sanitize.ts', import.meta.url), 'utf8');
const context = { MarkdownIt, DOMPurify: createPurifier(window), DOMParser: window.DOMParser, document: window.document };
vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2020 } }).outputText, context);
const { markdownToHtml, sanitizeHtml } = context.ArtitalkSanitizer;

test('guest markup is text; author markup and stored content use a narrow allow-list', () => {
  assert.match(markdownToHtml('<strong>guest</strong>'), /&lt;strong&gt;/);
  assert.match(markdownToHtml('<strong>author</strong>', true), /<strong>author/);
  const stored = sanitizeHtml('<p style="color:red" onclick="unused">text</p><iframe></iframe><video src="https://example.org/a.mp4"></video>');
  assert.doesNotMatch(stored, /onclick|iframe|style=/);
  assert.match(stored, /<video.*controls/);
  assert.equal(sanitizeHtml(stored), stored);
});

test('legacy formatting survives and unsafe link schemes are dropped', () => {
  const html = markdownToHtml('~~old~~ [link](https://example.org) ![image](/img.png)\n\n    sample');
  for (const item of ['<s>old', 'href="https://example.org"', 'src="/img.png"', '<pre><code>sample']) assert.ok(html.includes(item), item);
  assert.doesNotMatch(sanitizeHtml('<a href="file:///placeholder">x</a>'), /href/);
});
