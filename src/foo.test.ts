import { getFoo } from './foo';

describe('foo', () => {
  it('should return foo', () => {
    expect(getFoo()).toBe('foo');
  });
});
