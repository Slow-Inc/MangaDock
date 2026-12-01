import test from 'node:test';
import assert from 'node:assert/strict';
import { imageUri } from '../src/assets.ts';

test('native images resolve local paths directly and proxy only remote origins', () => {
  const origin = 'https://api.example.test';
  assert.equal(imageUri('/uploads/page.jpg', origin), `${origin}/uploads/page.jpg`);
  assert.equal(imageUri(`${origin}/img-cache/page.jpg`, origin), `${origin}/img-cache/page.jpg`);
  assert.equal(imageUri('https://images.example.test/page.jpg', origin), `${origin}/books/img-proxy?url=https%3A%2F%2Fimages.example.test%2Fpage.jpg`);
});

test('backend assets stamped with another public origin load from the configured API host', () => {
  // The backend prefixes patch URLs with its BACKEND_PUBLIC_ORIGIN, which may differ from
  // (or be unreachable compared to) the host the app talks to. Like the web's
  // toRelativeProxyUrl, keep only the asset path; img-proxy rejects such hosts.
  const patch = 'https://api.other.test/uploads/patches/c1/p3__r0.png?v=abc';
  assert.equal(imageUri(patch, 'https://api.example.test'), 'https://api.example.test/uploads/patches/c1/p3__r0.png?v=abc');
  assert.equal(imageUri(patch, 'https://web.example.test/api/proxy'), 'https://web.example.test/uploads/patches/c1/p3__r0.png?v=abc');
  assert.equal(imageUri('http://localhost:4001/img-cache/x.jpg', 'http://10.0.2.2:4001'), 'http://10.0.2.2:4001/img-cache/x.jpg');
});
