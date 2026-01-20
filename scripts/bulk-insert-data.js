/**
 * Bulk Insert Script: Categories and Products
 * 
 * This script inserts:
 * - 21 new subcategories
 * - 10 products for each subcategory (280+ products total)
 * 
 * Usage: node scripts/bulk-insert-data.js
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI;

if (!MONGO_URI) {
  console.error('MongoDB URI not found in environment variables');
  process.exit(1);
}

// Helper function to generate slug
function generateSlug(name, suffix = '') {
  if (!name) return null;
  
  let slug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  
  if (suffix) {
    const cleanSuffix = suffix.toLowerCase().replace(/[^a-z0-9]/g, '');
    slug = `${slug}-${cleanSuffix}`;
  }
  
  return slug || null;
}

// Helper to generate random product ID
function generateProductId() {
  return '#' + Math.random().toString(36).substring(2, 8);
}

// Helper to generate random stock
function randomStock() {
  return Math.floor(Math.random() * 50) + 5;
}

// Existing Parent Category IDs from the database
const PARENT_CATEGORIES = {
  carpets: '696aa2b5239338522ec74af2',
  rugs: '696ae997239338522ec74c71',
  shawls: '696b39ee239338522ec74cdc',
  kilims: '696b3a21239338522ec74cf6',
  gemStones: '696b3bba239338522ec74d6b'
};

// Existing Rug Subcategories (already in database)
const EXISTING_RUG_SUBCATEGORIES = {
  persianQaleen: '696e9832de42eee59597b03e',
  afghanRugs: '696e98d5de42eee59597b067',
  bokharaRugs: '696e9907de42eee59597b086',
  dhurrieRugs: '696e9925de42eee59597b0a5',
  gabbehRugs: '696e9945de42eee59597b0c6',
  kashmiriQaleen: '696e996ade42eee59597b0e7'
};

// New subcategories to insert
const NEW_SUBCATEGORIES = [
  // Carpets subcategories (4 new - already has 1)
  { name: 'Hand-Knotted Carpets', parentKey: 'carpets', description: 'Premium hand-knotted carpets with intricate designs and superior craftsmanship' },
  { name: 'Machine-Made Carpets', parentKey: 'carpets', description: 'Quality machine-manufactured carpets with consistent patterns and affordable pricing' },
  { name: 'Silk Carpets', parentKey: 'carpets', description: 'Luxurious pure silk carpets with fine weaving and elegant designs' },
  { name: 'Wool Carpets', parentKey: 'carpets', description: 'Durable wool carpets with natural fibers and warm textures' },
  { name: 'Antique & Vintage Carpets', parentKey: 'carpets', description: 'Rare antique and vintage carpets with historical significance' },
  
  // Shawls subcategories (6 new)
  { name: 'Pashmina Shawls', parentKey: 'shawls', description: 'Authentic pashmina shawls made from finest Himalayan goat wool' },
  { name: 'Cashmere Shawls', parentKey: 'shawls', description: 'Soft and luxurious cashmere shawls for elegant occasions' },
  { name: 'Jamawar Shawls', parentKey: 'shawls', description: 'Traditional Jamawar shawls with intricate woven patterns' },
  { name: 'Kani Shawls', parentKey: 'shawls', description: 'Hand-woven Kani shawls using traditional loom techniques' },
  { name: 'Embroidered Shawls', parentKey: 'shawls', description: 'Beautiful hand-embroidered shawls with Sozni and Aari work' },
  { name: 'Silk Shawls', parentKey: 'shawls', description: 'Lightweight pure silk shawls with printed and woven designs' },
  
  // Kilims subcategories (6 new)
  { name: 'Turkish Kilims', parentKey: 'kilims', description: 'Authentic Anatolian kilims with traditional Turkish motifs' },
  { name: 'Persian Kilims', parentKey: 'kilims', description: 'Fine Persian flat-weave kilims with intricate designs' },
  { name: 'Afghan Kilims', parentKey: 'kilims', description: 'Colorful Afghan kilims with tribal patterns and natural dyes' },
  { name: 'Moroccan Kilims', parentKey: 'kilims', description: 'Berber tribal kilims with bold geometric patterns' },
  { name: 'Caucasian Kilims', parentKey: 'kilims', description: 'Rare Caucasian kilims with distinctive regional designs' },
  { name: 'Modern Kilims', parentKey: 'kilims', description: 'Contemporary kilims with modern designs and colors' },
  
  // Gem Stones subcategories (5 new)
  { name: 'Precious Stones', parentKey: 'gemStones', description: 'Rare precious gemstones including ruby, sapphire, and emerald' },
  { name: 'Semi-Precious Stones', parentKey: 'gemStones', description: 'Beautiful semi-precious gemstones for jewelry and collection' },
  { name: 'Rough & Raw Specimens', parentKey: 'gemStones', description: 'Natural uncut gemstones and mineral specimens' },
  { name: 'Polished Cabochons', parentKey: 'gemStones', description: 'Professionally polished cabochon gemstones' },
  { name: 'Collectors Pieces', parentKey: 'gemStones', description: 'Rare and unique gemstones for serious collectors' }
];

// Product templates for each category/subcategory
const PRODUCT_TEMPLATES = {
  // Carpets - Hand-Knotted
  'Hand-Knotted Carpets': [
    { name: 'Royal Persian Hand-Knotted Carpet 6x9', price: 2500, description: 'Exquisite hand-knotted carpet with over 300 knots per square inch, featuring traditional Persian medallion design' },
    { name: 'Tabriz Hand-Knotted Wool Carpet 8x10', price: 3800, description: 'Premium Tabriz design with silk highlights and intricate floral patterns' },
    { name: 'Kashan Hand-Knotted Carpet 5x7', price: 1900, description: 'Classic Kashan design with central medallion and rich burgundy tones' },
    { name: 'Heriz Hand-Knotted Geometric Carpet 9x12', price: 4500, description: 'Bold geometric Heriz pattern with durable highland wool' },
    { name: 'Nain Hand-Knotted Silk Blend 4x6', price: 2800, description: 'Fine Nain carpet with silk and wool blend, ivory and blue palette' },
    { name: 'Isfahan Hand-Knotted Masterpiece 6x9', price: 5500, description: 'Museum quality Isfahan with exceptional knotting density' },
    { name: 'Qum Hand-Knotted Pure Silk 3x5', price: 3200, description: 'Luxurious Qum silk carpet with garden paradise design' },
    { name: 'Sarouk Hand-Knotted Floral 7x10', price: 3100, description: 'Traditional Sarouk with all-over floral spray pattern' },
    { name: 'Kerman Hand-Knotted Rose Design 5x8', price: 2400, description: 'Elegant Kerman with signature rose bouquet motifs' },
    { name: 'Bidjar Hand-Knotted Iron Rug 4x6', price: 2100, description: 'Extremely durable Bidjar known as the iron rug of Persia' }
  ],
  
  // Carpets - Machine-Made
  'Machine-Made Carpets': [
    { name: 'Belgian Machine-Made Carpet 6x9', price: 450, description: 'High-quality Belgian wilton weave with Persian-inspired design' },
    { name: 'Turkish Power-Loom Carpet 8x10', price: 620, description: 'Dense pile Turkish carpet with traditional Oushak pattern' },
    { name: 'Contemporary Machine Carpet 5x7', price: 280, description: 'Modern geometric design with stain-resistant fibers' },
    { name: 'Heat-Set Polypropylene Carpet 9x12', price: 380, description: 'Durable and easy-clean carpet for high traffic areas' },
    { name: 'Viscose Blend Machine Carpet 4x6', price: 320, description: 'Silky soft viscose blend with elegant sheen' },
    { name: 'Cross-Woven Machine Carpet 6x9', price: 550, description: 'Double-woven for extra durability and reversible use' },
    { name: 'Printed Machine Carpet 8x10', price: 290, description: 'Digital printed design on premium backing' },
    { name: 'Frieze Machine Carpet 5x8', price: 340, description: 'Twisted frieze pile for casual contemporary look' },
    { name: 'Saxony Machine Carpet 7x10', price: 420, description: 'Plush saxony pile with luxurious feel underfoot' },
    { name: 'Loop Pile Machine Carpet 4x6', price: 240, description: 'Commercial grade loop pile for durability' }
  ],
  
  // Carpets - Silk
  'Silk Carpets': [
    { name: 'Pure Silk Hereke Carpet 4x6', price: 8500, description: 'Turkish Hereke pure silk with 1000+ KPSI, museum quality' },
    { name: 'Chinese Silk Carpet 5x8', price: 4200, description: 'Hand-knotted Chinese silk with dragon and phoenix motif' },
    { name: 'Kashmir Pure Silk Carpet 3x5', price: 3800, description: 'Authentic Kashmiri silk with chain stitch embroidery' },
    { name: 'Qum Pure Silk Masterpiece 4x6', price: 12000, description: 'Signed Qum master weaver piece with garden design' },
    { name: 'Silk Foundation Tabriz 6x9', price: 6500, description: 'Wool pile on silk foundation for exceptional detail' },
    { name: 'Art Silk Decorative Carpet 5x7', price: 1200, description: 'Affordable art silk with lustrous appearance' },
    { name: 'Silk Blend Modern Carpet 4x6', price: 2800, description: 'Contemporary design in silk and wool blend' },
    { name: 'Antique Silk Carpet 3x5', price: 15000, description: 'Rare antique silk piece circa 1920s' },
    { name: 'Silk Pictorial Carpet 2x3', price: 4500, description: 'Hand-knotted pictorial scene in pure silk' },
    { name: 'Silk Prayer Carpet 2.5x4', price: 3200, description: 'Exquisite silk prayer rug with mihrab design' }
  ],
  
  // Carpets - Wool
  'Wool Carpets': [
    { name: 'New Zealand Wool Carpet 6x9', price: 1800, description: 'Premium New Zealand wool with natural lanolin' },
    { name: 'Highland Wool Carpet 8x10', price: 2400, description: 'Durable highland sheep wool with rich texture' },
    { name: 'Handspun Wool Carpet 5x7', price: 1600, description: 'Traditional handspun wool with natural variations' },
    { name: 'Vegetable Dye Wool Carpet 4x6', price: 1400, description: 'Natural vegetable dyed wool with earth tones' },
    { name: 'Merino Wool Carpet 6x9', price: 2200, description: 'Super soft merino wool with luxurious feel' },
    { name: 'Berber Wool Carpet 5x8', price: 1100, description: 'Natural undyed Berber wool with flecked appearance' },
    { name: 'Felted Wool Carpet 4x6', price: 950, description: 'Dense felted wool with excellent insulation' },
    { name: 'Tibetan Wool Carpet 3x5', price: 1300, description: 'High-altitude Tibetan wool with unique texture' },
    { name: 'Organic Wool Carpet 6x9', price: 2000, description: 'Certified organic wool with eco-friendly dyes' },
    { name: 'Recycled Wool Carpet 5x7', price: 800, description: 'Sustainable recycled wool blend carpet' }
  ],
  
  // Carpets - Antique & Vintage
  'Antique & Vintage Carpets': [
    { name: 'Antique Kashan Carpet c.1920 6x9', price: 8500, description: 'Genuine antique Kashan with original patina' },
    { name: 'Vintage Heriz Carpet c.1950 8x10', price: 5500, description: 'Mid-century Heriz with bold geometric design' },
    { name: 'Antique Serapi Carpet c.1890 9x12', price: 18000, description: 'Rare 19th century Serapi in excellent condition' },
    { name: 'Vintage Oushak Carpet c.1940 7x10', price: 4200, description: 'Turkish Oushak with faded elegance' },
    { name: 'Antique Sarouk Carpet c.1910 5x7', price: 6800, description: 'American Sarouk from the golden era' },
    { name: 'Vintage Tribal Carpet c.1960 4x6', price: 2200, description: 'Nomadic tribal piece with authentic wear' },
    { name: 'Antique Sultanabad c.1880 10x14', price: 25000, description: 'Museum quality Sultanabad masterpiece' },
    { name: 'Vintage Tabriz Carpet c.1970 6x9', price: 3500, description: 'Classic Tabriz with signed cartouche' },
    { name: 'Antique Lavar Kerman c.1900 5x8', price: 12000, description: 'Fine antique Lavar with rose design' },
    { name: 'Vintage Runner c.1955 2.5x10', price: 1800, description: 'Long hallway runner with tribal motifs' }
  ],
  
  // Rugs - Persian Qaleen (existing subcategory)
  'Persian (Iranian) Handmade Qaleen': [
    { name: 'Tabriz Mahi Design Rug 4x6', price: 2800, description: 'Classic fish (Mahi) design with silk highlights' },
    { name: 'Isfahan Medallion Rug 5x8', price: 4200, description: 'Central medallion with intricate floral borders' },
    { name: 'Kashan All-Over Rug 6x9', price: 3100, description: 'Dense all-over floral pattern in rich reds' },
    { name: 'Nain 6La Rug 4x6', price: 3800, description: 'Finest Nain quality with 6 layers of thread' },
    { name: 'Qum Silk Rug 3x5', price: 5500, description: 'Pure silk Qum with hunting scene design' },
    { name: 'Heriz Geometric Rug 8x10', price: 3400, description: 'Bold geometric with natural dyes' },
    { name: 'Sarouk Floral Rug 5x7', price: 2600, description: 'Traditional floral spray pattern' },
    { name: 'Kerman Rose Rug 4x6', price: 2200, description: 'Elegant rose bouquet design' },
    { name: 'Bidjar Village Rug 3x5', price: 1800, description: 'Durable village weave with tribal motifs' },
    { name: 'Mashad Signature Rug 6x9', price: 2900, description: 'Signed piece from renowned Mashad workshop' }
  ],
  
  // Rugs - Afghan (existing subcategory)
  'Afghan Handmade Rugs': [
    { name: 'Afghan Kazak Rug 4x6', price: 950, description: 'Bold geometric Kazak design with vibrant colors' },
    { name: 'Mazar-i-Sharif Rug 5x7', price: 1200, description: 'Traditional elephant foot pattern in deep red' },
    { name: 'Kunduz Tribal Rug 3x5', price: 750, description: 'Authentic tribal weave with natural dyes' },
    { name: 'Herat Medallion Rug 6x9', price: 1600, description: 'Classic Herati design with fish motifs' },
    { name: 'Afghan War Rug 4x6', price: 850, description: 'Unique cultural piece with traditional motifs' },
    { name: 'Khal Mohammadi Rug 5x8', price: 1100, description: 'Deep burgundy with geometric patterns' },
    { name: 'Afghan Baluch Rug 3x5', price: 650, description: 'Prayer rug design with soft wool' },
    { name: 'Kabul Runner 2.5x10', price: 780, description: 'Long runner with repeating medallions' },
    { name: 'Afghan Kilim Rug 4x6', price: 420, description: 'Flat-weave with bold stripes' },
    { name: 'Andkhoy Rug 5x7', price: 980, description: 'Northern Afghan design with fine knotting' }
  ],
  
  // Rugs - Bokhara (existing subcategory)
  'Bokhara Rugs': [
    { name: 'Royal Bokhara Red 4x6', price: 1100, description: 'Classic elephant foot gul pattern in rich red' },
    { name: 'Princess Bokhara 3x5', price: 850, description: 'Fine weave with smaller gul medallions' },
    { name: 'Turkmen Bokhara 5x8', price: 1450, description: 'Traditional Turkmen tribal design' },
    { name: 'Mori Bokhara Runner 2x8', price: 680, description: 'High quality Pakistani Bokhara runner' },
    { name: 'Vintage Bokhara 6x9', price: 1800, description: 'Aged patina with rich burgundy tones' },
    { name: 'Jaldar Bokhara 4x6', price: 950, description: 'Jaldar pattern variation with fine knots' },
    { name: 'Golden Bokhara 5x7', price: 1200, description: 'Unique golden background Bokhara' },
    { name: 'Green Bokhara 3x5', price: 780, description: 'Rare green field Bokhara rug' },
    { name: 'Bokhara Round 5ft', price: 650, description: 'Circular Bokhara for unique spaces' },
    { name: 'Silk Touch Bokhara 4x6', price: 1350, description: 'Wool with silk highlights for sheen' }
  ],
  
  // Rugs - Dhurrie (existing subcategory)
  'Dhurrie / Flat-Weave Rugs': [
    { name: 'Cotton Dhurrie Striped 4x6', price: 180, description: 'Lightweight cotton reversible flat-weave' },
    { name: 'Wool Flat-Weave Geometric 5x8', price: 420, description: 'Durable wool construction with bold pattern' },
    { name: 'Jaipur Dhurrie 3x5', price: 150, description: 'Bright colors with traditional Indian motifs' },
    { name: 'Kilim-Style Dhurrie 6x9', price: 380, description: 'Kilim pattern in flat-weave technique' },
    { name: 'Outdoor Dhurrie 4x6', price: 220, description: 'Weather-resistant cotton blend' },
    { name: 'Recycled Chindi Dhurrie 5x7', price: 160, description: 'Eco-friendly recycled fabric strips' },
    { name: 'Block Print Dhurrie 4x6', price: 280, description: 'Hand block printed cotton dhurrie' },
    { name: 'Vintage Dhurrie 3x5', price: 350, description: 'Antique dhurrie with faded charm' },
    { name: 'Modern Dhurrie 6x9', price: 320, description: 'Contemporary design in neutral tones' },
    { name: 'Dhurrie Runner 2.5x8', price: 140, description: 'Narrow runner for hallways' }
  ],
  
  // Rugs - Gabbeh (existing subcategory)
  'Gabbeh Rugs': [
    { name: 'Nomadic Gabbeh 3x5', price: 650, description: 'Thick pile with simple tribal design' },
    { name: 'Persian Gabbeh Sunset 4x6', price: 950, description: 'Warm sunset color gradient' },
    { name: 'Modern Gabbeh Abstract 5x7', price: 1100, description: 'Contemporary abstract pattern' },
    { name: 'Traditional Gabbeh Animals 3x4', price: 580, description: 'Animal motifs in tribal style' },
    { name: 'Lori Gabbeh 6x9', price: 1400, description: 'Dense wool with natural dyes' },
    { name: 'Gabbeh Tree of Life 4x6', price: 880, description: 'Iconic tree of life design' },
    { name: 'Minimalist Gabbeh 3x5', price: 520, description: 'Simple solid color with border' },
    { name: 'Gabbeh Runner 2x8', price: 680, description: 'Long runner with stripe design' },
    { name: 'Gabbeh Round 5ft', price: 720, description: 'Circular gabbeh for unique spaces' },
    { name: 'Kashkuli Gabbeh 5x7', price: 1050, description: 'Fine Kashkuli tribe weaving' }
  ],
  
  // Rugs - Kashmiri Qaleen (existing subcategory)
  'Kashmiri Handmade Qaleen': [
    { name: 'Kashmir Silk Rug 3x5', price: 2200, description: 'Pure silk with chain stitch embroidery' },
    { name: 'Srinagar Wool Carpet 4x6', price: 1600, description: 'Fine Kashmiri wool with floral design' },
    { name: 'Paisley Kashmir 5x7', price: 1900, description: 'Traditional paisley pattern in silk' },
    { name: 'Garden of Paradise 6x9', price: 3500, description: 'Elaborate floral garden scene' },
    { name: 'Chinar Leaf Pattern 4x6', price: 1800, description: 'Iconic maple leaf motif' },
    { name: 'Kalamkari Kashmir 3x5', price: 1400, description: 'Pen-work style design' },
    { name: 'Hunting Scene Kashmir 5x8', price: 2800, description: 'Pictorial hunting scene' },
    { name: 'Medallion Kashmir 4x6', price: 2100, description: 'Central medallion with intricate border' },
    { name: 'Kashmir Prayer Rug 2.5x4', price: 1200, description: 'Prayer niche design in silk' },
    { name: 'Vintage Kashmir 6x9', price: 4200, description: 'Antique piece with natural aging' }
  ],
  
  // Shawls - Pashmina
  'Pashmina Shawls': [
    { name: 'Pure Pashmina Natural 80x200cm', price: 450, description: 'Authentic 100% pure pashmina in natural shade' },
    { name: 'Pashmina Solid Color 70x200cm', price: 380, description: 'Rich solid color pure pashmina wrap' },
    { name: 'Pashmina with Border 80x200cm', price: 520, description: 'Classic pashmina with woven border' },
    { name: 'Two-Tone Pashmina 70x200cm', price: 420, description: 'Reversible two-tone color pashmina' },
    { name: 'Pashmina Stole 30x180cm', price: 280, description: 'Narrow stole style for formal wear' },
    { name: 'Large Pashmina Wrap 100x200cm', price: 580, description: 'Extra large wrap for versatile styling' },
    { name: 'Pashmina Scarf 30x150cm', price: 220, description: 'Lightweight scarf for everyday use' },
    { name: 'Ring Pashmina 70x200cm', price: 350, description: 'Ultra-fine pashmina that passes through ring' },
    { name: 'Pashmina Gift Set', price: 650, description: 'Premium pashmina in luxury gift box' },
    { name: 'Mens Pashmina 50x180cm', price: 320, description: 'Classic mens style pashmina muffler' }
  ],
  
  // Shawls - Cashmere
  'Cashmere Shawls': [
    { name: 'Pure Cashmere Wrap 80x200cm', price: 380, description: 'Soft and luxurious pure cashmere shawl' },
    { name: 'Cashmere Blend Shawl 70x200cm', price: 250, description: 'Cashmere and wool blend for durability' },
    { name: 'Cashmere Travel Wrap 100x200cm', price: 420, description: 'Large travel blanket style wrap' },
    { name: 'Cashmere Scarf 30x180cm', price: 180, description: 'Everyday cashmere scarf' },
    { name: 'Printed Cashmere 70x200cm', price: 350, description: 'Digital printed cashmere shawl' },
    { name: 'Cashmere Throw 130x180cm', price: 550, description: 'Home throw blanket in cashmere' },
    { name: 'Cashmere Poncho', price: 480, description: 'Wearable poncho style cashmere wrap' },
    { name: 'Ombre Cashmere 70x200cm', price: 320, description: 'Gradient ombre dyed cashmere' },
    { name: 'Cashmere Cape', price: 520, description: 'Elegant cape style cashmere wrap' },
    { name: 'Lightweight Cashmere 50x180cm', price: 280, description: 'Featherweight cashmere for summer' }
  ],
  
  // Shawls - Jamawar
  'Jamawar Shawls': [
    { name: 'Jamawar Wool Shawl 80x200cm', price: 380, description: 'Traditional Jamawar woven pattern' },
    { name: 'Antique Jamawar Style 100x200cm', price: 520, description: 'Reproduction of antique Jamawar designs' },
    { name: 'Jamawar Stole 40x180cm', price: 280, description: 'Narrow Jamawar stole for formal wear' },
    { name: 'Pashmina Jamawar 80x200cm', price: 650, description: 'Jamawar pattern on pashmina base' },
    { name: 'Jamawar Paisley 70x200cm', price: 420, description: 'Classic paisley Jamawar design' },
    { name: 'Silk Jamawar 70x200cm', price: 480, description: 'Silk yarn Jamawar weaving' },
    { name: 'Jamawar Wrap Large 100x200cm', price: 450, description: 'Extra large Jamawar for versatility' },
    { name: 'Mens Jamawar 50x180cm', price: 320, description: 'Mens style Jamawar muffler' },
    { name: 'Jamawar Gift Set', price: 550, description: 'Premium Jamawar in gift packaging' },
    { name: 'Vintage Jamawar 80x200cm', price: 680, description: 'Aged vintage Jamawar piece' }
  ],
  
  // Shawls - Kani
  'Kani Shawls': [
    { name: 'Pure Kani Shawl 80x200cm', price: 850, description: 'Authentic hand-woven Kani on traditional loom' },
    { name: 'Kani Pashmina 100x200cm', price: 1200, description: 'Kani weaving on pure pashmina' },
    { name: 'Antique Kani Design 80x200cm', price: 950, description: 'Reproduction of museum Kani patterns' },
    { name: 'Kani Stole 40x180cm', price: 580, description: 'Narrow Kani stole' },
    { name: 'Double-Sided Kani 80x200cm', price: 1100, description: 'Reversible double-sided Kani' },
    { name: 'Kani Center Piece 100x200cm', price: 1400, description: 'Full center design Kani masterpiece' },
    { name: 'Kani Border Shawl 80x200cm', price: 750, description: 'Kani weaving on borders only' },
    { name: 'Silk Kani 70x200cm', price: 980, description: 'Silk yarn Kani weaving' },
    { name: 'Collectors Kani', price: 2500, description: 'Rare collectors piece with fine weaving' },
    { name: 'Contemporary Kani 80x200cm', price: 780, description: 'Modern colors in Kani technique' }
  ],
  
  // Shawls - Embroidered
  'Embroidered Shawls': [
    { name: 'Sozni Embroidered Pashmina 80x200cm', price: 650, description: 'Fine needle Sozni work on pashmina' },
    { name: 'Aari Work Shawl 80x200cm', price: 550, description: 'Hook embroidery Aari work' },
    { name: 'Full Jaal Embroidered 100x200cm', price: 850, description: 'Complete coverage embroidery design' },
    { name: 'Border Embroidered 80x200cm', price: 420, description: 'Embroidered borders on plain center' },
    { name: 'Paisley Embroidered 80x200cm', price: 580, description: 'Paisley motifs in Sozni work' },
    { name: 'Floral Embroidered 70x200cm', price: 480, description: 'Delicate floral embroidery' },
    { name: 'Zari Embroidered 80x200cm', price: 720, description: 'Gold and silver zari thread work' },
    { name: 'Sequin Embroidered 70x200cm', price: 380, description: 'Festive sequin embellishment' },
    { name: 'Heavy Embroidered 100x200cm', price: 950, description: 'Dense heavy embroidery coverage' },
    { name: 'Tilla Work Shawl 80x200cm', price: 680, description: 'Traditional Tilla gold work' }
  ],
  
  // Shawls - Silk
  'Silk Shawls': [
    { name: 'Pure Silk Shawl 70x200cm', price: 280, description: 'Lightweight pure mulberry silk' },
    { name: 'Printed Silk Scarf 50x180cm', price: 180, description: 'Digital printed silk scarf' },
    { name: 'Silk Wrap Large 100x200cm', price: 350, description: 'Extra large silk wrap' },
    { name: 'Tussar Silk Shawl 80x200cm', price: 320, description: 'Natural tussar silk texture' },
    { name: 'Georgette Silk 70x200cm', price: 220, description: 'Flowing georgette silk shawl' },
    { name: 'Crepe Silk 70x200cm', price: 250, description: 'Textured crepe silk shawl' },
    { name: 'Satin Silk 60x180cm', price: 200, description: 'Glossy satin silk scarf' },
    { name: 'Tie-Dye Silk 70x200cm', price: 280, description: 'Hand tie-dyed silk patterns' },
    { name: 'Block Print Silk 80x200cm', price: 320, description: 'Hand block printed on silk' },
    { name: 'Batik Silk 70x200cm', price: 350, description: 'Batik wax-resist dyed silk' }
  ],
  
  // Kilims - Turkish
  'Turkish Kilims': [
    { name: 'Anatolian Kilim 4x6', price: 580, description: 'Authentic Anatolian flat-weave with geometric motifs' },
    { name: 'Cappadocia Kilim 5x8', price: 750, description: 'Traditional Cappadocia region design' },
    { name: 'Konya Kilim 3x5', price: 420, description: 'Central Anatolian Konya pattern' },
    { name: 'Oushak Kilim 6x9', price: 850, description: 'Soft colors of Oushak region' },
    { name: 'Mut Kilim 4x6', price: 520, description: 'Mut village traditional weaving' },
    { name: 'Kilim Runner 2.5x10', price: 380, description: 'Long Turkish kilim runner' },
    { name: 'Vintage Turkish Kilim 5x7', price: 680, description: 'Aged vintage with patina' },
    { name: 'Prayer Kilim 2x4', price: 280, description: 'Traditional prayer niche design' },
    { name: 'Cicim Embroidered Kilim 4x6', price: 620, description: 'Kilim with cicim embroidery' },
    { name: 'Modern Turkish Kilim 5x8', price: 550, description: 'Contemporary colors on traditional base' }
  ],
  
  // Kilims - Persian
  'Persian Kilims': [
    { name: 'Shiraz Kilim 4x6', price: 520, description: 'Qashqai tribal Shiraz kilim' },
    { name: 'Senneh Kilim 5x7', price: 780, description: 'Fine Senneh weave from Kurdistan' },
    { name: 'Bijar Kilim 3x5', price: 450, description: 'Durable Bijar flat-weave' },
    { name: 'Kerman Kilim 6x9', price: 680, description: 'Elaborate Kerman kilim design' },
    { name: 'Varamin Kilim 4x6', price: 550, description: 'Geometric Varamin pattern' },
    { name: 'Afshar Kilim 3x5', price: 420, description: 'Tribal Afshar weaving' },
    { name: 'Persian Runner Kilim 2.5x10', price: 480, description: 'Long Persian kilim runner' },
    { name: 'Vintage Persian Kilim 5x8', price: 850, description: 'Antique Persian piece' },
    { name: 'Sofreh Kilim 4x4', price: 320, description: 'Traditional dining sofreh' },
    { name: 'Ghalamkar Kilim 5x7', price: 620, description: 'Block printed kilim style' }
  ],
  
  // Kilims - Afghan
  'Afghan Kilims': [
    { name: 'Maimana Kilim 4x6', price: 380, description: 'Colorful Maimana region kilim' },
    { name: 'Ghazni Kilim 5x7', price: 450, description: 'Ghazni province traditional design' },
    { name: 'Afghan Tribal Kilim 3x5', price: 280, description: 'Authentic tribal flat-weave' },
    { name: 'Sumak Afghan 4x6', price: 520, description: 'Soumak weave technique' },
    { name: 'Afghan Runner 2.5x10', price: 320, description: 'Long Afghan kilim runner' },
    { name: 'Vintage Afghan Kilim 6x9', price: 580, description: 'Aged vintage Afghan piece' },
    { name: 'Patchwork Afghan Kilim 5x8', price: 420, description: 'Patchwork of vintage kilims' },
    { name: 'Afghan Storage Bag', price: 150, description: 'Traditional khorjin storage bag' },
    { name: 'Suzani Afghan Kilim 4x6', price: 480, description: 'Suzani embroidered kilim' },
    { name: 'Modern Afghan Kilim 5x7', price: 350, description: 'Contemporary Afghan design' }
  ],
  
  // Kilims - Moroccan
  'Moroccan Kilims': [
    { name: 'Berber Kilim 4x6', price: 450, description: 'Authentic Berber tribal weaving' },
    { name: 'Azilal Kilim 5x8', price: 580, description: 'High Atlas Azilal design' },
    { name: 'Beni Ourain Kilim 6x9', price: 720, description: 'Minimalist Beni Ourain style' },
    { name: 'Zanafi Kilim 3x5', price: 380, description: 'Fine Zanafi flat-weave' },
    { name: 'Moroccan Runner 2.5x10', price: 420, description: 'Long Moroccan kilim runner' },
    { name: 'Vintage Moroccan 5x7', price: 650, description: 'Aged vintage Moroccan piece' },
    { name: 'Hanbel Kilim 4x6', price: 350, description: 'Striped Hanbel weaving' },
    { name: 'Taznakht Kilim 5x7', price: 520, description: 'Taznakht village design' },
    { name: 'Modern Moroccan 4x6', price: 480, description: 'Contemporary Moroccan style' },
    { name: 'Moroccan Cushion Set', price: 180, description: 'Set of 4 kilim cushion covers' }
  ],
  
  // Kilims - Caucasian
  'Caucasian Kilims': [
    { name: 'Shirvan Kilim 4x6', price: 680, description: 'Classic Shirvan geometric design' },
    { name: 'Kazak Kilim 5x7', price: 780, description: 'Bold Kazak pattern kilim' },
    { name: 'Kuba Kilim 3x5', price: 520, description: 'Fine Kuba region weaving' },
    { name: 'Dagestan Kilim 4x6', price: 620, description: 'Dagestan mountain design' },
    { name: 'Sumak Caucasian 5x8', price: 850, description: 'Soumak technique from Caucasus' },
    { name: 'Verneh Kilim 4x6', price: 720, description: 'Traditional Verneh weaving' },
    { name: 'Caucasian Runner 2.5x10', price: 580, description: 'Long Caucasian runner' },
    { name: 'Antique Caucasian 5x7', price: 1200, description: 'Rare antique piece' },
    { name: 'Karabagh Kilim 4x6', price: 680, description: 'Karabagh region design' },
    { name: 'Armenian Kilim 3x5', price: 550, description: 'Armenian traditional weaving' }
  ],
  
  // Kilims - Modern
  'Modern Kilims': [
    { name: 'Scandinavian Style Kilim 4x6', price: 420, description: 'Nordic minimalist design' },
    { name: 'Geometric Modern Kilim 5x8', price: 480, description: 'Contemporary geometric pattern' },
    { name: 'Abstract Art Kilim 4x6', price: 550, description: 'Abstract artistic design' },
    { name: 'Minimalist Kilim 6x9', price: 520, description: 'Simple minimalist aesthetic' },
    { name: 'Pastel Modern Kilim 5x7', price: 450, description: 'Soft pastel color palette' },
    { name: 'Bold Color Kilim 4x6', price: 380, description: 'Vibrant bold colors' },
    { name: 'Neutral Modern Kilim 5x8', price: 420, description: 'Neutral tones for modern homes' },
    { name: 'Outdoor Kilim 4x6', price: 280, description: 'Weather-resistant outdoor kilim' },
    { name: 'Modern Runner 2.5x10', price: 320, description: 'Contemporary kilim runner' },
    { name: 'Eco Modern Kilim 5x7', price: 450, description: 'Sustainable materials kilim' }
  ],
  
  // Gem Stones - Precious
  'Precious Stones': [
    { name: 'Natural Emerald 2ct Certified', price: 4500, description: 'Colombian emerald with GIA certificate' },
    { name: 'Kashmir Blue Sapphire 1.5ct', price: 12000, description: 'Rare Kashmir origin sapphire' },
    { name: 'Burma Ruby 1ct Pigeon Blood', price: 8500, description: 'Premium Burmese ruby' },
    { name: 'Ceylon Sapphire 2ct', price: 3800, description: 'Sri Lankan blue sapphire' },
    { name: 'Colombian Emerald 1ct', price: 2800, description: 'Vivid green Colombian emerald' },
    { name: 'Mozambique Ruby 1.5ct', price: 3200, description: 'Fine quality Mozambique ruby' },
    { name: 'Padparadscha Sapphire 1ct', price: 5500, description: 'Rare pink-orange sapphire' },
    { name: 'Yellow Sapphire 2ct', price: 1800, description: 'Bright yellow Ceylon sapphire' },
    { name: 'Emerald Pair 1ct each', price: 3500, description: 'Matched pair for earrings' },
    { name: 'Star Sapphire 3ct', price: 2200, description: 'Natural star effect sapphire' }
  ],
  
  // Gem Stones - Semi-Precious
  'Semi-Precious Stones': [
    { name: 'Aquamarine 5ct', price: 450, description: 'Sea blue aquamarine gemstone' },
    { name: 'Tourmaline Pink 2ct', price: 380, description: 'Vibrant pink tourmaline' },
    { name: 'Tanzanite 3ct', price: 1200, description: 'Rare Tanzanian violet-blue gem' },
    { name: 'Peridot 4ct', price: 280, description: 'Olive green peridot' },
    { name: 'Citrine 10ct', price: 150, description: 'Golden yellow citrine' },
    { name: 'Amethyst 8ct', price: 120, description: 'Deep purple amethyst' },
    { name: 'Garnet 5ct', price: 180, description: 'Rich red garnet' },
    { name: 'Topaz Blue 6ct', price: 220, description: 'Swiss blue topaz' },
    { name: 'Moonstone Rainbow 4ct', price: 250, description: 'Adularescence effect moonstone' },
    { name: 'Opal Australian 2ct', price: 850, description: 'Play of color Australian opal' }
  ],
  
  // Gem Stones - Rough & Raw
  'Rough & Raw Specimens': [
    { name: 'Emerald Rough 10ct', price: 450, description: 'Natural uncut emerald crystal' },
    { name: 'Ruby Rough 15ct', price: 380, description: 'Raw ruby crystal specimen' },
    { name: 'Sapphire Rough 20ct', price: 420, description: 'Natural sapphire rough' },
    { name: 'Aquamarine Crystal 50ct', price: 280, description: 'Large aquamarine crystal' },
    { name: 'Tourmaline Crystal 30ct', price: 220, description: 'Multi-color tourmaline crystal' },
    { name: 'Lapis Lazuli Rough 100g', price: 85, description: 'Natural lapis specimen' },
    { name: 'Amethyst Cluster 500g', price: 120, description: 'Purple amethyst cluster' },
    { name: 'Citrine Point 200g', price: 95, description: 'Natural citrine point' },
    { name: 'Quartz Crystal 1kg', price: 150, description: 'Clear quartz crystal point' },
    { name: 'Mineral Specimen Box', price: 250, description: 'Assorted mineral specimens' }
  ],
  
  // Gem Stones - Polished Cabochons
  'Polished Cabochons': [
    { name: 'Turquoise Cabochon 10ct', price: 180, description: 'Persian turquoise cabochon' },
    { name: 'Moonstone Cabochon 8ct', price: 120, description: 'Rainbow moonstone cab' },
    { name: 'Labradorite Cabochon 15ct', price: 85, description: 'Flash labradorite cab' },
    { name: 'Tigers Eye Cabochon 20ct', price: 45, description: 'Chatoyant tigers eye' },
    { name: 'Malachite Cabochon 25ct', price: 65, description: 'Banded green malachite' },
    { name: 'Lapis Cabochon 15ct', price: 95, description: 'Deep blue lapis lazuli' },
    { name: 'Star Ruby Cabochon 5ct', price: 450, description: 'Natural star ruby cab' },
    { name: 'Cat Eye Cabochon 8ct', price: 120, description: 'Chrysoberyl cats eye' },
    { name: 'Jade Cabochon 20ct', price: 280, description: 'Imperial green jade' },
    { name: 'Cabochon Set 10pcs', price: 150, description: 'Assorted cabochon set' }
  ],
  
  // Gem Stones - Collectors Pieces
  'Collectors Pieces': [
    { name: 'Museum Emerald 5ct', price: 25000, description: 'Exceptional museum quality emerald' },
    { name: 'Kashmir Sapphire 3ct', price: 45000, description: 'Rare unheated Kashmir sapphire' },
    { name: 'Alexandrite 1ct', price: 18000, description: 'Color-changing alexandrite' },
    { name: 'Paraiba Tourmaline 2ct', price: 15000, description: 'Neon blue Brazilian Paraiba' },
    { name: 'Red Spinel 3ct', price: 8500, description: 'Fine Burmese red spinel' },
    { name: 'Demantoid Garnet 2ct', price: 6500, description: 'Russian demantoid with horsetail' },
    { name: 'Tsavorite 3ct', price: 4800, description: 'Vivid green tsavorite garnet' },
    { name: 'Color-Change Garnet 2ct', price: 3200, description: 'Rare color-change variety' },
    { name: 'Cats Eye Chrysoberyl 4ct', price: 5500, description: 'Sharp eye chrysoberyl' },
    { name: 'Imperial Topaz 5ct', price: 3800, description: 'Orange imperial topaz' }
  ]
};

async function insertCategories(db) {
  console.log('\n📁 Inserting new subcategories...');
  
  const Category = db.collection('categories');
  const insertedCategories = {};
  let displayOrder = 10; // Start after existing categories
  
  for (const subcat of NEW_SUBCATEGORIES) {
    const parentId = new mongoose.Types.ObjectId(PARENT_CATEGORIES[subcat.parentKey]);
    const slug = generateSlug(subcat.name);
    
    const categoryDoc = {
      name: subcat.name,
      title: subcat.name,
      description: subcat.description,
      image: 'https://s3.eu-west-2.amazonaws.com/qadeem/images/placeholder-category.jpg',
      parentId: parentId,
      level: 2,
      isDeleted: false,
      displayOrder: displayOrder++,
      isRecentlyAdded: true,
      hasChildren: false,
      hasParts: false,
      modelNumbers: [],
      slug: slug,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    
    try {
      const result = await Category.insertOne(categoryDoc);
      insertedCategories[subcat.name] = result.insertedId;
      console.log(`  ✅ ${subcat.name} (${result.insertedId})`);
    } catch (error) {
      if (error.code === 11000) {
        // Duplicate slug, add counter
        categoryDoc.slug = slug + '-' + Date.now().toString(36).slice(-4);
        const result = await Category.insertOne(categoryDoc);
        insertedCategories[subcat.name] = result.insertedId;
        console.log(`  ✅ ${subcat.name} (${result.insertedId}) [slug adjusted]`);
      } else {
        console.error(`  ❌ Failed: ${subcat.name} - ${error.message}`);
      }
    }
  }
  
  // Update parent categories to have hasChildren = true
  for (const [key, parentId] of Object.entries(PARENT_CATEGORIES)) {
    await Category.updateOne(
      { _id: new mongoose.Types.ObjectId(parentId) },
      { $set: { hasChildren: true, updatedAt: new Date() } }
    );
  }
  
  console.log(`\n✅ Inserted ${Object.keys(insertedCategories).length} new subcategories`);
  return insertedCategories;
}

async function insertProducts(db, insertedCategories) {
  console.log('\n📦 Inserting products...');
  
  const Product = db.collection('products');
  let totalInserted = 0;
  let displayOrder = 1;
  
  // Combine all category IDs (new + existing)
  const allCategories = {
    ...insertedCategories,
    // Existing rug subcategories
    'Persian (Iranian) Handmade Qaleen': new mongoose.Types.ObjectId(EXISTING_RUG_SUBCATEGORIES.persianQaleen),
    'Afghan Handmade Rugs': new mongoose.Types.ObjectId(EXISTING_RUG_SUBCATEGORIES.afghanRugs),
    'Bokhara Rugs': new mongoose.Types.ObjectId(EXISTING_RUG_SUBCATEGORIES.bokharaRugs),
    'Dhurrie / Flat-Weave Rugs': new mongoose.Types.ObjectId(EXISTING_RUG_SUBCATEGORIES.dhurrieRugs),
    'Gabbeh Rugs': new mongoose.Types.ObjectId(EXISTING_RUG_SUBCATEGORIES.gabbehRugs),
    'Kashmiri Handmade Qaleen': new mongoose.Types.ObjectId(EXISTING_RUG_SUBCATEGORIES.kashmiriQaleen)
  };
  
  // Map subcategory to parent category
  const subcatToParent = {
    // Carpets subcategories
    'Hand-Knotted Carpets': PARENT_CATEGORIES.carpets,
    'Machine-Made Carpets': PARENT_CATEGORIES.carpets,
    'Silk Carpets': PARENT_CATEGORIES.carpets,
    'Wool Carpets': PARENT_CATEGORIES.carpets,
    'Antique & Vintage Carpets': PARENT_CATEGORIES.carpets,
    // Rugs subcategories
    'Persian (Iranian) Handmade Qaleen': PARENT_CATEGORIES.rugs,
    'Afghan Handmade Rugs': PARENT_CATEGORIES.rugs,
    'Bokhara Rugs': PARENT_CATEGORIES.rugs,
    'Dhurrie / Flat-Weave Rugs': PARENT_CATEGORIES.rugs,
    'Gabbeh Rugs': PARENT_CATEGORIES.rugs,
    'Kashmiri Handmade Qaleen': PARENT_CATEGORIES.rugs,
    // Shawls subcategories
    'Pashmina Shawls': PARENT_CATEGORIES.shawls,
    'Cashmere Shawls': PARENT_CATEGORIES.shawls,
    'Jamawar Shawls': PARENT_CATEGORIES.shawls,
    'Kani Shawls': PARENT_CATEGORIES.shawls,
    'Embroidered Shawls': PARENT_CATEGORIES.shawls,
    'Silk Shawls': PARENT_CATEGORIES.shawls,
    // Kilims subcategories
    'Turkish Kilims': PARENT_CATEGORIES.kilims,
    'Persian Kilims': PARENT_CATEGORIES.kilims,
    'Afghan Kilims': PARENT_CATEGORIES.kilims,
    'Moroccan Kilims': PARENT_CATEGORIES.kilims,
    'Caucasian Kilims': PARENT_CATEGORIES.kilims,
    'Modern Kilims': PARENT_CATEGORIES.kilims,
    // Gem Stones subcategories
    'Precious Stones': PARENT_CATEGORIES.gemStones,
    'Semi-Precious Stones': PARENT_CATEGORIES.gemStones,
    'Rough & Raw Specimens': PARENT_CATEGORIES.gemStones,
    'Polished Cabochons': PARENT_CATEGORIES.gemStones,
    'Collectors Pieces': PARENT_CATEGORIES.gemStones
  };
  
  for (const [categoryName, products] of Object.entries(PRODUCT_TEMPLATES)) {
    const subCategoryId = allCategories[categoryName];
    const parentCategoryId = subcatToParent[categoryName];
    
    if (!subCategoryId || !parentCategoryId) {
      console.log(`  ⚠️ Skipping ${categoryName} - category not found`);
      continue;
    }
    
    console.log(`\n  📂 ${categoryName}:`);
    
    const productDocs = products.map((product, index) => {
      const productId = generateProductId();
      const basePrice = product.price;
      
      return {
        name: product.name,
        description: product.description,
        productId: productId,
        slug: generateSlug(product.name, productId),
        price: basePrice,
        pricing: {
          Wholesale: { price: Math.round(basePrice * 0.65), percentage: -35 },
          Retailer: { price: Math.round(basePrice * 0.75), percentage: -25 },
          ChainStore: { price: Math.round(basePrice * 0.80), percentage: -20 },
          Franchise: { price: basePrice, percentage: 0 }
        },
        images: [{
          preview: 'https://s3.eu-west-2.amazonaws.com/qadeem/images/placeholder-product.jpg',
          url: 'https://s3.eu-west-2.amazonaws.com/qadeem/images/placeholder-product.jpg'
        }],
        category: new mongoose.Types.ObjectId(parentCategoryId),
        subCategory: subCategoryId,
        brand: null,
        stock: randomStock(),
        sku: `SKU-${categoryName.substring(0, 3).toUpperCase()}-${(index + 1).toString().padStart(3, '0')}`,
        tags: [categoryName.split(' ')[0], 'Handmade', 'Premium'],
        attributes: {},
        isNew: Math.random() > 0.7,
        mostPopular: Math.random() > 0.8,
        mostSold: Math.random() > 0.85,
        featured: Math.random() > 0.9,
        published: true,
        isDeleted: false,
        displayOrder: displayOrder++,
        metaTitle: product.name,
        metaDescription: product.description.substring(0, 160),
        models: [],
        variations: [],
        createdAt: new Date(),
        updatedAt: new Date()
      };
    });
    
    try {
      const result = await Product.insertMany(productDocs);
      totalInserted += result.insertedCount;
      console.log(`     ✅ Inserted ${result.insertedCount} products`);
    } catch (error) {
      console.error(`     ❌ Failed: ${error.message}`);
    }
  }
  
  console.log(`\n✅ Total products inserted: ${totalInserted}`);
  return totalInserted;
}

async function main() {
  console.log('🚀 Bulk Insert Script - Categories & Products');
  console.log('=============================================\n');
  
  try {
    await mongoose.connect(MONGO_URI);
    console.log('✅ Connected to MongoDB');
    
    const db = mongoose.connection.db;
    
    // Insert new subcategories
    const insertedCategories = await insertCategories(db);
    
    // Insert products for all subcategories
    await insertProducts(db, insertedCategories);
    
    console.log('\n=============================================');
    console.log('✅ Bulk insert completed successfully!');
    console.log('\nSummary:');
    console.log(`  - New subcategories: ${Object.keys(insertedCategories).length}`);
    console.log(`  - Products per category: 10`);
    console.log(`  - Total categories with products: ${Object.keys(PRODUCT_TEMPLATES).length}`);
    
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('\n📤 Disconnected from MongoDB');
  }
}

main();
