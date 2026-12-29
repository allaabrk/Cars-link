#!/usr/bin/env bash
set -e
npm install
npx shadcn@latest add button input card badge @magicui/bento-grid @aceternity/spotlight
npm run build
echo "Done. Start with: npm run dev"
