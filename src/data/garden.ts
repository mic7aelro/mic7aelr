/** The voice notes in Mom's garden, in page order. Each note makes one plant grow. */

export type PlantId = 'orchid' | 'sunflower' | 'lily' | 'avocado' | 'olive' | 'cactus' | 'mango' | 'jasmine';

export interface GardenNote {
  /** Also the name of the audio file. Example: meal-prayer.m4a */
  id: string;
  /** A new line in the text starts a new line on the page. */
  title: string;
  /** When Mom can play this note */
  moment: string;
  plant: PlantId;
  /** The name of the plant, for the text on the page */
  plantName: string;
  link?: { href: string; label: string };
}

export const GARDEN_NOTES: GardenNote[] = [
  { id: 'encouragement', title: 'Encouragement', moment: 'Before a hard day', plant: 'orchid', plantName: 'orchid' },
  { id: 'i-got-you', title: 'I got you, Mom', moment: 'When you keep putting it off', plant: 'sunflower', plantName: 'sunflower' },
  { id: 'work-prayer', title: 'Prayer on the way to work', moment: 'In the car', plant: 'lily', plantName: 'white lily' },
  { id: 'meal-prayer', title: 'Prayer for a meal', moment: 'At the table', plant: 'avocado', plantName: 'avocado tree' },
  {
    id: 'proverbs', title: 'Proverbs 3:5-6', moment: 'When you worry', plant: 'olive', plantName: 'olive tree',
    link: { href: '/christmas/verse-jar', label: 'Open the verse jar' },
  },
  { id: 'toy-cagando', title: 'Toy cagando', moment: 'When you need to laugh', plant: 'cactus', plantName: 'cactus' },
  { id: 'barriga-llena', title: '¿Barriga llena? Estoy lleno', moment: 'After you eat', plant: 'mango', plantName: 'mango tree' },
  { id: 'abuelo', title: '¿Te quemastes con leche fría?\nEn la mesa no se habla', moment: 'Something your dad used to say', plant: 'jasmine', plantName: 'jasmine' },
];
