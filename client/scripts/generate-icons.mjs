// Builds every favicon/app-icon size from the SVG sources.
// Run from client/: npm run icons
//
//   public/favicon.svg  (rounded tile)  -> public/favicon.ico (16, 32, 48)
//   brand/app-icon.svg  (square tile)   -> public/apple-touch-icon.png (180)
//                                          public/icon-192.png, public/icon-512.png
//
// The share image (public/og-image.png) comes from brand/og-image.html; see the
// comment at the top of that file.
import sharp from "sharp"
import { readFileSync, writeFileSync } from "fs"
import { join, dirname } from "path"
import { fileURLToPath } from "url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const favicon = readFileSync(join(root, "public/favicon.svg"))
const appIcon = readFileSync(join(root, "brand/app-icon.svg"))

// Render at high density, then downscale, so small sizes stay crisp.
const png = (svg, size) => sharp(svg, { density: 1200 }).resize(size, size).png().toBuffer()

for (const [name, size] of [["apple-touch-icon.png", 180], ["icon-192.png", 192], ["icon-512.png", 512]]) {
  writeFileSync(join(root, "public", name), await png(appIcon, size))
  console.log(`✓ public/${name}`)
}

// An .ico is a small directory of images; modern ones can simply embed PNGs.
const sizes = [16, 32, 48]
const images = await Promise.all(sizes.map(s => png(favicon, s)))
const header = Buffer.alloc(6)
header.writeUInt16LE(0, 0) // reserved
header.writeUInt16LE(1, 2) // type: icon
header.writeUInt16LE(images.length, 4)
let offset = 6 + 16 * images.length
const entries = images.map((img, i) => {
  const e = Buffer.alloc(16)
  e.writeUInt8(sizes[i], 0) // width
  e.writeUInt8(sizes[i], 1) // height
  e.writeUInt8(0, 2) // palette colors
  e.writeUInt8(0, 3) // reserved
  e.writeUInt16LE(1, 4) // color planes
  e.writeUInt16LE(32, 6) // bits per pixel
  e.writeUInt32LE(img.length, 8)
  e.writeUInt32LE(offset, 12)
  offset += img.length
  return e
})
writeFileSync(join(root, "public/favicon.ico"), Buffer.concat([header, ...entries, ...images]))
console.log("✓ public/favicon.ico")
