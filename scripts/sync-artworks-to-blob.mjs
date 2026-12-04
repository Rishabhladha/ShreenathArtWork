/**
 * Utility script to migrate local public/artworks to Vercel Blob storage
 * and update the database (MongoDB) references.
 *
 * Usage:
 *   node scripts/sync-artworks-to-blob.mjs
 *
 * Requirements:
 *   BLOB_READ_WRITE_TOKEN must be set in your .env file.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { put } from '@vercel/blob';
import { PrismaClient } from '@prisma/client';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const prisma = new PrismaClient();

async function main() {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token || token.trim() === '') {
    console.error('❌ Error: BLOB_READ_WRITE_TOKEN is not set in .env.');
    console.error('Please add your Vercel Blob token to .env before running this migration.');
    process.exit(1);
  }

  const artworksDir = path.join(rootDir, 'public', 'artworks');
  if (!fs.existsSync(artworksDir)) {
    console.error(`❌ Artworks folder not found at: ${artworksDir}`);
    process.exit(1);
  }

  const files = fs.readdirSync(artworksDir).filter((file) => {
    return /\.(jpe?g|png|webp|svg)$/i.test(file);
  });

  console.log(`\n📦 Found ${files.length} artworks in public/artworks.`);
  console.log('🚀 Starting upload to Vercel Blob & syncing with database...\n');

  let uploadedCount = 0;
  let dbUpdatedCount = 0;

  for (const filename of files) {
    const localRelPath = `/artworks/${filename}`;
    const filePath = path.join(artworksDir, filename);
    const fileBuffer = fs.readFileSync(filePath);

    // Check mime type
    let contentType = 'image/jpeg';
    if (filename.endsWith('.png')) contentType = 'image/png';
    else if (filename.endsWith('.webp')) contentType = 'image/webp';
    else if (filename.endsWith('.svg')) contentType = 'image/svg+xml';

    try {
      console.log(`Uploading ${filename}...`);
      const blob = await put(`artworks/${filename}`, fileBuffer, {
        access: 'public',
        contentType,
        addRandomSuffix: false, // Keep predictable URL for seed assets
        allowOverwrite: true,
      });

      uploadedCount++;
      console.log(`  ✓ Uploaded to: ${blob.url}`);

      // Update ProductImage references
      const updatedImages = await prisma.productImage.updateMany({
        where: { url: localRelPath },
        data: { url: blob.url },
      });

      // Update Category image references
      const updatedCategories = await prisma.category.updateMany({
        where: { image: localRelPath },
        data: { image: blob.url },
      });

      const totalDbUpdates = updatedImages.count + updatedCategories.count;
      if (totalDbUpdates > 0) {
        dbUpdatedCount += totalDbUpdates;
        console.log(`  ✓ Updated ${totalDbUpdates} database record(s) referencing ${localRelPath}`);
      }
    } catch (err) {
      console.error(`  ❌ Failed to upload ${filename}:`, err.message);
    }
  }

  console.log(`\n🎉 Migration complete!`);
  console.log(`- Total files uploaded to Vercel Blob: ${uploadedCount}/${files.length}`);
  console.log(`- Total database records updated: ${dbUpdatedCount}\n`);
}

main()
  .catch((err) => {
    console.error('Fatal error during migration:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
