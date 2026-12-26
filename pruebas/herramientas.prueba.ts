import assert from 'node:assert/strict';
import { test } from 'node:test';

import { actualizarEnv, direccionLocal } from '../herramientas/local.mjs';

const red = (address: string, internal = false) => [{ family: 'IPv4', address, internal }];

test('elige la dirección de la wifi y no la de Docker', () => {
  assert.equal(direccionLocal({ lo0: red('127.0.0.1', true), bridge100: red('192.168.64.1'), en0: red('192.168.1.20') } as never), '192.168.1.20');
  assert.equal(direccionLocal({ lo0: red('127.0.0.1', true) } as never), undefined);
});

test('el .env conserva lo demás y no repite variables', () => {
  const antes = '# nota\nA=1\nB=2';
  assert.equal(actualizarEnv(antes, { A: 'x$&y', C: '3' }), '# nota\nA=x$&y\nB=2\nC=3\n');
  assert.equal(actualizarEnv('', { A: '1' }), 'A=1\n');
});
