/** The words in Mel's snow globe. Each one stands on a place in the Bible, in simple words. */

export interface Affirmation {
  /** The browser keeps this id, so do not change it. */
  id: string;
  text: string;
  verse: string;
}

const LINES: [id: string, text: string, verse: string][] = [
  // The first shake always gives this one.
  ['c1', 'Unto us a child is born. He came for you, Mel.', 'Isaiah 9:6'],

  // A mother
  ['s1', 'Hannah prayed through her tears, and God remembered her. He hears you too.', '1 Samuel 1:19'],
  ['s2', 'God saw Hagar in the desert. He sees you in the dishes and the long nights.', 'Genesis 16:13'],
  ['s3', 'Faith lived in Timothy’s mother before it lived in him. Yours is taking root too.', '2 Timothy 1:5'],
  ['s4', 'The mother of Moses trusted God with the river. You can trust Him with yours.', 'Exodus 2:3'],
  ['s5', 'Mary kept these things in her heart. Slow down and treasure today.', 'Luke 2:19'],
  ['s6', 'Jesus took the children in His arms and blessed them. He holds yours too.', 'Mark 10:16'],
  ['s7', 'He carries the lambs close to His heart, and He gently leads their mother.', 'Isaiah 40:11'],
  ['s8', 'Your children are a gift from the Lord, and He gave them to you.', 'Psalm 127:3'],
  ['s9', 'Pray over them while they sleep. The One who keeps them never does.', 'Psalm 121:4'],
  ['s10', 'Talk about Him at breakfast and at bedtime. That is how faith grows.', 'Deuteronomy 6:7'],
  ['s11', 'One day your children will rise up and call you blessed.', 'Proverbs 31:28'],
  ['s12', 'You plant and you water. God makes them grow.', '1 Corinthians 3:6'],
  ['s13', 'A mother could forget her child before God could forget you.', 'Isaiah 49:15'],
  ['s14', 'As a mother comforts her child, so the Lord comforts you.', 'Isaiah 66:13'],
  ['s15', 'The Lord Himself will teach your children, and great will be their peace.', 'Isaiah 54:13'],
  ['s16', 'You do not have to be a perfect mom. His strength is made perfect in weakness.', '2 Corinthians 12:9'],
  ['s17', 'You speak with wisdom, and the law of kindness is on your tongue.', 'Proverbs 31:26'],
  ['s18', 'One soft answer from you can turn the whole house around.', 'Proverbs 15:1'],
  ['s19', 'Even a cup of cold water for a little one counts in heaven.', 'Matthew 10:42'],
  ['s20', 'Let the little ones interrupt you. Jesus did.', 'Matthew 19:14'],
  ['s21', 'As for you and your house, you will serve the Lord.', 'Joshua 24:15'],
  ['s22', 'Let your light shine. Your children walk by it.', 'Matthew 5:16'],

  // A woman of God
  ['t1', 'Strength and honor are your clothing. You can smile at the days to come.', 'Proverbs 31:25'],
  ['t2', 'Beauty fades, but a woman who fears the Lord shall be praised.', 'Proverbs 31:30'],
  ['t3', 'Your worth is far above rubies.', 'Proverbs 31:10'],
  ['t4', 'God is in the midst of her. She shall not be moved.', 'Psalm 46:5'],
  ['t5', 'Blessed is she who believed that God would do what He said.', 'Luke 1:45'],
  ['t6', 'Like Esther, you are here for such a time as this.', 'Esther 4:14'],
  ['t7', 'Sit at His feet for a minute today. Martha’s list can wait.', 'Luke 10:41-42'],
  ['t8', 'She reached for the edge of His robe, and He called her Daughter. You are His too.', 'Luke 8:48'],
  ['t9', 'At the empty tomb, Jesus called Mary by her name. He knows yours, Mel.', 'John 20:16'],
  ['t10', 'Like Ruth, you have come to rest under His wings.', 'Ruth 2:12'],
  ['t11', 'Deborah rose up as a mother in Israel. The same God gives you courage.', 'Judges 5:7'],
  ['t12', 'The Lord opened Lydia’s heart, and she opened her home. He is welcome in yours too.', 'Acts 16:14-15'],
  ['t13', 'The widow gave what she had, and her jar never ran empty. God provides for you too.', '1 Kings 17:16'],
  ['t14', 'Sarah laughed at the promise, and God kept it anyway.', 'Genesis 21:1'],
  ['t15', 'A gentle and quiet spirit is precious in the sight of God.', '1 Peter 3:4'],
  ['t16', 'You set beautiful tables for others. The Lord has prepared one for you.', 'Psalm 23:5'],
  ['t17', 'Whatever your hands make today, make it for the Lord.', 'Colossians 3:23'],

  // A daughter of God
  ['d1', 'You are a daughter of the Almighty.', '2 Corinthians 6:18'],
  ['d2', 'Before He formed you, He knew you.', 'Jeremiah 1:5'],
  ['d3', 'You were bought with a price. That is what you are worth to Him.', '1 Corinthians 6:20'],
  ['d4', 'There is no condemnation for you in Christ Jesus. Lay the guilt down.', 'Romans 8:1'],
  ['d5', 'His mercies are new this morning. Yesterday is covered.', 'Lamentations 3:22-23'],
  ['d6', 'The Lord rejoices over you with singing.', 'Zephaniah 3:17'],
  ['d7', 'He who began a good work in you will finish it.', 'Philippians 1:6'],
  ['d8', 'Come to Him tired. He promised you rest.', 'Matthew 11:28'],
  ['d9', 'Cast every care on Him, because He cares for you.', '1 Peter 5:7'],
  ['d10', 'When you have no words left, the Spirit prays for you.', 'Romans 8:26'],
  ['d11', 'Do not grow weary in doing good. In due season you will reap.', 'Galatians 6:9'],
  ['d12', 'The joy of the Lord is your strength.', 'Nehemiah 8:10'],
  ['d13', 'He will never leave you nor forsake you.', 'Hebrews 13:5'],
  ['d14', 'Nothing can separate you from the love of God. Not even today.', 'Romans 8:38-39'],
  ['d15', 'The peace of God will guard your heart and your mind.', 'Philippians 4:7'],
  ['d16', 'Be still. He is God, so you do not have to be.', 'Psalm 46:10'],
  ['d17', 'Goodness and mercy are following you, all the way to His house.', 'Psalm 23:6'],
  ['d18', 'You are His workmanship, made for good works that He prepared.', 'Ephesians 2:10'],
  ['d19', 'You are fearfully and wonderfully made.', 'Psalm 139:14'],
  ['d20', 'Ask Him for wisdom today. He gives it generously.', 'James 1:5'],
  ['d21', 'Abide in Him, and your life will bear much fruit.', 'John 15:5'],
  ['d22', 'Be strong and of good courage. The Lord your God is with you.', 'Joshua 1:9'],
];

export const AFFIRMATIONS: Affirmation[] = LINES.map(([id, text, verse]) => ({ id, text, verse }));
