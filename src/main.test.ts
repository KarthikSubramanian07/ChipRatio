// @vitest-environment jsdom
import { beforeAll, expect, it, vi } from 'vitest';
import { button, fakeDialogs, text } from './ui/testing';

fakeDialogs();

/** Goes to a hash and waits until the page has heard about it. */
const goTo = async (hash: string) => {
  const heard = new Promise((done) => addEventListener('hashchange', done, { once: true }));
  location.hash = hash;
  await heard;
};

beforeAll(async () => {
  document.body.innerHTML = '<div id="calculator"></div>';
  history.replaceState(null, '', '/?ref=chat#g=cash&p=4&b=2000');
  await import('./main');
});

it('keeps changes to a shared table when the page reloads', async () => {
  expect(text('.sentence')).toContain('4 players');
  button('4 players').click();
  button('7').click();
  expect(location.pathname + location.search + location.hash).toBe('/?ref=chat');
  vi.resetModules();
  await import('./main');
  expect(text('.sentence')).toContain('7 players');
});

it('opens a table pasted into the tab, and ignores any other hash', async () => {
  await goTo('#g=cash&p=9&b=2000');
  expect(text('.sentence')).toContain('9 players');
  const felt = document.querySelector('.felt');
  await goTo('#calculator');
  expect(document.querySelector('.felt')).toBe(felt);
});
