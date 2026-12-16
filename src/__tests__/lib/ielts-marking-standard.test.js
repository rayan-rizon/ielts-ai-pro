import { describe, expect, it } from 'vitest';
import { isAnswerCorrect, isChoiceAnswerCorrect } from '@/lib/ieltsAnswerValidation';

const right = (pairs) =>
  it.each(pairs)('%j is right for the key %j', (written, key) => {
    expect(isAnswerCorrect(written, key)).toBe(true);
  });
const wrong = (pairs) =>
  it.each(pairs)('%j is wrong for the key %j', (written, key) => {
    expect(isAnswerCorrect(written, key)).toBe(false);
  });

describe('numbers are the same number however they are spaced', () => {
  right([
    ['0412665903', '0412 665 903'],
    ['0412-665-903', '0412 665 903'],
    ['8795482361', '87954 82361'],
    ['07788136711', '07788 136711'],
    ['496 0238', '4960238'],
    ['321000', '321,000'],
    ['321 000', '321,000'],
    ['321,000', '321000'],
    ['£1,250', '1250'],
    ['1000kg', '1,000 kg'],
    ['1,000kg', '1,000 kg'],
  ]);
  wrong([
    ['321', '321,000'],
    ['321,00', '32100'],
    ['0412664903', '0412 665 903'],
    ['412665903', '0412 665 903'],
    ['7912450068', '07912450068'],
    ['23,70', '23.70'],
    ['9,75', '9.75'],
    ['495', '4.95'],
    ['2 45', '2.45'],
    ['1 9', '19'],
  ]);
});

describe('codes and postcodes may be typed without the space', () => {
  right([
    ['dw307yz', 'DW30 7YZ'],
    ['PE97QT', 'PE9 7QT'],
    ['GT8 2LC', 'GT82LC'],
  ]);
  wrong([
    ['tw307yz', 'DW30 7YZ'],
    ['dw137yz', 'DW30 7YZ'],
  ]);
});

describe('numbers may be written in words or figures', () => {
  right([
    ['forty-five', '45'],
    ['one hundred and thirty five', '135'],
    ['two hundred thirty-nine', '239'],
    ['a hundred and fifteen', '115'],
    ['two thousand and twenty', '2020'],
    ['three hundred and twenty-one thousand', '321,000'],
    ['4', 'four'],
    ['three weeks', '3 weeks'],
    ['10 days', 'ten days'],
    ['twenty percent', '20%'],
    ['20 per cent', '20%'],
  ]);
  wrong([
    ['fourty-five', '45'],
    ['forty-six', '45'],
    ['fifty four', '45'],
    ['two zero', '20'],
    ['four weeks', '3 weeks'],
    ['hundred', '100 metres'],
  ]);
});

describe('dates', () => {
  const september = '10(th) September';
  right([
    ['10th september', september],
    ['10 September', september],
    ['September 10', september],
    ['September, 10', september],
    ['September 10th', september],
    ['the 10th of September', september],
    ['10 of september', september],
    ['13january', '(the) 13(th) (of) January / 13.01 / 13.1'],
    ['October 12th', '12(th) October'],
  ]);
  wrong([
    ['10', september],
    ['11th September', september],
    ['10th October', september],
    ['10st September', september],
    ['10th Septembr', september],
  ]);
});

describe('punctuation and keyboard marks are not marked', () => {
  right([
    ['fuel.', 'fuel'],
    ['charcoal,', 'charcoal'],
    [' wellbeing. ', 'wellbeing'],
    ['’rose’', 'Rose'],
    ['"rose"', 'Rose'],
    ["King's", 'Kings / King’s'],
    ['King’s', "King's"],
    ['cafe', 'café'],
    ['café', 'cafe'],
    ['micro–organisms', 'micro-organisms'],
    ['4.30 p.m.', '4.30 pm'],
  ]);
  wrong([
    ['rose garden', 'Rose'],
    ['.', 'fuel'],
    ["''", 'fuel'],
  ]);
});

describe('UK and US spellings are both accepted', () => {
  right([
    ['color', 'colour'],
    ['colour', 'color'],
    ['behavior', 'behaviour'],
    ['neighbors', 'neighbours'],
    ['urban centers', 'urban centres'],
    ['fertilizers', 'fertilisers'],
    ['organization', 'organisation'],
    ['analyze', 'analyse'],
    ['traveling', 'travelling'],
    ['jewelry', 'jewellery'],
    ['gray', 'grey'],
  ]);
  wrong([
    ['exercize', 'exercise'],
    ['advertize', 'advertise'],
    ['surprize', 'surprise'],
    ['flor', 'flour'],
    ['contor', 'contour'],
    ['ours', 'ors'],
    ['entre', 'enter'],
    ['controled', 'controlled'],
    ['hote', 'hotel'],
  ]);
});

describe('what IELTS marks wrong stays wrong', () => {
  wrong([
    ['vagetarian', 'vegetarian'],
    ['temperature', 'temperatures'],
    ['butterfly', 'butterflies'],
    ['Wednesday', 'Wednesdays'],
    ['motor bike', 'motorbike'],
    ['hair dresser', 'hairdresser'],
    ['half of', 'half'],
    ['the lanes', 'lanes'],
    ['lanes / queues', 'lanes'],
    ['', 'lanes'],
  ]);
});

it('still matches a choice by its option, not by its spelling', () => {
  const options = ['A. colour', 'B. shape'];
  expect(isChoiceAnswerCorrect('A', 'A. colour', options)).toBe(true);
  expect(isChoiceAnswerCorrect('B', 'A. colour', options)).toBe(false);
});
