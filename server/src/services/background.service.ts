/**
 * Quita el fondo de las fotos de producto en el servidor, sin servicios externos.
 * Usa el modelo abierto IS-Net (isnet-general-use, licencia Apache-2.0) con onnxruntime-node.
 * El modelo (~170 MB) se descarga la primera vez que se necesita y se guarda en BG_MODEL_PATH.
 */
import { existsSync } from "node:fs";
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import type { InferenceSession } from "onnxruntime-node";
import { env } from "../config/env.js";

export const MODEL_PATH = path.resolve(env.BG_MODEL_PATH || path.join(process.cwd(), "models", "isnet-general-use.onnx"));
const SIZE = 1024;
const MEAN = [0.485, 0.456, 0.406];

let session: Promise<InferenceSession> | null = null;
let queue: Promise<unknown> = Promise.resolve();

async function ensureModel() {
  if (existsSync(MODEL_PATH)) return;
  await mkdir(path.dirname(MODEL_PATH), { recursive: true });
  const res = await fetch(env.BG_MODEL_URL);
  if (!res.ok) throw new Error(`No se pudo descargar el modelo (${res.status}).`);
  const tmp = `${MODEL_PATH}.descargando`;
  await writeFile(tmp, Buffer.from(await res.arrayBuffer()));
  await rename(tmp, MODEL_PATH);
}

function getSession() {
  session ??= (async () => {
    await ensureModel();
    const ort = await import("onnxruntime-node");
    return ort.InferenceSession.create(MODEL_PATH);
  })().catch((e) => {
    session = null; // permite reintentar en la siguiente subida
    throw e;
  });
  return session;
}

/** Calcula la máscara (0–255) del objeto principal, del tamaño de la imagen. */
async function mask(rgb: Buffer, width: number, height: number) {
  const ort = await import("onnxruntime-node");
  const s = await getSession();
  const { data } = await sharp(rgb, { raw: { width, height, channels: 3 } }).resize(SIZE, SIZE, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
  let max = 1;
  for (let i = 0; i < data.length; i++) if (data[i] > max) max = data[i];
  const input = new Float32Array(3 * SIZE * SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) {
    for (let c = 0; c < 3; c++) input[c * SIZE * SIZE + i] = data[i * 3 + c] / max - MEAN[c];
  }
  const out = await s.run({ [s.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, SIZE, SIZE]) });
  const pred = out[s.outputNames[0]].data as Float32Array;
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < SIZE * SIZE; i++) { if (pred[i] < lo) lo = pred[i]; if (pred[i] > hi) hi = pred[i]; }
  const alpha = Buffer.alloc(SIZE * SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) {
    const v = Math.round(((pred[i] - lo) / (hi - lo || 1)) * 255);
    alpha[i] = v < 24 ? 0 : v; // limpia halos tenues
  }
  return sharp(alpha, { raw: { width: SIZE, height: SIZE, channels: 1 } }).resize(width, height, { fit: "fill" }).extractChannel(0).raw().toBuffer();
}

/**
 * Devuelve la foto sin fondo como WEBP transparente, recortada al objeto y centrada en un
 * cuadrado (máx. 1200 px). Las fotos se procesan de una en una para cuidar la memoria.
 */
export function removeBackground(input: Buffer): Promise<Buffer> {
  const job = queue.then(async () => {
    const { data: rgb, info } = await sharp(input).rotate().removeAlpha().resize(2000, 2000, { fit: "inside", withoutEnlargement: true }).raw().toBuffer({ resolveWithObject: true });
    const alpha = await mask(rgb, info.width, info.height);
    const cut = await sharp(rgb, { raw: { width: info.width, height: info.height, channels: 3 } }).joinChannel(alpha, { raw: { width: info.width, height: info.height, channels: 1 } }).png().toBuffer();
    const trimmed = await sharp(cut).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 1 }).toBuffer({ resolveWithObject: true });
    const side = Math.round(Math.max(trimmed.info.width, trimmed.info.height) * 1.08);
    const padX = Math.floor((side - trimmed.info.width) / 2), padY = Math.floor((side - trimmed.info.height) / 2);
    return sharp(trimmed.data)
      .extend({ top: padY, bottom: side - trimmed.info.height - padY, left: padX, right: side - trimmed.info.width - padX, background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 86, alphaQuality: 90 })
      .toBuffer();
  });
  queue = job.catch(() => undefined);
  return job;
}
