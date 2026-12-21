import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { AnimatedBackground } from '../components/AnimatedBackground';
import { AdBannerBar } from '../components/AdManager';
import {
  ChallengeFailedModal,
  ExitConfirmModal,
  GameAudioControls,
  GameStatsBar,
  RoundCompleteOverlay,
  StageStartModal,
  usePreventSystemBack,
} from '../components/ChallengeModal';
import { ClearStamp } from '../components/ClearStamp';
import { HintButton } from '../components/HintButton';
import { useGame } from '../context/GameContext';
import { STAGES_PER_LEVEL, TOTAL_LEVELS, ThemeColors } from '../theme';
import { RootStackParamList } from '../types/puzzle';
import { playSoundEffect } from '../utils/soundEffects';
import { getMatchstickTheme } from '../utils/playBilling';

type Props = NativeStackScreenProps<RootStackParamList, 'RiddlePuzzle'>;

interface RiddleItem {
  question: string;
  answer: string;
  options: [string, string, string, string];
  category: string;
}

const RIDDLES_EASY: RiddleItem[] = [
  { question: 'What has keys that open no locks?', answer: 'A piano', options: ['A piano', 'A map', 'A clock', 'A river'], category: 'CLASSIC' },
  { question: 'What has hands, but cannot clap?', answer: 'A clock', options: ['A clock', 'A glove', 'A tree', 'A shadow'], category: 'CLASSIC' },
  { question: 'What gets wet while drying?', answer: 'A towel', options: ['A towel', 'A sponge', 'Rain', 'A river'], category: 'CLASSIC' },
  { question: 'What has a head and a tail, but no body?', answer: 'A coin', options: ['A coin', 'A snake', 'A comet', 'A pin'], category: 'CLASSIC' },
  { question: 'What has to be broken before you can use it?', answer: 'An egg', options: ['An egg', 'A lock', 'A promise', 'Glass'], category: 'CLASSIC' },
  { question: 'I am tall when I am young, and short when I am old. What am I?', answer: 'A candle', options: ['A candle', 'A tree', 'A mountain', 'A pencil'], category: 'CLASSIC' },
  { question: 'What is full of holes but still holds water?', answer: 'A sponge', options: ['A sponge', 'A net', 'A bucket', 'A sieve'], category: 'CLASSIC' },
  { question: 'What can you catch, but never throw?', answer: 'A cold', options: ['A cold', 'A ball', 'A fish', 'A train'], category: 'WORDPLAY' },
  { question: 'What has many teeth, but cannot bite?', answer: 'A comb', options: ['A comb', 'A saw', 'A shark', 'A zipper'], category: 'CLASSIC' },
  { question: 'What has one eye, but cannot see?', answer: 'A needle', options: ['A needle', 'A cyclops', 'A storm', 'A potato'], category: 'CLASSIC' },
  { question: 'What travels around the world while staying in a corner?', answer: 'A stamp', options: ['A stamp', 'A compass', 'A plane', 'The wind'], category: 'LOGIC' },
  { question: 'What has legs, but does not walk?', answer: 'A table', options: ['A table', 'A spider', 'A ladder', 'A crab'], category: 'CLASSIC' },
  { question: 'What goes up, but never comes down?', answer: 'Your age', options: ['Your age', 'A balloon', 'Smoke', 'A rocket'], category: 'LOGIC' },
  { question: 'What has a neck, but no head?', answer: 'A bottle', options: ['A bottle', 'A giraffe', 'A guitar', 'A shirt'], category: 'CLASSIC' },
  { question: 'What belongs to you, yet others use it more than you do?', answer: 'Your name', options: ['Your name', 'Your phone', 'Your shadow', 'Your money'], category: 'LOGIC' },
  { question: 'What kind of band never plays music?', answer: 'A rubber band', options: ['A rubber band', 'A rock band', 'A marching band', 'A jazz band'], category: 'WORDPLAY' },
  { question: 'What has words, but never speaks?', answer: 'A book', options: ['A book', 'A parrot', 'A radio', 'A sign'], category: 'CLASSIC' },
  { question: 'What runs all around a backyard, yet never moves?', answer: 'A fence', options: ['A fence', 'A dog', 'A river', 'Grass'], category: 'LOGIC' },
  { question: 'What can fill a room, but takes up no space?', answer: 'Light', options: ['Light', 'Smoke', 'Furniture', 'Water'], category: 'LOGIC' },
  { question: 'What has an ear, but cannot hear?', answer: 'Corn', options: ['Corn', 'A mug', 'A bat', 'A drum'], category: 'WORDPLAY' },
  { question: 'What building has the most stories?', answer: 'A library', options: ['A library', 'A skyscraper', 'A castle', 'A school'], category: 'WORDPLAY' },
  { question: 'What gets bigger the more you take away from it?', answer: 'A hole', options: ['A hole', 'A debt', 'A shadow', 'A cloud'], category: 'LOGIC' },
  { question: 'What kind of room has no doors or windows?', answer: 'A mushroom', options: ['A mushroom', 'A basement', 'A vault', 'A tent'], category: 'WORDPLAY' },
  { question: 'What has four wheels and flies?', answer: 'A garbage truck', options: ['A garbage truck', 'An airplane', 'A race car', 'A helicopter'], category: 'WORDPLAY' },
  { question: 'What begins with T, ends with T, and has T in it?', answer: 'A teapot', options: ['A teapot', 'A tent', 'A target', 'A ticket'], category: 'WORDPLAY' },
  { question: 'What month of the year has 28 days?', answer: 'All of them', options: ['All of them', 'Only February', 'Only January', 'None'], category: 'TRICK' },
  { question: 'What has a thumb and four fingers, but is not alive?', answer: 'A glove', options: ['A glove', 'A statue', 'A robot', 'A puppet'], category: 'CLASSIC' },
  { question: 'What can you break without touching it?', answer: 'A promise', options: ['A promise', 'A mirror', 'A branch', 'Ice'], category: 'LOGIC' },
  { question: 'What is always in front of you, but cannot be seen?', answer: 'The future', options: ['The future', 'Air', 'Your nose', 'The horizon'], category: 'LOGIC' },
  { question: 'What kind of tree can you carry in your hand?', answer: 'A palm', options: ['A palm', 'A bonsai', 'An oak', 'A pine'], category: 'WORDPLAY' },
];

