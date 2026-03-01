#!/bin/bash
set -e

echo "Starting Vercel Native Monorepo Installation..."

if [ -z "$GITHUB_TOKEN" ]; then
  echo "ERROR: GITHUB_TOKEN environment variable is missing in Vercel!"
  exit 1
fi

echo "Cloning core packages from aura-platform..."
git clone https://${GITHUB_TOKEN}@github.com/auratcftef-droid/aura-platform.git temp_root

echo "Copying packages..."
cp -r temp_root/packages .
rm -rf temp_root

echo "Installing local packages..."
npm install ./packages/core ./packages/ui ./packages/types --no-save

echo "Installing standard dependencies..."
npm install

echo "Installation complete!"
