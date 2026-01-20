/**
 * Migration Script: Generate slugs for existing products and categories
 * 
 * Run this script once to add slug fields to all existing documents
 * Usage: node scripts/generate-slugs.js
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
    .replace(/[^a-z0-9\s-]/g, '')  // Remove special characters
    .replace(/\s+/g, '-')           // Replace spaces with -
    .replace(/-+/g, '-')            // Replace multiple - with single -
    .replace(/^-+|-+$/g, '');       // Trim - from start and end
  
  if (suffix) {
    // Clean suffix as well (remove # and other special chars)
    const cleanSuffix = suffix
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');   // Only keep alphanumeric
    slug = `${slug}-${cleanSuffix}`;
  }
  
  return slug || null;
}

async function migrateProducts() {
  console.log('\\n📦 Migrating Products...');
  
  const Product = mongoose.model('Product', new mongoose.Schema({}, { strict: false }));
  
  // Find ALL products to regenerate slugs properly
  const products = await Product.find({});
  
  console.log(`Found ${products.length} products to process`);
  
  if (products.length === 0) {
    console.log('✅ No products found in database');
    return;
  }
  
  let updated = 0;
  let failed = 0;
  
  // Process in batches of 100
  const batchSize = 100;
  for (let i = 0; i < products.length; i += batchSize) {
    const batch = products.slice(i, i + batchSize);
    const bulkOps = [];
    
    for (const product of batch) {
      const slug = generateSlug(product.name, product.productId);
      if (slug) {
        bulkOps.push({
          updateOne: {
            filter: { _id: product._id },
            update: { $set: { slug } }
          }
        });
      }
    }
    
    if (bulkOps.length > 0) {
      try {
        const result = await Product.bulkWrite(bulkOps);
        updated += result.modifiedCount;
        console.log(`  Batch ${Math.floor(i / batchSize) + 1}: Updated ${result.modifiedCount} products`);
      } catch (error) {
        // Handle duplicate slug errors
        if (error.code === 11000) {
          console.log('  Handling duplicate slugs individually...');
          for (const op of bulkOps) {
            try {
              const productId = op.updateOne.filter._id;
              const baseSlug = op.updateOne.update.$set.slug;
              // Add timestamp to make unique
              const uniqueSlug = `${baseSlug}-${Date.now().toString(36)}`;
              await Product.updateOne({ _id: productId }, { $set: { slug: uniqueSlug } });
              updated++;
            } catch (innerError) {
              failed++;
              console.error(`    Failed to update product: ${innerError.message}`);
            }
          }
        } else {
          failed += bulkOps.length;
          console.error(`  Batch error: ${error.message}`);
        }
      }
    }
  }
  
  console.log(`✅ Products: ${updated} updated, ${failed} failed`);
}

async function migrateCategories() {
  console.log('\\n📁 Migrating Categories...');
  
  const Category = mongoose.model('Category', new mongoose.Schema({}, { strict: false }));
  
  // Find ALL categories to regenerate slugs properly
  const categories = await Category.find({});
  
  console.log(`Found ${categories.length} categories to process`);
  
  if (categories.length === 0) {
    console.log('✅ No categories found in database');
    return;
  }
  
  let updated = 0;
  let failed = 0;
  
  // Use Set to track used slugs
  const usedSlugs = new Set();
  
  // Get existing slugs
  const existingSlugs = await Category.find({ slug: { $exists: true, $ne: null } }).select('slug');
  existingSlugs.forEach(cat => usedSlugs.add(cat.slug));
  
  const bulkOps = [];
  
  for (const category of categories) {
    let slug = generateSlug(category.name);
    
    // Ensure uniqueness
    let counter = 1;
    let originalSlug = slug;
    while (usedSlugs.has(slug)) {
      slug = `${originalSlug}-${counter}`;
      counter++;
    }
    
    if (slug) {
      usedSlugs.add(slug);
      bulkOps.push({
        updateOne: {
          filter: { _id: category._id },
          update: { $set: { slug } }
        }
      });
    }
  }
  
  if (bulkOps.length > 0) {
    try {
      const result = await Category.bulkWrite(bulkOps);
      updated = result.modifiedCount;
    } catch (error) {
      console.error(`Error during bulk update: ${error.message}`);
      failed = bulkOps.length;
    }
  }
  
  console.log(`✅ Categories: ${updated} updated, ${failed} failed`);
}

async function main() {
  console.log('🚀 Starting Slug Migration...');
  console.log('================================');
  
  try {
    await mongoose.connect(MONGO_URI);
    console.log('✅ Connected to MongoDB');
    
    await migrateProducts();
    await migrateCategories();
    
    console.log('\\n================================');
    console.log('✅ Migration completed!');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('\\n📤 Disconnected from MongoDB');
  }
}

main();
