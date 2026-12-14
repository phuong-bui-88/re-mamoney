/**
 * Spread on a wrapper View so tapping a control inside it does not steal focus from a text
 * input. On web, react-native-web renders touchables as focusable elements, and mousedown's
 * default action moves focus to them: the input blurs and the phone keyboard closes. Cancelling
 * that default keeps the input focused; the click (and onPress) still fires. Native ignores it.
 *
 * Cast to object because onMouseDown is not in React Native's View types; react-native-web's
 * View forwards it to the DOM.
 */
export const keepInputFocusProps = {
  onMouseDown: (e: { preventDefault: () => void }): void => e.preventDefault(),
} as object;
