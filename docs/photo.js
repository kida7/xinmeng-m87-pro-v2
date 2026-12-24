// Where each key is on the photo (img/m87-pro-v2.webp), in pixels of the picture.
export const W = 1140, H = 433;
export const place = (k) => [33.6 + (k.x >= 15.5 ? k.x - .25 : k.x) * 58.85, k.y ? 104 + (k.y - 1) * 58.85 : 33.5, k.w * 58.85, 58.85];
export function put(n, k) { const [x, y, w, h] = place(k); Object.assign(n.style, { left: x / W * 100 + "%", top: y / H * 100 + "%", width: w / W * 100 + "%", height: h / H * 100 + "%" }); return n; }