const RIDDLES_MEDIUM: RiddleItem[] = [
  { question: 'The more of this there is, the less you see. What is it?', answer: 'Darkness', options: ['Darkness', 'Fog', 'Sunlight', 'Dust'], category: 'LOGIC' },
  { question: 'I speak without a mouth and hear without ears. I come alive with wind. What am I?', answer: 'An echo', options: ['An echo', 'A flute', 'A ghost', 'A leaf'], category: 'LATERAL' },
  { question: 'You measure my life in hours and I serve you by expiring. Wind is my enemy. What am I?', answer: 'A candle', options: ['A candle', 'An hourglass', 'A battery', 'A match'], category: 'LATERAL' },
  { question: 'I have cities, but no houses. I have mountains, but no trees. I have water, but no fish. What am I?', answer: 'A map', options: ['A map', 'A globe', 'A dream', 'A painting'], category: 'CLASSIC' },
  { question: 'What disappears as soon as you say its name?', answer: 'Silence', options: ['Silence', 'A secret', 'A shadow', 'Sleep'], category: 'LATERAL' },
  { question: 'I shave every day, yet my beard stays the same. Who am I?', answer: 'A barber', options: ['A barber', 'A king', 'A sailor', 'A painter'], category: 'LOGIC' },
  { question: 'What has 13 hearts, but no other organs?', answer: 'A deck of cards', options: ['A deck of cards', 'An octopus', 'A puzzle', 'A calendar'], category: 'TRICK' },
  { question: 'Forward I am heavy, backward I am not. What am I?', answer: 'Ton', options: ['Ton', 'Stone', 'Iron', 'Lead'], category: 'WORDPLAY' },
  { question: 'What English word has three consecutive double letters?', answer: 'Bookkeeper', options: ['Bookkeeper', 'Committee', 'Mississippi', 'Possession'], category: 'WORDPLAY' },
  { question: 'David’s father has three sons: Snap, Crackle, and ___?', answer: 'David', options: ['David', 'Pop', 'Daniel', 'Sam'], category: 'TRICK' },
  { question: 'If you have me, you want to share me. If you share me, you haven’t got me. What am I?', answer: 'A secret', options: ['A secret', 'A riddle', 'Gold', 'Advice'], category: 'LATERAL' },
  { question: 'What can run, never walks, has a mouth, never talks, has a bed, never sleeps?', answer: 'A river', options: ['A river', 'A train', 'The wind', 'A clock'], category: 'CLASSIC' },
  { question: 'I have branches, but no fruit, trunk, or leaves. What am I?', answer: 'A bank', options: ['A bank', 'A river', 'A library', 'A road'], category: 'WORDPLAY' },
  { question: 'What five-letter word becomes shorter when you add two letters to it?', answer: 'Short', options: ['Short', 'Small', 'Brief', 'Light'], category: 'WORDPLAY' },
  { question: 'A man pushes his car to a hotel and tells the owner he is bankrupt. Why?', answer: 'Playing Monopoly', options: ['Playing Monopoly', 'Engine broke', 'Lost his wallet', 'Wrong street'], category: 'LATERAL' },
  { question: 'What is seen in the middle of March and April, but never in any other month?', answer: 'The letter R', options: ['The letter R', 'Spring rain', 'A full moon', 'Easter'], category: 'WORDPLAY' },
  { question: 'You see a boat filled with people. It hasn’t sunk, yet not a single person is on board. Why?', answer: 'All are married', options: ['All are married', 'They jumped', 'It is a ghost ship', 'They are below deck'], category: 'TRICK' },
  { question: 'What goes through cities and fields, but never moves?', answer: 'A road', options: ['A road', 'A cloud', 'A bird', 'A train'], category: 'LOGIC' },
  { question: 'I am light as a feather, yet the strongest person cannot hold me for five minutes. What am I?', answer: 'Breath', options: ['Breath', 'A thought', 'Smoke', 'Water'], category: 'LATERAL' },
  { question: 'Where does today come before yesterday?', answer: 'A dictionary', options: ['A dictionary', 'A time zone', 'A calendar', 'Space'], category: 'WORDPLAY' },
  { question: 'What word is spelled incorrectly in every single dictionary?', answer: 'Incorrectly', options: ['Incorrectly', 'Misspelled', 'Dictionary', 'Wrong'], category: 'TRICK' },
  { question: 'If two’s company and three’s a crowd, what are four and five?', answer: 'Nine', options: ['Nine', 'A party', 'A team', 'Twenty'], category: 'TRICK' },
  { question: 'What has a bottom at the top?', answer: 'Your legs', options: ['Your legs', 'A hill', 'A bottle', 'A ladder'], category: 'LOGIC' },
  { question: 'Which weighs more: a pound of feathers or a pound of bricks?', answer: 'Both weigh the same', options: ['Both weigh the same', 'Bricks', 'Feathers', 'Depends on size'], category: 'TRICK' },
  { question: 'What starts with E, ends with E, and usually contains only one letter?', answer: 'An envelope', options: ['An envelope', 'Eye', 'Eagle', 'Edge'], category: 'WORDPLAY' },
  { question: 'A rooster lays an egg on top of a barn roof. Which way does it roll?', answer: 'Roosters don’t lay eggs', options: ['Roosters don’t lay eggs', 'Left', 'Right', 'Straight down'], category: 'TRICK' },
  { question: 'What can you hold in your left hand, but never in your right hand?', answer: 'Your right elbow', options: ['Your right elbow', 'A left glove', 'A mirror', 'Your left foot'], category: 'LOGIC' },
  { question: 'What has four fingers and a thumb, yet is made of flesh and bone? Wait—no, what has 88 keys and no locks?', answer: 'A grand piano', options: ['A grand piano', 'A keyboard', 'A prison', 'A vault'], category: 'CLASSIC' },
  { question: 'I follow you everywhere by day, and vanish in the dark. What am I?', answer: 'Your shadow', options: ['Your shadow', 'A reflection', 'A memory', 'The sun'], category: 'CLASSIC' },
  { question: 'What is always coming, but never arrives?', answer: 'Tomorrow', options: ['Tomorrow', 'Winter', 'Midnight', 'A train'], category: 'LOGIC' },
];

