/**
 * Corrections and conditions layered over the upstream HSN/SAC feed.
 *
 * hellobooks.ai/data/hsn.json carries one flat rate per code, and a number of
 * those rates predate GST 2.0 (22 Sep 2025) or describe goods GST does not
 * cover at all. The live overlay would re-import them on every refresh, so the
 * fix has to sit between the feed and the caller, not in the baked JSON.
 *
 * A correction applies ONLY while the feed still quotes the known-wrong rate
 * (`from`). Once the site is fixed, or a later notification moves the rate, the
 * feed's own value flows through untouched and the entry can be deleted.
 *
 * `note` is independent of `from`: it is shown whenever the code is returned,
 * because the heading has more than one rate or a scope limit.
 *
 * Sources, read 2026-12-28:
 *  - 56th GST Council press release, Annexures I-IV (rates from 22 Sep 2025):
 *    https://gstcouncil.gov.in/sites/default/files/2025-09/press_release_press_information_bureau_0.pdf
 *  - 57th GST Council press release (Oct 2026): changes none of these rates:
 *    https://gstcouncil.gov.in/sites/default/files/2026-10/press_release_0.pdf
 *  - CGST Act s.9(1) (alcoholic liquor for human consumption) and s.9(2)
 *    (petrol, diesel, ATF, crude, natural gas).
 *  - Entries marked "secondary" are not in the press releases and rest on
 *    published rate tables; confirm them against the CBIC schedule first.
 */
export interface HsnRateNote {
  /** Replace the feed's rate, but only while it still equals `from`. `to: null` = outside GST. */
  correct?: { from: number; to: number | null };
  /** Replace an obsolete code. */
  replaceCode?: { code: string; description: string };
  /** Split rates or scope limits a single number cannot express. */
  note?: string;
  /** Everyday words absent from the tariff wording. Search only, never shown. */
  keywords?: string;
}

const APPAREL =
  '5% up to Rs. 2,500 per piece, 18% above that.';
const FOOTWEAR =
  '5% up to Rs. 2,500 per pair, 18% above that.';
const LIQUOR =
  'Alcoholic liquor for human consumption is outside GST (CGST Act s.9(1)). State excise and VAT apply instead.';

