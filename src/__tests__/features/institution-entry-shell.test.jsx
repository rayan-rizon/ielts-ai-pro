import React from 'react';
import { render, screen, fireEvent, act, cleanup, within } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { JourneyRail } from '@/features/institution/components/entry/JourneyRail';
import { journeySteps } from '@/features/institution/components/entry/journeys';
import { EmailSignInLink } from '@/features/institution/components/EmailSignInLink';

const otp = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase', () => ({ supabase: { auth: { signInWithOtp: otp } } }));

beforeEach(() => {
  otp.mockReset();
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('setup journey rail', () => {
  it('marks finished steps done and lights the current one', () => {
    render(<JourneyRail journey="request" current={1} />);
    const list = screen.getByRole('list', { name: 'How institution access works' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(4);
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(items[0]).not.toHaveAttribute('aria-current');
    expect(items[0].querySelector('svg')).not.toBeNull();
    expect(screen.getByRole('navigation', { name: 'Setup steps' })).toHaveTextContent(
      'Step 2 of 4 · Confirm your email'
    );
  });
  it('speaks to invited people and students differently', () => {
    const owner = journeySteps('invite', { institutionName: 'Dhaka Centre', email: 'o@x.test' });
    expect(owner.title).toBe('Your invitation');
    expect(owner.steps.map(([label]) => label)).toEqual([
      'Create a password or sign in',
      'Join Dhaka Centre',
      'Open your panel',
    ]);
    expect(owner.steps[0][1]).toBe('For o@x.test.');
    expect(journeySteps('invite', { kind: 'student' }).steps[2][0]).toBe('Start practising');
    expect(journeySteps('request', { creating: true }).steps[0][0]).toBe('Create your account');
  });
});

describe('email sign-in link', () => {
  it('asks for an email first and focuses the field', () => {
    render(
      <>
        <input id="email-field" />
        <EmailSignInLink email="" destination="/institution" emailFieldId="email-field" />
      </>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link instead' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter your email address above first');
    expect(document.activeElement).toBe(document.getElementById('email-field'));
    expect(otp).not.toHaveBeenCalled();
  });
  it('shows where the link went, holds resend for 60 seconds, and lets the person start over', async () => {
    vi.useFakeTimers();
    otp.mockResolvedValue({ error: null });
    const { rerender } = render(
      <EmailSignInLink email="owner@centre.test" destination="/institution/accept?token=t" />
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link instead' }));
    });
    const sent = screen.getByRole('status', { name: 'Sign-in link sent' });
    expect(sent).toHaveTextContent('Check your inbox');
    expect(sent).toHaveTextContent('owner@centre.test');
    expect(localStorage.getItem('auth_destination')).toBe('/institution/accept?token=t');
    const resend = screen.getByRole('button', { name: /Resend in 60s/ });
    expect(resend).toBeDisabled();
    for (let i = 0; i < 60; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(1000);
      });
    }
    const ready = screen.getByRole('button', { name: 'Resend link' });
    expect(ready).toBeEnabled();
    await act(async () => {
      fireEvent.click(ready);
    });
    expect(otp).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole('button', { name: 'Use a different email' }));
    rerender(<EmailSignInLink email="owner@centre.test" destination="/institution" />);
    expect(
      screen.getByRole('button', { name: 'Email me a sign-in link instead' })
    ).toBeInTheDocument();
  });
  it('says when the link could not be sent', async () => {
    otp.mockResolvedValue({ error: { message: 'rate limited' } });
    render(<EmailSignInLink email="owner@centre.test" destination="/institution" />);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Email me a sign-in link instead' }));
    });
    expect(screen.getByRole('alert')).toHaveTextContent('could not be sent');
  });
});