const RIDDLES_HARD: RiddleItem[] = [
  { question: 'The person who makes it sells it. The person who buys it never uses it. The person who uses it never knows it. What is it?', answer: 'A coffin', options: ['A coffin', 'A painting', 'Medicine', 'A lock'], category: 'MIND BENDER' },
  { question: 'A woman shoots her husband, holds him underwater for 5 minutes, then hangs him. Five minutes later they go out to dinner. How?', answer: 'She took a photo', options: ['She took a photo', 'He survived', 'It was a dream', 'They are actors'], category: 'LATERAL' },
  { question: 'I turn once, what is out will not get in. I turn again, what is in will not get out. What am I?', answer: 'A key', options: ['A key', 'A doorknob', 'A wheel', 'A dial'], category: 'MIND BENDER' },
  { question: 'Pronounced as one letter, written with three; two letters there are, and two only in me. What am I?', answer: 'Eye', options: ['Eye', 'Tea', 'Bee', 'Sea'], category: 'WORDPLAY' },
  { question: 'I have lakes with no water, mountains with no stone, and cities with no buildings. What am I?', answer: 'A map', options: ['A map', 'A mirage', 'A blueprint', 'A novel'], category: 'CLASSIC' },
  { question: 'What is greater than God, more evil than the devil, the poor have it, the rich need it, and if you eat it you die?', answer: 'Nothing', options: ['Nothing', 'Greed', 'Pride', 'Time'], category: 'MIND BENDER' },
  { question: 'A man lives on the 10th floor. Every morning he takes the elevator down. Coming back, he takes it to the 7th floor and walks up—except when it rains. Why?', answer: 'He is too short', options: ['He is too short', 'He likes exercise', 'Elevator breaks', 'He visits a friend'], category: 'LATERAL' },
  { question: 'Three doctors said Robert is their brother. Robert says he has no brothers. Who is telling the truth?', answer: 'The doctors are his sisters', options: ['The doctors are his sisters', 'Robert is lying', 'They are cousins', 'It is a riddle'], category: 'LATERAL' },
  { question: 'What occurs once in a minute, twice in a moment, and never in a thousand years?', answer: 'The letter M', options: ['The letter M', 'A leap second', 'An eclipse', 'A blink'], category: 'WORDPLAY' },
  { question: 'I am an odd number. Take away a letter and I become even. What number am I?', answer: 'Seven', options: ['Seven', 'Eleven', 'Nine', 'Three'], category: 'WORDPLAY' },
  { question: 'A truck driver goes down a one-way street the wrong way and passes ten cops without a ticket. Why?', answer: 'He was walking', options: ['He was walking', 'Street was closed', 'Lights were off', 'He was a cop'], category: 'LATERAL' },
  { question: 'It cannot be seen, cannot be felt, cannot be heard, cannot be smelt. It lies behind stars and under hills. What is it?', answer: 'Dark', options: ['Dark', 'Silence', 'Gravity', 'Vacuum'], category: 'MIND BENDER' },
  { question: 'This thing all things devours: birds, beasts, trees, flowers; gnaws iron, bites steel; grinds hard stones to meal. What is it?', answer: 'Time', options: ['Time', 'Fire', 'Rust', 'Ocean'], category: 'MIND BENDER' },
  { question: 'Before Mount Everest was discovered, what was the highest mountain in the world?', answer: 'Mount Everest', options: ['Mount Everest', 'K2', 'Kilimanjaro', 'Mount Fuji'], category: 'TRICK' },
  { question: 'A doctor and a bus driver are both in love with the same woman. The bus driver goes on a week trip and gives her 7 apples. Why?', answer: 'An apple a day keeps the doctor away', options: ['An apple a day keeps the doctor away', 'She loves fruit', 'It was her birthday', 'To pay for the bus'], category: 'LATERAL' },
  { question: 'If an electric train is moving north at 100 mph and wind blows west at 10 mph, which way does the smoke blow?', answer: 'Electric trains have no smoke', options: ['Electric trains have no smoke', 'North-West', 'South-West', 'East'], category: 'TRICK' },
  { question: 'How many months of the year have 31 days? Wait—how many sides does a circle have?', answer: 'Two (inside & outside)', options: ['Two (inside & outside)', 'Zero', 'Infinite', 'One'], category: 'MIND BENDER' },
  { question: 'What word of 5 letters has 6 left when you take 2 letters away?', answer: 'Sixty', options: ['Sixty', 'Seven', 'Fifth', 'Three'], category: 'WORDPLAY' },
  { question: 'A man stands on one side of a river, his dog on the other. The man calls his dog, who crosses without a bridge or boat and doesn’t get wet. How?', answer: 'The river was frozen', options: ['The river was frozen', 'The river was dry', 'The dog flew', 'He swam fast'], category: 'LATERAL' },
  { question: 'You walk into a dark room with a match, an oil lamp, a candle, and a fireplace. What do you light first?', answer: 'The match', options: ['The match', 'The candle', 'The lamp', 'The fireplace'], category: 'TRICK' },
  { question: 'What has 88 teeth and never brushes them?', answer: 'A piano', options: ['A piano', 'A crocodile', 'A gear', 'A saw'], category: 'CLASSIC' },
  { question: 'If you drop a yellow hat in the Red Sea, what does it become?', answer: 'Wet', options: ['Wet', 'Red', 'Orange', 'Lost'], category: 'TRICK' },
  { question: 'What can pierce one’s ears without a hole?', answer: 'Noise', options: ['Noise', 'Wind', 'Cold', 'Light'], category: 'LATERAL' },
  { question: 'Two fathers and two sons go fishing. Each catches one fish, yet they only catch 3 fish total. How?', answer: 'Grandfather, father, and son', options: ['Grandfather, father, and son', 'One threw it back', 'They shared one', 'One lied'], category: 'LOGIC' },
  { question: 'No sooner spoken than broken. What is it?', answer: 'Silence', options: ['Silence', 'Glass', 'Trust', 'Ice'], category: 'MIND BENDER' },
  { question: 'I am not alive, but I grow; I don’t have lungs, but I need air; I don’t have a mouth, but water kills me. What am I?', answer: 'Fire', options: ['Fire', 'Rust', 'Ice', 'Cloud'], category: 'MIND BENDER' },
  { question: 'What starts with P, ends with E, and has thousands of letters?', answer: 'Post office', options: ['Post office', 'Page', 'Phrase', 'Puzzle'], category: 'WORDPLAY' },
  { question: 'How can a person go 8 days without sleep?', answer: 'By sleeping at night', options: ['By sleeping at night', 'Drinking coffee', 'In space', 'Impossible'], category: 'TRICK' },
  { question: 'What has a ring, but no finger?', answer: 'A telephone', options: ['A telephone', 'A planet', 'A tree', 'A bell'], category: 'WORDPLAY' },
  { question: 'What goes up and down, but stays in the same place?', answer: 'Stairs', options: ['Stairs', 'A yo-yo', 'Temperature', 'A seesaw'], category: 'CLASSIC' },
];

