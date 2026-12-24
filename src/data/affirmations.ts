/** The words in Mel's snow globe. Some of them carry a truth from the Bible, and `verse` says where it is. */

export interface Affirmation {
  /** The browser keeps this id, so do not change it. */
  id: string;
  text: string;
  verse?: string;
}

const LINES: [id: string, text: string, verse?: string][] = [
  // A mother
  ['m1', 'You are the mother your children need.'],
  ['m2', 'Your children feel safe because you are there.'],
  ['m3', 'The small things you do today are big things to them.'],
  ['m4', 'You do not have to be perfect to be a wonderful mom.'],
  ['m5', 'Your hugs are home.'],
  ['m6', 'They will remember how you loved them.'],
  ['m7', 'A hard day does not make you a bad mother.'],
  ['m8', 'You are teaching them kindness by the way you live.'],
  ['m9', 'Your patience is growing, even when you cannot see it.'],
  ['m10', 'You know your children better than anyone does. Trust that.'],
  ['m11', 'It is good to say sorry. It teaches them grace.'],
  ['m12', 'Your voice is the one they will hear when they need courage.'],
  ['m13', 'You are allowed to rest. The house can wait.'],
  ['m14', 'They do not need more things. They need you, and they have you.'],
  ['m15', 'The love you give today will still be there in fifty years.'],
  ['m16', 'You make ordinary days feel special.'],
  ['m17', 'Your children are a gift, and so are you to them.', 'Psalm 127:3'],
  ['m18', 'One day your children will rise up and call you blessed.', 'Proverbs 31:28'],
  ['m19', 'What you plant in your children now will stay with them.', 'Proverbs 22:6'],
  ['m20', 'God gently leads those who care for little ones.', 'Isaiah 40:11'],
  ['m21', 'The faith in you is already growing in them.', '2 Timothy 1:5'],
  ['m22', 'You speak with wisdom, and kindness is on your tongue.', 'Proverbs 31:26'],
  // A woman of God
  ['g1', 'You are clothed with strength and dignity.', 'Proverbs 31:25'],
  ['g2', 'God is within you. You will not be moved.', 'Psalm 46:5'],
  ['g3', 'His mercy is new this morning, and it is for you.', 'Lamentations 3:22-23'],
  ['g4', 'His grace is enough for today.', '2 Corinthians 12:9'],
  ['g5', 'You are wonderfully made.', 'Psalm 139:14'],
  ['g6', 'God sings over you with joy.', 'Zephaniah 3:17'],
  ['g7', 'Do not grow tired of doing good. The harvest is coming.', 'Galatians 6:9'],
  ['g8', 'You can put it down now. He will give you rest.', 'Matthew 11:28'],
  ['g9', 'He began a good work in you, and He will finish it.', 'Philippians 1:6'],
  ['g10', 'Blessed is the woman who believes what God promised.', 'Luke 1:45'],
  ['g11', 'Ask Him for wisdom today. He gives it freely.', 'James 1:5'],
  ['g12', 'You are precious to God, and He loves you.', 'Isaiah 43:4'],
  ['g13', 'He goes with you. He will not leave you.', 'Deuteronomy 31:6'],
  ['g14', 'Be strong and brave. God is with you wherever you go.', 'Joshua 1:9'],
  ['g15', 'Your gentle spirit is worth more than gold.', '1 Peter 3:3-4'],
  ['g16', 'You are the work of His hands.', 'Ephesians 2:10'],
  ['g17', 'He watches over you, and He does not sleep.', 'Psalm 121:4'],
  ['g18', 'The joy of the Lord is your strength.', 'Nehemiah 8:10'],
  ['g19', 'He hears you, even when you have no words.', 'Romans 8:26'],
  ['g20', 'His peace can guard your heart today.', 'Philippians 4:7'],
  ['g21', 'You are the light of a room, because His light is in you.', 'Matthew 5:14'],
  ['g22', 'The Lord is your shepherd. You have what you need.', 'Psalm 23:1'],
  // Mel herself
  ['w1', 'You make beautiful things out of ordinary rooms.'],
  ['w2', 'You are doing better than you think.'],
  ['w3', 'You are so easy to love.'],
  ['w4', 'You can say no and still be kind.'],
  ['w5', 'You bring people together. That is a gift.'],
  ['w6', 'You are more than what you finish today.'],
  ['w7', 'Your work matters, and your family is proud of you.'],
  ['w8', 'You do not have to carry all of it alone.'],
  ['w9', 'You are enough on the slow days too.'],
  ['w10', 'You have come through every hard day so far.'],
  ['w11', 'Your laugh makes everyone feel better.'],
  ['w12', 'You are a good sister.'],
  ['w13', 'Breathe in. Nothing needs to be fixed right now.'],
  ['w14', 'What you do with love is never small.'],
];

export const AFFIRMATIONS: Affirmation[] = LINES.map(([id, text, verse]) => ({ id, text, verse }));
