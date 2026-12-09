import React from 'react';
import { render, screen } from '@testing-library/react-native';
import ScreenBackground from '@components/ScreenBackground';

jest.mock('react-native-svg', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { View } = require('react-native');
  const Passthrough = ({ children }: { children?: React.ReactNode }): React.ReactElement =>
    React.createElement(View, null, children);
  return {
    __esModule: true,
    default: Passthrough,
    Defs: Passthrough,
    LinearGradient: Passthrough,
    Stop: (): null => null,
    Path: (): null => null,
  };
});

describe('ScreenBackground', () => {
  it('renders the decorative wave', () => {
    render(<ScreenBackground />);

    expect(screen.getByTestId('screen-bg-wave')).toBeTruthy();
  });

  it('never intercepts touches', () => {
    render(<ScreenBackground />);

    expect(screen.getByTestId('screen-bg-wave').props.pointerEvents).toBe('none');
  });
});
