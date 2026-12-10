import type { SurveyQuestion } from '../types/game';

type AnswerTuple = [label: string, points: number, synonyms: string[]];

function mkMain(
  id: string,
  category: string,
  prompt: string,
  answers: AnswerTuple[],
  botDecoys: string[]
): SurveyQuestion {
  return {
    id,
    type: 'main',
    category,
    prompt,
    answers: answers.map(([label, points, synonyms], idx) => ({
      id: `${id}_a${idx + 1}`,
      rank: idx + 1,
      text: label,
      points,
      synonyms,
    })),
    botDecoys,
  };
}

/**
 * 125 brand-new Main Round surveys for Feud Live (expanding Main Rounds from 136 to 261).
 * Every question's answer points sum to exactly 100 with generous TikTok LIVE chat synonyms.
 */
export const MEGA_MAIN_QUESTIONS: SurveyQuestion[] = [
  // ==================== EVERYDAY LIFE & HABITS ====================
  mkMain(
    'm_mega_001',
    'Everyday Life',
    'Name something people do right before going to bed.',
    [
      ['Brush Teeth', 32, ['brush', 'teeth', 'toothbrush', 'floss', 'wash face']],
      ['Check Phone', 24, ['phone', 'scroll', 'tiktok', 'text', 'social media', 'set alarm']],
      ['Watch TV', 15, ['tv', 'netflix', 'show', 'youtube', 'movie']],
      ['Read a Book', 11, ['read', 'book', 'reading', 'kindle']],
      ['Use the Bathroom', 8, ['bathroom', 'pee', 'toilet', 'restroom']],
      ['Lock Doors', 5, ['lock', 'doors', 'check locks', 'turn off lights', 'lights']],
      ['Drink Water', 5, ['water', 'drink', 'tea', 'glass of water']],
    ],
    ['vacuum', 'mow lawn', 'paint wall', 'bake bread']
  ),
  mkMain(
    'm_mega_002',
    'Everyday Life',
    'Name something people procrastinate doing for weeks.',
    [
      ['Folding Laundry', 28, ['laundry', 'fold clothes', 'clothes', 'washing', 'ironing']],
      ['Cleaning / Organizing', 22, ['clean', 'cleaning', 'closet', 'garage', 'tidy', 'organize']],
      ['Doctor / Dentist Visit', 16, ['doctor', 'dentist', 'appointment', 'checkup']],
      ['Paying Bills / Taxes', 13, ['taxes', 'bills', 'paperwork', 'budget', 'emails']],
      ['Home Repairs', 9, ['fix', 'repairs', 'diy', 'chores', 'car wash']],
      ['Returning Packages', 7, ['returns', 'return', 'package', 'post office', 'mail']],
      ['Working Out', 5, ['gym', 'exercise', 'workout', 'diet']],
    ],
    ['eating cake', 'napping', 'watching movies', 'opening gifts']
  ),
  mkMain(
    'm_mega_003',
    'Everyday Life',
    'Name something that instantly puts people in a good mood.',
    [
      ['Music / Favorite Song', 26, ['music', 'song', 'singing', 'playlist', 'dancing']],
      ['Good Food / Coffee', 21, ['food', 'coffee', 'chocolate', 'pizza', 'ice cream', 'snacks']],
      ['Payday / Money', 17, ['money', 'payday', 'cash', 'bonus', 'getting paid']],
      ['Sunny Weather', 13, ['sun', 'sunshine', 'sunny', 'warm weather', 'nice weather']],
      ['Pets / Dogs', 10, ['dog', 'cat', 'pet', 'puppy', 'puppies']],
      ['Compliments / Hugs', 8, ['compliment', 'hug', 'smile', 'love', 'friends']],
      ['Friday / Weekend', 5, ['friday', 'weekend', 'day off', 'vacation', 'sleep']],
    ],
    ['traffic jam', 'flat tire', 'spam call', 'paper cut']
  ),
  mkMain(
    'm_mega_004',
    'Everyday Life',
    'Name something people carry in their purse, bag, or backpack.',
    [
      ['Wallet / Money', 29, ['wallet', 'purse', 'cash', 'cards', 'money', 'id']],
      ['Keys', 20, ['keys', 'car keys', 'house keys']],
      ['Phone / Charger', 17, ['phone', 'charger', 'power bank', 'earbuds', 'headphones']],
      ['Lip Balm / Makeup', 13, ['chapstick', 'lip balm', 'lipstick', 'makeup', 'gloss']],
      ['Tissues / Wipes', 8, ['tissues', 'kleenex', 'wipes', 'hand sanitizer', 'sanitizer']],
      ['Gum / Mints', 7, ['gum', 'mints', 'snacks', 'candy']],
      ['Pen / Notebook', 6, ['pen', 'notebook', 'receipts', 'sunglasses', 'water bottle']],
    ],
    ['toaster', 'bowling ball', 'microwave', 'lawnmower']
  ),
  mkMain(
    'm_mega_005',
    'Everyday Life',
    'Name a sound that immediately wakes people up at night.',
    [
      ['Alarm Clock', 25, ['alarm', 'phone alarm', 'clock', 'smoke alarm', 'fire alarm']],
      ['Dog Barking / Pet', 22, ['dog', 'bark', 'barking', 'cat', 'pet vomiting', 'meow']],
      ['Baby Crying', 17, ['baby', 'crying', 'kid', 'child']],
      ['Thunder / Storm', 13, ['thunder', 'storm', 'rain', 'wind', 'lightning']],
      ['Strange Noise / Creak', 10, ['creak', 'footsteps', 'knock', 'door', 'bang', 'crash']],
      ['Snoring', 7, ['snore', 'snoring', 'partner']],
      ['Sirens / Car Alarm', 6, ['siren', 'police', 'ambulance', 'car alarm', 'horn']],
    ],
    ['butterfly', 'feather', 'snow falling', 'whispering tree']
  ),
  mkMain(
    'm_mega_006',
    'Everyday Life',
    'Name something people do while waiting on hold on the phone.',
    [
      ['Put on Speakerphone', 28, ['speaker', 'speakerphone', 'put phone down']],
      ['Scroll Phone / Internet', 23, ['scroll', 'browse', 'phone', 'games', 'tiktok', 'text']],
      ['Do Chores / Clean', 17, ['clean', 'dishes', 'chores', 'fold laundry', 'multitask']],
      ['Watch TV', 12, ['tv', 'youtube', 'netflix', 'show']],
      ['Pace Around', 9, ['pace', 'walk', 'walk around', 'pacing']],
      ['Sing / Dance to Hold Music', 6, ['sing', 'hum', 'dance', 'hold music']],
      ['Sigh / Complain', 5, ['complain', 'yell', 'curse', 'sigh', 'hang up']],
    ],
    ['take a nap', 'go swimming', 'cut hair', 'play piano']
  ),
  mkMain(
    'm_mega_007',
    'Everyday Life',
    'Name something people keep on their nightstand.',
    [
      ['Phone / Charger', 31, ['phone', 'charger', 'cable', 'ipad']],
      ['Lamp', 21, ['lamp', 'light', 'nightlight']],
      ['Glass of Water', 16, ['water', 'cup', 'bottle', 'water bottle', 'drink']],
      ['Alarm Clock', 11, ['clock', 'alarm', 'alarm clock', 'watch']],
      ['Book / Glasses', 9, ['book', 'glasses', 'reading glasses', 'kindle']],
      ['Tissues / Lip Balm', 7, ['tissues', 'chapstick', 'lotion', 'lip balm']],
      ['Medication / Remote', 5, ['meds', 'pills', 'medicine', 'remote', 'tv remote']],
    ],
    ['bicycle', 'frying pan', 'garden hose', 'skateboard']
  ),
  mkMain(
    'm_mega_008',
    'Everyday Life',
    'Name something people hate sharing.',
    [
      ['Food / Fries', 30, ['food', 'fries', 'dessert', 'snacks', 'pizza', 'drink']],
      ['Toothbrush', 21, ['toothbrush', 'razor', 'deodorant', 'makeup']],
      ['Bed / Blanket', 15, ['bed', 'blanket', 'covers', 'pillow', 'sheets']],
      ['Phone / Password', 13, ['phone', 'password', 'passwords', 'netflix', 'account']],
      ['Car', 9, ['car', 'vehicle', 'truck']],
      ['Money / Clothes', 7, ['money', 'clothes', 'hoodie', 'shoes']],
      ['Bathroom', 5, ['bathroom', 'toilet', 'shower', 'charger']],
    ],
    ['sunlight', 'sidewalk', 'rain', 'oxygen']
  ),
  mkMain(
    'm_mega_009',
    'Everyday Life',
    'Name something people whisper about in public.',
    [
      ['Gossip / Other People', 34, ['gossip', 'people', 'someone', 'strangers', 'drama']],
      ['Embarrassing Outfit / Look', 19, ['outfit', 'clothes', 'hair', 'looks', 'wardrobe']],
      ['Secrets / Surprises', 16, ['secrets', 'secret', 'surprise', 'gift']],
      ['Money / Prices', 12, ['money', 'prices', 'expensive', 'bill', 'salary']],
      ['Bathroom / Bodily Issues', 9, ['bathroom', 'fart', 'gas', 'fly down', 'booger']],
      ['Bad Food / Service', 6, ['food', 'service', 'waiter', 'restaurant']],
      ['Leaving Early', 4, ['leaving', 'bored', 'want to go home', 'escape']],
    ],
    ['weather report', 'bus schedule', 'math homework', 'grocery list']
  ),
  mkMain(
    'm_mega_010',
    'Everyday Life',
    'Name something people always say they will start on Monday.',
    [
      ['Diet / Healthy Eating', 39, ['diet', 'eating healthy', 'healthy', 'eat clean', 'no sugar']],
      ['Exercise / Gym', 29, ['gym', 'workout', 'exercise', 'running', 'working out']],
      ['Saving Money / Budget', 12, ['budget', 'saving', 'save money', 'no spending']],
      ['Quitting a Bad Habit', 8, ['quit smoking', 'no alcohol', 'quit', 'sober', 'no soda']],
      ['Waking Up Early', 6, ['wake up early', 'sleep schedule', 'morning routine', 'bed early']],
      ['Cleaning / Project', 6, ['clean', 'organize', 'studying', 'homework', 'project']],
    ],
    ['buying pizza', 'sleeping in', 'watching cartoons', 'gaming']
  ),
  mkMain(
    'm_mega_011',
    'Everyday Life',
    'Name something that is way harder to do in the dark.',
    [
      ['Walk Without Tripping', 28, ['walk', 'walking', 'find way', 'stairs', 'not stub toe']],
      ['Find Keys / Unlock Door', 22, ['keys', 'unlock', 'unlock door', 'lock', 'find things']],
      ['Get Dressed / Makeup', 18, ['dressed', 'clothes', 'makeup', 'shave', 'matching']],
      ['Read / Write', 13, ['read', 'reading', 'write', 'text', 'homework']],
      ['Cook / Pour Drinks', 10, ['cook', 'cooking', 'pour', 'eat', 'make coffee']],
      ['Drive / Park', 9, ['drive', 'driving', 'park', 'parking', 'plug in charger']],
    ],
    ['sleep', 'dream', 'listen to music', 'breathe']
  ),
  mkMain(
    'm_mega_012',
    'Everyday Life',
    'Name something people pretend to do when they see someone they want to avoid.',
    [
      ['Look at Phone / Call', 38, ['phone', 'fake call', 'text', 'scroll', 'check phone']],
      ['Pretend Not to See Them', 23, ['ignore', 'look away', 'dont see', 'look down', 'blind']],
      ['Turn Around / Switch Aisles', 17, ['turn around', 'walk away', 'hide', 'different aisle', 'duck']],
      ['Tie Shoe / Check Bag', 9, ['tie shoe', 'shoe', 'dig in bag', 'check watch']],
      ['Act Busy / Hurry', 8, ['busy', 'rush', 'in a hurry', 'run']],
      ['Read a Shelf / Sign', 5, ['read', 'look at shelf', 'window shop', 'browse']],
    ],
    ['do a cartwheel', 'sing opera', 'wave wildly', 'clap hands']
  ),
  mkMain(
    'm_mega_013',
    'Everyday Life',
    'Name a minor inconvenience that ruins your whole day.',
    [
      ['Spilling Coffee / Food', 25, ['spill', 'spilling', 'coffee', 'stain', 'shirt']],
      ['Stepping in Water with Socks', 20, ['wet socks', 'socks', 'puddle', 'water']],
      ['Dead Phone / Forgotten Charger', 17, ['dead phone', 'battery', 'charger', 'no wifi', 'wifi']],
      ['Stubbing Your Toe', 14, ['stub toe', 'toe', 'bumping head', 'paper cut']],
      ['Missing Bus / Red Lights', 12, ['red light', 'traffic', 'missed bus', 'train', 'late']],
      ['Forgetting Wallet / Keys', 7, ['forgot keys', 'locked out', 'wallet', 'forgot lunch']],
      ['Bad Hair Day / Zipper Broke', 5, ['hair', 'zipper', 'broken shoe', 'itchy tag']],
    ],
    ['winning lottery', 'free coffee', 'sunny day', 'early dismissal']
  ),
  mkMain(
    'm_mega_014',
    'Everyday Life',
    'Name something people smell to see if it is still good.',
    [
      ['Milk', 44, ['milk', 'dairy', 'cream']],
      ['Clothes / Laundry', 20, ['clothes', 'shirt', 'socks', 'jeans', 'laundry']],
      ['Leftovers / Meat', 18, ['leftovers', 'meat', 'chicken', 'food', 'fish']],
      ['Cheese / Yogurt', 8, ['cheese', 'yogurt', 'sour cream', 'butter']],
      ['Bread / Fruit', 5, ['bread', 'fruit', 'produce', 'eggs']],
      ['Towel / Shoes', 5, ['towel', 'shoes', 'breath', 'armpits']],
    ],
    ['rocks', 'coins', 'bricks', 'lightbulb']
  ),
  mkMain(
    'm_mega_015',
    'Everyday Life',
    'Name something people count on their fingers.',
    [
      ['Days / Months / Calendar', 29, ['months', 'days', 'weeks', 'date', 'calendar']],
      ['Math / Addition', 27, ['math', 'numbers', 'adding', 'subtracting', 'counting']],
      ['Money / Change', 15, ['money', 'cash', 'change', 'dollars', 'budget']],
      ['People / Guests / Items', 13, ['people', 'guests', 'kids', 'items', 'list']],
      ['Ages / Years', 9, ['age', 'years', 'birthday', 'time', 'hours']],
      ['Alphabet / Letters', 7, ['alphabet', 'letters', 'syllables', 'points', 'score']],
    ],
    ['stars in space', 'grains of sand', 'raindrops', 'blades of grass']
  ),

  // ==================== FOOD, SNACKS & DRINKS ====================
  mkMain(
    'm_mega_016',
    'Food & Dining',
    'Name a food people eat straight out of the container.',
    [
      ['Ice Cream', 36, ['ice cream', 'gelato', 'sorbet', 'ben and jerrys']],
      ['Chips / Crisps', 19, ['chips', 'crisps', 'pringles', 'doritos', 'popcorn']],
      ['Peanut Butter / Nutella', 14, ['peanut butter', 'nutella', 'frosting', 'icing']],
      ['Takeout / Chinese Food', 12, ['takeout', 'chinese', 'noodles', 'pizza', 'leftovers']],
      ['Cereal / Yogurt', 10, ['cereal', 'yogurt', 'cottage cheese', 'hummus']],
      ['Cookies / Candy', 9, ['cookies', 'oreos', 'candy', 'pickles', 'olives']],
    ],
    ['raw steak', 'dry flour', 'uncooked rice', 'boiling soup']
  ),
  mkMain(
    'm_mega_017',
    'Food & Dining',
    'Name a snack people love to eat late at night.',
    [
      ['Chips / Crisps', 25, ['chips', 'crisps', 'doritos', 'nachos', 'pretzels']],
      ['Ice Cream', 21, ['ice cream', 'popsicle', 'milkshake']],
      ['Pizza / Leftovers', 17, ['pizza', 'leftovers', 'cold pizza', 'wings']],
      ['Cereal', 14, ['cereal', 'milk and cereal', 'toast']],
      ['Cookies / Chocolate', 12, ['cookies', 'chocolate', 'candy', 'brownies', 'cake']],
      ['Popcorn', 6, ['popcorn', 'kettle corn']],
      ['Cheese / Sandwich', 5, ['cheese', 'sandwich', 'ramen', 'noodles', 'grilled cheese']],
    ],
    ['roast turkey', 'brussels sprouts', 'oatmeal', 'liver']
  ),
  mkMain(
    'm_mega_018',
    'Food & Dining',
    'Name something people put on toast.',
    [
      ['Butter', 34, ['butter', 'margarine', 'salted butter']],
      ['Jam / Jelly', 25, ['jam', 'jelly', 'marmalade', 'preserves', 'strawberry jam']],
      ['Peanut Butter', 18, ['peanut butter', 'pb', 'almond butter']],
      ['Avocado', 10, ['avocado', 'guacamole', 'avo']],
      ['Nutella / Honey', 7, ['nutella', 'chocolate', 'honey', 'cinnamon sugar']],
      ['Eggs / Cheese / Beans', 6, ['eggs', 'egg', 'cheese', 'beans', 'baked beans', 'marmite']],
    ],
    ['ketchup', 'mustard', 'soy sauce', 'vinegar']
  ),
  mkMain(
    'm_mega_019',
    'Food & Dining',
    'Name a popular pasta dish.',
    [
      ['Spaghetti Bolognese / Meatballs', 33, ['spaghetti', 'bolognese', 'meatballs', 'spag bol']],
      ['Mac and Cheese', 22, ['mac and cheese', 'macaroni', 'mac n cheese']],
      ['Lasagna', 18, ['lasagna', 'lasagne']],
      ['Fettuccine Alfredo', 14, ['alfredo', 'fettuccine', 'chicken alfredo']],
      ['Carbonara', 8, ['carbonara', 'bacon pasta']],
      ['Pesto / Ravioli', 5, ['pesto', 'ravioli', 'penne', 'vodka pasta', 'tortellini']],
    ],
    ['fried rice', 'tacos', 'sushi', 'fish and chips']
  ),
  mkMain(
    'm_mega_020',
    'Food & Dining',
    'Name a vegetable that picky eaters refuse to eat.',
    [
      ['Broccoli', 31, ['broccoli', 'trees']],
      ['Brussels Sprouts', 27, ['brussels sprouts', 'sprouts', 'brussel sprouts']],
      ['Spinach / Kale', 13, ['spinach', 'kale', 'greens', 'lettuce']],
      ['Peas / Green Beans', 10, ['peas', 'green beans', 'lima beans']],
      ['Mushrooms / Onions', 10, ['mushrooms', 'onion', 'onions', 'peppers']],
      ['Cauliflower / Asparagus', 9, ['cauliflower', 'asparagus', 'beets', 'celery', 'eggplant']],
    ],
    ['french fries', 'chocolate', 'strawberry', 'donut']
  ),
  mkMain(
    'm_mega_021',
    'Food & Dining',
    'Name a classic sandwich everyone knows.',
    [
      ['BLT', 24, ['blt', 'bacon lettuce tomato']],
      ['Grilled Cheese / Cheese Toastie', 22, ['grilled cheese', 'cheese', 'toastie', 'cheese sandwich']],
      ['Ham & Cheese', 18, ['ham', 'ham and cheese', 'turkey']],
      ['Peanut Butter & Jelly', 17, ['pbj', 'pb&j', 'peanut butter and jelly', 'peanut butter']],
      ['Tuna / Egg Salad', 11, ['tuna', 'tuna mayo', 'egg salad', 'egg', 'chicken salad']],
      ['Club / Philly Cheesesteak', 8, ['club', 'club sandwich', 'reuben', 'cheesesteak', 'meatball']],
    ],
    ['soup bowl', 'spaghetti', 'pancake', 'salad']
  ),
  mkMain(
    'm_mega_022',
    'Food & Dining',
    'Name a popular soda or fizzy drink.',
    [
      ['Coca-Cola / Coke', 38, ['coke', 'coca cola', 'diet coke', 'coke zero', 'cola']],
      ['Pepsi', 19, ['pepsi', 'pepsi max', 'diet pepsi']],
      ['Sprite / 7Up', 16, ['sprite', '7up', 'lemonade', 'sierra mist']],
      ['Dr Pepper', 12, ['dr pepper', 'doctor pepper']],
      ['Fanta / Orange Soda', 9, ['fanta', 'orange', 'crush', 'sunkist', 'irn bru']],
      ['Mountain Dew / Root Beer', 6, ['mountain dew', 'root beer', 'ginger ale', 'cream soda']],
    ],
    ['milk', 'water', 'gravy', 'olive oil']
  ),
  mkMain(
    'm_mega_023',
    'Food & Dining',
    'Name something people dip into chocolate.',
    [
      ['Strawberries', 43, ['strawberry', 'strawberries', 'berries']],
      ['Marshmallows', 19, ['marshmallow', 'marshmallows']],
      ['Bananas / Fruit', 15, ['banana', 'bananas', 'apple', 'pineapple', 'fruit', 'cherries']],
      ['Pretzels', 11, ['pretzel', 'pretzels']],
      ['Cookies / Biscuits', 7, ['cookies', 'biscuits', 'oreos', 'graham crackers', 'wafer']],
      ['Churros / Donuts', 5, ['churros', 'donuts', 'cake', 'brownie', 'nuts']],
    ],
    ['broccoli', 'onions', 'pickles', 'sardines']
  ),
  mkMain(
    'm_mega_024',
    'Food & Dining',
    'Name a food that tastes just as good cold the next day.',
    [
      ['Pizza', 47, ['pizza', 'pepperoni pizza', 'slice']],
      ['Fried Chicken', 16, ['chicken', 'fried chicken', 'kfc', 'wings', 'nuggets']],
      ['Chinese / Takeout', 13, ['chinese', 'lo mein', 'noodles', 'fried rice', 'takeout']],
      ['Pasta / Lasagna', 11, ['pasta', 'lasagna', 'spaghetti', 'mac and cheese']],
      ['Cake / Pie', 8, ['cake', 'pie', 'brownies', 'quiche']],
      ['Curry / Chili', 5, ['curry', 'chili', 'steak', 'sandwich']],
    ],
    ['french fries', 'ice cube', 'soup', 'scrambled eggs']
  ),
  mkMain(
    'm_mega_025',
    'Food & Dining',
    'Name a popular flavor of potato chips or crisps.',
    [
      ['Ready Salted / Plain', 25, ['salted', 'plain', 'original', 'classic', 'ready salted', 'salt']],
      ['Cheese & Onion / Cheddar', 22, ['cheese', 'cheese and onion', 'cheddar', 'nacho cheese']],
      ['Salt & Vinegar', 21, ['salt and vinegar', 'vinegar', 's&v']],
      ['Barbecue / BBQ', 17, ['bbq', 'barbecue', 'barbeque']],
      ['Sour Cream & Onion', 10, ['sour cream', 'sour cream and onion']],
      ['Spicy / Prawn / Jalapeno', 5, ['spicy', 'jalapeno', 'chili', 'prawn cocktail', 'paprika']],
    ],
    ['bubblegum', 'toothpaste', 'vanilla', 'blueberry']
  ),
  mkMain(
    'm_mega_026',
    'Food & Dining',
    'Name a popular type of soup.',
    [
      ['Chicken Noodle', 33, ['chicken', 'chicken noodle', 'chicken soup']],
      ['Tomato', 27, ['tomato', 'tomato soup', 'tomato basil']],
      ['Mushroom / Vegetable', 14, ['mushroom', 'vegetable', 'veggie', 'minestrone']],
      ['Clam Chowder / Broccoli Cheddar', 11, ['chowder', 'clam chowder', 'broccoli cheddar', 'potato']],
      ['French Onion', 8, ['onion', 'french onion', 'beef', 'leek and potato']],
      ['Ramen / Lentil', 7, ['ramen', 'lentil', 'pea', 'butternut squash', 'miso']],
    ],
    ['ice cream', 'pancake', 'popcorn', 'pretzel']
  ),
  mkMain(
    'm_mega_027',
    'Food & Dining',
    'Name a food people put cheese on.',
    [
      ['Pizza', 29, ['pizza']],
      ['Pasta / Mac & Cheese', 22, ['pasta', 'spaghetti', 'macaroni', 'lasagna', 'garlic bread']],
      ['Burgers / Sandwiches', 18, ['burger', 'cheeseburger', 'sandwich', 'toastie', 'toast']],
      ['Fries / Potatoes', 13, ['fries', 'chips', 'baked potato', 'jacket potato', 'potatoes']],
      ['Tacos / Nachos', 11, ['nachos', 'tacos', 'burrito', 'quesadilla', 'chili']],
      ['Eggs / Salad / Crackers', 7, ['eggs', 'omelette', 'salad', 'crackers', 'broccoli']],
    ],
    ['cereal', 'ice cream', 'watermelon', 'coffee']
  ),
  mkMain(
    'm_mega_028',
    'Food & Dining',
    'Name a popular type of pie.',
    [
      ['Apple Pie', 35, ['apple', 'apple pie']],
      ['Pumpkin Pie', 18, ['pumpkin', 'pumpkin pie']],
      ['Cherry / Berry Pie', 15, ['cherry', 'blueberry', 'strawberry', 'blackberry', 'peach']],
      ['Meat / Shepherd / Chicken Pot Pie', 14, ['steak', 'meat', 'chicken', 'pot pie', 'shepherds pie', 'beef']],
      ['Pecan / Key Lime', 10, ['pecan', 'key lime', 'lemon meringue', 'banoffee']],
      ['Chocolate / Cream Pie', 8, ['chocolate', 'banana cream', 'mince', 'rhubarb']],
    ],
    ['celery pie', 'spaghetti pie', 'ketchup pie', 'soap pie']
  ),
  mkMain(
    'm_mega_029',
    'Food & Dining',
    'Name a drink people order at a bar or nightclub.',
    [
      ['Beer / Lager / Pint', 30, ['beer', 'lager', 'pint', 'ale', 'ipa', 'cider']],
      ['Vodka & Mixer', 19, ['vodka', 'vodka soda', 'vodka coke', 'vodka cranberry', 'red bull']],
      ['Margarita / Cocktail', 17, ['margarita', 'mojito', 'cocktail', 'martini', 'cosmopolitan', 'daiquiri']],
      ['Wine / Prosecco', 14, ['wine', 'red wine', 'white wine', 'prosecco', 'champagne']],
      ['Whiskey / Rum & Coke', 12, ['whiskey', 'whisky', 'rum', 'rum and coke', 'jack and coke', 'gin']],
      ['Tequila / Shots', 8, ['tequila', 'shots', 'jagerbomb', 'shot', 'water']],
    ],
    ['warm milk', 'gravy', 'maple syrup', 'tomato soup']
  ),
  mkMain(
    'm_mega_030',
    'Food & Dining',
    'Name a popular candy or chocolate bar.',
    [
      ['Snickers', 24, ['snickers']],
      ['KitKat', 20, ['kitkat', 'kit kat']],
      ['Reese’s / Peanut Butter Cups', 16, ['reeses', 'reese', 'peanut butter cup']],
      ['Twix / Mars', 15, ['twix', 'mars', 'milky way']],
      ['Cadbury / Hershey’s', 13, ['cadbury', 'dairy milk', 'hershey', 'hersheys', 'galaxy']],
      ['M&Ms / Skittles / Haribo', 12, ['m&ms', 'mms', 'skittles', 'haribo', 'starburst', 'maltesers']],
    ],
    ['broccoli bar', 'garlic chew', 'onion drops', 'salt block']
  ),

  // ==================== SHOPPING & MONEY ====================
  mkMain(
    'm_mega_031',
    'Shopping & Money',
    'Name something people buy online late at night and regret the next morning.',
    [
      ['Clothes / Shoes', 31, ['clothes', 'shoes', 'dress', 'sneakers', 'fashion', 'shein']],
      ['Gadgets / Tech', 22, ['gadgets', 'tech', 'electronics', 'amazon', 'random stuff']],
      ['Takeout / Fast Food', 17, ['food', 'takeout', 'uber eats', 'doordash', 'delivery', 'snacks']],
      ['Beauty / Makeup', 11, ['makeup', 'skincare', 'beauty', 'perfume']],
      ['Home Decor / Kitchen Gizmos', 10, ['decor', 'kitchen', 'mug', 'blanket', 'furniture']],
      ['Concert Tickets / Games', 9, ['tickets', 'games', 'video games', 'toys', 'collectibles']],
    ],
    ['textbooks', 'taxes', 'broccoli', 'dental floss']
  ),
  mkMain(
    'm_mega_032',
    'Shopping & Money',
    'Name something people always check the price of before buying.',
    [
      ['Groceries / Meat / Eggs', 27, ['groceries', 'food', 'eggs', 'meat', 'supermarket']],
      ['Clothes / Shoes', 22, ['clothes', 'shoes', 'jacket', 'shirt', 'jeans']],
      ['Gas / Petrol', 17, ['gas', 'fuel', 'petrol', 'diesel']],
      ['Car / House', 14, ['car', 'house', 'rent', 'furniture', 'tv']],
      ['Flights / Hotels', 11, ['flights', 'hotel', 'vacation', 'tickets', 'concert']],
      ['Restaurant Menu / Drinks', 9, ['menu', 'restaurant', 'wine', 'coffee', 'electronics']],
    ],
    ['air', 'sunshine', 'rainwater', 'compliments']
  ),
  mkMain(
    'm_mega_033',
    'Shopping & Money',
    'Name the first thing people would buy if they won the lottery.',
    [
      ['A House / Mansion', 39, ['house', 'home', 'mansion', 'real estate', 'property']],
      ['A Dream Car', 22, ['car', 'ferrari', 'lamborghini', 'porsche', 'supercar', 'truck']],
      ['Pay Off Debt / Mortgage', 15, ['debt', 'mortgage', 'loans', 'bills', 'student loans']],
      ['Vacation / Travel', 11, ['vacation', 'holiday', 'travel', 'trip', 'flight', 'yacht']],
      ['Gifts for Family', 8, ['family', 'parents', 'mom', 'gifts', 'charity']],
      ['Investments / Gold / Clothes', 5, ['invest', 'stocks', 'clothes', 'jewelry', 'watch']],
    ],
    ['a single pencil', 'expired milk', 'parking ticket', 'broken chair']
  ),
  mkMain(
    'm_mega_034',
    'Shopping & Money',
    'Name something you always see at a supermarket checkout lane.',
    [
      ['Candy / Chocolate', 33, ['candy', 'chocolate', 'sweets', 'gum', 'mints']],
      ['Magazines / Newspapers', 24, ['magazines', 'newspapers', 'tabloids', 'books']],
      ['Cold Drinks / Water', 14, ['drinks', 'soda', 'water', 'energy drinks']],
      ['Reusable Bags', 11, ['bags', 'shopping bags', 'tote bags']],
      ['Batteries / Lighters', 10, ['batteries', 'lighters', 'chapstick', 'lip balm']],
      ['Gift Cards / Lottery Tickets', 8, ['gift cards', 'lottery', 'scratch offs', 'snacks']],
    ],
    ['sofa', 'washing machine', 'lawnmower', 'bunk bed']
  ),
  mkMain(
    'm_mega_035',
    'Shopping & Money',
    'Name something people happily buy generic or store-brand instead of name-brand.',
    [
      ['Medicine / Painkillers', 27, ['medicine', 'ibuprofen', 'paracetamol', 'tylenol', 'pills', 'meds']],
      ['Water / Milk / Dairy', 21, ['water', 'milk', 'butter', 'eggs', 'cheese']],
      ['Pasta / Rice / Flour', 17, ['pasta', 'rice', 'flour', 'sugar', 'bread', 'oats']],
      ['Cleaning Supplies / Paper Towels', 15, ['cleaning', 'bleach', 'paper towels', 'toilet paper', 'trash bags']],
      ['Cereal / Snacks', 11, ['cereal', 'chips', 'crackers', 'cookies']],
      ['Canned Goods / Spices', 9, ['canned', 'beans', 'spices', 'salt', 'oil', 'batteries']],
    ],
    ['wedding ring', 'sports car', 'concert ticket', 'passport']
  ),
  mkMain(
    'm_mega_036',
    'Shopping & Money',
    'Name a reason someone returns an item to a store.',
    [
      ['Wrong Size / Doesn’t Fit', 38, ['size', 'fit', 'doesnt fit', 'too small', 'too big']],
      ['Broken / Defective', 26, ['broken', 'damaged', 'defective', 'faulty', 'doesnt work']],
      ['Changed Mind / Didn’t Like It', 15, ['changed mind', 'didnt like', 'ugly', 'regret']],
      ['Wrong Item / Color', 10, ['wrong item', 'wrong color', 'wrong order', 'duplicate']],
      ['Unwanted Gift', 7, ['gift', 'already have it', 'birthday gift']],
      ['Found It Cheaper', 4, ['cheaper', 'too expensive', 'sale', 'price']],
    ],
    ['too heavy to carry home', 'liked it too much', 'store was sunny', 'felt bored']
  ),
  mkMain(
    'm_mega_037',
    'Shopping & Money',
    'Name something people love to haggle or negotiate the price for.',
    [
      ['Car / Used Vehicle', 37, ['car', 'cars', 'truck', 'dealership', 'vehicle']],
      ['House / Rent', 21, ['house', 'home', 'rent', 'property', 'apartment']],
      ['Flea Market / Yard Sale Items', 18, ['yard sale', 'garage sale', 'flea market', 'thrift', 'antiques', 'facebook marketplace']],
      ['Salary / Job Offer', 10, ['salary', 'pay', 'wage', 'raise', 'contract']],
      ['Souvenirs / Market Stalls', 8, ['souvenirs', 'market', 'vacation', 'street vendor']],
      ['Furniture / Jewelry', 6, ['furniture', 'jewelry', 'mattress', 'phone bill', 'cable']],
    ],
    ['happy meal', 'bus fare', 'postage stamp', 'parking meter']
  ),
  mkMain(
    'm_mega_038',
    'Shopping & Money',
    'Name something that always seems way more expensive than it should be.',
    [
      ['Airport Food & Water', 26, ['airport', 'airport food', 'water', 'movie snacks']],
      ['Groceries / Eggs / Meat', 22, ['groceries', 'food', 'eggs', 'cheese', 'coffee']],
      ['Rent / Housing', 17, ['rent', 'housing', 'house', 'mortgage', 'bills']],
      ['Concert / Event Tickets', 14, ['tickets', 'concert', 'disney', 'flights', 'parking']],
      ['Printer Ink / Batteries / Tech', 11, ['ink', 'printer ink', 'phone', 'apple', 'chargers']],
      ['Healthcare / Dental / Gas', 10, ['gas', 'fuel', 'dentist', 'healthcare', 'insurance', 'glasses']],
    ],
    ['sunlight', 'library books', 'sidewalk chalk', 'tap water']
  ),
  mkMain(
    'm_mega_039',
    'Shopping & Money',
    'Name a subscription people forget to cancel.',
    [
      ['Streaming Service (Netflix/Hulu)', 35, ['netflix', 'streaming', 'hulu', 'disney', 'prime', 'amazon prime', 'apple tv']],
      ['Gym Membership', 26, ['gym', 'fitness', 'workout']],
      ['Music App (Spotify/Apple)', 14, ['spotify', 'music', 'apple music', 'audible']],
      ['Free Trial Apps', 12, ['free trial', 'apps', 'app', 'phone app', 'cloud storage']],
      ['Magazine / News', 7, ['magazine', 'newspaper', 'news', 'patreon']],
      ['Gaming / Delivery Pass', 6, ['xbox', 'playstation', 'gaming', 'uber', 'doordash', 'meal kit']],
    ],
    ['electricity', 'water bill', 'mortgage', 'car payment']
  ),
  mkMain(
    'm_mega_040',
    'Shopping & Money',
    'Name something you find at almost every garage sale or car boot sale.',
    [
      ['Old Clothes / Shoes', 29, ['clothes', 'shoes', 'jackets', 'baby clothes']],
      ['Books / DVDs / Records', 22, ['books', 'dvds', 'cds', 'vhs', 'records', 'vinyl']],
      ['Toys / Board Games', 18, ['toys', 'games', 'board games', 'puzzles', 'dolls']],
      ['Kitchen Stuff / Mugs', 13, ['dishes', 'mugs', 'pots', 'kitchen', 'glasses', 'plates']],
      ['Furniture / Lamps', 10, ['furniture', 'chairs', 'lamps', 'tables']],
      ['Tools / Bikes / Electronics', 8, ['tools', 'bike', 'bicycle', 'electronics', 'picture frames']],
    ],
    ['fresh sushi', 'live sharks', 'gold bars', 'jet engines']
  ),

  // ==================== WORK, OFFICE & SCHOOL ====================
  mkMain(
    'm_mega_041',
    'Work & School',
    'Name something annoying a coworker does in the office.',
    [
      ['Talk Loudly / Gossip', 27, ['talk', 'loud', 'gossip', 'chat', 'interrupt', 'speakerphone']],
      ['Microwave Fish / Smelly Food', 24, ['fish', 'smelly food', 'microwave', 'burnt popcorn', 'stinky']],
      ['Steal Lunch from Fridge', 16, ['steal food', 'steal lunch', 'fridge', 'take food']],
      ['Reply All / Too Many Meetings', 13, ['reply all', 'emails', 'meetings', 'slack', 'teams']],
      ['Come in Sick / Coughing', 11, ['sick', 'cough', 'sneeze', 'germs']],
      ['Leave a Mess / Not Refill Coffee', 9, ['mess', 'dishes', 'coffee', 'printer', 'pen clicking']],
    ],
    ['bring donuts', 'give raises', 'say thank you', 'fix wifi']
  ),
  mkMain(
    'm_mega_042',
    'Work & School',
    'Name something you find on almost every office desk.',
    [
      ['Computer / Monitor', 31, ['computer', 'laptop', 'monitor', 'keyboard', 'mouse']],
      ['Pens / Sticky Notes', 24, ['pen', 'pens', 'post its', 'sticky notes', 'notebook', 'paper']],
      ['Coffee Mug / Water Bottle', 18, ['mug', 'coffee', 'cup', 'water bottle']],
      ['Phone / Stapler', 11, ['phone', 'stapler', 'tape', 'scissors', 'clips']],
      ['Family Photo / Plant', 9, ['photo', 'picture', 'plant', 'calendar']],
      ['Charger / Snacks', 7, ['charger', 'snacks', 'tissues', 'hand sanitizer', 'lamp']],
    ],
    ['barbecue grill', 'surfboard', 'washing machine', 'trampoline']
  ),
  mkMain(
    'm_mega_043',
    'Work & School',
    'Name something students do when the teacher leaves the classroom.',
    [
      ['Talk / Yell / Laugh', 35, ['talk', 'chat', 'yell', 'scream', 'laugh', 'gossip']],
      ['Check Phones / Text', 24, ['phone', 'text', 'tiktok', 'games', 'scroll']],
      ['Throw Paper / Pencils', 15, ['throw', 'paper', 'paper airplane', 'fight', 'mess around']],
      ['Walk Around / Switch Seats', 12, ['walk around', 'stand up', 'move seats', 'dance']],
      ['Draw on Board / Copy Answers', 8, ['board', 'whiteboard', 'cheat', 'copy', 'answers']],
      ['Eat Snacks / Sleep', 6, ['eat', 'snacks', 'sleep', 'nap', 'lookout']],
    ],
    ['do extra homework', 'sweep floor', 'grade papers', 'read dictionary']
  ),
  mkMain(
    'm_mega_044',
    'Work & School',
    'Name something kids bring in their school lunchbox.',
    [
      ['Sandwich', 36, ['sandwich', 'pbj', 'ham sandwich', 'cheese sandwich', 'wrap']],
      ['Chips / Crisps', 19, ['chips', 'crisps', 'crackers', 'goldfish', 'pretzels']],
      ['Fruit (Apple/Banana/Grapes)', 18, ['fruit', 'apple', 'banana', 'grapes', 'orange']],
      ['Juice Box / Water', 12, ['juice', 'juice box', 'water', 'capri sun', 'milk']],
      ['Cookie / Chocolate / Dessert', 9, ['cookie', 'cookies', 'chocolate', 'cake', 'treat', 'candy']],
      ['Yogurt / Cheese Stick', 6, ['yogurt', 'cheese', 'string cheese', 'carrots', 'lunchables']],
    ],
    ['lobster tail', 'coffee pot', 'raw potato', 'hot soup pot']
  ),
  mkMain(
    'm_mega_045',
    'Work & School',
    'Name a job that sounds super fun as a kid.',
    [
      ['Astronaut', 26, ['astronaut', 'space', 'nasa']],
      ['Video Game Tester / YouTuber', 20, ['gamer', 'game tester', 'youtuber', 'streamer', 'tiktoker']],
      ['Firefighter / Police Officer', 16, ['firefighter', 'fireman', 'police', 'cop', 'pilot']],
      ['Pro Athlete / Pop Star / Actor', 15, ['athlete', 'footballer', 'singer', 'pop star', 'actor', 'rockstar']],
      ['Veterinarian / Zookeeper', 12, ['vet', 'veterinarian', 'zookeeper', 'animal trainer']],
      ['Ice Cream / Candy Taster', 11, ['ice cream', 'candy', 'chocolate', 'chef', 'baker', 'princess']],
    ],
    ['tax auditor', 'actuary', 'compliance officer', 'dmv clerk']
  ),
  mkMain(
    'm_mega_046',
    'Work & School',
    'Name something you should NEVER do in a job interview.',
    [
      ['Show Up Late', 27, ['late', 'be late', 'arrive late']],
      ['Check Your Phone', 22, ['phone', 'text', 'answer phone', 'scroll']],
      ['Badmouth Your Old Boss', 16, ['badmouth', 'complain', 'trash talk', 'old boss', 'swear', 'curse']],
      ['Lie on Your Resume', 13, ['lie', 'lying', 'fake', 'exaggerate']],
      ['Dress Sloppy / Pajamas', 12, ['pajamas', 'dress badly', 'sloppy', 'sweatpants', 'chew gum']],
      ['Fall Asleep / Ask About Vacation First', 10, ['sleep', 'yawn', 'fart', 'ask about pay', 'zone out']],
    ],
    ['shake hands', 'smile politely', 'bring resume', 'say thank you']
  ),
  mkMain(
    'm_mega_047',
    'Work & School',
    'Name a classic item every student has in their pencil case.',
    [
      ['Pencils / Mechanical Pencil', 31, ['pencil', 'pencils', 'mechanical pencil']],
      ['Pens', 25, ['pen', 'pens', 'biro', 'ballpoint']],
      ['Eraser / Rubber', 16, ['eraser', 'rubber']],
      ['Highlighter / Markers', 12, ['highlighter', 'markers', 'sharpie', 'colored pencils']],
      ['Ruler / Sharpener', 10, ['ruler', 'sharpener', 'pencil sharpener']],
      ['Glue / Scissors / Calculator', 6, ['glue', 'scissors', 'calculator', 'whiteout', 'correction tape']],
    ],
    ['hammer', 'frying pan', 'toothbrush', 'sock']
  ),
  mkMain(
    'm_mega_048',
    'Work & School',
    'Name something people look forward to most on a Friday.',
    [
      ['Sleeping In / No Alarm', 26, ['sleep', 'sleeping in', 'no alarm', 'rest', 'nap']],
      ['Clocking Out / Weekend Starting', 23, ['leaving work', 'weekend', 'clocking out', 'no work', 'freedom']],
      ['Drinks / Going Out / Party', 18, ['drinks', 'pub', 'bar', 'party', 'going out', 'happy hour']],
      ['Takeout / Pizza / Dinner Out', 15, ['takeout', 'pizza', 'dinner', 'restaurant', 'chippy']],
      ['Movies / Gaming / Binge TV', 10, ['movie', 'tv', 'netflix', 'gaming', 'relaxing']],
      ['Payday', 8, ['payday', 'money', 'getting paid', 'friends', 'family']],
    ],
    ['monday morning', 'homework', 'dentist visit', 'laundry']
  ),
  mkMain(
    'm_mega_049',
    'Work & School',
    'Name a classic excuse students give for not having their homework.',
    [
      ['My Dog Ate It', 44, ['dog', 'dog ate it', 'pet ate it']],
      ['I Left It at Home', 24, ['left at home', 'forgot', 'forgot it', 'at home']],
      ['I Was Sick / Family Emergency', 12, ['sick', 'ill', 'doctor', 'family', 'emergency']],
      ['Computer / Printer / Wi-Fi Broke', 11, ['computer', 'printer', 'wifi', 'internet', 'crashed', 'deleted']],
      ['I Didn’t Know We Had Any', 5, ['didnt know', 'absent', 'confused', 'wrong page']],
      ['I Lost It / Bus Ate It', 4, ['lost it', 'lost', 'stolen', 'spilled water']],
    ],
    ['i finished early', 'it was too easy', 'i framed it', 'i mailed it']
  ),
  mkMain(
    'm_mega_050',
    'Work & School',
    'Name something people do on their lunch break.',
    [
      ['Eat Lunch / Grab Fast Food', 35, ['eat', 'lunch', 'food', 'fast food', 'cafe']],
      ['Scroll Phone / Social Media', 24, ['phone', 'scroll', 'tiktok', 'text', 'youtube']],
      ['Go for a Walk / Run Errands', 15, ['walk', 'errands', 'shop', 'shopping', 'gym']],
      ['Sit in Car / Nap', 11, ['car', 'nap', 'sleep', 'sit in car']],
      ['Chat with Coworkers / Friends', 9, ['talk', 'chat', 'gossip', 'call partner', 'friends']],
      ['Watch a Show / Read', 6, ['watch', 'netflix', 'read', 'book', 'keep working']],
    ],
    ['paint house', 'mow grass', 'wash dog', 'bake wedding cake']
  ),

  // ==================== HOME & LIVING ====================
  mkMain(
    'm_mega_051',
    'Home & Living',
    'Name something you find under sofa or couch cushions.',
    [
      ['Loose Change / Coins', 36, ['coins', 'change', 'money', 'pennies', 'quarters']],
      ['TV Remote', 22, ['remote', 'tv remote', 'controller']],
      ['Food Crumbs / Snacks', 17, ['crumbs', 'food', 'chips', 'popcorn', 'candy']],
      ['Keys / Phone', 11, ['keys', 'phone', 'earbuds', 'airpods']],
      ['Socks / Toys', 8, ['socks', 'toys', 'lego', 'pens', 'hair ties']],
      ['Pet Hair / Dust', 6, ['dust', 'hair', 'pet hair', 'receipts', 'lighter']],
    ],
    ['watermelon', 'microwave', 'bicycle', 'garden gnome']
  ),
  mkMain(
    'm_mega_052',
    'Home & Living',
    'Name something people always panic-clean right before guests arrive.',
    [
      ['Bathroom / Toilet', 31, ['bathroom', 'toilet', 'sink', 'restroom']],
      ['Kitchen / Dirty Dishes', 24, ['kitchen', 'dishes', 'sink', 'counters']],
      ['Living Room / Clutter', 21, ['living room', 'clutter', 'couch', 'hide stuff', 'toys']],
      ['Vacuum / Sweep Floors', 13, ['floors', 'vacuum', 'sweep', 'hoover', 'carpet']],
      ['Trash / Bad Smells', 6, ['trash', 'garbage', 'bin', 'candle', 'air freshener']],
      ['Laundry / Shoes by Door', 5, ['laundry', 'shoes', 'bed', 'pet hair']],
    ],
    ['attic rafters', 'inside toaster', 'roof shingles', 'car engine']
  ),
  mkMain(
    'm_mega_053',
    'Home & Living',
    'Name a room in the house that gets messy the fastest.',
    [
      ['Kitchen', 31, ['kitchen']],
      ['Bedroom / Kids Room', 27, ['bedroom', 'kids room', 'room', 'playroom']],
      ['Living Room / Lounge', 18, ['living room', 'lounge', 'family room']],
      ['Bathroom', 11, ['bathroom', 'restroom']],
      ['Garage / Hallway / Entryway', 8, ['garage', 'entryway', 'hallway', 'mudroom', 'porch']],
      ['Office / Laundry Room', 5, ['office', 'closet', 'laundry room', 'dining room']],
    ],
    ['attic crawlspace', 'linen shelf', 'front porch ceiling', 'chimney']
  ),
  mkMain(
    'm_mega_054',
    'Home & Living',
    'Name something people lose inside their own house all the time.',
    [
      ['Keys', 28, ['keys', 'car keys', 'house keys']],
      ['TV Remote', 24, ['remote', 'tv remote']],
      ['Phone', 20, ['phone', 'cell phone', 'mobile']],
      ['Glasses / Sunglasses', 13, ['glasses', 'reading glasses', 'sunglasses']],
      ['Socks / Wallet', 9, ['socks', 'sock', 'wallet', 'purse']],
      ['Charger / Hair Ties / Scissors', 6, ['charger', 'hair tie', 'scissors', 'earbuds', 'pen']],
    ],
    ['refrigerator', 'bathtub', 'sofa', 'front door']
  ),
  mkMain(
    'm_mega_055',
    'Home & Living',
    'Name something you hang on a wall.',
    [
      ['Pictures / Family Photos', 35, ['pictures', 'photos', 'picture', 'frames', 'portraits']],
      ['Art / Paintings / Posters', 23, ['art', 'painting', 'poster', 'posters', 'canvas']],
      ['TV / Television', 15, ['tv', 'television', 'screen']],
      ['Mirror', 12, ['mirror', 'mirrors']],
      ['Clock / Calendar', 9, ['clock', 'wall clock', 'calendar']],
      ['Shelves / Coat Hooks / Wreath', 6, ['shelves', 'shelf', 'hooks', 'coats', 'wreath', 'lights']],
    ],
    ['carpet', 'bathtub', 'mattress', 'refrigerator']
  ),
  mkMain(
    'm_mega_056',
    'Home & Living',
    'Name something people keep in their kitchen pantry or cupboard.',
    [
      ['Pasta / Rice', 26, ['pasta', 'rice', 'noodles', 'spaghetti']],
      ['Cereal / Oats', 21, ['cereal', 'oatmeal', 'oats', 'breakfast']],
      ['Canned Goods / Soup / Beans', 18, ['cans', 'canned food', 'soup', 'beans', 'tuna']],
      ['Snacks / Chips / Cookies', 15, ['snacks', 'chips', 'crisps', 'crackers', 'cookies', 'biscuits']],
      ['Flour / Sugar / Baking', 11, ['flour', 'sugar', 'oil', 'spices', 'baking']],
      ['Bread / Peanut Butter / Coffee', 9, ['bread', 'peanut butter', 'tea', 'coffee', 'sauces']],
    ],
    ['ice cubes', 'fresh fish', 'frozen peas', 'raw milk']
  ),
  mkMain(
    'm_mega_057',
    'Home & Living',
    'Name something a noisy neighbor might do.',
    [
      ['Play Loud Music / Parties', 35, ['music', 'loud music', 'party', 'bass', 'singing']],
      ['Mow Lawn / Leaf Blower Early', 20, ['mow', 'lawnmower', 'lawn', 'leaf blower', 'yard work']],
      ['Dog Barking Nonstop', 17, ['dog', 'barking', 'bark']],
      ['DIY / Drilling / Hammering', 12, ['drilling', 'hammer', 'construction', 'diy', 'saw']],
      ['Stomping / Vacuuming Upstairs', 9, ['stomp', 'stomping', 'footsteps', 'vacuum', 'kids running']],
      ['Yelling / Arguing / Revving Car', 7, ['yelling', 'arguing', 'fighting', 'car', 'motorcycle', 'fireworks']],
    ],
    ['read quietly', 'bake cookies', 'water plants', 'knit sweater']
  ),
  mkMain(
    'm_mega_058',
    'Home & Living',
    'Name something you definitely need when moving into a new home.',
    [
      ['Boxes / Tape', 29, ['boxes', 'cardboard boxes', 'tape', 'bubble wrap']],
      ['Bed / Mattress', 22, ['bed', 'mattress', 'furniture', 'couch', 'sofa']],
      ['Wi-Fi / Utilities', 15, ['wifi', 'internet', 'electricity', 'water', 'utilities']],
      ['Toilet Paper / Cleaning Supplies', 14, ['toilet paper', 'cleaning', 'soap', 'towels', 'mop']],
      ['Moving Truck / Helpers', 11, ['truck', 'van', 'movers', 'friends', 'dolly']],
      ['Kitchen Basics / Kettle / Tools', 9, ['kettle', 'dishes', 'pots', 'tools', 'curtains', 'keys']],
    ],
    ['pool noodle', 'tuxedo', 'ski boots', 'disco ball']
  ),
  mkMain(
    'm_mega_059',
    'Home & Living',
    'Name something you find in a laundry room.',
    [
      ['Washing Machine', 33, ['washer', 'washing machine']],
      ['Dryer / Drying Rack', 23, ['dryer', 'tumble dryer', 'drying rack', 'clothesline']],
      ['Detergent / Fabric Softener', 20, ['detergent', 'soap', 'pods', 'softener', 'bleach', 'dryer sheets']],
      ['Laundry Basket / Hamper', 12, ['basket', 'hamper', 'clothes', 'dirty clothes']],
      ['Iron / Ironing Board', 7, ['iron', 'ironing board', 'hangers']],
      ['Lost Socks / Lint / Stain Remover', 5, ['socks', 'lint', 'stain remover', 'mop', 'broom']],
    ],
    ['television', 'barbecue', 'piano', 'bed']
  ),
  mkMain(
    'm_mega_060',
    'Home & Living',
    'Name something people do to make their home smell nice.',
    [
      ['Light Scented Candles', 35, ['candles', 'candle', 'wax melts']],
      ['Air Freshener / Plug-ins', 25, ['air freshener', 'spray', 'febreze', 'plug in', 'glade']],
      ['Essential Oil Diffuser / Incense', 14, ['diffuser', 'essential oils', 'incense', 'reed diffuser']],
      ['Open Windows', 11, ['windows', 'open window', 'fresh air']],
      ['Clean / Bleach / Vacuum', 9, ['clean', 'cleaning', 'mop', 'wash', 'take out trash']],
      ['Bake Cookies / Brew Coffee / Flowers', 6, ['bake', 'baking', 'cookies', 'coffee', 'flowers', 'simmer pot']],
    ],
    ['burn toast', 'fry fish', 'pile dirty socks', 'leave trash']
  ),

  // ==================== TRAVEL & TRANSPORT ====================
  mkMain(
    'm_mega_061',
    'Travel & Transport',
    'Name something people always do at an airport before boarding.',
    [
      ['Go Through Security', 24, ['security', 'tsa', 'check in', 'bag drop']],
      ['Buy Food / Coffee / Drinks', 23, ['eat', 'food', 'coffee', 'bar', 'drink', 'pint', 'snacks']],
      ['Use the Bathroom', 16, ['bathroom', 'restroom', 'toilet', 'pee']],
      ['Duty-Free Shopping', 14, ['shop', 'shopping', 'duty free', 'buy magazine', 'souvenirs']],
      ['Charge Phone / Check Gate', 13, ['charge', 'phone', 'check gate', 'find gate', 'scroll']],
      ['People Watch / Read / Wait', 10, ['wait', 'sit', 'people watch', 'read', 'sleep', 'nap']],
    ],
    ['wash car', 'mow lawn', 'cook pasta', 'plant trees']
  ),
  mkMain(
    'm_mega_062',
    'Travel & Transport',
    'Name something people pack for a road trip.',
    [
      ['Snacks / Drinks / Cooler', 34, ['snacks', 'food', 'drinks', 'water', 'cooler', 'chips']],
      ['Phone Charger / Playlist', 20, ['charger', 'music', 'playlist', 'phone', 'aux', 'gps']],
      ['Luggage / Clothes', 16, ['clothes', 'suitcase', 'bags', 'jacket', 'pillow', 'blanket']],
      ['Sunglasses / Map', 11, ['sunglasses', 'map', 'cash', 'wallet', 'license']],
      ['Tissues / Wipes / First Aid', 10, ['tissues', 'wipes', 'first aid', 'medicine', 'trash bag']],
      ['Games / Blanket / Emergency Kit', 9, ['pillow', 'blanket', 'games', 'jumper cables', 'flashlight']],
    ],
    ['refrigerator', 'grandfather clock', 'piano', 'lawnmower']
  ),
  mkMain(
    'm_mega_063',
    'Travel & Transport',
    'Name a souvenir tourists always buy on vacation.',
    [
      ['Fridge Magnet', 29, ['magnet', 'magnets', 'fridge magnet']],
      ['T-Shirt / Hoodie / Hat', 24, ['shirt', 'tshirt', 't-shirt', 'hoodie', 'hat', 'cap']],
      ['Keychain', 17, ['keychain', 'keyring', 'keychains']],
      ['Mug / Shot Glass', 13, ['mug', 'cup', 'shot glass', 'glass']],
      ['Postcard / Snow Globe', 10, ['postcard', 'postcards', 'snow globe', 'ornament']],
      ['Local Food / Candy / Jewelry', 7, ['candy', 'chocolate', 'food', 'jewelry', 'bracelet', 'shells']],
    ],
    ['washing machine', 'lawnmower', 'stapler', 'toilet brush']
  ),
  mkMain(
    'm_mega_064',
    'Travel & Transport',
    'Name something people complain about on a hotel stay.',
    [
      ['Dirty Room / Stains / Bugs', 31, ['dirty', 'cleanliness', 'bugs', 'hair', 'stains', 'bed bugs']],
      ['Noise / Thin Walls', 21, ['noise', 'loud', 'thin walls', 'neighbors', 'hallway']],
      ['Uncomfortable Bed / Pillows', 17, ['bed', 'mattress', 'pillows', 'hard bed']],
      ['Bad Wi-Fi / AC Broken', 14, ['wifi', 'internet', 'ac', 'air conditioning', 'temperature', 'too hot']],
      ['Weak Shower / No Hot Water', 10, ['shower', 'water pressure', 'cold water', 'towels']],
      ['Expensive Parking / Breakfast', 7, ['parking', 'price', 'breakfast', 'check in', 'elevator']],
    ],
    ['free chocolate', 'clean towels', 'ocean view', 'quiet night']
  ),
  mkMain(
    'm_mega_065',
    'Travel & Transport',
    'Name a mode of public transportation.',
    [
      ['Bus', 36, ['bus', 'coach', 'shuttle']],
      ['Train', 27, ['train', 'rail', 'commuter train']],
      ['Subway / Underground / Tube', 19, ['subway', 'tube', 'metro', 'underground']],
      ['Taxi / Uber / Cab', 9, ['taxi', 'cab', 'uber', 'lyft']],
      ['Tram / Streetcar / Trolley', 5, ['tram', 'trolley', 'streetcar', 'light rail']],
      ['Ferry / Boat', 4, ['ferry', 'boat', 'water taxi', 'plane']],
    ],
    ['pogo stick', 'unicycle', 'wheelbarrow', 'hamster wheel']
  ),
  mkMain(
    'm_mega_066',
    'Travel & Transport',
    'Name something you see along a highway or motorway.',
    [
      ['Billboards / Road Signs', 27, ['signs', 'billboards', 'billboard', 'exit signs', 'speed limit']],
      ['Cars / Trucks / Lorries', 24, ['cars', 'trucks', 'semis', 'lorries', 'traffic']],
      ['Gas Stations / Service Areas', 18, ['gas station', 'petrol station', 'rest stop', 'services', 'fast food']],
      ['Trees / Fields / Cows', 13, ['trees', 'fields', 'cows', 'farms', 'grass', 'hills']],
      ['Roadworks / Cones / Construction', 10, ['construction', 'roadworks', 'cones', 'bridges']],
      ['Police / Speed Cameras / Roadkill', 8, ['police', 'cop', 'camera', 'roadkill', 'hotels', 'motels']],
    ],
    ['coral reefs', 'icebergs', 'penguins', 'submarines']
  ),
  mkMain(
    'm_mega_067',
    'Travel & Transport',
    'Name something people always take photos of on vacation.',
    [
      ['Landmarks / Famous Sights', 29, ['landmarks', 'monuments', 'sights', 'buildings', 'eiffel tower']],
      ['Beach / Sunset / Scenery', 25, ['sunset', 'beach', 'ocean', 'view', 'mountains', 'scenery', 'nature']],
      ['Food & Drinks', 19, ['food', 'meals', 'drinks', 'cocktails', 'dinner']],
      ['Selfies / Family & Friends', 15, ['selfies', 'selfie', 'family', 'friends', 'couple']],
      ['Hotel Room / Pool', 7, ['hotel', 'pool', 'resort', 'balcony']],
      ['Airplane Wing / Passport / Animals', 5, ['plane', 'airplane wing', 'window', 'passport', 'animals']],
    ],
    ['laundry basket', 'tax return', 'dentist chair', 'traffic cone']
  ),
  mkMain(
    'm_mega_068',
    'Travel & Transport',
    'Name a reason someone gets pulled over by the police.',
    [
      ['Speeding', 49, ['speeding', 'too fast', 'fast']],
      ['Running a Red Light / Stop Sign', 17, ['red light', 'stop sign', 'ran light']],
      ['Texting / Using Phone', 12, ['phone', 'texting', 'distracted']],
      ['Broken Headlight / Taillight', 9, ['broken light', 'taillight', 'headlight', 'brake light']],
      ['Expired Tags / No Seatbelt', 7, ['expired tags', 'registration', 'seatbelt', 'no seatbelt', 'mot']],
      ['Swerving / Drunk Driving', 6, ['swerving', 'drunk', 'dui', 'reckless']],
    ],
    ['singing loudly', 'eating a banana', 'wearing a hat', 'smiling']
  ),
  mkMain(
    'm_mega_069',
    'Travel & Transport',
    'Name a country people dream of visiting.',
    [
      ['Italy', 23, ['italy', 'rome', 'venice']],
      ['Japan', 21, ['japan', 'tokyo']],
      ['France', 15, ['france', 'paris']],
      ['Australia / New Zealand', 14, ['australia', 'new zealand', 'sydney']],
      ['Greece / Spain', 14, ['greece', 'spain', 'santorini']],
      ['USA / Switzerland / Maldives', 13, ['usa', 'america', 'switzerland', 'maldives', 'iceland', 'thailand']],
    ],
    ['atlantis', 'narnia', 'mordor', 'gotham']
  ),
  mkMain(
    'm_mega_070',
    'Travel & Transport',
    'Name something people do on a cruise ship.',
    [
      ['Eat at the Buffet / Restaurants', 30, ['eat', 'buffet', 'food', 'dining']],
      ['Swim / Sunbathe by the Pool', 24, ['pool', 'swim', 'sunbathe', 'tan', 'hot tub', 'water slide']],
      ['Drink / Go to Bars', 15, ['drink', 'bar', 'cocktails', 'party']],
      ['Watch Shows / Comedy / Music', 12, ['shows', 'theater', 'comedy', 'entertainment', 'karaoke']],
      ['Go to the Casino / Bingo', 10, ['casino', 'gamble', 'gambling', 'bingo']],
      ['Excursions / Explore Ports', 9, ['excursions', 'port', 'islands', 'spa', 'shopping']],
    ],
    ['mow lawn', 'shovel snow', 'sit in traffic', 'paint fence']
  ),

  // ==================== PETS & WILDLIFE ====================
  mkMain(
    'm_mega_071',
    'Pets & Wildlife',
    'Name something a cat loves to do.',
    [
      ['Sleep / Nap All Day', 33, ['sleep', 'nap', 'napping', 'sleeping']],
      ['Knock Things Off Tables', 21, ['knock things over', 'push things', 'knock', 'break stuff']],
      ['Sit in Cardboard Boxes', 15, ['boxes', 'box', 'cardboard box', 'hide']],
      ['Scratch Furniture / Claws', 12, ['scratch', 'claw', 'furniture', 'couch', 'sharpen claws']],
      ['Chase Lasers / Mice / String', 11, ['chase', 'laser', 'mouse', 'mice', 'play', 'yarn', 'birds']],
      ['Purr / Knead / Sunbathe', 8, ['purr', 'knead', 'eat', 'groom', 'lick', 'sunbathe']],
    ],
    ['drive a truck', 'do taxes', 'bake pizza', 'swim laps']
  ),
  mkMain(
    'm_mega_072',
    'Pets & Wildlife',
    'Name a very popular dog breed.',
    [
      ['Golden Retriever', 26, ['golden retriever', 'golden', 'retriever']],
      ['Labrador', 22, ['labrador', 'lab']],
      ['German Shepherd', 16, ['german shepherd', 'shepherd', 'alsatian']],
      ['French Bulldog / Bulldog', 14, ['bulldog', 'frenchie', 'french bulldog', 'pug']],
      ['Poodle / Doodle / Cockapoo', 12, ['poodle', 'goldendoodle', 'labradoodle', 'cockapoo', 'cocker spaniel']],
      ['Chihuahua / Husky / Dachshund', 10, ['chihuahua', 'husky', 'dachshund', 'sausage dog', 'beagle', 'corgi']],
    ],
    ['siamese', 'parakeet', 'goldfish', 'hamster']
  ),
  mkMain(
    'm_mega_073',
    'Pets & Wildlife',
    'Name a wild animal you might spot in your neighborhood or backyard.',
    [
      ['Squirrel', 30, ['squirrel', 'squirrels']],
      ['Bird / Robin / Pigeon / Crow', 22, ['bird', 'birds', 'pigeon', 'crow', 'owl', 'robin']],
      ['Fox / Coyote', 16, ['fox', 'foxes', 'coyote']],
      ['Deer / Rabbit', 15, ['deer', 'rabbit', 'bunny', 'hare']],
      ['Raccoon / Possum / Skunk', 11, ['raccoon', 'possum', 'opossum', 'skunk', 'badger']],
      ['Hedgehog / Frog / Snake', 6, ['hedgehog', 'frog', 'toad', 'snake', 'mouse', 'bear']],
    ],
    ['giraffe', 'polar bear', 'elephant', 'penguin']
  ),
  mkMain(
    'm_mega_074',
    'Pets & Wildlife',
    'Name an animal famous for being super slow.',
    [
      ['Sloth', 39, ['sloth', 'sloths']],
      ['Turtle / Tortoise', 35, ['turtle', 'tortoise', 'turtles']],
      ['Snail', 17, ['snail', 'snails']],
      ['Slug', 5, ['slug', 'slugs']],
      ['Koala / Starfish / Manatee', 4, ['koala', 'starfish', 'manatee', 'worm', 'seahorse']],
    ],
    ['cheetah', 'falcon', 'greyhound', 'dolphin']
  ),
  mkMain(
    'm_mega_075',
    'Pets & Wildlife',
    'Name an animal that lives in the ocean.',
    [
      ['Shark', 28, ['shark', 'sharks', 'great white']],
      ['Dolphin', 23, ['dolphin', 'dolphins']],
      ['Whale', 19, ['whale', 'whales', 'orca', 'blue whale']],
      ['Fish / Clownfish', 12, ['fish', 'clownfish', 'tuna', 'salmon']],
      ['Octopus / Jellyfish / Squid', 10, ['octopus', 'jellyfish', 'squid', 'crab', 'lobster']],
      ['Sea Turtle / Seal / Seahorse', 8, ['turtle', 'sea turtle', 'seal', 'starfish', 'seahorse', 'stingray']],
    ],
    ['camel', 'squirrel', 'giraffe', 'eagle']
  ),
  mkMain(
    'm_mega_076',
    'Pets & Wildlife',
    'Name an insect or bug that people are scared of.',
    [
      ['Spider', 37, ['spider', 'spiders', 'tarantula']],
      ['Wasp / Bee / Hornet', 24, ['wasp', 'bee', 'bees', 'hornet', 'yellow jacket']],
      ['Cockroach', 17, ['cockroach', 'roach', 'roaches']],
      ['Mosquito / Tick / Fly', 10, ['mosquito', 'tick', 'fly', 'horsefly']],
      ['Ant / Centipede / Earwig', 7, ['ant', 'ants', 'centipede', 'earwig', 'moth']],
      ['Scorpion / Beetle / Grasshopper', 5, ['scorpion', 'beetle', 'grasshopper', 'locust', 'bed bug']],
    ],
    ['ladybug', 'butterfly', 'firefly', 'caterpillar']
  ),
  mkMain(
    'm_mega_077',
    'Pets & Wildlife',
    'Name a farm animal.',
    [
      ['Cow', 33, ['cow', 'cows', 'bull', 'cattle']],
      ['Pig', 23, ['pig', 'pigs', 'hog']],
      ['Chicken / Rooster', 18, ['chicken', 'chickens', 'hen', 'rooster']],
      ['Sheep / Lamb', 12, ['sheep', 'lamb']],
      ['Horse / Donkey', 9, ['horse', 'horses', 'pony', 'donkey']],
      ['Goat / Duck / Turkey', 5, ['goat', 'goats', 'duck', 'turkey', 'goose']],
    ],
    ['tiger', 'penguin', 'shark', 'kangaroo']
  ),
  mkMain(
    'm_mega_078',
    'Pets & Wildlife',
    'Name something you buy at a pet store.',
    [
      ['Pet Food', 36, ['food', 'dog food', 'cat food', 'kibble']],
      ['Treats / Bones', 21, ['treats', 'bones', 'chews', 'catnip']],
      ['Toys', 16, ['toys', 'ball', 'squeaky toy', 'scratching post']],
      ['Collar / Leash / Harness', 11, ['collar', 'leash', 'lead', 'harness']],
      ['Bed / Cage / Tank', 9, ['bed', 'cage', 'aquarium', 'tank', 'crate']],
      ['Litter / Bowls / Shampoo', 7, ['litter', 'cat litter', 'bowls', 'shampoo', 'fish', 'poop bags']],
    ],
    ['toaster', 'hammer', 'suit jacket', 'bicycle']
  ),

  // ==================== MOVIES, TV & MUSIC ====================
  mkMain(
    'm_mega_079',
    'Movies & TV',
    'Name a movie franchise with lots of sequels.',
    [
      ['Fast & Furious', 25, ['fast and furious', 'fast', 'furious']],
      ['Star Wars', 22, ['star wars']],
      ['Harry Potter', 17, ['harry potter']],
      ['Marvel / Avengers', 15, ['marvel', 'avengers', 'spiderman', 'mcu']],
      ['James Bond / Mission Impossible', 11, ['james bond', '007', 'bond', 'mission impossible']],
      ['Jurassic Park / Toy Story / Saw', 10, ['jurassic park', 'toy story', 'saw', 'scream', 'rocky', 'shrek', 'lord of the rings']],
    ],
    ['titanic', 'casablanca', 'citizen kane', 'inception']
  ),
  mkMain(
    'm_mega_080',
    'Movies & TV',
    'Name a classic TV game show.',
    [
      ['Family Feud / Family Fortunes', 27, ['family feud', 'family fortunes', 'feud']],
      ['Wheel of Fortune', 22, ['wheel of fortune', 'wheel']],
      ['Jeopardy!', 17, ['jeopardy']],
      ['The Price Is Right', 13, ['price is right']],
      ['Who Wants to Be a Millionaire', 11, ['millionaire', 'who wants to be a millionaire']],
      ['The Chase / Deal or No Deal / Pointless', 10, ['the chase', 'deal or no deal', 'pointless', 'countdown', 'weakest link']],
    ],
    ['breaking bad', 'friends', 'the news', 'blue planet']
  ),
  mkMain(
    'm_mega_081',
    'Movies & TV',
    'Name a famous movie everyone has cried watching.',
    [
      ['Titanic', 31, ['titanic']],
      ['The Lion King', 19, ['lion king', 'the lion king']],
      ['The Notebook', 17, ['notebook', 'the notebook']],
      ['Up / Toy Story / Coco', 14, ['up', 'toy story', 'coco', 'bambi', 'inside out']],
      ['Marley & Me / Marley', 11, ['marley and me', 'marley', 'hachi', 'dog movie']],
      ['Forrest Gump / Green Mile / E.T.', 8, ['forrest gump', 'green mile', 'et', 'schindlers list', 'fault in our stars']],
    ],
    ['step brothers', 'dumb and dumber', 'shrek', 'minions']
  ),
  mkMain(
    'm_mega_082',
    'Movies & TV',
    'Name a musical instrument people learn in school.',
    [
      ['Recorder', 31, ['recorder']],
      ['Piano / Keyboard', 22, ['piano', 'keyboard']],
      ['Guitar / Ukulele', 17, ['guitar', 'ukulele']],
      ['Violin / Flute', 14, ['violin', 'flute', 'clarinet']],
      ['Drums / Percussion / Triangle', 9, ['drums', 'drum', 'triangle', 'xylophone', 'tambourine']],
      ['Trumpet / Saxophone', 7, ['trumpet', 'saxophone', 'sax', 'trombone', 'cello']],
    ],
    ['chainsaw', 'megaphone', 'doorbell', 'blender']
  ),
  mkMain(
    'm_mega_083',
    'Movies & TV',
    'Name a famous cartoon character.',
    [
      ['Mickey Mouse', 28, ['mickey', 'mickey mouse', 'minnie']],
      ['SpongeBob SquarePants', 24, ['spongebob', 'patrick']],
      ['Bugs Bunny / Tom & Jerry', 16, ['bugs bunny', 'tom and jerry', 'daffy duck', 'looney tunes']],
      ['Homer / Bart Simpson', 13, ['homer', 'bart', 'simpsons', 'homer simpson']],
      ['Scooby-Doo / Garfield', 10, ['scooby', 'scooby doo', 'garfield', 'snoopy']],
      ['Pikachu / Winnie the Pooh / Bluey', 9, ['pikachu', 'pooh', 'winnie the pooh', 'bluey', 'peppa pig', 'donald duck']],
    ],
    ['darth vader', 'james bond', 'sherlock', 'dracula']
  ),
  mkMain(
    'm_mega_084',
    'Movies & TV',
    'Name a popular genre of music.',
    [
      ['Pop', 28, ['pop', 'pop music']],
      ['Rock / Classic Rock', 22, ['rock', 'classic rock', 'metal', 'indie', 'punk']],
      ['Hip-Hop / Rap', 20, ['rap', 'hip hop', 'hiphop', 'r&b', 'rnb']],
      ['Country', 14, ['country']],
      ['EDM / Dance / Electronic', 9, ['edm', 'dance', 'electronic', 'house', 'techno']],
      ['Jazz / Classical / Reggae', 7, ['jazz', 'classical', 'reggae', 'blues', 'soul', 'kpop']],
    ],
    ['traffic', 'silence', 'podcast', 'weather']
  ),
  mkMain(
    'm_mega_085',
    'Movies & TV',
    'Name something you see in almost every action movie.',
    [
      ['Car Chases', 29, ['car chase', 'chase', 'fast cars', 'driving']],
      ['Explosions / Fire', 27, ['explosions', 'explosion', 'fire', 'bombs']],
      ['Gunfights / Shootouts', 19, ['guns', 'shooting', 'gunfight', 'shootout', 'bullets']],
      ['Fist Fights / Martial Arts', 13, ['fighting', 'fight', 'punches', 'kicks', 'martial arts']],
      ['Hero Walks Away from Explosion', 7, ['walking away', 'slow motion', 'one liners', 'catchphrase']],
      ['Helicopters / Ticking Bomb', 5, ['helicopter', 'bomb', 'countdown', 'villains', 'romance']],
    ],
    ['knitting club', 'tea party', 'spelling bee', 'gardening']
  ),
  mkMain(
    'm_mega_086',
    'Movies & TV',
    'Name a streaming platform people watch movies and shows on.',
    [
      ['Netflix', 42, ['netflix']],
      ['Disney+', 18, ['disney', 'disney plus', 'disney+']],
      ['Amazon Prime Video', 16, ['amazon', 'prime', 'amazon prime', 'prime video']],
      ['YouTube', 10, ['youtube', 'yt']],
      ['Hulu / Max (HBO)', 8, ['hulu', 'hbo', 'max', 'hbo max']],
      ['Apple TV+ / BBC iPlayer / Paramount+', 6, ['apple tv', 'iplayer', 'bbc', 'paramount', 'peacock', 'itvx']],
    ],
    ['microsoft excel', 'calculator', 'notepad', 'google maps']
  ),
  mkMain(
    'm_mega_087',
    'Movies & TV',
    'Name a famous fictional detective or investigator.',
    [
      ['Sherlock Holmes', 46, ['sherlock', 'sherlock holmes', 'holmes']],
      ['Scooby-Doo / Velma', 15, ['scooby', 'scooby doo', 'velma']],
      ['Batman', 12, ['batman', 'bruce wayne']],
      ['Hercule Poirot / Miss Marple', 11, ['poirot', 'hercule poirot', 'miss marple']],
      ['Inspector Gadget / Clouseau', 9, ['inspector gadget', 'gadget', 'pink panther', 'clouseau', 'columbo']],
      ['Nancy Drew / Benoit Blanc', 7, ['nancy drew', 'benoit blanc', 'luther', 'monk', 'veronica mars']],
    ],
    ['superman', 'cinderella', 'shrek', 'tarzan']
  ),
  mkMain(
    'm_mega_088',
    'Movies & TV',
    'Name something actors always thank in an Oscars speech.',
    [
      ['Family / Mom / Partner', 32, ['family', 'mom', 'parents', 'wife', 'husband', 'kids']],
      ['The Academy', 21, ['academy', 'oscars', 'voters']],
      ['Director / Cast & Crew', 20, ['director', 'cast', 'crew', 'co stars', 'team', 'producers']],
      ['God', 13, ['god', 'jesus', 'heaven']],
      ['Fans / Audience', 8, ['fans', 'audience', 'everyone']],
      ['Agent / Manager / Friends', 6, ['agent', 'manager', 'friends', 'publicist']],
    ],
    ['their dentist', 'the weather', 'their landlord', 'the plumber']
  ),

  // ==================== TECH, GAMING & INTERNET ====================
  mkMain(
    'm_mega_089',
    'Tech & Gaming',
    'Name something people Google when they feel sick.',
    [
      ['Symptoms', 40, ['symptoms', 'my symptoms', 'webmd', 'nhs']],
      ['Home Remedies / Cures', 20, ['remedies', 'cure', 'how to get better', 'home remedy', 'medicine']],
      ['Cold vs Flu vs COVID', 16, ['covid', 'flu', 'cold', 'strep', 'fever']],
      ['Am I Dying / Worst Case', 11, ['am i dying', 'cancer', 'serious', 'disease']],
      ['Nearby Doctor / Pharmacy', 8, ['doctor', 'clinic', 'urgent care', 'pharmacy', 'hospital']],
      ['How Long It Lasts / Contagious', 5, ['contagious', 'how long', 'sick leave', 'dosage']],
    ],
    ['pizza recipes', 'car insurance', 'movie times', 'weather']
  ),
  mkMain(
    'm_mega_090',
    'Tech & Gaming',
    'Name something people hate seeing pop up on their computer or phone screen.',
    [
      ['Low Battery Warning', 26, ['low battery', 'battery', '10 percent', '1 percent']],
      ['Pop-Up Ads / Cookie Banners', 22, ['ads', 'pop up', 'cookies', 'spam', 'scam']],
      ['Storage Full', 18, ['storage full', 'no storage', 'icloud full', 'out of space']],
      ['Update Required / Restart Now', 14, ['update', 'windows update', 'restart', 'reboot']],
      ['No Internet / Error / Blue Screen', 12, ['no internet', 'offline', 'error', '404', 'blue screen', 'buffering']],
      ['Spam Call / Work Email', 8, ['spam call', 'work email', 'boss', 'bill', 'virus']],
    ],
    ['free pizza', 'paycheck deposited', 'new match', 'battery full']
  ),
  mkMain(
    'm_mega_091',
    'Tech & Gaming',
    'Name a classic console or gaming brand.',
    [
      ['PlayStation / Sony', 31, ['playstation', 'ps5', 'ps4', 'ps2', 'sony']],
      ['Nintendo / Switch / Wii', 29, ['nintendo', 'switch', 'wii', 'gameboy', 'nes', 'n64', 'ds']],
      ['Xbox / Microsoft', 24, ['xbox', 'microsoft', 'xbox 360']],
      ['Sega', 9, ['sega', 'genesis', 'mega drive', 'dreamcast']],
      ['Atari / PC / Steam', 7, ['atari', 'pc', 'steam', 'steam deck', 'gamecube']],
    ],
    ['toaster', 'samsung fridge', 'dyson', 'nokia brick']
  ),
  mkMain(
    'm_mega_092',
    'Tech & Gaming',
    'Name something people do when the Wi-Fi goes out.',
    [
      ['Restart the Router', 38, ['restart router', 'unplug', 'reboot', 'reset wifi', 'router']],
      ['Switch to Mobile Data / 5G', 21, ['data', 'mobile data', '5g', 'hotspot', '4g']],
      ['Play Offline / Dino Game', 13, ['dino game', 'dinosaur', 'offline', 'games']],
      ['Check With Everyone Else', 11, ['ask family', 'check if down', 'call provider', 'complain']],
      ['Watch TV / Read / Nap', 10, ['tv', 'read', 'book', 'sleep', 'nap', 'go outside']],
      ['Panic / Refresh Repeatedly', 7, ['panic', 'refresh', 'cry', 'stare at wall']],
    ],
    ['bake a turkey', 'paint garage', 'buy a boat', 'learn latin']
  ),
  mkMain(
    'm_mega_093',
    'Tech & Gaming',
    'Name a photo people love posting on social media.',
    [
      ['Selfies', 27, ['selfie', 'selfies', 'mirror selfie']],
      ['Food / Drinks', 21, ['food', 'coffee', 'dinner', 'brunch', 'drinks']],
      ['Vacation / Beach / Sunset', 19, ['vacation', 'holiday', 'beach', 'sunset', 'travel']],
      ['Pets / Dogs / Cats', 15, ['pet', 'pets', 'dog', 'cat', 'puppy']],
      ['Family / Kids / Couples', 11, ['family', 'kids', 'baby', 'partner', 'couple', 'friends']],
      ['Gym / Outfit / Memes', 7, ['gym', 'outfit', 'ootd', 'car', 'memes']],
    ],
    ['electricity bill', 'empty sink', 'blank ceiling', 'receipts']
  ),
  mkMain(
    'm_mega_094',
    'Tech & Gaming',
    'Name an emoji people use every single day.',
    [
      ['Laughing / Crying Laughing 😂', 36, ['laugh', 'laughing', 'crying laughing', 'lol', '😂', '🤣']],
      ['Heart ❤️', 23, ['heart', 'red heart', 'love', '❤️']],
      ['Thumbs Up 👍', 16, ['thumbs up', 'thumb', 'ok', '👍']],
      ['Fire 🔥 / Heart Eyes 😍', 11, ['fire', 'flame', 'heart eyes', '🔥', '😍']],
      ['Skull 💀 / Crying 😭', 8, ['skull', 'cry', 'crying', 'dead', '💀', '😭']],
      ['Smiley 😊 / Eye Roll 🙄 / Pray 🙏', 6, ['smile', 'smiley', 'eye roll', 'pray', 'please', '😊', '🙄', '🙏']],
    ],
    ['fax machine', 'abacus', 'paperclip', 'floppy disk']
  ),
  mkMain(
    'm_mega_095',
    'Tech & Gaming',
    'Name something people do in Minecraft.',
    [
      ['Build Houses / Castles', 34, ['build', 'building', 'house', 'castle', 'base']],
      ['Mine Diamonds / Ores', 27, ['mine', 'mining', 'diamonds', 'iron', 'dig']],
      ['Fight Creepers / Mobs', 16, ['creepers', 'fight', 'zombies', 'mobs', 'ender dragon', 'kill']],
      ['Chop Trees / Craft Tools', 11, ['trees', 'wood', 'craft', 'crafting', 'tools']],
      ['Farm / Tame Wolves', 7, ['farm', 'farming', 'animals', 'wolves', 'dog', 'explore']],
      ['Blow Stuff Up with TNT', 5, ['tnt', 'explode', 'grief', 'redstone', 'nether']],
    ],
    ['file taxes', 'drive a bus', 'buy stocks', 'order uber']
  ),
  mkMain(
    'm_mega_096',
    'Tech & Gaming',
    'Name a reason someone leaves a group chat.',
    [
      ['Too Many Messages / Spam', 37, ['too many messages', 'notifications', 'spam', 'annoying', 'nonstop']],
      ['Drama / Arguments', 26, ['drama', 'fighting', 'argument', 'beef', 'toxic']],
      ['Event / Trip Is Over', 16, ['event over', 'trip over', 'birthday passed', 'no longer relevant']],
      ['Don’t Know People / Wrong Chat', 11, ['strangers', 'wrong chat', 'left job', 'ex']],
      ['Boring / Inactive', 6, ['boring', 'dead', 'inactive']],
      ['Accidentally Hit Leave', 4, ['accident', 'mistake', 'misclick']],
    ],
    ['won a prize', 'too quiet', 'loved everyone', 'free snacks']
  ),
  mkMain(
    'm_mega_097',
    'Tech & Gaming',
    'Name something people type in a password that makes it easy to guess.',
    [
      ['123456 / Numbers in Order', 33, ['123456', '1234', 'numbers', '12345']],
      ['The Word "Password"', 25, ['password', 'qwerty', 'admin']],
      ['Birthday / Birth Year', 17, ['birthday', 'dob', 'year', 'birth year']],
      ['Pet’s Name', 12, ['pet', 'dog name', 'cat name', 'pets name']],
      ['Their Own Name / Kids Name', 8, ['name', 'first name', 'kids', 'partner']],
      ['Favorite Team / "ILoveYou"', 5, ['sports team', 'iloveyou', 'football', 'address']],
    ],
    ['random symbols', '20 letter passphrase', 'quantum', 'xylophone99']
  ),
  mkMain(
    'm_mega_098',
    'Tech & Gaming',
    'Name a classic website almost everyone has visited.',
    [
      ['Google', 33, ['google']],
      ['YouTube', 24, ['youtube']],
      ['Amazon', 16, ['amazon']],
      ['Facebook / Instagram', 12, ['facebook', 'instagram', 'tiktok', 'twitter', 'x']],
      ['Wikipedia', 9, ['wikipedia', 'wiki']],
      ['eBay / Netflix / Reddit', 6, ['ebay', 'netflix', 'reddit', 'bbc', 'yahoo']],
    ],
    ['local plumbing', 'my blog 1998', 'fax online', 'pager net']
  ),

  // ==================== FAMILY, FRIENDS & RELATIONSHIPS ====================
  mkMain(
    'm_mega_099',
    'Family & Relationships',
    'Name something parents always tell their kids.',
    [
      ['Clean Your Room', 29, ['clean room', 'clean your room', 'tidy up', 'pick up']],
      ['Eat Your Vegetables / Dinner', 20, ['eat', 'vegetables', 'veggies', 'finish dinner']],
      ['Go to Bed / Turn Off Phone', 16, ['bed', 'go to sleep', 'off phone', 'screen time']],
      ['Do Your Homework', 13, ['homework', 'study', 'school']],
      ['Because I Said So / Money Doesn’t Grow on Trees', 12, ['because i said so', 'money', 'lights off', 'close door']],
      ['Be Careful / Say Please & Thank You', 10, ['be careful', 'manners', 'please', 'thank you', 'brush teeth', 'love you']],
    ],
    ['stay up all night', 'eat more candy', 'skip school', 'jump on couch']
  ),
  mkMain(
    'm_mega_100',
    'Family & Relationships',
    'Name something that always happens at a wedding.',
    [
      ['First Dance / Dancing', 25, ['dance', 'dancing', 'first dance', 'party']],
      ['Cutting the Cake', 20, ['cake', 'cut cake', 'wedding cake']],
      ['Speeches / Toasts', 16, ['speeches', 'toast', 'best man', 'champagne']],
      ['Crying / Emotional Vows', 14, ['crying', 'tears', 'vows', 'kiss', 'i do']],
      ['Bouquet Toss / Photos', 13, ['bouquet', 'photos', 'pictures', 'flowers']],
      ['Someone Gets Too Drunk', 12, ['drunk', 'drinking', 'open bar', 'drama', 'late bride']],
    ],
    ['fire drill', 'math exam', 'car wash', 'dentist check']
  ),
  mkMain(
    'm_mega_101',
    'Family & Relationships',
    'Name something siblings fight over growing up.',
    [
      ['TV Remote / What to Watch', 28, ['tv', 'remote', 'what to watch', 'video games', 'console']],
      ['Front Seat of the Car (Shotgun)', 21, ['front seat', 'shotgun', 'car seat']],
      ['Clothes / Toys', 18, ['clothes', 'toys', 'borrowing', 'stealing clothes']],
      ['Food / Last Slice / Snacks', 14, ['food', 'snacks', 'last piece', 'candy', 'pizza']],
      ['Bathroom / Chores', 11, ['bathroom', 'chores', 'dishes', 'whose turn']],
      ['Who Mom Loves More / Tattling', 8, ['favorite', 'tattling', 'room', 'space', 'attention']],
    ],
    ['doing homework', 'eating spinach', 'going to bed early', 'flossing']
  ),
  mkMain(
    'm_mega_102',
    'Family & Relationships',
    'Name a red flag on a first date.',
    [
      ['Rude to the Waiter / Staff', 31, ['rude', 'waiter', 'server', 'staff', 'mean']],
      ['On Their Phone the Whole Time', 23, ['phone', 'texting', 'scrolling']],
      ['Only Talks About Themselves / Ex', 20, ['talks about ex', 'ex', 'themselves', 'narcissist', 'bragging']],
      ['Shows Up Late / Ghosts', 12, ['late', 'no show', 'flaky']],
      ['Refuses to Split / Forgot Wallet', 8, ['wallet', 'cheap', 'money', 'bill']],
      ['Bad Hygiene / Too Drunk', 6, ['smells', 'hygiene', 'drunk', 'creepy', 'lying']],
    ],
    ['says thank you', 'smiles warmly', 'on time', 'good listener']
  ),
  mkMain(
    'm_mega_103',
    'Family & Relationships',
    'Name something best friends do together.',
    [
      ['Talk / Gossip / Vent', 30, ['talk', 'gossip', 'chat', 'vent', 'laugh']],
      ['Go Out to Eat / Coffee', 23, ['eat', 'dinner', 'coffee', 'food', 'drinks', 'bar']],
      ['Shop / Hang Out', 17, ['shop', 'shopping', 'hang out', 'chill']],
      ['Watch Movies / TV / Gaming', 14, ['movies', 'tv', 'netflix', 'games', 'sleepover']],
      ['Go on Trips / Concerts', 10, ['travel', 'road trip', 'vacation', 'concert', 'party']],
      ['Send Memes / TikToks', 6, ['memes', 'tiktoks', 'text', 'take photos']],
    ],
    ['file taxes', 'root canal', 'sit in silence', 'argue with referee']
  ),
  mkMain(
    'm_mega_104',
    'Family & Relationships',
    'Name something dads are famous for doing.',
    [
      ['Telling Bad Dad Jokes', 32, ['jokes', 'dad jokes', 'puns', 'corny']],
      ['Guarding the Thermostat', 20, ['thermostat', 'heating', 'ac', 'temperature', 'lights']],
      ['Falling Asleep on the Couch', 17, ['sleep', 'nap', 'couch', 'snoring', 'resting eyes']],
      ['Grilling / BBQ', 13, ['grill', 'bbq', 'barbecue', 'tongs']],
      ['Mowing the Lawn / Fixing Stuff', 10, ['lawn', 'mow', 'fix', 'tools', 'diy']],
      ['Sneezing Super Loud / Refusing Directions', 8, ['sneeze', 'loud sneeze', 'directions', 'early to airport', 'packing car']],
    ],
    ['ballet class', 'doing nails', 'tiktok dances', 'knitted scarves']
  ),
  mkMain(
    'm_mega_105',
    'Family & Relationships',
    'Name something moms always carry or magically produce when you need it.',
    [
      ['Tissues / Wet Wipes', 31, ['tissues', 'kleenex', 'wipes', 'wet wipes']],
      ['Snacks / Candy / Gum', 22, ['snacks', 'food', 'candy', 'gum', 'mints']],
      ['Band-Aids / Plasters / Medicine', 18, ['bandaid', 'bandaids', 'plasters', 'tylenol', 'medicine', 'advil']],
      ['Hand Sanitizer / Lip Balm', 12, ['sanitizer', 'chapstick', 'lip balm', 'lotion']],
      ['Pen / Safety Pin / Hair Tie', 10, ['pen', 'hair tie', 'safety pin', 'scissors', 'nail clippers']],
      ['Extra Jacket / Cash / Umbrella', 7, ['jacket', 'cash', 'money', 'umbrella', 'water']],
    ],
    ['bowling pin', 'car battery', 'microwave', 'skateboard']
  ),
  mkMain(
    'm_mega_106',
    'Family & Relationships',
    'Name a milestone birthday people celebrate big.',
    [
      ['21st', 28, ['21', '21st', 'twenty one']],
      ['18th', 23, ['18', '18th', 'eighteen']],
      ['30th', 15, ['30', '30th', 'thirty']],
      ['50th', 13, ['50', '50th', 'fifty']],
      ['16th / Sweet 16', 11, ['16', '16th', 'sweet 16', 'sixteen']],
      ['40th / 1st / 60th / 100th', 10, ['40', '40th', '1st', '60', '60th', '100', '100th']],
    ],
    ['27th', '34th', '43rd', '52nd']
  ),
  mkMain(
    'm_mega_107',
    'Family & Relationships',
    'Name a gift people give when they don’t know what else to buy.',
    [
      ['Gift Card / Voucher', 39, ['gift card', 'voucher', 'amazon card', 'card']],
      ['Cash / Money', 19, ['cash', 'money']],
      ['Candle / Bath Set', 14, ['candle', 'candles', 'bath bombs', 'lotion', 'soap', 'body wash']],
      ['Socks / Mug', 12, ['socks', 'mug', 'cup']],
      ['Wine / Alcohol / Chocolate', 10, ['wine', 'alcohol', 'bottle', 'chocolate', 'chocolates']],
      ['Flowers / Perfume', 6, ['flowers', 'perfume', 'picture frame', 'blanket']],
    ],
    ['live horse', 'speedboat', 'grand piano', 'concrete block']
  ),

  // ==================== HOLIDAYS, PARTIES & SEASONS ====================
  mkMain(
    'm_mega_108',
    'Holidays & Seasons',
    'Name a classic Christmas movie.',
    [
      ['Home Alone', 33, ['home alone']],
      ['Elf', 24, ['elf']],
      ['The Grinch', 17, ['grinch', 'the grinch', 'how the grinch stole christmas']],
      ['Love Actually / Die Hard', 10, ['love actually', 'die hard']],
      ['A Christmas Carol / Muppet Christmas Carol', 8, ['christmas carol', 'scrooge', 'muppets']],
      ['Polar Express / It’s a Wonderful Life / Nightmare Before Christmas', 8, ['polar express', 'wonderful life', 'nightmare before christmas', 'santa clause', 'christmas vacation']],
    ],
    ['jaws', 'jurassic park', 'the matrix', 'top gun']
  ),
  mkMain(
    'm_mega_109',
    'Holidays & Seasons',
    'Name a classic Halloween costume.',
    [
      ['Witch', 27, ['witch']],
      ['Vampire / Dracula', 21, ['vampire', 'dracula']],
      ['Ghost', 17, ['ghost']],
      ['Zombie / Skeleton', 14, ['zombie', 'skeleton']],
      ['Superhero / Cat', 12, ['superhero', 'batman', 'spiderman', 'cat', 'black cat']],
      ['Pirate / Clown / Pumpkin', 9, ['pirate', 'clown', 'pumpkin', 'devil', 'angel', 'mummy']],
    ],
    ['accountant', 'dishwasher', 'lamp post', 'envelope']
  ),
  mkMain(
    'm_mega_110',
    'Holidays & Seasons',
    'Name something people do on New Year’s Eve.',
    [
      ['Countdown to Midnight', 31, ['countdown', 'ball drop', 'midnight', 'watch tv']],
      ['Drink Champagne / Party', 27, ['drink', 'champagne', 'party', 'prosecco', 'toast', 'bars']],
      ['Watch Fireworks', 18, ['fireworks']],
      ['Kiss at Midnight', 11, ['kiss', 'hug', 'sing auld lang syne']],
      ['Stay Home / Go to Sleep Early', 8, ['sleep', 'stay home', 'bed', 'pajamas']],
      ['Make Resolutions / Play Games', 5, ['resolutions', 'games', 'eat', 'dinner']],
    ],
    ['carve pumpkins', 'hunt eggs', 'buy school books', 'rake leaves']
  ),
  mkMain(
    'm_mega_111',
    'Holidays & Seasons',
    'Name something associated with Easter.',
    [
      ['Easter Eggs / Chocolate Eggs', 38, ['eggs', 'easter eggs', 'chocolate', 'chocolate eggs', 'egg hunt']],
      ['Easter Bunny / Rabbits', 27, ['bunny', 'easter bunny', 'rabbit']],
      ['Chicks / Spring / Flowers', 13, ['chicks', 'spring', 'daffodils', 'flowers', 'lamb']],
      ['Church / Resurrection', 10, ['church', 'jesus', 'good friday', 'sunday']],
      ['Easter Basket / Candy / Peeps', 7, ['basket', 'candy', 'peeps', 'jelly beans', 'mini eggs']],
      ['Roast Dinner / Hot Cross Buns', 5, ['dinner', 'ham', 'roast', 'hot cross buns', 'bonnet']],
    ],
    ['snowmen', 'fireworks', 'pumpkins', 'turkey']
  ),
  mkMain(
    'm_mega_112',
    'Holidays & Seasons',
    'Name something people love about Autumn / Fall.',
    [
      ['Colorful Leaves', 29, ['leaves', 'colors', 'foliage', 'trees']],
      ['Cozy Sweaters / Hoodies', 22, ['sweaters', 'hoodies', 'jumpers', 'coats', 'boots', 'fashion']],
      ['Cooler Crisp Weather', 18, ['weather', 'cool', 'crisp', 'not hot', 'breeze']],
      ['Halloween / Bonfire Night', 13, ['halloween', 'spooky', 'bonfire', 'fireworks']],
      ['Pumpkin Spice / Warm Drinks', 11, ['pumpkin', 'pumpkin spice', 'psl', 'hot chocolate', 'cider', 'soup']],
      ['Cozy Nights / Blankets / Sports', 7, ['cozy', 'blankets', 'candles', 'football', 'thanksgiving']],
    ],
    ['sunburn', 'mosquitoes', 'heatwaves', 'blizzards']
  ),
  mkMain(
    'm_mega_113',
    'Holidays & Seasons',
    'Name something you see in a parade.',
    [
      ['Floats', 31, ['floats', 'float']],
      ['Marching Bands', 25, ['band', 'marching band', 'music', 'drums']],
      ['Giant Balloons', 18, ['balloons', 'balloon', 'macy']],
      ['Dancers / Cheerleaders / Performers', 11, ['dancers', 'cheerleaders', 'clowns', 'acrobats']],
      ['Confetti / Candy Thrown', 8, ['confetti', 'candy', 'sweets', 'flags']],
      ['Santa / Celebrities / Fire Trucks', 7, ['santa', 'fire truck', 'police', 'horses', 'vintage cars']],
    ],
    ['submarines', 'washing machines', 'desk chairs', 'bookshelves']
  ),
  mkMain(
    'm_mega_114',
    'Holidays & Seasons',
    'Name something people eat on Thanksgiving or Christmas dinner.',
    [
      ['Roast Turkey', 36, ['turkey', 'roast turkey']],
      ['Mashed / Roast Potatoes', 22, ['potatoes', 'mashed potatoes', 'roast potatoes', 'mash']],
      ['Stuffing / Dressing', 15, ['stuffing', 'dressing']],
      ['Gravy / Cranberry Sauce', 12, ['gravy', 'cranberry', 'cranberry sauce']],
      ['Pigs in Blankets / Ham / Brussels Sprouts', 9, ['ham', 'pigs in blankets', 'sprouts', 'mac and cheese', 'yorkshire pudding']],
      ['Pie / Christmas Pudding', 6, ['pie', 'pumpkin pie', 'pudding', 'rolls', 'green bean casserole']],
    ],
    ['sushi', 'tacos', 'cereal', 'ramen']
  ),
  mkMain(
    'm_mega_115',
    'Holidays & Seasons',
    'Name something people always forget to buy until the last minute for Christmas.',
    [
      ['Wrapping Paper / Tape', 33, ['wrapping paper', 'tape', 'sellotape', 'gift bags', 'bows']],
      ['Batteries', 24, ['batteries', 'aa batteries']],
      ['Stocking Stuffers / Extra Gifts', 18, ['stocking stuffers', 'gifts', 'presents', 'cards']],
      ['Food / Gravy / Cranberry / Drinks', 13, ['food', 'drinks', 'alcohol', 'milk', 'cream', 'ice']],
      ['Gift Tags / Ribbon', 7, ['tags', 'gift tags', 'ribbon', 'pens']],
      ['Christmas Cards / Crackers', 5, ['cards', 'crackers', 'tree lights', 'foil']],
    ],
    ['lawnmower', 'swimsuit', 'sunscreen', 'beach umbrella']
  ),
  mkMain(
    'm_mega_116',
    'Holidays & Seasons',
    'Name a classic campfire activity.',
    [
      ['Roasting Marshmallows / S’mores', 42, ['marshmallows', 'smores', 's’mores', 'roast']],
      ['Telling Ghost Stories', 22, ['stories', 'ghost stories', 'scary stories', 'talking']],
      ['Singing / Playing Guitar', 17, ['singing', 'guitar', 'music', 'songs']],
      ['Cooking Hot Dogs / Food', 10, ['hot dogs', 'cooking', 'food', 'sausages']],
      ['Stargazing / Drinking', 9, ['stars', 'stargazing', 'drinking', 'beer', 'hot chocolate', 'poking fire']],
    ],
    ['vacuuming', 'ironing shirts', 'watching cable', 'doing laundry']
  ),

  // ==================== SPORTS, FITNESS & OUTDOORS ====================
  mkMain(
    'm_mega_117',
    'Sports & Outdoors',
    'Name an Olympic sport almost everyone watches.',
    [
      ['Swimming / Diving', 27, ['swimming', 'swim', 'diving']],
      ['Gymnastics', 25, ['gymnastics']],
      ['Track & Field / Sprinting / 100m', 23, ['track', 'running', 'sprinting', '100m', 'athletics', 'relay']],
      ['Basketball / Football (Soccer)', 11, ['basketball', 'soccer', 'football', 'tennis']],
      ['Figure Skating / Skiing', 8, ['skating', 'figure skating', 'skiing', 'snowboarding', 'curling']],
      ['Boxing / Cycling / Rowing', 6, ['boxing', 'cycling', 'rowing', 'volleyball', 'archery']],
    ],
    ['chess', 'monopoly', 'poker', 'bowling']
  ),
  mkMain(
    'm_mega_118',
    'Sports & Outdoors',
    'Name something fans yell at a sports game.',
    [
      ['Boo / Ref You Suck!', 30, ['boo', 'ref', 'referee', 'blind', 'foul', 'penalty']],
      ['Defense / Go Team!', 24, ['defense', 'go', 'lets go', 'come on', 'cheer']],
      ['Shoot / Pass / Score!', 19, ['shoot', 'pass', 'score', 'goal', 'run', 'hit it']],
      ['Yes! / Woo!', 12, ['yes', 'woo', 'yeah', 'goal', 'touchdown']],
      ['What Was That? / Come On!', 9, ['what', 'terrible', 'wake up', 'bench him']],
      ['MVP / We Will Rock You / Beer!', 6, ['mvp', 'beer', 'hot dogs', 'wave']],
    ],
    ['quiet please', 'read a book', 'nice weather', 'good morning']
  ),
  mkMain(
    'm_mega_119',
    'Sports & Outdoors',
    'Name a piece of sports gear you wear for protection.',
    [
      ['Helmet', 38, ['helmet', 'helmets']],
      ['Shin Guards / Knee Pads', 22, ['shin guards', 'shin pads', 'knee pads', 'elbow pads']],
      ['Mouthguard / Gum Shield', 17, ['mouthguard', 'gum shield', 'mouthpiece']],
      ['Shoulder Pads / Chest Guard', 11, ['shoulder pads', 'pads', 'chest protector']],
      ['Gloves / Cup / Goggles', 12, ['gloves', 'cup', 'box', 'goggles', 'wrist guards', 'cleats']],
    ],
    ['flip flops', 'bow tie', 'scarf', 'bathrobe']
  ),
  mkMain(
    'm_mega_120',
    'Sports & Outdoors',
    'Name something people do at a public park.',
    [
      ['Walk the Dog', 28, ['dog', 'walk dog', 'walk', 'walking']],
      ['Have a Picnic', 23, ['picnic', 'eat', 'lunch', 'bbq']],
      ['Play on the Playground / Swings', 18, ['playground', 'swings', 'kids', 'slide']],
      ['Jog / Run / Bike / Exercise', 14, ['run', 'jog', 'exercise', 'bike', 'cycling', 'yoga']],
      ['Play Sports / Frisbee / Football', 10, ['sports', 'frisbee', 'soccer', 'football', 'basketball']],
      ['Read / Sunbathe / Feed Ducks', 7, ['read', 'sunbathe', 'relax', 'ducks', 'feed ducks', 'sit']],
    ],
    ['wash dishes', 'take a shower', 'cook pasta', 'do laundry']
  ),
  mkMain(
    'm_mega_121',
    'Sports & Outdoors',
    'Name a sport that does NOT use a ball.',
    [
      ['Swimming', 26, ['swimming', 'swim', 'diving']],
      ['Boxing / MMA / Wrestling', 21, ['boxing', 'mma', 'wrestling', 'ufc', 'karate', 'judo']],
      ['Running / Track / Cycling', 17, ['running', 'track', 'sprinting', 'cycling', 'marathon']],
      ['Ice Hockey / Skiing / Skating', 16, ['hockey', 'ice hockey', 'skiing', 'skating', 'snowboarding', 'curling']],
      ['Gymnastics / Weightlifting', 11, ['gymnastics', 'weightlifting', 'archery', 'fencing']],
      ['Badminton / Rowing / Surfing', 9, ['badminton', 'rowing', 'surfing', 'darts', 'racing', 'f1']],
    ],
    ['basketball', 'tennis', 'baseball', 'soccer']
  ),
  mkMain(
    'm_mega_122',
    'Sports & Outdoors',
    'Name something you take with you on a hike.',
    [
      ['Water Bottle', 38, ['water', 'water bottle', 'hydration', 'drinks']],
      ['Snacks / Trail Mix', 20, ['snacks', 'trail mix', 'granola', 'food', 'sandwiches']],
      ['Backpack / Boots', 14, ['backpack', 'bag', 'boots', 'hiking boots', 'shoes']],
      ['Phone / Map / Compass', 11, ['phone', 'map', 'compass', 'gps', 'camera']],
      ['First Aid Kit / Bug Spray / Sunscreen', 10, ['first aid', 'sunscreen', 'bug spray', 'bandaids', 'hat']],
      ['Jacket / Flashlight / Dog', 7, ['jacket', 'raincoat', 'flashlight', 'poles', 'sunglasses', 'dog']],
    ],
    ['high heels', 'toaster', 'hair dryer', 'laptop stand']
  ),
  mkMain(
    'm_mega_123',
    'Sports & Outdoors',
    'Name a classic playground game kids play at recess.',
    [
      ['Tag / Freeze Tag', 33, ['tag', 'it', 'freeze tag', 'stuck in the mud']],
      ['Hide and Seek', 24, ['hide and seek', 'hide n seek']],
      ['Hopscotch / Jump Rope', 15, ['hopscotch', 'jump rope', 'skipping', 'double dutch']],
      ['Four Square / Dodgeball', 14, ['four square', 'dodgeball', 'kickball', 'red rover']],
      ['Soccer / Basketball / Bulldog', 8, ['soccer', 'football', 'basketball', 'bulldog', 'british bulldog']],
      ['Red Light Green Light / Simon Says', 6, ['red light green light', 'simon says', 'duck duck goose', 'capture the flag']],
    ],
    ['poker', 'golf', 'chess', 'mahjong']
  ),
  mkMain(
    'm_mega_124',
    'Sports & Outdoors',
    'Name something you see at a swimming pool or waterpark.',
    [
      ['Lifeguard', 25, ['lifeguard', 'whistle']],
      ['Water Slides / Diving Board', 24, ['slides', 'water slide', 'diving board', 'lazy river']],
      ['Pool Floats / Noodles / Inflatables', 20, ['floats', 'noodles', 'inflatables', 'floaties', 'ring', 'beach ball']],
      ['Towels / Lounge Chairs / Umbrellas', 14, ['towels', 'chairs', 'loungers', 'umbrellas']],
      ['Goggles / Swimsuits / Sunscreen', 10, ['goggles', 'swimsuit', 'sunscreen', 'flip flops', 'caps']],
      ['Kids Splashing / Snack Bar', 7, ['kids', 'splashing', 'snack bar', 'ice cream', 'chlorine']],
    ],
    ['snowplow', 'fireplace', 'winter coat', 'iceskates']
  ),
  mkMain(
    'm_mega_125',
    'Sports & Outdoors',
    'Name a classic exercise people do at home with no equipment.',
    [
      ['Push-Ups', 32, ['pushups', 'push ups', 'press ups']],
      ['Sit-Ups / Crunches', 24, ['situps', 'sit ups', 'crunches', 'abs']],
      ['Squats / Lunges', 18, ['squats', 'lunges']],
      ['Plank', 13, ['plank', 'planks']],
      ['Jumping Jacks / Burpees', 8, ['jumping jacks', 'star jumps', 'burpees', 'high knees']],
      ['Yoga / Stretching', 5, ['yoga', 'stretching', 'pilates', 'jogging']],
    ],
    ['bench press', 'rowing machine', 'leg press', 'cable fly']
  ),
];
