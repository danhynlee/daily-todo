import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatTime } from '../lib/date';
import { Clock } from './Clock';

describe('Clock', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // Partway through a second, so the first tick has to line up with the next whole one.
    vi.setSystemTime(new Date(2026, 11, 12, 15, 42, 7, 400));
  });
  afterEach(() => vi.useRealTimers());

  it('shows the current time and ticks on each whole second', () => {
    render(<Clock />);
    const clock = screen.getByText(formatTime(new Date(2026, 11, 12, 15, 42, 7)));
    expect(clock.tagName).toBe('TIME');

    act(() => vi.advanceTimersByTime(599));
    expect(clock).toHaveTextContent(formatTime(new Date(2026, 11, 12, 15, 42, 7)));

    act(() => vi.advanceTimersByTime(1));
    expect(clock).toHaveTextContent(formatTime(new Date(2026, 11, 12, 15, 42, 8)));

    act(() => vi.advanceTimersByTime(60_000));
    expect(clock).toHaveTextContent(formatTime(new Date(2026, 11, 12, 15, 43, 8)));
  });

  it('stops ticking once unmounted', () => {
    const { unmount } = render(<Clock />);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
