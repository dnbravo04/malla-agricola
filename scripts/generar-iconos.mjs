import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const svg = fileURLToPath(new URL('./icono.svg', import.meta.url))

await sharp(svg).resize(192, 192).png().toFile(fileURLToPath(new URL('../public/pwa-192.png', import.meta.url)))
await sharp(svg).resize(512, 512).png().toFile(fileURLToPath(new URL('../public/pwa-512.png', import.meta.url)))
await sharp(svg).resize(180, 180).png().toFile(fileURLToPath(new URL('../public/apple-touch-icon.png', import.meta.url)))

console.log('Íconos generados en public/')
