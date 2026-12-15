import React from 'react';
import { Text } from 'react-native';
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

  it('renders_an_optional_right_action_in_the_row', () => {
    render(
      <ScreenHeader
        icon="repeat"
        title="Recurring"
        testID="h"
        right={<Text testID="right-action">Select</Text>}
      />
    );
    expect(within(screen.getByTestId('h')).getByTestId('right-action')).toBeTruthy();
  });

  it('has_no_right_slot_by_default', () => {
    render(<ScreenHeader icon="settings" title="Settings" testID="h" />);
    expect(screen.queryByText('Select')).toBeNull();
  });
});
