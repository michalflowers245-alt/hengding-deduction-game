import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAudio } from './audio.js';

test('missing Web Audio support leaves gameplay usable and reports once', () => {
  const previous = globalThis.window;
  const messages = [];
  try {
    globalThis.window = {};
    const audio = createAudio(() => messages.push('unavailable'));
    assert.doesNotThrow(() => audio.click());
    assert.equal(audio.isMuted(), true);
    assert.deepEqual(messages, ['unavailable']);
    assert.doesNotThrow(() => audio.win());
    assert.deepEqual(messages, ['unavailable']);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});

test('a rejected AudioContext resume is caught and disables sound', async () => {
  const previous = globalThis.window;
  const messages = [];
  try {
    class RejectedAudioContext {
      state = 'suspended';
      resume() {
        return Promise.reject(new Error('autoplay blocked'));
      }
    }
    globalThis.window = { AudioContext: RejectedAudioContext };
    const audio = createAudio(() => messages.push('unavailable'));
    assert.doesNotThrow(() => audio.unlock());
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(audio.isMuted(), true);
    assert.deepEqual(messages, ['unavailable']);
    assert.doesNotThrow(() => audio.click());
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
});
