import type { SurveyQuestion } from '../types/game';
import { EXTRA_FINAL_QUESTIONS, EXTRA_MAIN_QUESTIONS } from './extraQuestions';
import { EXPANDED_FINAL_QUESTIONS, EXPANDED_MAIN_QUESTIONS } from './expandedCategories';
import { MEGA_MAIN_QUESTIONS } from './megaMainQuestions';

/**
 * Full Feud Live survey bank (306 surveys across 50+ categories):
 * - 261 Main Round questions (6–8 answers each, summing to 100 points)
 * - 45 Top 10 Final Round questions (10 answers each, summing to 100 points)
 */
const CORE_QUESTIONS: SurveyQuestion[] = [
  // ================= MAIN ROUND QUESTIONS (15) =================
  {
    id: 'main-1',
    type: 'main',
    category: 'Daily Life',
    prompt: "Name something people do when they're stuck in traffic.",
    answers: [
      { id: 'm1-a1', rank: 1, text: 'Listen to music/radio', points: 34, synonyms: ['music', 'radio', 'podcast', 'listen to songs', 'turn up music', 'spotify', 'tunes'] },
      { id: 'm1-a2', rank: 2, text: 'Yell/curse', points: 22, synonyms: ['yell', 'curse', 'swear', 'scream', 'cuss', 'road rage', 'shout', 'get mad'] },
      { id: 'm1-a3', rank: 3, text: 'Check phone', points: 18, synonyms: ['phone', 'text', 'texting', 'call someone', 'scroll phone', 'look at phone', 'smartphone'] },
      { id: 'm1-a4', rank: 4, text: 'Sing', points: 12, synonyms: ['singing', 'karaoke', 'hum', 'belt out songs'] },
      { id: 'm1-a5', rank: 5, text: 'Eat/drink', points: 8, synonyms: ['eat', 'drink', 'snack', 'coffee', 'eating', 'drinking'] },
      { id: 'm1-a6', rank: 6, text: 'Honk horn', points: 6, synonyms: ['honk', 'beep', 'horn', 'honking', 'beep horn'] },
    ],
    botDecoys: ['do makeup', 'pick nose', 'sleep', 'read a book', 'drum steering wheel', 'people watch', 'take a detour', 'daydream'],
  },
  {
    id: 'main-2',
    type: 'main',
    category: 'Around the House',
    prompt: 'Name something you might find in a junk drawer.',
    answers: [
      { id: 'm2-a1', rank: 1, text: 'Batteries', points: 28, synonyms: ['battery', 'aa batteries', 'aaa batteries', 'dead batteries'] },
      { id: 'm2-a2', rank: 2, text: 'Pens/pencils', points: 22, synonyms: ['pen', 'pens', 'pencil', 'pencils', 'markers', 'sharpie'] },
      { id: 'm2-a3', rank: 3, text: 'Rubber bands', points: 17, synonyms: ['rubber band', 'rubberbands', 'elastic bands', 'elastics'] },
      { id: 'm2-a4', rank: 4, text: 'Tape', points: 13, synonyms: ['scotch tape', 'duct tape', 'masking tape', 'packing tape'] },
      { id: 'm2-a5', rank: 5, text: 'Scissors', points: 11, synonyms: ['shears', 'pair of scissors'] },
      { id: 'm2-a6', rank: 6, text: 'Paperclips', points: 9, synonyms: ['paperclip', 'paper clip', 'paper clips', 'binder clips'] },
    ],
    botDecoys: ['takeout menus', 'old receipts', 'spare keys', 'flashlight', 'coins', 'super glue', 'screwdriver', 'twist ties'],
  },
  {
    id: 'main-3',
    type: 'main',
    category: 'Work & Office',
    prompt: 'Name a reason someone might be late for work.',
    answers: [
      { id: 'm3-a1', rank: 1, text: 'Overslept', points: 38, synonyms: ['slept in', 'alarm didnt go off', 'alarm', 'sleeping', 'snooze', 'woke up late'] },
      { id: 'm3-a2', rank: 2, text: 'Traffic', points: 29, synonyms: ['traffic jam', 'accident', 'rush hour', 'road construction', 'gridlock'] },
      { id: 'm3-a3', rank: 3, text: 'Car trouble', points: 14, synonyms: ['flat tire', 'car broke down', 'car wont start', 'dead battery', 'out of gas', 'car'] },
      { id: 'm3-a4', rank: 4, text: 'Kids', points: 10, synonyms: ['children', 'baby', 'school dropoff', 'child', 'daycare', 'family'] },
      { id: 'm3-a5', rank: 5, text: 'Weather', points: 5, synonyms: ['rain', 'snow', 'storm', 'ice', 'blizzard', 'bad weather'] },
      { id: 'm3-a6', rank: 6, text: 'Sick', points: 4, synonyms: ['ill', 'doctor', 'not feeling well', 'flu', 'stomach ache', 'appointment'] },
    ],
    botDecoys: ['lost keys', 'coffee line', 'missed the bus', 'dog ate shoes', 'wardrobe malfunction', 'forgot lunch', 'long shower'],
  },
  {
    id: 'main-4',
    type: 'main',
    category: 'Morning Routine',
    prompt: 'Name the first thing most people do when they wake up.',
    answers: [
      { id: 'm4-a1', rank: 1, text: 'Check phone', points: 31, synonyms: ['phone', 'look at phone', 'turn off alarm', 'snooze', 'scroll phone', 'check messages'] },
      { id: 'm4-a2', rank: 2, text: 'Use the bathroom', points: 24, synonyms: ['pee', 'bathroom', 'restroom', 'toilet', 'go to the bathroom'] },
      { id: 'm4-a3', rank: 3, text: 'Brush teeth', points: 16, synonyms: ['teeth', 'wash face', 'toothbrush', 'oral hygiene'] },
      { id: 'm4-a4', rank: 4, text: 'Drink coffee', points: 13, synonyms: ['coffee', 'make coffee', 'tea', 'caffeine', 'espresso'] },
      { id: 'm4-a5', rank: 5, text: 'Stretch/yawn', points: 9, synonyms: ['stretch', 'yawn', 'stretching', 'yawning'] },
      { id: 'm4-a6', rank: 6, text: 'Take a shower', points: 7, synonyms: ['shower', 'bath', 'get dressed'] },
    ],
    botDecoys: ['feed the dog', 'make the bed', 'drink water', 'check the weather', 'hug partner', 'open curtains', 'work out'],
  },
  {
    id: 'main-5',
    type: 'main',
    category: 'Food & Drink',
    prompt: 'Name a popular topping people put on pizza.',
    answers: [
      { id: 'm5-a1', rank: 1, text: 'Pepperoni', points: 36, synonyms: ['pep', 'pepperonis'] },
      { id: 'm5-a2', rank: 2, text: 'Extra cheese', points: 19, synonyms: ['cheese', 'mozzarella', 'parmesan', 'cheesy'] },
      { id: 'm5-a3', rank: 3, text: 'Mushrooms', points: 14, synonyms: ['mushroom', 'shrooms'] },
      { id: 'm5-a4', rank: 4, text: 'Sausage', points: 12, synonyms: ['italian sausage', 'meat', 'pork sausage'] },
      { id: 'm5-a5', rank: 5, text: 'Onions', points: 7, synonyms: ['onion', 'red onion'] },
      { id: 'm5-a6', rank: 6, text: 'Peppers', points: 6, synonyms: ['green peppers', 'bell peppers', 'jalapenos', 'bell pepper'] },
      { id: 'm5-a7', rank: 7, text: 'Pineapple', points: 6, synonyms: ['hawaiian', 'ham and pineapple'] },
    ],
    botDecoys: ['olives', 'bacon', 'spinach', 'anchovies', 'chicken', 'ham', 'basil', 'garlic'],
  },
  {
    id: 'main-6',
    type: 'main',
    category: 'Travel',
    prompt: 'Name something people often forget to pack for a trip.',
    answers: [
      { id: 'm6-a1', rank: 1, text: 'Toothbrush', points: 30, synonyms: ['toothbrush and toothpaste', 'toothpaste', 'brush', 'dental floss'] },
      { id: 'm6-a2', rank: 2, text: 'Phone charger', points: 24, synonyms: ['charger', 'charging cable', 'cord', 'power bank'] },
      { id: 'm6-a3', rank: 3, text: 'Underwear', points: 16, synonyms: ['undies', 'boxers', 'panties', 'briefs'] },
      { id: 'm6-a4', rank: 4, text: 'Socks', points: 11, synonyms: ['sock', 'extra socks'] },
      { id: 'm6-a5', rank: 5, text: 'Deodorant', points: 8, synonyms: ['antiperspirant', 'toiletries', 'perfume'] },
      { id: 'm6-a6', rank: 6, text: 'Medications', points: 6, synonyms: ['medicine', 'pills', 'prescription', 'vitamins', 'meds'] },
      { id: 'm6-a7', rank: 7, text: 'Sunglasses', points: 5, synonyms: ['shades', 'glasses'] },
    ],
    botDecoys: ['passport', 'swimsuit', 'pajamas', 'razor', 'sunscreen', 'hairbrush', 'umbrella', 'jacket'],
  },
  {
    id: 'main-7',
    type: 'main',
    category: 'Everyday Habits',
    prompt: 'Name something people lose all the time.',
    answers: [
      { id: 'm7-a1', rank: 1, text: 'Keys', points: 35, synonyms: ['car keys', 'house keys', 'key', 'keychain'] },
      { id: 'm7-a2', rank: 2, text: 'Phone', points: 23, synonyms: ['cellphone', 'cell phone', 'smartphone', 'mobile', 'iphone'] },
      { id: 'm7-a3', rank: 3, text: 'Wallet/purse', points: 15, synonyms: ['wallet', 'purse', 'credit card', 'money', 'id'] },
      { id: 'm7-a4', rank: 4, text: 'Glasses', points: 11, synonyms: ['sunglasses', 'reading glasses', 'eyeglasses', 'shades'] },
      { id: 'm7-a5', rank: 5, text: 'TV remote', points: 9, synonyms: ['remote', 'remote control', 'clicker'] },
      { id: 'm7-a6', rank: 6, text: 'Socks', points: 7, synonyms: ['sock', 'one sock', 'hair ties'] },
    ],
    botDecoys: ['chapstick', 'pens', 'earbuds', 'airpods', 'umbrella', 'temper', 'mind', 'password'],
  },
  {
    id: 'main-8',
    type: 'main',
    category: 'Entertainment',
    prompt: 'Name something annoying people do at a movie theater.',
    answers: [
      { id: 'm8-a1', rank: 1, text: 'Talk loudly', points: 34, synonyms: ['talk', 'talking', 'chatting', 'whispering', 'spoil the movie'] },
      { id: 'm8-a2', rank: 2, text: 'Use their phone', points: 26, synonyms: ['phone', 'texting', 'bright screen', 'phone ringing', 'cellphone'] },
      { id: 'm8-a3', rank: 3, text: 'Kick your seat', points: 16, synonyms: ['kick seat', 'kicking chair', 'feet on seat', 'bump seat'] },
      { id: 'm8-a4', rank: 4, text: 'Chew loudly', points: 10, synonyms: ['eat loudly', 'crunch popcorn', 'slurp', 'noisy eating', 'smacking'] },
      { id: 'm8-a5', rank: 5, text: 'Arrive late', points: 8, synonyms: ['walk in late', 'get up repeatedly', 'walk in front', 'block view'] },
      { id: 'm8-a6', rank: 6, text: 'Bring crying baby', points: 6, synonyms: ['crying baby', 'loud kids', 'children crying', 'kids'] },
    ],
    botDecoys: ['hog the armrest', 'snore', 'spoil the ending', 'take shoes off', 'sit right next to you', 'laugh too loud'],
  },
  {
    id: 'main-9',
    type: 'main',
    category: 'Pets & Animals',
    prompt: 'Name something a dog loves to do.',
    answers: [
      { id: 'm9-a1', rank: 1, text: 'Go for a walk', points: 27, synonyms: ['walk', 'walking', 'walks', 'go outside', 'park'] },
      { id: 'm9-a2', rank: 2, text: 'Eat/get treats', points: 23, synonyms: ['eat', 'eating', 'treats', 'food', 'chew bone', 'bones'] },
      { id: 'm9-a3', rank: 3, text: 'Play fetch', points: 18, synonyms: ['fetch', 'chase ball', 'play', 'catch', 'tug of war', 'ball'] },
      { id: 'm9-a4', rank: 4, text: 'Sleep/nap', points: 13, synonyms: ['sleep', 'sleeping', 'nap', 'cuddle', 'snuggle'] },
      { id: 'm9-a5', rank: 5, text: 'Get belly rubs', points: 10, synonyms: ['belly rub', 'pets', 'petting', 'scratches', 'cuddles'] },
      { id: 'm9-a6', rank: 6, text: 'Ride in the car', points: 5, synonyms: ['car ride', 'stick head out window', 'car'] },
      { id: 'm9-a7', rank: 7, text: 'Bark/chase squirrels', points: 4, synonyms: ['bark', 'barking', 'chase squirrels', 'chase cats', 'dig'] },
    ],
    botDecoys: ['lick faces', 'wag tail', 'roll in mud', 'swim', 'sniff everything', 'chew shoes', 'jump on guests'],
  },
  {
    id: 'main-10',
    type: 'main',
    category: 'Health & Fitness',
    prompt: 'Name a common New Year’s resolution.',
    answers: [
      { id: 'm10-a1', rank: 1, text: 'Lose weight', points: 33, synonyms: ['diet', 'get in shape', 'shed pounds', 'slim down'] },
      { id: 'm10-a2', rank: 2, text: 'Exercise more', points: 25, synonyms: ['work out', 'go to the gym', 'gym', 'workout', 'run', 'fitness'] },
      { id: 'm10-a3', rank: 3, text: 'Save money', points: 17, synonyms: ['budget', 'spend less', 'pay off debt', 'money', 'invest'] },
      { id: 'm10-a4', rank: 4, text: 'Eat healthier', points: 11, synonyms: ['eat healthy', 'healthy eating', 'cook more', 'cut sugar', 'no junk food'] },
      { id: 'm10-a5', rank: 5, text: 'Quit smoking/drinking', points: 8, synonyms: ['quit smoking', 'stop smoking', 'drink less', 'dry january', 'quit bad habit'] },
      { id: 'm10-a6', rank: 6, text: 'Read more', points: 6, synonyms: ['read books', 'reading', 'learn a skill', 'travel more'] },
    ],
    botDecoys: ['sleep more', 'call family', 'less screen time', 'be kinder', 'get organized', 'find a new job', 'drink more water'],
  },
  {
    id: 'main-11',
    type: 'main',
    category: 'Chores & Home',
    prompt: 'Name a household chore that people hate doing the most.',
    answers: [
      { id: 'm11-a1', rank: 1, text: 'Washing dishes', points: 29, synonyms: ['dishes', 'do dishes', 'empty dishwasher', 'cleaning dishes'] },
      { id: 'm11-a2', rank: 2, text: 'Cleaning the bathroom', points: 24, synonyms: ['bathroom', 'scrubbing toilet', 'clean toilet', 'toilet', 'shower'] },
      { id: 'm11-a3', rank: 3, text: 'Doing laundry', points: 18, synonyms: ['laundry', 'folding clothes', 'ironing', 'wash clothes', 'folding laundry'] },
      { id: 'm11-a4', rank: 4, text: 'Vacuuming', points: 12, synonyms: ['vacuum', 'sweeping', 'mopping', 'floors'] },
      { id: 'm11-a5', rank: 5, text: 'Taking out the trash', points: 9, synonyms: ['trash', 'garbage', 'take out garbage', 'rubbish'] },
      { id: 'm11-a6', rank: 6, text: 'Mowing the lawn', points: 8, synonyms: ['mow lawn', 'yard work', 'weeding', 'cutting grass', 'mowing'] },
    ],
    botDecoys: ['dusting', 'washing windows', 'making the bed', 'cleaning the oven', 'grocery shopping', 'cleaning fridge', 'scooping litter'],
  },
  {
    id: 'main-12',
    type: 'main',
    category: 'Places & Outings',
    prompt: 'Name a place where people have to wait in a long line.',
    answers: [
      { id: 'm12-a1', rank: 1, text: 'DMV', points: 31, synonyms: ['department of motor vehicles', 'license office', 'rmv'] },
      { id: 'm12-a2', rank: 2, text: 'Airport/TSA', points: 22, synonyms: ['airport', 'tsa', 'security', 'airport security', 'check in'] },
      { id: 'm12-a3', rank: 3, text: 'Grocery store', points: 16, synonyms: ['supermarket', 'checkout', 'store', 'walmart', 'costco', 'target'] },
      { id: 'm12-a4', rank: 4, text: 'Theme park', points: 13, synonyms: ['amusement park', 'disney', 'disneyland', 'roller coaster', 'rides'] },
      { id: 'm12-a5', rank: 5, text: 'Post office', points: 7, synonyms: ['usps', 'mail', 'ups'] },
      { id: 'm12-a6', rank: 6, text: 'Bathroom/restroom', points: 6, synonyms: ['bathroom', 'restroom', 'concert bathroom', 'toilet'] },
      { id: 'm12-a7', rank: 7, text: 'Restaurant/drive-thru', points: 5, synonyms: ['restaurant', 'drive thru', 'coffee shop', 'starbucks', 'fast food'] },
    ],
    botDecoys: ['bank', 'doctor office', 'emergency room', 'concert', 'voting booth', 'black friday', 'nightclub', 'gas station'],
  },
  {
    id: 'main-13',
    type: 'main',
    category: 'Kitchen & Pantry',
    prompt: 'Name something you almost always find in a refrigerator.',
    answers: [
      { id: 'm13-a1', rank: 1, text: 'Milk', points: 32, synonyms: ['almond milk', 'oat milk', 'dairy'] },
      { id: 'm13-a2', rank: 2, text: 'Eggs', points: 21, synonyms: ['egg', 'carton of eggs'] },
      { id: 'm13-a3', rank: 3, text: 'Butter', points: 14, synonyms: ['margarine', 'stick of butter'] },
      { id: 'm13-a4', rank: 4, text: 'Cheese', points: 12, synonyms: ['cheddar', 'shredded cheese', 'cheese slices'] },
      { id: 'm13-a5', rank: 5, text: 'Ketchup/condiments', points: 10, synonyms: ['ketchup', 'mustard', 'mayo', 'mayonnaise', 'condiments', 'salad dressing', 'sauce'] },
      { id: 'm13-a6', rank: 6, text: 'Leftovers', points: 6, synonyms: ['old food', 'takeout', 'tupperware'] },
      { id: 'm13-a7', rank: 7, text: 'Vegetables/fruit', points: 5, synonyms: ['veggies', 'vegetables', 'fruit', 'lettuce', 'carrots', 'apples', 'produce'] },
    ],
    botDecoys: ['orange juice', 'soda', 'water', 'beer', 'baking soda', 'jam', 'pickles', 'lunch meat'],
  },
  {
    id: 'main-14',
    type: 'main',
    category: 'Social Life',
    prompt: 'Name a classic excuse people use to cancel plans.',
    answers: [
      { id: 'm14-a1', rank: 1, text: 'Feeling sick', points: 37, synonyms: ['sick', 'headache', 'migraine', 'not feeling well', 'stomach ache', 'ill', 'cold'] },
      { id: 'm14-a2', rank: 2, text: 'Stuck at work', points: 21, synonyms: ['work', 'working late', 'overtime', 'boss called', 'busy with work'] },
      { id: 'm14-a3', rank: 3, text: 'Family emergency', points: 16, synonyms: ['family', 'emergency', 'kids are sick', 'babysitter cancelled', 'kids'] },
      { id: 'm14-a4', rank: 4, text: 'Too tired', points: 11, synonyms: ['tired', 'exhausted', 'fell asleep', 'need sleep', 'long day'] },
      { id: 'm14-a5', rank: 5, text: 'Car trouble', points: 9, synonyms: ['flat tire', 'car broke down', 'no ride', 'car'] },
      { id: 'm14-a6', rank: 6, text: 'Bad weather', points: 6, synonyms: ['weather', 'raining', 'snowing', 'storm'] },
    ],
    botDecoys: ['double booked', 'forgot', 'pet is sick', 'no money', 'waiting for delivery', 'traffic', 'social battery dead'],
  },
  {
    id: 'main-15',
    type: 'main',
    category: 'Holidays & Fun',
    prompt: 'Name something people bring to the beach.',
    answers: [
      { id: 'm15-a1', rank: 1, text: 'Towel', points: 29, synonyms: ['beach towel', 'towels', 'blanket'] },
      { id: 'm15-a2', rank: 2, text: 'Sunscreen', points: 24, synonyms: ['sunblock', 'sun screen', 'lotion', 'tanning lotion', 'spf'] },
      { id: 'm15-a3', rank: 3, text: 'Umbrella', points: 14, synonyms: ['beach umbrella', 'shade', 'tent', 'canopy'] },
      { id: 'm15-a4', rank: 4, text: 'Cooler/drinks', points: 12, synonyms: ['cooler', 'water', 'drinks', 'snacks', 'food', 'ice chest', 'beer'] },
      { id: 'm15-a5', rank: 5, text: 'Beach chair', points: 9, synonyms: ['chair', 'chairs', 'folding chair', 'lounger'] },
      { id: 'm15-a6', rank: 6, text: 'Sunglasses', points: 7, synonyms: ['shades', 'hat', 'sun hat'] },
      { id: 'm15-a7', rank: 7, text: 'Swimsuit', points: 5, synonyms: ['bathing suit', 'bikini', 'trunks', 'flip flops', 'sandals'] },
    ],
    botDecoys: ['beach ball', 'book', 'speaker', 'sand toys', 'boogie board', 'bucket', 'frisbee', 'goggles'],
  },

  // ================= TOP 10 FINAL ROUND QUESTIONS (5) =================
  {
    id: 'final-1',
    type: 'final',
    category: 'Top 10 Challenge',
    prompt: 'Name a classic comfort food people crave on a rainy day.',
    answers: [
      { id: 'f1-a1', rank: 1, text: 'Soup', points: 22, synonyms: ['chicken noodle soup', 'tomato soup', 'ramen', 'broth', 'chili'] },
      { id: 'f1-a2', rank: 2, text: 'Grilled cheese', points: 16, synonyms: ['grilled cheese sandwich', 'cheese toastie', 'cheese sandwich'] },
      { id: 'f1-a3', rank: 3, text: 'Mac and cheese', points: 14, synonyms: ['macaroni and cheese', 'mac n cheese', 'macaroni'] },
      { id: 'f1-a4', rank: 4, text: 'Pizza', points: 11, synonyms: ['pepperoni pizza', 'cheese pizza', 'slice'] },
      { id: 'f1-a5', rank: 5, text: 'Ice cream', points: 9, synonyms: ['gelato', 'sundae', 'ben and jerrys'] },
      { id: 'f1-a6', rank: 6, text: 'Pasta/spaghetti', points: 8, synonyms: ['pasta', 'spaghetti', 'lasagna', 'noodles', 'fettuccine'] },
      { id: 'f1-a7', rank: 7, text: 'Mashed potatoes', points: 7, synonyms: ['potatoes', 'french fries', 'fries', 'baked potato'] },
      { id: 'f1-a8', rank: 8, text: 'Fried chicken', points: 5, synonyms: ['chicken', 'chicken tenders', 'nuggets', 'wings'] },
      { id: 'f1-a9', rank: 9, text: 'Hot chocolate', points: 4, synonyms: ['cocoa', 'hot cocoa', 'tea', 'coffee'] },
      { id: 'f1-a10', rank: 10, text: 'Cookies/brownies', points: 4, synonyms: ['cookies', 'brownies', 'cake', 'chocolate', 'pie', 'donuts'] },
    ],
    botDecoys: ['tacos', 'burgers', 'meatloaf', 'pancakes', 'waffles', 'pot pie', 'oatmeal', 'stew', 'popcorn', 'dumplings'],
  },
  {
    id: 'final-2',
    type: 'final',
    category: 'Top 10 Challenge',
    prompt: 'Name something you find in almost every bedroom.',
    answers: [
      { id: 'f2-a1', rank: 1, text: 'Bed', points: 24, synonyms: ['mattress', 'bedframe', 'bunk bed'] },
      { id: 'f2-a2', rank: 2, text: 'Pillows', points: 14, synonyms: ['pillow', 'throw pillows'] },
      { id: 'f2-a3', rank: 3, text: 'Dresser/closet', points: 12, synonyms: ['dresser', 'closet', 'wardrobe', 'chest of drawers', 'clothes'] },
      { id: 'f2-a4', rank: 4, text: 'Nightstand', points: 11, synonyms: ['bedside table', 'end table', 'night table'] },
      { id: 'f2-a5', rank: 5, text: 'Lamp', points: 9, synonyms: ['light', 'nightstand lamp', 'lighting'] },
      { id: 'f2-a6', rank: 6, text: 'Blanket/sheets', points: 8, synonyms: ['blanket', 'blankets', 'comforter', 'duvet', 'sheets', 'quilt'] },
      { id: 'f2-a7', rank: 7, text: 'Alarm clock', points: 7, synonyms: ['clock', 'phone charger', 'watch'] },
      { id: 'f2-a8', rank: 8, text: 'Mirror', points: 6, synonyms: ['vanity', 'full length mirror'] },
      { id: 'f2-a9', rank: 9, text: 'TV', points: 5, synonyms: ['television', 'screen'] },
      { id: 'f2-a10', rank: 10, text: 'Laundry basket', points: 4, synonyms: ['hamper', 'dirty clothes', 'laundry', 'rug', 'curtains'] },
    ],
    botDecoys: ['fan', 'chair', 'books', 'plants', 'trash can', 'tissue box', 'carpet', 'desk', 'pictures', 'window'],
  },
  {
    id: 'final-3',
    type: 'final',
    category: 'Top 10 Challenge',
    prompt: 'Name something people buy as soon as they win the lottery.',
    answers: [
      { id: 'f3-a1', rank: 1, text: 'House/mansion', points: 25, synonyms: ['house', 'mansion', 'home', 'real estate', 'dream house', 'villa'] },
      { id: 'f3-a2', rank: 2, text: 'Sports car', points: 18, synonyms: ['car', 'cars', 'ferrari', 'lamborghini', 'luxury car', 'new car', 'truck'] },
      { id: 'f3-a3', rank: 3, text: 'Vacation/travel', points: 13, synonyms: ['vacation', 'trip', 'travel', 'world tour', 'cruise', 'flights'] },
      { id: 'f3-a4', rank: 4, text: 'Pay off debt', points: 11, synonyms: ['debt', 'mortgage', 'student loans', 'bills', 'loans'] },
      { id: 'f3-a5', rank: 5, text: 'Boat/yacht', points: 8, synonyms: ['boat', 'yacht', 'sail boat'] },
      { id: 'f3-a6', rank: 6, text: 'Investments/stocks', points: 7, synonyms: ['stocks', 'invest', 'investments', 'crypto', 'gold', 'business'] },
      { id: 'f3-a7', rank: 7, text: 'Jewelry/watches', points: 6, synonyms: ['jewelry', 'diamonds', 'rolex', 'watch', 'ring', 'necklace'] },
      { id: 'f3-a8', rank: 8, text: 'Designer clothes', points: 5, synonyms: ['clothes', 'shoes', 'shopping spree', 'wardrobe', 'handbags'] },
      { id: 'f3-a9', rank: 9, text: 'Gifts for family', points: 4, synonyms: ['family', 'charity', 'donate', 'parents house', 'help family'] },
      { id: 'f3-a10', rank: 10, text: 'Private jet/island', points: 3, synonyms: ['private jet', 'plane', 'jet', 'island', 'private island'] },
    ],
    botDecoys: ['lawyer', 'financial advisor', 'personal chef', 'dog', 'pool', 'helicopter', 'gaming pc', 'art', 'golf course'],
  },
  {
    id: 'final-4',
    type: 'final',
    category: 'Top 10 Challenge',
    prompt: 'Name a classic item people buy at a grocery store.',
    answers: [
      { id: 'f4-a1', rank: 1, text: 'Milk', points: 19, synonyms: ['dairy', 'oat milk', 'almond milk'] },
      { id: 'f4-a2', rank: 2, text: 'Bread', points: 16, synonyms: ['loaf of bread', 'bagels', 'buns', 'rolls'] },
      { id: 'f4-a3', rank: 3, text: 'Eggs', points: 14, synonyms: ['egg', 'dozen eggs'] },
      { id: 'f4-a4', rank: 4, text: 'Fruit', points: 11, synonyms: ['apples', 'bananas', 'berries', 'oranges', 'grapes', 'produce'] },
      { id: 'f4-a5', rank: 5, text: 'Vegetables', points: 10, synonyms: ['veggies', 'lettuce', 'salad', 'tomatoes', 'broccoli', 'carrots', 'onions'] },
      { id: 'f4-a6', rank: 6, text: 'Meat/chicken', points: 9, synonyms: ['chicken', 'beef', 'steak', 'meat', 'bacon', 'pork', 'turkey'] },
      { id: 'f4-a7', rank: 7, text: 'Cheese', points: 7, synonyms: ['cheddar', 'mozzarella'] },
      { id: 'f4-a8', rank: 8, text: 'Cereal', points: 5, synonyms: ['oatmeal', 'breakfast'] },
      { id: 'f4-a9', rank: 9, text: 'Chips/snacks', points: 5, synonyms: ['chips', 'snacks', 'crackers', 'cookies', 'popcorn'] },
      { id: 'f4-a10', rank: 10, text: 'Toilet paper', points: 4, synonyms: ['paper towels', 'tp', 'tissues', 'loo roll'] },
    ],
    botDecoys: ['coffee', 'soda', 'water', 'rice', 'soup', 'ice cream', 'yogurt', 'juice', 'peanut butter', 'soap'],
  },
  {
    id: 'final-5',
    type: 'final',
    category: 'Top 10 Challenge',
    prompt: 'Name something people do to relax after a long day.',
    answers: [
      { id: 'f5-a1', rank: 1, text: 'Watch TV/Netflix', points: 23, synonyms: ['watch tv', 'tv', 'netflix', 'movies', 'streaming', 'shows', 'youtube'] },
      { id: 'f5-a2', rank: 2, text: 'Take a bath/shower', points: 16, synonyms: ['bath', 'shower', 'hot bath', 'bubble bath', 'hot shower'] },
      { id: 'f5-a3', rank: 3, text: 'Sleep/nap', points: 13, synonyms: ['sleep', 'nap', 'go to bed', 'lie down', 'rest'] },
      { id: 'f5-a4', rank: 4, text: 'Have a drink', points: 11, synonyms: ['wine', 'beer', 'drink', 'cocktail', 'tea', 'glass of wine'] },
      { id: 'f5-a5', rank: 5, text: 'Read a book', points: 9, synonyms: ['read', 'reading', 'book', 'books'] },
      { id: 'f5-a6', rank: 6, text: 'Listen to music', points: 8, synonyms: ['music', 'podcast', 'podcasts', 'radio'] },
      { id: 'f5-a7', rank: 7, text: 'Play video games', points: 7, synonyms: ['video games', 'gaming', 'play games', 'xbox', 'playstation'] },
      { id: 'f5-a8', rank: 8, text: 'Scroll on phone', points: 5, synonyms: ['phone', 'social media', 'tiktok', 'scroll'] },
      { id: 'f5-a9', rank: 9, text: 'Eat/order takeout', points: 4, synonyms: ['eat', 'dinner', 'takeout', 'snack', 'food', 'cook'] },
      { id: 'f5-a10', rank: 10, text: 'Exercise/yoga', points: 4, synonyms: ['exercise', 'yoga', 'walk', 'meditate', 'meditation', 'stretch', 'gym'] },
    ],
    botDecoys: ['pet the dog', 'call a friend', 'get a massage', 'journal', 'sit on couch', 'sit outside', 'knit', 'draw', 'hot tub'],
  },
];