function makeUniqueOptions(
  answer: string,
  candidates: string[],
  fallbackGen: (step: number) => string
): [string, string, string, string] {
  const unique = [answer];
  for (const c of candidates) {
    if (!unique.includes(c)) unique.push(c);
    if (unique.length === 4) break;
  }
  let step = 1;
  while (unique.length < 4) {
    const extra = fallbackGen(step++);
    if (!unique.includes(extra)) unique.push(extra);
  }
  return unique as [string, string, string, string];
}

function generateUniqueLogicRiddle(globalIndex: number): RiddleItem {
  let s = ((globalIndex + 1) * 2654435761 + 97) >>> 0;
  const nextInt = (min: number, max: number) => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return min + (s % (max - min + 1));
  };

  const names = ['Aarav', 'Maya', 'Leo', 'Nora', 'Zain', 'Elena', 'Rohan', 'Chloe', 'Kiran', 'Tara', 'Vikram', 'Sora'];
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const kind = globalIndex % 8;
  const uniqueBatch = Math.floor(globalIndex / 8);

  if (kind === 0) {
    // Age logic riddle
    const n1 = names[uniqueBatch % names.length];
    const n2 = names[(uniqueBatch + 1 + (uniqueBatch % 5)) % names.length];
    const youngAge = 4 + (uniqueBatch % 15);
    const mult = 2 + (Math.floor(uniqueBatch / 15) % 4);
    const yearsAhead = 5 + (Math.floor(uniqueBatch / 60) % 45);
    const ans = youngAge * mult + yearsAhead;
    const question = `When ${n1} was ${youngAge}, ${n2} was ${mult} times as old. Now ${yearsAhead} years have passed. How old is ${n2} now?`;
    const options = makeUniqueOptions(
      `${ans}`,
      [`${ans + mult}`, `${Math.max(1, ans - yearsAhead)}`, `${youngAge + yearsAhead}`],
      (step) => `${ans + mult + step}`
    );
    return { question, answer: options[0], options, category: 'AGE LOGIC' };
  }

  if (kind === 1) {
    // Clock / day-of-week modular logic (100% unique offset per globalIndex)
    const startIdx = uniqueBatch % 7;
    const offset = 10 + uniqueBatch;
    const ansDay = days[(startIdx + offset) % 7];
    const wrongDays = days.filter((d) => d !== ansDay);
    const question = `If today is ${days[startIdx]}, what day of the week will it be in ${offset} days?`;
    const opts = [ansDay, wrongDays[0], wrongDays[2], wrongDays[4]];
    return { question, answer: opts[0], options: opts as [string, string, string, string], category: 'CALENDAR' };
  }

  if (kind === 2) {
    // Number pattern riddle
    const start = 2 + (uniqueBatch % 50);
    const d1 = 2 + (Math.floor(uniqueBatch / 50) % 12);
    const inc = 2 + (Math.floor(uniqueBatch / 600) % 15);
    const t1 = start;
    const t2 = t1 + d1;
    const t3 = t2 + d1 + inc;
    const t4 = t3 + d1 + inc * 2;
    const ans = t4 + d1 + inc * 3;
    const question = `Find the next number in the logic sequence: ${t1}, ${t2}, ${t3}, ${t4}, ?`;
    const options = makeUniqueOptions(
      `${ans}`,
      [`${ans + inc}`, `${ans - d1}`, `${t4 + d1 + inc * 2}`],
      (step) => `${ans + inc + step}`
    );
    return { question, answer: options[0], options, category: 'SEQUENCE' };
  }

  if (kind === 3) {
    // Race / position lateral logic
    const total = 12 + (uniqueBatch % 250);
    const overtaken = 2 + (Math.floor(uniqueBatch / 250) % (total - 2));
    const suffix = (n: number) =>
      n % 100 >= 11 && n % 100 <= 13 ? 'th' : n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th';
    const ans = `${overtaken}${suffix(overtaken)} place`;
    const question = `You are running in a ${total}-runner race and you overtake the runner in ${ans}. What place are you in now?`;
    const options = makeUniqueOptions(
      ans,
      [
        `${overtaken - 1}${suffix(overtaken - 1)} place`,
        `${overtaken + 1}${suffix(overtaken + 1)} place`,
        `1st place`,
      ],
      (step) => {
        const pos = Math.min(total, overtaken + 1 + step);
        return `${pos}${suffix(pos)} place`;
      }
    );
    return { question, answer: options[0], options, category: 'LATERAL' };
  }

  if (kind === 4) {
    // Doubling growth riddle (unique days + subject)
    const plants = ['lotus', 'lily pad', 'water fern', 'moss patch', 'crystal cluster'];
    const places = ['pond', 'lake', 'pool', 'lagoon', 'tank'];
    const plant = plants[uniqueBatch % plants.length];
    const place = places[Math.floor(uniqueBatch / plants.length) % places.length];
    const fullDays = 14 + Math.floor(uniqueBatch / (plants.length * places.length));
    const targetFraction = nextInt(0, 1) === 0 ? 'half' : 'a quarter';
    const ans = targetFraction === 'half' ? fullDays - 1 : fullDays - 2;
    const question = `A ${plant} doubles in size every day in a ${place}. It covers the entire ${place} in ${fullDays} days. On which day did it cover ${targetFraction} of the ${place}?`;
    const options = makeUniqueOptions(
      `Day ${ans}`,
      [`Day ${Math.floor(fullDays / 2)}`, `Day ${Math.max(1, ans - 2)}`, `Day ${fullDays}`],
      (step) => `Day ${Math.max(1, ans - 2 - step)}`
    );
    return { question, answer: options[0], options, category: 'LATERAL' };
  }

  if (kind === 5) {
    // Speed / distance logic
    const speed = 25 + (uniqueBatch % 80);
    const hours = 2 + (Math.floor(uniqueBatch / 80) % 12);
    const extraMin = (Math.floor(uniqueBatch / 960) % 3) * 30;
    const ans = Math.round(speed * (hours + extraMin / 60));
    const timeStr = extraMin > 0 ? `${hours} hours 30 minutes` : `${hours} hours`;
    const question = `A puzzle train travels at ${speed} km/h without stopping. How many kilometers does it cover in ${timeStr}?`;
    const options = makeUniqueOptions(
      `${ans} km`,
      [`${ans + speed} km`, `${Math.max(10, ans - speed)} km`, `${ans + 15} km`],
      (step) => `${ans + step * 5} km`
    );
    return { question, answer: options[0], options, category: 'MATH LOGIC' };
  }

  if (kind === 6) {
    // Percentage / fraction riddle
    const pct = [10, 20, 25, 40, 50, 75][uniqueBatch % 6];
    const base = (4 + Math.floor(uniqueBatch / 6)) * 20;
    const ans = Math.round((pct / 100) * base);
    const question = `What is ${pct}% of ${base} stars?`;
    const options = makeUniqueOptions(
      `${ans}`,
      [`${ans + 10}`, `${Math.max(1, ans - 10)}`, `${ans * 2}`],
      (step) => `${ans + step * 4}`
    );
    return { question, answer: options[0], options, category: 'NUMBER LOGIC' };
  }

  // Time duration logic
  const startHour = 1 + (uniqueBatch % 11);
  const minsAdd = 35 + ((Math.floor(uniqueBatch / 11) * 5) % 180);
  const totalMins = startHour * 60 + minsAdd;
  const endHour = ((Math.floor(totalMins / 60) - 1) % 12) + 1;
  const endMin = totalMins % 60;
  const ans = `${endHour}:${String(endMin).padStart(2, '0')}`;
  const question = `A clock shows ${startHour}:00. What time will it show after ${minsAdd} minutes?`;
  const options = makeUniqueOptions(
    ans,
    [
      `${endHour}:${String((endMin + 15) % 60).padStart(2, '0')}`,
      `${((endHour % 12) + 1)}:${String(endMin).padStart(2, '0')}`,
      `${endHour}:${String((endMin + 30) % 60).padStart(2, '0')}`,
    ],
    (step) => `${endHour}:${String((endMin + step * 7) % 60).padStart(2, '0')}`
  );
  return { question, answer: options[0], options, category: 'TIME LOGIC' };
}

