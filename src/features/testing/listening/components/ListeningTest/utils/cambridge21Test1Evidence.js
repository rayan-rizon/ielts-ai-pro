// Review cues from the test audioscript. A missing trap phrase means answer evidence only.
export const CAMBRIDGE_21_TEST_1_ID = '39a67669-db5c-43f3-9d40-846ab35cb7d2';

export const cambridge21Test1Evidence = {
  1: {
    clip: [109, 115],
    answerPhrase: 'no more than 10',
    evidence: 'The question asks for the maximum group size.',
    prompt: 'Small groups (max ___ people)',
    trapPhrase: 'usually about eight people',
    traps: {
      8: 'Eight is the usual group size. The speaker then gives the maximum, which is ten.',
      eight: 'Eight is the usual group size. The speaker then gives the maximum, which is ten.',
    },
  },
  2: {
    clip: [138, 150],
    answerPhrase: 'the weather',
    evidence: 'The speaker names weather and tides as two topics covered in the course.',
    prompt: 'Level 1 theory: Understanding the ___ and tides.',
  },
  3: {
    clip: [155, 165],
    answerPhrase: 'about safety',
    evidence: 'The instructor explains what learners need to know about safety.',
    prompt: 'Level 1: Basic sailing skills including ___ information.',
  },
  4: {
    clip: [173, 181],
    answerPhrase: 'discount for members',
    evidence: 'The £200 is the course price. Club members can get a discount.',
    prompt: 'Level 1: ___ available for club members.',
    trapPhrase: '200 pounds',
  },
  5: {
    clip: [188, 198],
    answerPhrase: 'a really good dictionary',
    evidence: 'The extra item explains sailing terminology.',
    prompt: 'Level 1: The price includes a useful ___.',
  },
  6: {
    clip: [205, 214],
    answerPhrase: 'you get a certificate',
    evidence:
      'The certificate is given at the end of Level 1. The next level is a course you can take afterwards.',
    prompt: 'Level 1: A ___ at the end of the course for all participants.',
    trapPhrase: 'move on to the level two course',
  },
  7: {
    clip: [271, 288],
    answerPhrase: 'And a towel',
    evidence: 'The caller checks whether a towel is needed, and the instructor confirms.',
    prompt: 'Bring suitable clothing, a ___ and toiletries.',
    trapPhrase: 'we provide wet suits and life jackets',
  },
  8: {
    clip: [289, 300],
    answerPhrase: 'a cafe at the club',
    evidence: 'The café is confirmed when the speaker describes what you can buy there.',
    prompt: 'There is a ___ at the club.',
  },
  9: {
    clip: [313, 320],
    answerPhrase: 'some videos we use for training',
    evidence: 'The instructor recommends watching videos and then says they are available online.',
    prompt: 'Online training ___ are recommended.',
  },
  10: {
    clip: [328, 340],
    answerPhrase: 'lockers for people to use',
    evidence: 'Valuables are what the caller wants to store. Lockers are the facility provided.',
    prompt: '___ are available for course participants.',
    trapPhrase: 'somewhere to put valuables',
  },
  11: {
    clip: [105, 127],
    answerPhrase: 'your transport costs are covered',
    evidence: 'The speaker tells trainees to get their travel expenses covered.',
    trapPhrase: 'very unlikely to be any catering',
    traps: {
      meals:
        'The speaker mentions food, but says catering is unlikely and advises trainees to bring their own.',
      'a minimum wage':
        'The speaker talks about starting a job, then says trainees work for free. The cost she says to get covered is transport.',
    },
    trapAlternatives: {
      'a minimum wage': "you'll be working for free",
    },
  },
  12: {
    clip: [135, 161],
    answerPhrase: 'as well as different ethnicities',
    evidence:
      'The speaker says trainees may work with people of different ethnicities. Special-effects work is too specialised for trainees.',
    trapPhrase: 'Doing makeup for special effects',
    trapAlternatives: {
      'creating a variety of hair styles.': 'makeup and hair styling are separate departments',
    },
    traps: {
      'creating a variety of hair styles.': 'Hair styling is handled by a separate department.',
      'makeup for special effects.':
        'The speaker says trainees should not expect practical experience in special-effects makeup.',
    },
  },
  13: {
    clip: [167, 190],
    answerPhrase: 'directors who are impatient or unhappy',
    evidence:
      'The pressure described comes from difficult directors. The speaker says there are very few idle periods.',
    trapPhrase: "very few times when you'll be bored",
  },
  14: {
    clip: [191, 206],
    answerPhrase: 'could hardly speak',
    evidence:
      'The question asks how she felt at first. Feeling overwhelmed and barely speaking points to being shy.',
    trapPhrase: 'becoming too excited and asking for selfies',
  },
  15: {
    clip: [216, 228],
    answerPhrase: 'Just the essentials will do',
    evidence: 'She says to carry a kit at all times and that the essentials are enough.',
  },
  16: {
    clip: [243, 262],
    answerPhrase: 'get approval from the makeup designer',
    evidence:
      'Getting approval is the advice. The portfolio is digital, so printed photos are unnecessary.',
    trapPhrase: "you won't need to get photos printed",
  },
  17: {
    clip: [327, 347],
    answerPhrase: 'without wasting any time',
    evidence:
      'The trainee must get the actor ready quickly when preparation has not already been done.',
    prompt: 'Prepping an actor',
  },
  18: {
    clip: [347, 368],
    answerPhrase: 'kept in good order',
    evidence: 'Photos and records have to stay organised so the makeup can be recreated later.',
    prompt: 'Continuity',
  },
  19: {
    clip: [369, 383],
    answerPhrase: 'willing to do whatever is asked of you',
    evidence: 'The different tasks require a willingness to adapt to whatever work is needed.',
    prompt: 'General duties',
  },
  20: {
    clip: [383, 396],
    answerPhrase: 'keep up a swift pace',
    evidence:
      'Trainees work with extras and have to work quickly when there are many people to get ready.',
    prompt: 'Applying makeup',
  },
  21: {
    clip: [96, 117],
    answerPhrase: 'at a more global level',
    evidence:
      'The students respond to examples with a global scope. They describe national policy as narrower.',
    trapPhrase: 'just at a national level',
  },
  22: {
    clip: [74, 89],
    answerPhrase: 'focused on more long-term issues',
    evidence: 'The students single out issues that may become important in the future.',
  },
  23: {
    clip: [158, 185],
    answerPhrase: 'how robotics can be used',
    evidence:
      'Robotics is the technology that interests them. The figures were available, but they were not the focus.',
    trapPhrase: "she didn't bombard us with figures",
  },
  24: {
    clip: [121, 133],
    answerPhrase: 'from such different backgrounds',
    evidence:
      'The students remark on how unusual it was for so many experts from different backgrounds to work together.',
  },
  25: {
    clip: [254, 272],
    answerPhrase: "didn't really provide much information to explain why",
    evidence: 'The criticism concerns a lack of supporting evidence for the claim of danger.',
    prompt: 'Article on invasive lionfish',
    trapPhrase: 'how dangerous they were',
  },
  26: {
    clip: [273, 287],
    answerPhrase: 'it was made 10 years ago',
    evidence: 'Both students agree the documentary is showing its age.',
    prompt: 'Documentary on microplastics',
  },
  27: {
    clip: [294, 314],
    answerPhrase: 'Most of it was stating the obvious',
    evidence:
      'The podcast tells them things they already know, so they find it too predictable to be useful.',
    prompt: 'Podcast on ocean pollution',
  },
  28: {
    clip: [320, 338],
    answerPhrase: 'a much better understanding of the issues',
    evidence:
      'The book seemed difficult at first, but it ultimately helped the students understand the issues.',
    prompt: 'Book on coastal ecosystems',
    trapPhrase: 'hard going at first',
  },
  29: {
    clip: [340, 358],
    answerPhrase: 'was way above my head',
    evidence:
      'The speakers struggled with the technical content, suggesting it was intended for specialists.',
    prompt: 'Article on metal toxicity',
  },
  30: {
    clip: [358, 372],
    answerPhrase: 'ignored the effects on the environment',
    evidence:
      'It presents the benefits for people and leaves out environmental effects, making it one-sided.',
    prompt: 'Podcast on floating marine cities',
    trapPhrase: 'how this would benefit people',
  },
  31: {
    clip: [84, 103],
    answerPhrase: 'One of these is metal',
    evidence:
      'Machines and transport are examples of what metal makes possible. The missing resource is metal.',
    prompt: 'Three essential resources: ___, fossil fuels and rubber.',
  },
  32: {
    clip: [159, 174],
    answerPhrase: 'cultivating them is a slow process',
    evidence:
      'The note needs the description of the tree’s growth. The speaker describes it as slow.',
    prompt: 'Natural rubber: The growth of the tree is ___.',
  },
  33: {
    clip: [177, 199],
    answerPhrase: 'the demand for that crop is rising or falling',
    evidence:
      'Other crops can respond to changing demand quickly. Rubber trees take years to grow.',
    prompt: 'Production cannot easily be adjusted because of increasing or decreasing ___.',
  },
  34: {
    clip: [205, 223],
    answerPhrase: 'only around the equator',
    evidence:
      'Temperature, rainfall and altitude are growing conditions. The question asks for a location.',
    prompt: 'The tree only grows near the ___.',
    trapPhrase: 'the right amount of rainfall',
  },
  35: {
    clip: [251, 270],
    answerPhrase: 'very difficult to recycle',
    evidence:
      'The speaker contrasts easy-to-recycle materials with rubber, which is difficult to recycle.',
    prompt: 'It is very difficult to ___ rubber after production.',
    trapPhrase: 'water and glass',
  },
  36: {
    clip: [292, 315],
    answerPhrase: 'The most dangerous threat is a fungus',
    evidence:
      'Low diversity makes the trees vulnerable. A fungus is the organism that causes the disease.',
    prompt: 'Lack of genetic diversity creates a danger of disease caused by a ___.',
  },
  37: {
    clip: [328, 342],
    answerPhrase: 'extreme types of weather',
    evidence: 'The speaker identifies extreme weather as another threat.',
    prompt: 'New threats include extreme ___ events.',
  },
  38: {
    clip: [365, 376],
    answerPhrase: 'not anything like as strong',
    evidence: 'The comparison is about strength. “Not anything like as strong” means less strong.',
    prompt: 'Synthetic rubber is less ___ than natural rubber.',
  },
  39: {
    clip: [408, 424],
    answerPhrase: 'its roots cut open',
    evidence: 'The yellow flowers identify the plant. The rubber is found in its roots.',
    prompt: 'A type of dandelion has rubber in its ___.',
    trapPhrase: 'yellow flowers',
  },
  40: {
    clip: [436, 442],
    answerPhrase: 'rich soil',
    evidence: '“Rich soil” describes good soil. The speaker says dandelions can grow without it.',
    prompt: 'It can grow in many locations and does not require good ___.',
  },
};
