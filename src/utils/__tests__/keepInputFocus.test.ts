import { keepInputFocusProps } from '@utils/keepInputFocus';

describe('keepInputFocusProps', () => {
  it('prevents_default_on_mousedown', () => {
    const preventDefault = jest.fn();
    (
      keepInputFocusProps as { onMouseDown: (e: { preventDefault: () => void }) => void }
    ).onMouseDown({ preventDefault });
    expect(preventDefault).toHaveBeenCalledTimes(1);
  });
});
