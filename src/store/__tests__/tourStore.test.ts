import { useTourStore } from '@store/tourStore';
import { markTourSeen, setTourEveryLogin, getTourEveryLogin, TOUR_STEPS } from '@utils/tour';

jest.mock('@utils/tour', () => ({
  ...jest.requireActual('@utils/tour'),
  markTourSeen: jest.fn(() => Promise.resolve()),
  setTourEveryLogin: jest.fn(() => Promise.resolve()),
  getTourEveryLogin: jest.fn(() => Promise.resolve(true)),
}));

beforeEach(() => {
  jest.clearAllMocks();
  useTourStore.setState({ active: false, step: 0, userId: null, everyLogin: false });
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
