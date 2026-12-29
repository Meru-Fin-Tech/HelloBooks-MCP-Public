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
 *  - Consolidated goods rate and exemption chart to 31.03.2026 (West Bengal
 *    Commercial Taxes, compiling CGST Rate notifications 9/2025 and 10/2025),
 *    checked for every goods row. "Pre-packaged and labelled" is its Explanation (ii):
 *    https://comtax.wb.gov.in/GST/GST_PPU/CONSOLIDATED%20GST%20RATE%20CHART%20OF%20GOODS_20260416.pdf
 *  - Exempt services (12/2017) consolidated to 31.03.2026:
 *    https://comtax.wb.gov.in/GST/GST_PPU/Exempted%20Services_Consolidated_1136FT_20160416.pdf
 *  - Service rates (11/2017): a private compilation to 01.01.2026, plus
 *    notifications 06/2026 and 07/2026 (in force 1 Nov 2026).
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

const PACKAGED =
  'Nil when sold loose or in larger packs. 5% when pre-packaged and labelled (retail packs up to 25 kg or 25 litre that need Legal Metrology declarations).';
const KHADI =
  'Khadi fabric sold through KVIC and KVIC-certified outlets is nil.';

/**
 * Common codes the feed does not carry. Without 9968, "courier" had no home and
 * was answered with the 5% goods-transport rate. Skipped once the feed has them.
 */
export const EXTRA_SERVICES = [
  { code: '9968', level: 4, description: 'Postal and courier services', gst: 18 },
];

