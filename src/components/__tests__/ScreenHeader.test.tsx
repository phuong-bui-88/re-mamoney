import React from 'react';
import { render, screen, within } from '@testing-library/react-native';
import ScreenHeader from '@components/ScreenHeader';

describe('ScreenHeader', () => {
  it('renders the title inside the given testID', () => {
    render(<ScreenHeader icon="settings" title="Settings" testID="settings-header" />);

    expect(within(screen.getByTestId('settings-header')).getByText('Settings')).toBeTruthy();
  });

  it('renders the mint icon tile', () => {
    render(<ScreenHeader icon="settings" title="Settings" testID="settings-header" />);

    expect(
      within(screen.getByTestId('settings-header')).getByTestId('screen-header-icon')
    ).toBeTruthy();
  });
});
