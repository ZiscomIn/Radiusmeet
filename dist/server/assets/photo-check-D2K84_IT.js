//#region src/lib/photo-check.ts
var NO_FACE_MESSAGE = "Please use a clear photo of yourself";
var ADULT_MESSAGE = "This photo can't be used: adult content isn't allowed.";
var modelsPromise = null;
function loadModels() {
	if (!modelsPromise) {
		modelsPromise = (async () => {
			const tf = await import("@tensorflow/tfjs");
			try {
				await tf.setBackend("webgl");
			} catch {
				await tf.setBackend("cpu");
			}
			await tf.ready();
			const [nsfwjs, blazeface] = await Promise.all([import("nsfwjs"), import("@tensorflow-models/blazeface")]);
			const [nsfw, face] = await Promise.all([nsfwjs.load("MobileNetV2"), blazeface.load({
				modelUrl: "/models/blazeface/model.json",
				maxFaces: 3
			})]);
			return {
				nsfw,
				face
			};
		})();
		modelsPromise.catch(() => {
			modelsPromise = null;
		});
	}
	return modelsPromise;
}
/** BUG-079: warm the models in the background (no-op under the e2e stub). */
function preloadPhotoModels() {
	if (typeof window === "undefined") return;
	if (typeof globalThis.__rmPhotoCheck === "function") return;
	loadModels().catch(() => {});
}
function loadImage(dataUrl) {
	return new Promise((res, rej) => {
		const img = new Image();
		img.onload = () => res(img);
		img.onerror = () => rej(/* @__PURE__ */ new Error("image"));
		img.src = dataUrl;
	});
}
function withTimeout(p, ms) {
	return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(/* @__PURE__ */ new Error("timeout")), ms))]);
}
/** Decide from the model scores (exported for tests). */
function verdictFromScores(s, needFace) {
	const adult = s.porn + s.hentai;
	if (adult >= .7) return {
		ok: false,
		review: false,
		reason: "adult",
		message: ADULT_MESSAGE
	};
	if (needFace) {
		if (s.drawing >= .6 || s.hentai >= .5) return {
			ok: false,
			review: false,
			reason: "drawing",
			message: NO_FACE_MESSAGE
		};
		if (s.faceScore < .85 || s.faceArea < .02) return {
			ok: false,
			review: false,
			reason: "no-face",
			message: NO_FACE_MESSAGE
		};
	}
	if (adult >= .3 || s.sexy >= .6) return {
		ok: true,
		review: true,
		reason: "borderline"
	};
	return {
		ok: true,
		review: false
	};
}
async function checkPhoto(dataUrl, opts) {
	const stub = globalThis.__rmPhotoCheck;
	if (typeof stub === "function") return stub(dataUrl, opts.needFace);
	try {
		const { nsfw, face } = await withTimeout(loadModels(), 3e4);
		const img = await loadImage(dataUrl);
		const preds = await nsfw.classify(img, 5);
		const p = (n) => preds.find((x) => x.className === n)?.probability ?? 0;
		let faceScore = 0;
		let faceArea = 0;
		if (opts.needFace) {
			const faces = await face.estimateFaces(img, false);
			const w = img.naturalWidth || img.width || 1;
			const h = img.naturalHeight || img.height || 1;
			for (const f of faces) {
				const prob = Array.isArray(f.probability) ? f.probability[0] : Number(f.probability ?? 0);
				const area = Math.abs((f.bottomRight[0] - f.topLeft[0]) * (f.bottomRight[1] - f.topLeft[1])) / (w * h);
				if (prob > faceScore) {
					faceScore = prob;
					faceArea = area;
				}
			}
		}
		return verdictFromScores({
			porn: p("Porn"),
			hentai: p("Hentai"),
			sexy: p("Sexy"),
			drawing: p("Drawing"),
			faceScore,
			faceArea
		}, opts.needFace);
	} catch (e) {
		console.warn("photo check unavailable, sending to admin review", e);
		return {
			ok: true,
			review: true,
			reason: "unavailable"
		};
	}
}
//#endregion
export { NO_FACE_MESSAGE, checkPhoto, preloadPhotoModels };