export const HSN_RATE_NOTES: Readonly<Record<string, HsnRateNote>> = {
  '0101': { correct: { from: 0, to: 5 }, note: 'Live horses are 5%. Live asses, mules and hinnies are nil.' },
  '0202': { note: PACKAGED },
  '0207': { note: 'Fresh or chilled is nil. Frozen is nil when sold loose, and 5% when pre-packaged and labelled (retail packs up to 25 kg).' },
  '0303': { note: PACKAGED },
  '0401': { keywords: 'uht' },
  '0403': { note: 'Yoghurt, cream and kephir are 5%. Curd, lassi and buttermilk are nil, except 5% when pre-packaged and labelled (retail packs up to 25 kg or 25 litre).', keywords: 'curd lassi' },
  '0406': { note: 'Cheese is 5%. Chena / paneer, including pre-packaged and labelled, is nil.', keywords: 'paneer' },
  '0409': { note: PACKAGED },
  '0712': { correct: { from: 5, to: 0 } },
  '0713': { note: PACKAGED, keywords: 'dal lentils' },
  '0801': { note: 'Cashew nuts, desiccated coconut and dried Brazil nuts are 5%. Coconuts, fresh or dried, and fresh Brazil nuts are nil.' },
  '0802': { note: 'Dried nuts are 5%. Fresh nuts are nil.' },
  '0805': { note: 'Fresh citrus fruit is nil. Dried citrus fruit is 5%.' },
  '0901': { note: 'Unroasted coffee beans are nil.' },
  '0902': { note: 'Unprocessed green tea leaves are nil.' },
  '0910': { note: 'Fresh ginger and fresh turmeric, not processed, are nil.' },
  '1001': { note: PACKAGED },
  '1006': { note: PACKAGED },
  '100630': { note: PACKAGED },
  '1101': { note: PACKAGED, keywords: 'atta maida' },
  '1102': { note: PACKAGED },
  '1201': { note: 'Seed-quality soya beans are nil.' },
  '1207': { note: 'Seed-quality oil seeds are nil.' },
  '1701': { note: 'Refined sugar is 5%. Jaggery, khandsari and rab are nil, except 5% when pre-packaged and labelled (retail packs up to 25 kg).', keywords: 'jaggery' },
  '1704': { correct: { from: 18, to: 5 }, keywords: 'candy sweets toffee' },
  '1806': { correct: { from: 18, to: 5 } },
  '1901': { correct: { from: 18, to: 5 }, note: 'Flour preparations with at least 70% millets, in powder form, are nil unless pre-packaged and labelled.' },
  '1902': { correct: { from: 18, to: 5 }, keywords: 'noodles macaroni' },
  '1905': { correct: { from: 18, to: 5 }, note: 'Pastry, cakes and biscuits are 5%. Bread, pizza bread, khakhra, chapathi, roti and pappad are nil.', keywords: 'cookies' },
  '190520': { correct: { from: 18, to: 5 } },
  '190531': { correct: { from: 18, to: 5 }, keywords: 'cookies' },
  '2009': { note: 'Tender coconut water is nil unless pre-packaged and labelled.' },
  '2101': { correct: { from: 18, to: 5 }, keywords: 'instant' },
  '2106': {
    correct: { from: 18, to: 5 },
    note: 'Most food preparations, including packaged namkeen, are 5%. Pan masala is 40%. Paratha, parotta and other Indian breads are nil.',
    keywords: 'namkeen',
  },
  '2201': { correct: { from: 18, to: 5 }, note: 'Ordinary water not sold in a sealed container is nil.', keywords: 'bottled drinking' },
  '2202': { note: 'Aerated, sweetened, flavoured and caffeinated drinks are 40%. Fruit-pulp or fruit-juice based (non-carbonated), milk-based, soya-milk and plant-based milk drinks are 5%.', keywords: 'cola soda' },
  '2203': { correct: { from: 40, to: null }, note: LIQUOR, keywords: 'alcohol liquor' },
  '2208': { correct: { from: 40, to: null }, note: LIQUOR, keywords: 'alcohol whisky rum vodka gin' },
  '2403': { note: 'Bidis are 18%. Chewing tobacco and other manufactured tobacco are 40%.', keywords: 'bidi beedi' },
  '2701': { correct: { from: 5, to: 18 } },
  '2710': { note: 'The 18% rate is for lubricants and similar products. Kerosene sold through the public distribution system and specified marine fuels are 5%. Petrol, diesel and aviation turbine fuel are currently outside GST (CGST Act s.9(2)); central excise and state VAT apply.', keywords: 'petrol diesel fuel' },
  '3004': { note: 'Most medicines are 5%. Specified lifesaving drugs are nil.', keywords: 'medicine tablets' },
  '3006': { note: 'Contraceptives are nil.' },
  '3304': { note: 'Talcum powder and face powder are 5%. Kajal (other than pencil sticks), kumkum, bindi, sindur and alta are nil. Other beauty and make-up preparations are 18%.', keywords: 'cosmetics' },
  '3305': { correct: { from: 18, to: 5 }, note: 'Hair oil, shampoo and mehendi paste in cones are 5%. Other hair preparations are 18%.', keywords: 'shampoo' },
  '3306': { correct: { from: 18, to: 5 }, note: 'Toothpaste, tooth powder and dental floss are 5%. Other oral-hygiene preparations are 18%.' },
  '3401': { correct: { from: 18, to: 5 }, note: 'Toilet soap in bars, cakes or moulded shapes is 5%. Industrial soap and other products are 18%.' },
  '3402': { note: 'Sulphonated castor, fish or sperm oil is 5%.' },
  '3923': { note: 'Biodegradable bags are 5%.' },
  '3926': { note: 'Feeding bottles and plastic beads are 5%. Plastic bangles are nil.' },
  '4011': { note: 'Tractor, aircraft, bicycle and cycle-rickshaw tyres are 5%.' },
  '4202': { note: 'Cotton and jute hand bags and shopping bags are 5%.', keywords: 'handbag luggage' },
  '4418': { note: 'Bamboo building joinery is 5%.' },
  '4802': { note: 'Paper for exercise books, graph books and laboratory notebooks is nil. Hand-made paper is 5%.' },
  '4819': { correct: { from: 18, to: 5 }, note: 'Cartons, boxes and cases of corrugated or non-corrugated paper or board (4819 10, 4819 20), paper sacks and bags, and biodegradable bags are 5%. Other goods of this heading are 18%.', keywords: 'packaging' },
  '4901': { note: 'Printed books are nil. Brochures, leaflets and similar printed matter are 5%.' },
  '5007': { note: KHADI },
  '5208': { note: KHADI },
  '5407': { note: KHADI },
  '6101': { note: APPAREL },
  '6109': { note: APPAREL },
  '610910': { note: APPAREL },
  '6204': { note: APPAREL, keywords: 'clothes garments' },
  '6211': { note: APPAREL, keywords: 'clothes' },
  '6403': { correct: { from: 18, to: 5 }, note: FOOTWEAR, keywords: 'shoes sandals' },
  '6404': { note: FOOTWEAR, keywords: 'shoes sandals sneakers' },
  '6810': { note: 'Sand lime bricks and stone inlay work are 5%.' },
  '7117': { note: 'Lac or shellac bangles are nil.' },
  '7321': { note: 'Solar cookers, and kerosene and wood-burning stoves, are 5%.' },
  // secondary: matched by position in a table with merged cells
  '7323': { note: 'Ghamella (7323 94 10) is 18%.' },
  // secondary
  '8201': { correct: { from: 5, to: 0 }, note: 'Nil for manually operated agricultural, horticultural and forestry hand tools.' },
  '8413': { note: 'Hand pumps and their parts, and hydraulic pumps for tractors, are 5%.' },
  '8414': { note: 'Hand-operated air pumps (8414 20 20) are 5%.' },
  '8501': { note: 'Specified renewable-energy devices and their parts (solar, wind, biogas) are 5%.' },
  '8504': { note: 'Electric vehicle chargers and charging stations are 5%.' },
  '8517': { keywords: 'mobile' },
  // HS 2022 split 8517 12 into 8517 13 (smartphones) and 8517 14 (other cellular phones).
  '851712': {
    replaceCode: { code: '851713', description: 'Smartphones (mobile phones for cellular networks)' },
    note: 'Code 8517 12 was retired in the 2022 tariff. Smartphones are 8517 13 and other mobile phones are 8517 14.',
    keywords: 'cell telephones',
  },
  '8703': { note: '18% covers petrol/LPG/CNG cars up to 1200 cc, and diesel cars up to 1500 cc, no longer than 4 m. Larger cars are 40%. Electric vehicles are 5%.' },
  '8704': { note: 'Electric and hydrogen fuel-cell goods vehicles are 5%.' },
  '8711': { note: '18% up to 350 cc, 40% above. Electric two-wheelers are 5%.', keywords: 'motorbike scooter' },
  '8714': { note: 'Parts of motorcycles are 18%. Parts of bicycles and of carriages for disabled persons are 5%.' },
  '9001': { note: 'Contact lenses and spectacle lenses are 5%.' },
  '9027': { note: 'Instruments for medical, surgical, dental or veterinary analysis are 5%.' },
  '9401': { note: 'Aircraft seats are 5%.' },
  '9403': { note: 'Furniture made wholly of bamboo, cane or rattan is 5%.', keywords: 'table desk' },
  '9404': { note: 'Cotton quilts and quilted textile products are 5% up to Rs. 2,500 per piece. Coir products other than coir mattresses are 5%.' },
  '9405': { note: 'Kerosene, hurricane and petromax lanterns, glass chimneys and solar lanterns are 5%.' },
  '9503': { note: 'Electronic toys are 18%.' },
  // secondary for the console rate; playing cards and board games are official
  '9504': { correct: { from: 40, to: 18 }, note: 'Playing cards, chess, carrom and other board games are 5%.' },
  '9603': { note: 'Brooms of twigs or other vegetable material are nil. Other broomsticks and toothbrushes are 5%. Other brushes, mops and dusters are 18%.', keywords: 'toothbrush' },
  '9608': { note: 'Pens are 18%. Pencils (including propelling pencils) and crayons are nil.' },
  '9954': { note: 'New residential apartments sold by a promoter are effectively 1% (affordable) or 5% (other), without ITC.' },
  '9963': { note: 'Hotel rooms up to Rs. 7,500 per day, and restaurants and outdoor catering outside specified premises, are 5% with restricted ITC. Long-stay accommodation up to Rs. 20,000 per person per month for at least 90 days is nil. Other cases are 18%.', keywords: 'restaurant hotel catering' },
  '9964': { note: 'Rates vary by mode. Non-economy air travel is 18%. Motor vehicle hire, including electric vehicles, is 5% with restricted ITC or 18% with ITC.', keywords: 'taxi cab flight' },
  '9965': { note: '5% is for a goods transport agency (GTA) without ITC; a GTA charging with ITC is 18%. Road transport of goods by anyone other than a GTA or courier is nil. Other goods transport is mostly 18%. Courier services are SAC 9968.', keywords: 'freight gta logistics' },
  '9966': { note: '5% with restricted ITC, or 18% with ITC, where fuel cost (or charging, for electric vehicles) is included.' },
  '9967': { note: 'Storage or warehousing of cereals, pulses, fruits, vegetables and seeds for sowing is nil.' },
  '9968': { note: 'Certain local delivery services supplied through an e-commerce operator are 5% without ITC.', keywords: 'parcel delivery' },
  '9971': { note: 'Individual life and health insurance policies are exempt. Third-party insurance of goods carriages is 5%.', keywords: 'insurance banking' },
  '9972': { note: 'Renting a residential dwelling for use as a residence is nil, except to a GST-registered person (a proprietor renting personally as their own home still qualifies).' },
  '9973': { note: 'Goods leased or rented without an operator take the same GST rate as the goods themselves. Licensing of intellectual property is 18%.' },
  '9981': { note: 'Grant-funded research by a government entity or notified research institution is nil.' },
  '9982': { note: 'Some legal services by advocates and arbitral tribunals are nil, for example to non-business clients.' },
  '9983': { keywords: 'software development it consulting consultancy design' },
  '9984': { note: 'E-books of printed books are 5%.' },
  '9985': { note: 'Tour operator services are 5% with restricted ITC.' },
  '9986': { note: 'Nil covers support to agriculture, forestry, fishing and animal husbandry only. Support to mining, petroleum exploration, and electricity, gas and water distribution is 18%.' },
  // secondary: rates matched by order in a garbled table
  '9987': { note: 'Repair and overhaul of aircraft, ships and their engines or parts is 5%.' },
  '9988': { note: 'Job work has several rates. Many specified categories are 5%.' },
  '9991': { note: 'Government issue of passports, visas, driving licences, and birth or death certificates is nil.' },
  '9992': { note: 'Nil covers schools, and courses leading to a legally recognised qualification or an approved vocational course. Commercial coaching and other education are 18%.', keywords: 'coaching tuition school' },
  '9993': { note: 'Nil covers health care by clinical establishments, doctors and paramedics. Non-ICU hospital rooms above Rs. 5,000 per day are 5% without ITC. Other services are 18%.', keywords: 'hospital doctor' },
  '9994': { note: 'Common effluent and biomedical waste treatment is 5%.' },
  '9995': { note: 'Trade union services to members, and housing-society contributions up to Rs. 7,500 per member per month, are nil.' },
  '9996': { note: 'Cinema tickets up to Rs. 100 are 5%. Casinos, race clubs and events such as the IPL are 40%.', keywords: 'cinema movie' },
  '9997': { note: 'Beauty and physical well-being services (salons, gyms, yoga) are 5% without ITC. Other services are 18%.', keywords: 'salon gym beauty spa yoga' },
  '9998': { correct: { from: 0, to: 18 } },
  '9999': { correct: { from: 0, to: 18 }, note: 'Services by a foreign diplomatic mission located in India are nil.' },
};
