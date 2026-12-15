// One vector landscape is shared by the web and native image decoders.
export function panorama(palette, night) {
  const { sky, sun, far, mid, near, pine } = palette;
  const trees = Array.from({ length: 116 }, (_, i) => {
    const x = (i * 149) % 642;
    const y = 80 + 269 * (x / 640) * (1 - x / 640);
    const scale = (0.35 + 0.21 * Math.cos(i * 17) + 0.13 * Math.sin(i * 23)) * (0.36 + Math.abs(x - 320) / 245);
    return `<path fill="${pine}" transform="translate(${x} ${y.toFixed(2)}) scale(${scale.toFixed(2)})" d="M0 -70L-11 -40H-6L-15 -20H-9L-20 0H-12L-23 16H23L12 0H20L9 -20H15L6 -40H11Z"/>`;
  }).join("");
  const stars = night ? Array.from({ length: 46 }, (_, i) =>
    `<circle cx="${(i * 109) % 634}" cy="${(i * 17) % 59}" r="0.85" fill="${sun}"/>`).join("") : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="304" viewBox="0 0 640 152">
    <rect width="640" height="152" fill="${sky}"/>${stars}
    <circle cx="413" cy="51" r="31" fill="${sun}"/>
    <path fill="${far}" d="M0 76L85 30 151 80 217 48 233 51 267 15 293 41 308 39 391 91 498 38 640 99V155H0Z"/>
    <path fill="${sun}" d="M233 51L267 15 293 41 270 32 263 40 258 35Z"/>
    <path fill="${mid}" d="M0 23L152 94 205 75 350 117 523 63 640 19V160H0Z"/>
    <path fill="${near}" d="M0 55L200 107 360 137 515 85 640 70V160H0Z"/>
    <path fill="${pine}" d="M0 73Q320 214 640 77V160H0Z"/>${trees}</svg>`;
}