export const HSN_RATE_NOTES: Readonly<Record<string, HsnRateNote>> = {
  '0401': { keywords: 'uht' },
  '0406': { note: 'Cheese is 5%. Chena / paneer, including pre-packaged and labelled, is nil.', keywords: 'paneer' },
  '1704': { correct: { from: 18, to: 5 }, keywords: 'candy sweets toffee' },
  '1806': { correct: { from: 18, to: 5 } },
  '1901': { correct: { from: 18, to: 5 } },
  '1902': { correct: { from: 18, to: 5 }, keywords: 'noodles macaroni' },
  '1905': {
    correct: { from: 18, to: 5 },
    note: 'Pastry, cakes and biscuits are 5%. Bread, pizza bread, khakhra, chapathi and roti are nil.',
    keywords: 'cookies',
  },
  '190520': { correct: { from: 18, to: 5 } },
  '190531': { correct: { from: 18, to: 5 }, keywords: 'cookies' },
  '2101': { correct: { from: 18, to: 5 }, keywords: 'instant' },
  '2106': {
    correct: { from: 18, to: 5 },
    note: 'Most food preparations, including packaged namkeen, are 5%. Pan masala is 40%. Paratha, parotta and other Indian breads are nil.',
    keywords: 'namkeen',
  },
  '2201': { correct: { from: 18, to: 5 }, keywords: 'bottled drinking' },
  '2202': {
    note: 'Aerated, sweetened, flavoured and caffeinated drinks are 40%. Fruit-pulp or fruit-juice based (non-carbonated), soya-milk and plant-based milk drinks are 5%.',
    keywords: 'cola soda',
  },
  '2203': { correct: { from: 40, to: null }, note: LIQUOR, keywords: 'alcohol liquor' },
  '2208': { correct: { from: 40, to: null }, note: LIQUOR, keywords: 'alcohol whisky rum vodka gin' },
  '2403': { note: 'Bidis are 18%. Chewing tobacco and other manufactured tobacco are 40%.', keywords: 'bidi beedi' },
  '2701': { correct: { from: 5, to: 18 } },
  '2710': {
    note: 'The 18% rate is for lubricants and similar products. Petrol, diesel and aviation turbine fuel are currently outside GST (CGST Act s.9(2)); central excise and state VAT apply.',
    keywords: 'petrol diesel fuel',
  },
  '3004': { note: 'Most medicines are 5%. Specified lifesaving drugs are nil.', keywords: 'medicine tablets' },
  '3304': { note: 'Talcum powder and face powder are 5%. Other beauty and make-up preparations are 18%.', keywords: 'cosmetics' },
  '3305': { correct: { from: 18, to: 5 }, note: 'Hair oil and shampoo are 5%. Other hair preparations are 18%.', keywords: 'shampoo' },
  '3306': { correct: { from: 18, to: 5 }, note: 'Toothpaste, tooth powder and dental floss are 5%. Other oral-hygiene preparations are 18%.' },
  '3401': { correct: { from: 18, to: 5 }, note: 'Toilet soap in bars, cakes or moulded shapes is 5%. Industrial soap and other products are 18%.' },
  '4011': { note: 'Tractor tyres are 5%.' },
  '4202': { note: 'Cotton and jute hand bags and shopping bags are 5%.', keywords: 'handbag luggage' },
  '4418': { note: 'Bamboo building joinery is 5%.' },
  '4802': { note: 'Paper for exercise books, graph books and laboratory notebooks is nil. Hand-made paper is 5%.' },
  '4819': { correct: { from: 18, to: 5 }, note: 'Cartons, boxes and cases of corrugated or non-corrugated paper or board (4819 10, 4819 20) are 5%. Most other goods of this heading are 18%.', keywords: 'packaging' },
  '6101': { note: APPAREL },
  '6109': { note: APPAREL },
  '610910': { note: APPAREL },
  '6204': { note: APPAREL, keywords: 'clothes garments' },
  '6211': { note: APPAREL, keywords: 'clothes' },
  '6403': { correct: { from: 18, to: 5 }, note: FOOTWEAR, keywords: 'shoes sandals' },
  '6404': { note: FOOTWEAR, keywords: 'shoes sandals sneakers' },
  '7321': { note: 'Solar cookers, and kerosene and wood-burning stoves, are 5%.' },
  // secondary
  '8201': { correct: { from: 5, to: 0 }, note: 'Nil for manually operated agricultural, horticultural and forestry hand tools.' },
  '8517': { keywords: 'mobile' },
  // HS 2022 split 8517 12 into 8517 13 (smartphones) and 8517 14 (other cellular phones).
  '851712': {
    replaceCode: { code: '851713', description: 'Smartphones (mobile phones for cellular networks)' },
    note: 'Code 8517 12 was retired in the 2022 tariff. Smartphones are 8517 13 and other mobile phones are 8517 14.',
    keywords: 'cell telephones',
  },
  '8703': { note: '18% covers petrol/LPG/CNG cars up to 1200 cc, and diesel cars up to 1500 cc, no longer than 4 m. Larger cars are 40%. Electric vehicles are 5%.' },
  '8711': { note: '18% up to 350 cc, 40% above. Electric two-wheelers are 5%.', keywords: 'motorbike scooter' },
  '8714': { note: 'Parts of motorcycles are 18%. Parts of bicycles are 5%.' },
  '9001': { note: 'Contact lenses and spectacle lenses are 5%.' },
  '9027': { note: 'Instruments for medical, surgical, dental or veterinary analysis are 5%.' },
  '9403': { note: 'Furniture made wholly of bamboo, cane or rattan is 5%.', keywords: 'table desk' },
  '9404': { note: 'Cotton quilts and quilted textile products are 5% up to Rs. 2,500 per piece. Coir products other than coir mattresses are 5%.' },
  '9503': { note: 'Electronic toys are 18%.' },
  // secondary for the console rate; playing cards and board games are official
  '9504': { correct: { from: 40, to: 18 }, note: 'Playing cards, chess, carrom and other board games are 5%.' },
  '9603': { note: 'Toothbrushes are 5%.', keywords: 'toothbrush' },
  '9608': { note: 'Pens are 18%. Pencils (including propelling pencils) and crayons are nil.' },
  '9963': { note: 'Hotel rooms up to Rs. 7,500 per day, and restaurants outside specified premises, are 5% without ITC. Other cases are 18%.', keywords: 'restaurant hotel catering' },
  '9964': { note: 'Rates vary by mode. Non-economy air travel is 18%. Motor vehicle hire is 5% with restricted ITC or 18% with ITC.', keywords: 'taxi cab flight' },
  '9965': { note: 'Goods transport agency (GTA) is 5% without ITC or 18% with ITC.', keywords: 'freight gta courier logistics' },
  '9966': { note: '5% with restricted ITC, or 18% with ITC, where fuel cost is included.' },
  '9971': { note: 'Individual life and health insurance policies are exempt.', keywords: 'insurance banking' },
  '9983': { keywords: 'software development it consulting consultancy design' },
  '9988': { note: 'Job work has several rates. Many specified categories are 5%.' },
  '9994': { note: 'Common effluent and biomedical waste treatment is 5%.' },
  '9996': { note: 'Cinema tickets up to Rs. 100 are 5%. Casinos, race clubs and events such as the IPL are 40%.', keywords: 'cinema movie' },
  '9997': { note: 'Beauty and physical well-being services (salons, gyms, yoga) are 5% without ITC. Other services are 18%.', keywords: 'salon gym beauty spa yoga' },
};
