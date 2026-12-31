import React from 'react';
import { render, screen } from '@testing-library/react-native';
import ProfileTabIcon from '@components/ProfileTabIcon';
import { useAuthStore } from '@store/index';
import { User } from '@/types';

const makeUser = (overrides: Partial<User> = {}): User => ({
  id: 'u1',
  email: 'd2@gmail.com',
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('ProfileTabIcon', () => {
  afterEach(() => {
    useAuthStore.setState({ user: null, selectedUser: null });
  });

  it('renders the photo avatar when photoURL is set', () => {
    useAuthStore.setState({ selectedUser: makeUser({ photoURL: 'https://example.com/a.png' }) });

    render(<ProfileTabIcon color="#999" size={24} />);

    expect(screen.getByTestId('profile-tab-avatar')).toBeTruthy();
    expect(screen.queryByTestId('profile-tab-initial')).toBeNull();
  });

  it('renders the email initial when there is no photo', () => {
    useAuthStore.setState({ selectedUser: makeUser({ email: 'd2@gmail.com' }) });

    render(<ProfileTabIcon color="#999" size={24} />);

    expect(screen.getByTestId('profile-tab-initial')).toBeTruthy();
    expect(screen.getByText('D')).toBeTruthy();
  });

  it('prefers the display name initial over the email', () => {
    useAuthStore.setState({
      selectedUser: makeUser({ displayName: 'minh', email: 'd2@gmail.com' }),
    });

    render(<ProfileTabIcon color="#999" size={24} />);

    expect(screen.getByText('M')).toBeTruthy();
  });

  it('renders the person icon when there is no user', () => {
    render(<ProfileTabIcon color="#999" size={24} />);

    expect(screen.getByText('person-outline')).toBeTruthy();
  });

  it('falls back to the signed-in user when no account is selected', () => {
    useAuthStore.setState({ user: makeUser({ email: 'a@b.com' }), selectedUser: null });

    render(<ProfileTabIcon color="#999" size={24} />);

    expect(screen.getByText('A')).toBeTruthy();
  });
});
