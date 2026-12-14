import { createHash } from "node:crypto";

// SHA-256 of each excluded authored SVG path, including separate size variants.
// Independent of symbol names and metadata. This detects exact geometry reuse,
// while ownership review covers new drawings and equivalent encodings.
const excluded = new Set([
  "118ec9e629f6b63de12066529e1cc4a0ca0ea4a67413a7dbe0a12d712b00b1e0",
  "30653574e9258cfc8860176f6cfea21e3728950ed03ba67f8f664d67df708198",
  "b8641331ab11da54be44b2516fec5051eb82ddff193c129f7dba7972cf418de7",
  "ba36d7f68f46016e85ced8bbd450de17106d1d09a0ae6a045c002cebbb8da7d9",
  "d348c9a3fd06013e2ad6f1b8e6350a219d9b0e132c8a2eae7c93d73d763ddd3d",
  "5cafe82c34214f89a8c7791203af550d588f8810279b3c5c04718716dd34d580",
  "64a0b92f1ef701a34c1ddd8e7240ed0f635cd530017edea61eb40a91a7dd8768",
  "a7763ebb8fdccb92ee0ddd4ff72e6f701d05cf46c8edded6a944f89d184520a7",
  "5f7327932f4980e5300f3c5e8cab44d898543456317954d5592fc05c970addb1",
  "a699a2c57cfbec44a2a2970bae5b5e2817d610dd026b040360d5992be2f03d70",
  "6dd45421d3c2569e62155bd6f2c1e22cce15cce527201f51ff9f279935fad7fd",
  "945a84d599dcbcc3cc73bdb3050f2c89401289fbab2cb106dba4d0580d12b866",
  "29a941448092aa8f6f83c1895a8fc92efc0c0aacf8101bc40d68866ca2734597",
  "d23889ea0e75efdecb29010eec1296c8351a92575dad7809ccb7cf2455457f0c",
  "9f36f726f3af4f0f39a7bd573f6f3beb0539ab4a3f187984020d940e2a5709f8",
  "cfcf0eb0c66ac93dce944001961d5e31e6ab0b3fc43394f615958c58de0bf33c",
  "5e69864511b3aafc0d1d97ccbebd89bf4a1191752bd7b1c946de50ce93bb7be9",
  "979248b1c1ac0dbb24f97bfdf52ee9f15a677e772c2f6f4d378732f3c06d2607",
  "b5788571d013f29a8533272ba70d5fdbbfb4fba626fc00afced20d10a84551b0",
  "058213421268ec05c12a6fccf2f71b8349a2cc278270cc33eadec28c74cd31fd",
  "614825bb5a1dca2dab5cec09aa3f48bfa23de4f28e3a5b54b19f2e574dac2a4a",
  "43438b6398412c235eb70de73ed077ff4622ba39433ef7a3d6adeff1079062fc",
]);

export function rejectExcludedGeometry(file, bytes, fingerprints = excluded) {
  const text = bytes.toString("utf8");
  const sources = [text];
  if (file.endsWith(".map")) {
    const map = JSON.parse(text);
    for (const source of map.sourcesContent ?? []) if (typeof source === "string") sources.push(source);
  }
  for (const source of sources) {
    for (const [path] of source.matchAll(/M[-0-9.][0-9aAcChHlLmMqQsStTvVzZeE.,+\s-]{6,}/g)) {
      const digest = createHash("sha256").update(path.trimEnd()).digest("hex");
      if (fingerprints.has(digest)) throw new Error("EXCLUDED_GEOMETRY: " + file + " contains " + digest);
    }
  }
}
