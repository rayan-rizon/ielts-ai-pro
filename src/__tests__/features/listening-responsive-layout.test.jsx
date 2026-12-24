import React from 'react';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useListeningTestLayout } from '@/features/testing/listening/components/ListeningTest/hooks/useListeningTestLayout';
import { useListeningTestNavigation } from '@/features/testing/listening/components/ListeningTest/hooks/useListeningTestNavigation';
import ListeningTestSheet from '@/features/testing/listening/components/ListeningTestSheet';

const originalInnerWidth = window.innerWidth;

function setViewportWidth(width) {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    writable: true,
    value: width,
  });
  act(() => {
    window.dispatchEvent(new Event('resize'));
  });
}

afterEach(() => {
  setViewportWidth(originalInnerWidth);
});

const layoutOf = ({ isMobile, canInlineSheet, leftPanelWidth }) => ({
  isMobile,
  canInlineSheet,
  leftPanelWidth,
});
const PHONE = { isMobile: true, canInlineSheet: false, leftPanelWidth: 0 };
const TABLET = { isMobile: false, canInlineSheet: false, leftPanelWidth: 40 };
const DESKTOP = { isMobile: false, canInlineSheet: true, leftPanelWidth: 40 };

describe('useListeningTestLayout responsive breakpoints', () => {
  it.each([
    [375, PHONE],
    [767, PHONE],
    [768, TABLET],
    [1279, TABLET],
    [1280, DESKTOP],
  ])('fits a %ipx wide screen', (width, expected) => {
    setViewportWidth(width);
    const { result } = renderHook(() => useListeningTestLayout({ activePart: 0 }));
    expect(layoutOf(result.current)).toEqual(expected);
  });

  it('follows the screen when it is resized or turned', () => {
    setViewportWidth(1280);
    const { result } = renderHook(() => useListeningTestLayout({ activePart: 0 }));
    setViewportWidth(820);
    expect(layoutOf(result.current)).toEqual(TABLET);
    setViewportWidth(390);
    expect(layoutOf(result.current)).toEqual(PHONE);
    setViewportWidth(844);
    expect(layoutOf(result.current)).toEqual(TABLET);
  });
});

describe('ListeningTestSheet inline vs overlay drawer', () => {
  const baseProps = {
    showAnswerSheet: true,
    setShowAnswerSheet: vi.fn(),
    activePart: 0,
    displaySections: [{ section_number: 1, title: 'Part 1' }],
    questionsWithComputedNumbers: [],
    answers: {},
    handleAnswerChange: vi.fn(),
    isFinished: true,
    correctAnswersMap: {},
    solvedCount: 0,
  };

  it('renders as a fixed overlay drawer when canInlineSheet is false', () => {
    render(<ListeningTestSheet {...baseProps} canInlineSheet={false} />);
    const sheet = document.getElementById('listening-answer-sheet');
    expect(sheet.className).toContain('fixed');
    expect(sheet.className).toContain('100dvh');
    expect(screen.getByRole('button', { name: 'Close answer sheet' })).toBeInTheDocument();
  });

  it('renders inline on wide desktop when canInlineSheet is true', () => {
    render(<ListeningTestSheet {...baseProps} canInlineSheet />);
    const sheet = document.getElementById('listening-answer-sheet');
    expect(sheet.className).toContain('relative');
    expect(sheet.className).not.toContain('fixed');
  });
});

describe('closing the answer sheet', () => {
  const openSheet = (canInlineSheet) => {
    const setShowAnswerSheet = vi.fn();
    const props = {
      testData: { sections: [] },
      questionsWithNumbers: [],
      activePart: 0,
      answers: {},
      isFinished: true,
      dispatch: vi.fn(),
      ACTIONS: {},
      showAnswerSheet: true,
      setShowAnswerSheet,
      canInlineSheet,
    };
    renderHook(() => useListeningTestNavigation(props));
    return setShowAnswerSheet;
  };

  it.each([
    ['Escape', () => fireEvent.keyDown(document.body, { key: 'Escape' })],
    ['a click outside', () => fireEvent.mouseDown(document.body)],
  ])('%s closes the drawer but not the sheet beside the test', (_, closeWith) => {
    const drawer = openSheet(false);
    closeWith();
    expect(drawer).toHaveBeenCalledExactlyOnceWith(false);

    const inline = openSheet(true);
    closeWith();
    expect(inline).not.toHaveBeenCalled();
  });
});