function getRiddleForStage(
  level: number,
  stageId: number,
  roundIndex = 0
): RiddleItem & { shuffledOptions: string[] } {
  const allCurated: RiddleItem[] = [...RIDDLES_EASY, ...RIDDLES_MEDIUM, ...RIDDLES_HARD];
  const globalIndex = ((level - 1) * STAGES_PER_LEVEL + (stageId - 1)) * 5 + roundIndex;

  const item =
    globalIndex < allCurated.length
      ? allCurated[globalIndex]
      : generateUniqueLogicRiddle(globalIndex);

  let s = ((globalIndex + 1) * 2654435761 + 11) >>> 0;
  const shuffledOptions = [...item.options];
  for (let i = shuffledOptions.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [shuffledOptions[i], shuffledOptions[j]] = [shuffledOptions[j], shuffledOptions[i]];
  }

  return { ...item, shuffledOptions };
}

export const RiddleScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors: _themeColors } = useGame();
  const styles = useMemo(() => makeStyles(_themeColors), [_themeColors]);
  const level = route.params?.level ?? 1;
  const stageId = route.params?.stageId ?? 1;
  const {
    coins,
    hintsRemaining,
    hapticsEnabled,
    soundEnabled,
    activeThemeId,
    unlockedGameUpgrades,
    getLevelStats,
    completeStage,
    consumeHint,
  } = useGame();
  const gameTheme = getMatchstickTheme(activeThemeId);
  const hasRiddlePass = unlockedGameUpgrades.includes('riddle');
  const maxTries = hasRiddlePass ? 3 : 2;
  const { width, height } = useWindowDimensions();
  const isCompact = width < 360 || height < 680;

  const ROUNDS_PER_STAGE = 5;
  const [roundIndex, setRoundIndex] = useState(0);
  const riddle = useMemo(
    () => getRiddleForStage(level, stageId, roundIndex),
    [level, stageId, roundIndex]
  );

  const [hasStarted, setHasStarted] = useState(false);
  const [eliminated, setEliminated] = useState<string[]>([]);
  const [wrongChoice, setWrongChoice] = useState<string | null>(null);
  const [wrongCount, setWrongCount] = useState(0);
  const [failedReason, setFailedReason] = useState<string | null>(null);
  const [isCleared, setIsCleared] = useState(false);
  const [earnedCoinsCount, setEarnedCoinsCount] = useState(0);
  const [rewardText, setRewardText] = useState('STAGE CLEARED!');
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [completedRoundOverlay, setCompletedRoundOverlay] = useState<number | null>(null);
  usePreventSystemBack(hasStarted && !isCleared && !failedReason);

  const cardShakeX = useSharedValue(0);
  const cardPopScale = useSharedValue(1);
  const cardAnimStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: cardShakeX.value }, { scale: cardPopScale.value }],
  }));

  const handleRetry = () => {
    setRoundIndex(0);
    setEliminated([]);
    setWrongChoice(null);
    setWrongCount(0);
    setFailedReason(null);
  };

  const handleChoice = (option: string) => {
    if (isCleared || eliminated.includes(option) || failedReason) return;
    if (option === riddle.answer) {
      if (roundIndex + 1 < ROUNDS_PER_STAGE) {
        if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        playSoundEffect('snap', soundEnabled);
        cardPopScale.set(
          withSequence(
            withTiming(1.04, { duration: 90 }),
            withSpring(1, { damping: 11, stiffness: 200 })
          )
        );
        setCompletedRoundOverlay(roundIndex + 1);
        setEliminated([]);
        setWrongChoice(null);
        setRoundIndex((r) => r + 1);
        setTimeout(() => {
          setCompletedRoundOverlay(null);
        }, 1400);
      } else {
        setIsCleared(true);
        const isFirstClear = !getLevelStats(level, 'riddle').completedStages[stageId];
        setEarnedCoinsCount(isFirstClear ? 25 : 5);
        setRewardText('STAGE CLEARED!');
        if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        playSoundEffect('clear', soundEnabled);
      }
    } else {
      setWrongChoice(option);
      setEliminated((prev) => (prev.includes(option) ? prev : [...prev, option]));
      const nextWrongs = wrongCount + 1;
      setWrongCount(nextWrongs);
      if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      playSoundEffect('error', soundEnabled);
      cardShakeX.set(
        withSequence(
          withTiming(-10, { duration: 55 }),
          withTiming(10, { duration: 55 }),
          withTiming(-8, { duration: 55 }),
          withTiming(8, { duration: 55 }),
          withTiming(-4, { duration: 45 }),
          withTiming(0, { duration: 45 })
        )
      );
      if (nextWrongs >= maxTries) {
        setFailedReason('OUT OF ATTEMPTS!');
      }
    }
  };

  const handleHint = () => {
    if (isCleared || hintsRemaining <= 0 || eliminated.length >= 2) return;
    if (!consumeHint()) return;
    if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    playSoundEffect('tap', soundEnabled);
    const wrongs = riddle.shuffledOptions.filter(
      (opt) => opt !== riddle.answer && !eliminated.includes(opt)
    );
    setEliminated((prev) => [...prev, ...wrongs.slice(0, 2)]);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <AnimatedBackground />

      <View style={styles.header}>
        <Pressable
          onPress={() => {
            if (hasStarted && !isCleared) {
              setExitConfirmOpen(true);
            } else {
              navigation.goBack();
            }
          }}
          style={styles.backBtn}
        >
          <Ionicons name="chevron-back" size={24} color={_themeColors.textPrimary} />
        </Pressable>
        <View style={styles.titleBlock}>
          <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>
            RIDDLE QUEST
          </Text>
          <Text style={styles.subTitle} numberOfLines={1} adjustsFontSizeToFit>
            LEVEL {level} • STAGE {stageId}
          </Text>
        </View>
        <GameAudioControls />
      </View>

      <GameStatsBar
        items={[
          {
            label: 'ROUND',
            value: `${roundIndex + 1} / ${ROUNDS_PER_STAGE}`,
            tone: roundIndex > 0 ? 'success' : 'default',
          },
          {
            label: 'TRIES LEFT',
            value: `${Math.max(0, maxTries - wrongCount)} / ${maxTries}`,
            tone: maxTries - wrongCount <= 1 ? 'urgent' : 'default',
          },
          {
            label: 'STARS',
            value: `★ ${coins} (+25)`,
            tone: 'gold',
          },
        ]}
      />

      <View style={[styles.centerArea, isCompact && { paddingHorizontal: 14 }]}>
        <Animated.View
          style={[
            styles.riddleCard,
            activeThemeId !== 'classic' && { borderColor: gameTheme.cardBorder },
            cardAnimStyle,
          ]}
        >
          <View style={styles.badge}>
            <Ionicons name="help-buoy" size={14} color="#6A1B4D" />
            <Text style={styles.badgeText}>{riddle.category} RIDDLE</Text>
          </View>
          <Text style={[styles.riddleText, isCompact && { fontSize: 18, lineHeight: 26 }]}>
            {riddle.question}
          </Text>
        </Animated.View>

        <View style={styles.optionsList}>
          {riddle.shuffledOptions.map((opt, idx) => {
            const isEliminated = eliminated.includes(opt);
            const isWrong = wrongChoice === opt;
            const isCorrectShow = isCleared && opt === riddle.answer;
            return (
              <Pressable
                key={`${idx}_${opt}`}
                disabled={isEliminated || isCleared}
                onPress={() => handleChoice(opt)}
                style={({ pressed }) => [
                  styles.optionBtn,
                  isEliminated && styles.optionEliminated,
                  isWrong && styles.optionWrong,
                  isCorrectShow && styles.optionCorrect,
                  pressed && !isEliminated && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.optionText,
                    isEliminated && { color: _themeColors.lockedText },
                    isCorrectShow && { color: _themeColors.white },
                  ]}
                >
                  {opt}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <ClearStamp
          visible={isCleared}
          coinsEarned={earnedCoinsCount}
          rewardText={rewardText}
          level={level}
          stageId={stageId}
          onClaim={() => {
            const res = completeStage(level, stageId, 'riddle');
            if (res.earnedCoins > 0) playSoundEffect('coin', soundEnabled);
            setIsCleared(false);
            if (stageId < STAGES_PER_LEVEL) {
              navigation.replace('StageSelect', {
                mode: 'riddle',
                level,
                autoAdvance: { fromStage: stageId, nextLevel: level, nextStage: stageId + 1 },
              });
            } else if (level < TOTAL_LEVELS) {
              navigation.replace('StageSelect', {
                mode: 'riddle',
                level: level + 1,
                autoAdvance: { fromStage: stageId, nextLevel: level + 1, nextStage: 1 },
              });
            } else {
              navigation.navigate('MainTabs');
            }
          }}
          onBack={() => {
            setIsCleared(false);
            navigation.goBack();
          }}
        />
      </View>

      <View style={styles.bottomDock}>
        <Text style={styles.dockInfo}>Hint removes 2 wrong answers</Text>
        <HintButton hintsRemaining={hintsRemaining} onPress={handleHint} disabled={isCleared} />
      </View>

      <AdBannerBar />

      <ExitConfirmModal
        visible={exitConfirmOpen}
        onStay={() => setExitConfirmOpen(false)}
        onLeave={() => {
          setExitConfirmOpen(false);
          navigation.goBack();
        }}
      />

      <RoundCompleteOverlay
        visible={completedRoundOverlay !== null}
        completedRound={completedRoundOverlay ?? 1}
        totalRounds={ROUNDS_PER_STAGE}
      />

      <StageStartModal
        visible={!hasStarted}
        modeName="Riddle Quest"
        level={level}
        stageId={stageId}
        roundsLabel={`${ROUNDS_PER_STAGE} Rounds`}
        movesLabel={`${maxTries} Tries`}
        rewardCoins={25}
        onStart={() => setHasStarted(true)}
        onBack={() => navigation.goBack()}
      />

      <ChallengeFailedModal
        visible={Boolean(failedReason)}
        reason={failedReason ?? 'OUT OF ATTEMPTS!'}
        resourceType="tries"
        resourceLeft={Math.max(0, maxTries - wrongCount)}
        maxResource={maxTries}
        onRetry={handleRetry}
        onWatchAdHeart={() => {
          setFailedReason(null);
          setWrongChoice(null);
          setWrongCount((prev) => Math.max(0, prev - 1));
        }}
        onExit={() => {
          setFailedReason(null);
          navigation.goBack();
        }}
      />
    </SafeAreaView>
  );
};

const makeStyles = (COLORS: ThemeColors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.unlockedBorder,
    gap: 6,
  },
  backBtn: { width: 34, height: 40, justifyContent: 'center' },
  titleBlock: { alignItems: 'center', flex: 1 },
  title: { fontSize: 18, fontWeight: '900', color: '#6A1B4D', letterSpacing: 1.2 },
  subTitle: { fontSize: 12, fontWeight: '800', color: COLORS.textSecondary, marginTop: 2 },
  centerArea: { flex: 1, justifyContent: 'space-evenly', paddingHorizontal: 18, paddingVertical: 6 },
  riddleCard: {
    backgroundColor: COLORS.unlockedTile,
    borderRadius: 20,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: COLORS.unlockedBorder,
    paddingVertical: 16,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginBottom: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.tintPurple,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 8,
  },
  badgeText: { fontSize: 11, fontWeight: '900', color: '#6A1B4D', letterSpacing: 1 },
  riddleText: {
    fontSize: 18,
    lineHeight: 25,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  optionsList: { gap: 8 },
  optionBtn: {
    backgroundColor: COLORS.unlockedTile,
    borderRadius: 14,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#D6B8E3',
    paddingVertical: 11,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  optionEliminated: {
    backgroundColor: COLORS.tintPurple,
    borderColor: '#DDD4E2',
    borderBottomWidth: 2,
    opacity: 0.45,
  },
  optionWrong: {
    backgroundColor: COLORS.tintRed,
    borderColor: COLORS.accentRed,
  },
  optionCorrect: {
    backgroundColor: '#2E7D32',
    borderColor: '#1B5E20',
  },
  optionText: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  pressed: { transform: [{ translateY: 2 }], borderBottomWidth: 2 },
  bottomDock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
    paddingTop: 4,
  },
  dockInfo: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary },
});
