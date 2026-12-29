import { useTourStore } from '@store/tourStore';
import {
  markTourSeen,
  setTourEveryLogin,
  getTourEveryLogin,
  TOUR_STEPS,
  TRANSACTION_TOUR_STEPS,
} from '@utils/tour';

jest.mock('@utils/tour', () => ({
  ...jest.requireActual('@utils/tour'),
  markTourSeen: jest.fn(() => Promise.resolve()),
  setTourEveryLogin: jest.fn(() => Promise.resolve()),
  getTourEveryLogin: jest.fn(() => Promise.resolve(true)),
}));

beforeEach(() => {
  jest.clearAllMocks();
  useTourStore.setState({
    active: false,
    tour: 'basics',
    step: 0,
    userId: null,
    everyLogin: false,
    targetId: null,
    dayOpen: false,
  });
});

describe('useTourStore', () => {
  it('start opens the tour at step 1 for the user', () => {
    useTourStore.setState({ step: 2 });
    useTourStore.getState().start('u1');
    expect(useTourStore.getState()).toMatchObject({ active: true, step: 0, userId: 'u1' });
  });

  it('next stops at the last step', () => {
    useTourStore.getState().start('u1');
    for (let i = 0; i < TOUR_STEPS.length + 2; i++) useTourStore.getState().next();
    expect(useTourStore.getState().step).toBe(TOUR_STEPS.length - 1);
  });

  it('back stops at the first step', () => {
    useTourStore.getState().start('u1');
    useTourStore.getState().next();
    useTourStore.getState().back();
    useTourStore.getState().back();
    expect(useTourStore.getState().step).toBe(0);
  });

  it('finish closes the tour and marks it seen for the user', async () => {
    useTourStore.getState().start('u1');
    await useTourStore.getState().finish();
    expect(useTourStore.getState().active).toBe(false);
    expect(markTourSeen).toHaveBeenCalledWith('u1');
  });

  it('start defaults to the basics tour', () => {
    useTourStore.setState({ tour: 'transactions' });
    useTourStore.getState().start('u1');
    expect(useTourStore.getState().tour).toBe('basics');
  });

  it('start can open the transactions tour directly', () => {
    useTourStore.getState().start('u1', 'transactions');
    expect(useTourStore.getState()).toMatchObject({ active: true, tour: 'transactions', step: 0 });
  });

  it('next stops at the last step of the transactions tour', () => {
    useTourStore.getState().start('u1', 'transactions');
    for (let i = 0; i < 10; i++) useTourStore.getState().next();
    expect(useTourStore.getState().step).toBe(TRANSACTION_TOUR_STEPS.length - 1);
  });

  it('done on the basics tour starts the transactions tour without marking seen', async () => {
    useTourStore.getState().start('u1');
    useTourStore.setState({ step: TOUR_STEPS.length - 1 });
    await useTourStore.getState().done();
    expect(useTourStore.getState()).toMatchObject({ active: true, tour: 'transactions', step: 0 });
    expect(markTourSeen).not.toHaveBeenCalled();
  });

  it('done on the transactions tour closes it and marks it seen', async () => {
    useTourStore.getState().start('u1', 'transactions');
    await useTourStore.getState().done();
    expect(useTourStore.getState()).toMatchObject({ active: false, tour: 'basics', step: 0 });
    expect(markTourSeen).toHaveBeenCalledWith('u1');
  });

  it('finish (Skip) during the transactions tour closes it and marks it seen', async () => {
    useTourStore.getState().start('u1', 'transactions');
    useTourStore.getState().next();
    await useTourStore.getState().finish();
    expect(useTourStore.getState().active).toBe(false);
    expect(markTourSeen).toHaveBeenCalledWith('u1');
  });

  describe('notify (hands-on guide)', () => {
    const notify = (
      event: Parameters<ReturnType<typeof useTourStore.getState>['notify']>[0],
      id?: string
    ): void => useTourStore.getState().notify(event, id);

    it("walks the whole guide with the user's own transaction", async () => {
      useTourStore.getState().start('u1', 'transactions');
      notify('day-opened');
      notify('add-opened');
      expect(useTourStore.getState().step).toBe(1);
      notify('transaction-added', 'tx-1');
      expect(useTourStore.getState()).toMatchObject({ step: 2, targetId: 'tx-1' });
      notify('edit-opened', 'tx-1');
      expect(useTourStore.getState().step).toBe(3);
      notify('transaction-updated', 'tx-1');
      notify('edit-closed');
      expect(useTourStore.getState().step).toBe(4);
      notify('transaction-deleted', 'tx-1');
      expect(useTourStore.getState().step).toBe(5);
      await useTourStore.getState().done();
      expect(useTourStore.getState().active).toBe(false);
      expect(markTourSeen).toHaveBeenCalledWith('u1');
    });

    it('moves on only for the event the step waits for', () => {
      useTourStore.getState().start('u1', 'transactions');
      notify('transaction-added', 'tx-1');
      notify('edit-opened', 'tx-1');
      expect(useTourStore.getState().step).toBe(0);
    });

    it('ignores another transaction than the one the user created', () => {
      useTourStore.setState({ active: true, tour: 'transactions', step: 2, targetId: 'tx-1' });
      notify('edit-opened', 'other');
      expect(useTourStore.getState().step).toBe(2);
      useTourStore.setState({ step: 4 });
      notify('transaction-deleted', 'other');
      expect(useTourStore.getState().step).toBe(4);
    });

    it('keeps the first transaction when one Send saves several', () => {
      useTourStore.setState({ active: true, tour: 'transactions', step: 1 });
      notify('transaction-added', 'tx-1');
      notify('transaction-added', 'tx-2');
      expect(useTourStore.getState()).toMatchObject({ step: 2, targetId: 'tx-1' });
    });

    it('reopening a day before adding goes back to the Create step', () => {
      useTourStore.setState({ active: true, tour: 'transactions', step: 1 });
      notify('day-opened');
      expect(useTourStore.getState().step).toBe(0);
    });

    it('leaving Edit without saving goes back to "tap your transaction"', () => {
      useTourStore.setState({ active: true, tour: 'transactions', step: 3, targetId: 'tx-1' });
      notify('edit-closed');
      expect(useTourStore.getState().step).toBe(2);
    });

    it('tracks whether a day window is open, even with no tour', () => {
      notify('day-opened');
      expect(useTourStore.getState().dayOpen).toBe(true);
      notify('day-closed');
      expect(useTourStore.getState().dayOpen).toBe(false);
    });

    it('does nothing to the steps when no tour is active', () => {
      notify('add-opened');
      expect(useTourStore.getState()).toMatchObject({ active: false, step: 0 });
    });

    it('does not move the basics tour (no hands-on steps)', () => {
      useTourStore.getState().start('u1');
      notify('add-opened');
      notify('transaction-added', 'tx-1');
      expect(useTourStore.getState()).toMatchObject({ step: 0, targetId: null });
    });

    it('starting the guide again forgets the old transaction', () => {
      useTourStore.setState({ targetId: 'tx-1' });
      useTourStore.getState().start('u1', 'transactions');
      expect(useTourStore.getState().targetId).toBeNull();
    });
  });

  it('setEveryLogin updates state and saves it', async () => {
    await useTourStore.getState().setEveryLogin(true);
    expect(useTourStore.getState().everyLogin).toBe(true);
    expect(setTourEveryLogin).toHaveBeenCalledWith(true);
  });

  it('loadEveryLogin reads the saved value', async () => {
    await useTourStore.getState().loadEveryLogin();
    expect(getTourEveryLogin).toHaveBeenCalled();
    expect(useTourStore.getState().everyLogin).toBe(true);
  });
});