export const QUESTION_BANK: SurveyQuestion[] = [
  ...CORE_QUESTIONS,
  ...EXTRA_MAIN_QUESTIONS,
  ...EXPANDED_MAIN_QUESTIONS,
  ...MEGA_MAIN_QUESTIONS,
  ...EXTRA_FINAL_QUESTIONS,
  ...EXPANDED_FINAL_QUESTIONS,
];

export const MAIN_QUESTIONS = QUESTION_BANK.filter((q) => q.type === 'main');
export const FINAL_QUESTIONS = QUESTION_BANK.filter((q) => q.type === 'final');

export interface SurveyCategorySummary {
  name: string;
  count: number;
}

export const MAIN_CATEGORIES: SurveyCategorySummary[] = (() => {
  const counts = new Map<string, number>();
  for (const q of MAIN_QUESTIONS) {
    counts.set(q.category, (counts.get(q.category) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name));
})();

export function getMainQuestionsByCategories(selectedCategories?: string[]): SurveyQuestion[] {
  if (!selectedCategories || selectedCategories.length === 0) {
    return MAIN_QUESTIONS;
  }
  const selectedSet = new Set(selectedCategories);
  const filtered = MAIN_QUESTIONS.filter((q) => selectedSet.has(q.category));
  return filtered.length > 0 ? filtered : MAIN_QUESTIONS;
}

export function getFinalQuestionsByCategories(selectedCategories?: string[]): SurveyQuestion[] {
  if (!selectedCategories || selectedCategories.length === 0) {
    return FINAL_QUESTIONS;
  }
  const selectedSet = new Set(selectedCategories);
  const filtered = FINAL_QUESTIONS.filter((q) => {
    const normalized = q.category.replace(/^Top 10\s*·\s*/i, '').trim();
    return selectedSet.has(q.category) || selectedSet.has(normalized);
  });
  return filtered.length > 0 ? filtered : FINAL_QUESTIONS;
}

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const FEUD_CATEGORY_TRACKER_STORAGE_KEY = 'feudint_category_tracker_v1';

export interface FeudCategoryTrackerState {
  usedMainCategories: string[];
  usedFinalCategories: string[];
  usedQuestionIds: string[];
}

function defaultTrackerState(): FeudCategoryTrackerState {
  return {
    usedMainCategories: [],
    usedFinalCategories: [],
    usedQuestionIds: [],
  };
}

export function loadFeudCategoryTracker(): FeudCategoryTrackerState {
  if (typeof window === 'undefined') return defaultTrackerState();
  try {
    const raw = window.localStorage.getItem(FEUD_CATEGORY_TRACKER_STORAGE_KEY);
    if (!raw) return defaultTrackerState();
    const parsed = JSON.parse(raw) as Partial<FeudCategoryTrackerState>;
    return {
      usedMainCategories: Array.isArray(parsed.usedMainCategories)
        ? parsed.usedMainCategories.filter((x): x is string => typeof x === 'string')
        : [],
      usedFinalCategories: Array.isArray(parsed.usedFinalCategories)
        ? parsed.usedFinalCategories.filter((x): x is string => typeof x === 'string')
        : [],
      usedQuestionIds: Array.isArray(parsed.usedQuestionIds)
        ? parsed.usedQuestionIds.filter((x): x is string => typeof x === 'string')
        : [],
    };
  } catch {
    return defaultTrackerState();
  }
}

export function saveFeudCategoryTracker(state: FeudCategoryTrackerState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FEUD_CATEGORY_TRACKER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetFeudCategoryTracker(): void {
  saveFeudCategoryTracker(defaultTrackerState());
}

export function getFeudCategoryCycleStatus(selectedCategories?: string[]): {
  usedCount: number;
  totalCount: number;
  remainingCount: number;
} {
  const pool = getMainQuestionsByCategories(selectedCategories);
  const categories = Array.from(new Set(pool.map((q) => q.category)));
  const tracker = loadFeudCategoryTracker();
  const usedSet = new Set(tracker.usedMainCategories);
  const usedCount = categories.filter((c) => usedSet.has(c)).length;
  return {
    usedCount,
    totalCount: categories.length,
    remainingCount: Math.max(0, categories.length - usedCount),
  };
}

/**
 * Picks the next survey question guaranteeing that NO category is repeated
 * until every eligible category in the active pool has been used once.
 * Within each category, questions are also tracked to avoid repeats.
 */
export function pickNextUniqueCategoryQuestion(
  pool: SurveyQuestion[],
  type: 'main' | 'final',
  lastCategory?: string | null,
): SurveyQuestion {
  const fallbackPool = pool.length > 0 ? pool : type === 'main' ? MAIN_QUESTIONS : FINAL_QUESTIONS;
  const tracker = loadFeudCategoryTracker();
  const usedCatKey = type === 'main' ? 'usedMainCategories' : 'usedFinalCategories';
  const usedCategories = new Set(tracker[usedCatKey]);
  const usedQuestionIds = new Set(tracker.usedQuestionIds);

  // Group eligible questions by category
  const byCategory = new Map<string, SurveyQuestion[]>();
  for (const q of fallbackPool) {
    const list = byCategory.get(q.category) ?? [];
    list.push(q);
    byCategory.set(q.category, list);
  }

  const allCategories = Array.from(byCategory.keys());
  let unusedCategories = allCategories.filter((cat) => !usedCategories.has(cat));

  // Once every eligible category has been used, reset the cycle for this pool
  if (unusedCategories.length === 0) {
    for (const cat of allCategories) {
      usedCategories.delete(cat);
    }
    unusedCategories = [...allCategories];
  }

  // When starting a fresh cycle with 2+ categories, avoid immediately repeating the previous round's category
  let candidateCategories = unusedCategories;
  if (lastCategory && candidateCategories.length > 1) {
    const withoutLast = candidateCategories.filter((cat) => cat !== lastCategory);
    if (withoutLast.length > 0) {
      candidateCategories = withoutLast;
    }
  }

  const chosenCategory =
    candidateCategories[Math.floor(Math.random() * candidateCategories.length)];
  const categoryQuestions = byCategory.get(chosenCategory) ?? fallbackPool;

  let unusedQuestions = categoryQuestions.filter((q) => !usedQuestionIds.has(q.id));
  if (unusedQuestions.length === 0) {
    for (const q of categoryQuestions) {
      usedQuestionIds.delete(q.id);
    }
    unusedQuestions = [...categoryQuestions];
  }

  const chosenQuestion =
    unusedQuestions[Math.floor(Math.random() * unusedQuestions.length)];

  usedCategories.add(chosenCategory);
  usedQuestionIds.add(chosenQuestion.id);

  saveFeudCategoryTracker({
    ...tracker,
    [usedCatKey]: Array.from(usedCategories),
    usedQuestionIds: Array.from(usedQuestionIds),
  });

  return chosenQuestion;
}
